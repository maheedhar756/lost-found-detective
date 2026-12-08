"""VisionAgent: extracts visual traits, private marks, and accessible alt text."""

import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image

from backend.agents.base import extract_json_object, get_gemini_client
from backend.core.config import get_settings

COLOR_PALETTE: dict[str, tuple[int, int, int]] = {
    "navy": (24, 48, 120),
    "blue": (45, 105, 215),
    "black": (25, 25, 30),
    "white": (242, 245, 248),
    "gray": (135, 145, 158),
    "red": (205, 52, 52),
    "green": (38, 138, 92),
    "gold": (215, 165, 45),
    "brown": (128, 78, 45),
    "silver": (195, 202, 212),
}

CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Bags": ("backpack", "bag", "daypack", "tote", "rucksack", "satchel", "duffel", "purse"),
    "Electronics": (
        "earbuds",
        "airpods",
        "headphones",
        "laptop",
        "phone",
        "charger",
        "tablet",
        "usb",
    ),
    "IDs & Cards": ("id", "card", "badge", "lanyard", "wallet", "license", "passport"),
    "Accessories": ("watch", "smartwatch", "glasses", "sunglasses", "ring", "umbrella", "hat"),
    "Keys": ("key", "keys", "keychain", "carabiner", "fob"),
    "Other": ("bottle", "flask", "notebook", "book", "jacket", "coat", "umbrella"),
}

KNOWN_BRANDS = (
    "herschel",
    "apple",
    "sony",
    "samsung",
    "garmin",
    "fitbit",
    "hydro flask",
    "yeti",
    "nike",
    "north face",
    "jansport",
    "fjallraven",
    "bose",
    "dell",
    "lenovo",
)

STOP_WORDS = {
    "the",
    "and",
    "with",
    "near",
    "from",
    "this",
    "that",
    "inside",
    "around",
    "campus",
    "found",
    "lost",
    "item",
    "small",
    "large",
}


@dataclass(slots=True)
class VisionAnalysisResult:
    """Structured output produced by VisionAgent."""

    category: str
    colors: list[str]
    brand: str | None
    visible_features: list[str]
    private_distinguishing_marks: list[str]
    alt_text: str
    source: str  # gemini | fallback
    confidence: float
    duration_ms: int


class VisionAgent:
    """Analyzes uploaded item imagery and text using Gemini with deterministic fallback."""

    name = "VisionAgent"

    def analyze(
        self,
        title: str,
        description: str,
        category_hint: str | None = None,
        image_local_path: str | None = None,
    ) -> VisionAnalysisResult:
        """Extract visual traits, private marks, and accessible alt text."""
        started = time.perf_counter()
        gemini_result = self._try_gemini(title, description, category_hint, image_local_path)
        if gemini_result is not None:
            elapsed = max(1, int((time.perf_counter() - started) * 1000))
            gemini_result.duration_ms = elapsed
            return gemini_result

        fallback = self._deterministic_fallback(title, description, category_hint, image_local_path)
        fallback.duration_ms = max(1, int((time.perf_counter() - started) * 1000))
        return fallback

    def _try_gemini(
        self,
        title: str,
        description: str,
        category_hint: str | None,
        image_local_path: str | None,
    ) -> VisionAnalysisResult | None:
        """Attempt multimodal extraction via google-genai; return None on missing key or error."""
        client = get_gemini_client()
        if client is None:
            return None

        settings = get_settings()
        prompt = (
            "You are VisionAgent for a campus Lost & Found system. "
            "Analyze the item title, description, and optional image. "
            "Return ONLY valid JSON with keys: "
            "category (one of: Bags, Electronics, IDs & Cards, Accessories, Keys, Other), "
            "colors (array of lowercase color names), "
            "brand (string or null), "
            "visible_features (array of 2-4 concise public visual traits), "
            "private_distinguishing_marks (array of 2-3 specific hidden details for verification), "
            "alt_text (accessible concise image description <= 160 chars). "
            f"Title: {title}\nDescription: {description}\nCategory hint: {category_hint or 'none'}"
        )

        contents: list[Any] = [prompt]
        if image_local_path:
            path = Path(image_local_path)
            if path.exists() and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                try:
                    with Image.open(path) as img:
                        contents.append(img.copy())
                except Exception:
                    pass

        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=contents,
            )
            text = getattr(response, "text", "") or ""
            parsed = extract_json_object(text)
            if not parsed:
                return None

            category = str(parsed.get("category") or category_hint or "Other")
            colors = [
                str(c).lower().strip()
                for c in (parsed.get("colors") or [])
                if str(c).strip()
            ]
            brand_val = parsed.get("brand")
            brand = str(brand_val).strip() if brand_val else None
            visible = [
                str(f).strip() for f in (parsed.get("visible_features") or []) if str(f).strip()
            ]
            private_marks = [
                str(m).strip()
                for m in (parsed.get("private_distinguishing_marks") or [])
                if str(m).strip()
            ]
            alt_text = str(parsed.get("alt_text") or "").strip()[:280]
            if not alt_text:
                alt_text = f"{' '.join(colors[:2])} {title}".strip()

            return VisionAnalysisResult(
                category=category,
                colors=colors or ["neutral"],
                brand=brand,
                visible_features=visible or [title],
                private_distinguishing_marks=private_marks
                or self._extract_private_marks(title, description),
                alt_text=alt_text,
                source="gemini",
                confidence=0.91,
                duration_ms=0,
            )
        except Exception:
            return None

    def _deterministic_fallback(
        self,
        title: str,
        description: str,
        category_hint: str | None,
        image_local_path: str | None,
    ) -> VisionAnalysisResult:
        """Analyze image palette via Pillow and keywords from text deterministically."""
        combined = f"{title} {description}".lower()

        category = self._infer_category(combined, category_hint)
        colors = self._extract_colors(combined, image_local_path)
        brand = self._extract_brand(combined)
        visible_features = self._extract_visible_features(title, description, colors, brand)
        private_marks = self._extract_private_marks(title, description)

        color_label = ", ".join(colors[:2]) if colors else "multi-tone"
        brand_prefix = f"{brand} " if brand else ""
        raw_alt = f"{color_label.capitalize()} {brand_prefix}{title.strip()} ({category})"
        alt_text = raw_alt.strip()[:280]

        return VisionAnalysisResult(
            category=category,
            colors=colors,
            brand=brand,
            visible_features=visible_features,
            private_distinguishing_marks=private_marks,
            alt_text=alt_text,
            source="fallback",
            confidence=0.76,
            duration_ms=0,
        )

    @staticmethod
    def _infer_category(combined_text: str, category_hint: str | None) -> str:
        if category_hint and category_hint in CATEGORY_KEYWORDS:
            return category_hint
        for cat, keywords in CATEGORY_KEYWORDS.items():
            if any(re.search(rf"\b{re.escape(kw)}\b", combined_text) for kw in keywords):
                return cat
        return category_hint or "Other"

    @staticmethod
    def _extract_colors(combined_text: str, image_local_path: str | None) -> list[str]:
        found_colors: list[str] = []
        for color in COLOR_PALETTE:
            if re.search(rf"\b{re.escape(color)}\b", combined_text):
                found_colors.append(color)
        if "dark blue" in combined_text and "navy" not in found_colors:
            found_colors.insert(0, "navy")

        if image_local_path:
            path = Path(image_local_path)
            if path.exists() and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                try:
                    with Image.open(path) as img:
                        rgb_img = img.convert("RGB").resize((48, 48))
                        pixels = (
                            list(rgb_img.get_flattened_data())
                            if hasattr(rgb_img, "get_flattened_data")
                            else list(rgb_img.getdata())
                        )
                        avg_r = sum(p[0] for p in pixels) // len(pixels)
                        avg_g = sum(p[1] for p in pixels) // len(pixels)
                        avg_b = sum(p[2] for p in pixels) // len(pixels)
                        nearest = min(
                            COLOR_PALETTE.items(),
                            key=lambda item: (
                                (item[1][0] - avg_r) ** 2
                                + (item[1][1] - avg_g) ** 2
                                + (item[1][2] - avg_b) ** 2
                            ),
                        )[0]
                        if nearest not in found_colors:
                            found_colors.append(nearest)
                except Exception:
                    pass

        return found_colors[:3] if found_colors else ["neutral"]

    @staticmethod
    def _extract_brand(combined_text: str) -> str | None:
        for brand in KNOWN_BRANDS:
            if brand in combined_text:
                return brand.title()
        return None

    @staticmethod
    def _extract_visible_features(
        title: str,
        description: str,
        colors: list[str],
        brand: str | None,
    ) -> list[str]:
        features: list[str] = []
        if colors:
            features.append(f"{colors[0]} finish")
        if brand:
            features.append(f"{brand} branding")
        tokens = [
            tok
            for tok in re.findall(r"[a-zA-Z0-9-]{4,}", f"{title} {description}".lower())
            if tok not in STOP_WORDS
        ]
        for tok in tokens:
            if tok not in features and len(features) < 5:
                features.append(tok)
        return features[:4]

    @staticmethod
    def _extract_private_marks(title: str, description: str) -> list[str]:
        """Extract specific hidden verification cues from description clauses."""
        clauses = [
            part.strip()
            for part in re.split(r"[.;\n]+", description)
            if len(part.strip()) >= 8
        ]
        cue_words = (
            "sticker",
            "scratch",
            "dent",
            "stain",
            "initial",
            "name",
            "tag",
            "zipper",
            "carabiner",
            "pocket",
            "inside",
            "engraved",
            "cracked",
            "serial",
            "band",
            "tip",
            "keychain",
        )
        marked = [c for c in clauses if any(w in c.lower() for w in cue_words)]
        if marked:
            return marked[:3]
        if clauses:
            return clauses[:2]
        return [f"Specific distinguishing detail of {title.strip()}"]

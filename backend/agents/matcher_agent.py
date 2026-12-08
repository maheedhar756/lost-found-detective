"""MatcherAgent: scores candidate Lost/Found pairs across 4 transparent dimensions."""

import re
import time
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.item import Item

SYNONYM_MAP: dict[str, str] = {
    "daypack": "backpack",
    "rucksack": "backpack",
    "knapsack": "backpack",
    "bag": "backpack",
    "navy": "blue",
    "cobalt": "blue",
    "airpods": "earbuds",
    "earphones": "earbuds",
    "flask": "bottle",
    "thermos": "bottle",
    "watch": "smartwatch",
    "lanyard": "badge",
    "carabiner": "clip",
    "pouch": "pocket",
    "brass": "gold",
}

CAMPUS_ADJACENCY: dict[str, set[str]] = {
    "Library": {"Student Union", "Science Quad", "Campus Core"},
    "Student Union": {"Library", "Athletics", "Campus Core", "Cafeteria"},
    "Engineering": {"Science Quad", "Library", "Campus Core"},
    "Science Quad": {"Engineering", "Library", "Campus Core"},
    "Athletics": {"Student Union", "Campus Core"},
    "Campus Core": {"Library", "Student Union", "Engineering", "Science Quad", "Athletics"},
}


@dataclass(slots=True)
class MatchCandidate:
    """Scored match candidate produced by MatcherAgent."""

    lost_item: Item
    found_item: Item
    visual_score: float
    text_score: float
    location_score: float
    time_score: float
    total_score: float
    rationale: str


class MatcherAgent:
    """Computes weighted 4-signal similarity between opposite-type open items."""

    name = "MatcherAgent"

    WEIGHT_VISUAL = 0.35
    WEIGHT_TEXT = 0.30
    WEIGHT_LOCATION = 0.20
    WEIGHT_TIME = 0.15

    def find_matches(
        self,
        db: Session,
        source_item: Item,
        threshold: float = 0.55,
    ) -> tuple[list[MatchCandidate], int]:
        """Compare source_item against opposite-type active items and return >= threshold."""
        started = time.perf_counter()
        opposite_type = "FOUND" if source_item.report_type == "LOST" else "LOST"
        stmt = select(Item).where(
            Item.report_type == opposite_type,
            Item.status.in_(["OPEN", "MATCHED"]),
            Item.id != source_item.id,
        )
        candidates = list(db.scalars(stmt).all())

        results: list[MatchCandidate] = []
        for candidate in candidates:
            lost_item = source_item if source_item.report_type == "LOST" else candidate
            found_item = candidate if source_item.report_type == "LOST" else source_item

            visual_score = self._score_visual(lost_item, found_item)
            text_score = self._score_text(lost_item, found_item)
            location_score = self._score_location(lost_item, found_item)
            time_score = self._score_time(lost_item, found_item)

            total_score = round(
                self.WEIGHT_VISUAL * visual_score
                + self.WEIGHT_TEXT * text_score
                + self.WEIGHT_LOCATION * location_score
                + self.WEIGHT_TIME * time_score,
                4,
            )

            if total_score >= threshold:
                rationale = self._build_rationale(
                    lost_item,
                    found_item,
                    visual_score,
                    text_score,
                    location_score,
                    time_score,
                    total_score,
                )
                results.append(
                    MatchCandidate(
                        lost_item=lost_item,
                        found_item=found_item,
                        visual_score=round(visual_score, 4),
                        text_score=round(text_score, 4),
                        location_score=round(location_score, 4),
                        time_score=round(time_score, 4),
                        total_score=total_score,
                        rationale=rationale,
                    )
                )

        results.sort(key=lambda m: m.total_score, reverse=True)
        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return results, elapsed

    def _score_visual(self, lost: Item, found: Item) -> float:
        score = 0.0
        if lost.category.lower() == found.category.lower():
            score += 0.45

        lost_colors = {self._normalize_token(c) for c in (lost.vision_colors or [])}
        found_colors = {self._normalize_token(c) for c in (found.vision_colors or [])}
        if lost_colors and found_colors:
            color_overlap = len(lost_colors & found_colors) / len(lost_colors | found_colors)
            score += 0.30 * color_overlap

        if lost.vision_brand and found.vision_brand:
            if lost.vision_brand.lower() == found.vision_brand.lower():
                score += 0.15
        elif not lost.vision_brand and not found.vision_brand:
            score += 0.05

        lost_feats = self._tokenize(" ".join(lost.vision_visible_features or []))
        found_feats = self._tokenize(" ".join(found.vision_visible_features or []))
        if lost_feats and found_feats:
            feat_overlap = len(lost_feats & found_feats) / len(lost_feats | found_feats)
            score += 0.10 * feat_overlap

        return min(1.0, score)

    def _score_text(self, lost: Item, found: Item) -> float:
        lost_tokens = self._tokenize(f"{lost.title} {lost.description}")
        found_tokens = self._tokenize(f"{found.title} {found.description}")
        if not lost_tokens or not found_tokens:
            return 0.0
        intersection = len(lost_tokens & found_tokens)
        union = len(lost_tokens | found_tokens)
        jaccard = intersection / union
        containment = intersection / min(len(lost_tokens), len(found_tokens))
        return min(1.0, 0.55 * jaccard + 0.45 * containment)

    @staticmethod
    def _score_location(lost: Item, found: Item) -> float:
        lost_loc = lost.location_name.strip().lower()
        found_loc = found.location_name.strip().lower()
        if lost_loc == found_loc:
            return 1.0
        if lost_loc in found_loc or found_loc in lost_loc:
            return 0.92
        if lost.location_zone == found.location_zone:
            return 0.85
        adjacent = CAMPUS_ADJACENCY.get(lost.location_zone, set())
        if found.location_zone in adjacent:
            return 0.55
        return 0.15

    @staticmethod
    def _score_time(lost: Item, found: Item) -> float:
        lost_dt = MatcherAgent._ensure_utc(lost.event_time)
        found_dt = MatcherAgent._ensure_utc(found.event_time)
        delta_hours = (found_dt - lost_dt).total_seconds() / 3600.0
        if delta_hours >= 0:
            return max(0.25, 1.0 - min(delta_hours, 168.0) / 210.0)
        if delta_hours >= -2.0:
            return 0.45
        return 0.05

    @staticmethod
    def _ensure_utc(dt: datetime) -> datetime:
        if dt.tzinfo is None:
            return dt.replace(tzinfo=UTC)
        return dt.astimezone(UTC)

    @classmethod
    def _normalize_token(cls, token: str) -> str:
        low = token.lower().strip()
        return SYNONYM_MAP.get(low, low)

    @classmethod
    def _tokenize(cls, text: str) -> set[str]:
        raw = re.findall(r"[a-zA-Z0-9]{3,}", text.lower())
        stop = {"the", "and", "with", "near", "from", "lost", "found", "campus", "floor"}
        return {cls._normalize_token(tok) for tok in raw if tok not in stop}

    @staticmethod
    def _build_rationale(
        lost: Item,
        found: Item,
        visual: float,
        text: float,
        location: float,
        time_score: float,
        total: float,
    ) -> str:
        return (
            f"Matched '{lost.title}' (Lost) with '{found.title}' (Found) "
            f"at {total:.0%} confidence: "
            f"Visual {visual:.0%} ({lost.category}), Text {text:.0%}, "
            f"Location {location:.0%} ({lost.location_zone} <-> {found.location_zone}), "
            f"Time plausibility {time_score:.0%}."
        )

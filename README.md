# FindGuard AI — The Lost & Found Detective (PS 01)

FindGuard AI is an AI-powered, multi-agent Lost & Found platform that connects lost-item reports with found-item submissions using **images, descriptions, timestamps, and campus locations**, verifies ownership via targeted 3-question challenges, issues recovery handover codes, and maintains an inspectable **Agent Activity Trace**.

---

## Multi-Agent Architecture

All reports, matches, verifications, and recoveries are coordinated asynchronously by `LostFoundOrchestrator` (`backend/agents/orchestrator.py`), persisting every execution step to SQLite (`agent_traces`):

```text
+--------------------+      +------------------------------------------------------+
|  User Submits      | ---> |              LostFoundOrchestrator                 |
|  Lost/Found Report |      +------------------------------------------------------+
+--------------------+         |                     |                     |
                               v                     v                     v
                     +----------------+    +------------------+    +---------------+
                     |  VisionAgent   | -> |   MatcherAgent   | -> | NotifierAgent |
                     |  - Multimodal  |    |  - Visual (35%)  |    | - Alerts      |
                     |    Gemini /    |    |  - Text (30%)    |    | - Status      |
                     |    Pillow      |    |  - Location (20%)|    |   Transitions |
                     |  - Hidden      |    |  - Time (15%)    |    +---------------+
                     |    Marks       |    +------------------+            ^
                     +----------------+              |                     |
                                                     v                     |
                                           +------------------+            |
                                           |  VerifierAgent   | -----------+
                                           |  - 3 Questions   |  (Issues 6-char
                                           |  - Max 3 Tries   |   Handover Code)
                                           +------------------+
```

### Specialized Agents (`backend/agents/`)
1. **`VisionAgent`**: Extracts `category`, `colors`, `brand`, `visible_features`, hidden `private_distinguishing_marks`, and accessible `alt_text` using Gemini (`google-genai`), with a deterministic Pillow palette + keyword fallback when `GEMINI_API_KEY` is omitted or rate-limited.
2. **`MatcherAgent`**: Scores opposite-type open items across 4 weighted signals—Visual/Tag (35%), Text Description (30%), Campus Location Proximity (20%), and Timestamp Plausibility (15%)—flagging candidates >= `0.55` with a human-readable rationale.
3. **`VerifierAgent`**: Crafts 3 targeted ownership questions from `private_distinguishing_marks` without leaking answers, scores claimant responses (`VERIFIED` / `NEEDS_REVIEW` / `REJECTED`), and enforces a **3-attempt brute-force lockout**.
4. **`NotifierAgent`**: Dispatches in-app alerts, generates a cryptographically random 6-character recovery handover code (`secrets.choice`), and drives the item lifecycle (`OPEN -> MATCHED -> VERIFIED -> RECOVERED`).

---

## Evaluation Rubric Alignment

| Criterion | Implementation Highlights |
| :--- | :--- |
| **1. Code Quality** | Strict Python type hints & docstrings; strict TypeScript (`noImplicitAny`, zero `any`); zero unused imports; passes `ruff check`, `eslint`, and `tsc --noEmit`. |
| **2. Security** | Pydantic `BaseSettings` config; `<= 5 MB` upload limit, MIME + Pillow magic-header verification, EXIF stripping, `uuid4` filenames; ORM parameterized queries only; security headers (`nosniff`, `DENY`, `CSP`); IP rate limiting; `private_distinguishing_marks` hidden until `VERIFIED`. |
| **3. Efficiency** | Pillow resize (`<= 1024px`) prior to vision analysis; cached vision traits and match scores in SQLite; indexed columns (`status`, `category`, `created_at`); `limit`/`offset` pagination. |
| **4. Testing** | Offline deterministic `pytest` suite (`test_agents`, `test_orchestrator`, `test_api_items`, `test_api_verification`, `test_security`) + `vitest` & `@testing-library/react` suite + GitHub Actions CI. |
| **5. Accessibility** | WCAG 2.1 AA landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), Skip link, `<label htmlFor>`, `aria-describedby` / `aria-invalid`, `>= 4.5:1` contrast, `focus-visible` rings, Escape-to-close modals, `aria-live="polite"` alerts, `VisionAgent` `alt` text. |
| **6. Problem Alignment** | 4 specialized agents + `LostFoundOrchestrator`; transparent 4-factor match score bar; persistent inspectable `AgentTrace` panel; deterministic offline fallback; pre-seeded campus demo data & bundled SVGs. |

---

## REST API Reference (`/api/v1`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Service status, DB check, and `gemini_configured` boolean |
| `GET` | `/api/v1/items` | Paginated, searchable, filterable Lost & Found item feed |
| `GET` | `/api/v1/items/{item_id}` | Item detail with matches and `AgentTrace` history |
| `POST` | `/api/v1/items` | Submit report (rate-limited multipart upload) & run orchestrator |
| `PATCH` | `/api/v1/items/{item_id}/recover` | Confirm physical handover with 6-character code (`VERIFIED -> RECOVERED`) |
| `GET` | `/api/v1/matches` | Paginated matches with 4-signal score breakdowns |
| `POST` | `/api/v1/matches/{match_id}/verify/start` | Generate 3 ownership verification questions (rate-limited) |
| `POST` | `/api/v1/matches/{match_id}/verify/submit` | Evaluate answers, enforce max 3 attempts, issue handover code |
| `GET` | `/api/v1/notifications` | Paginated `NotifierAgent` alerts + unread count |
| `PATCH` | `/api/v1/notifications/{id}/read` | Mark an alert as read |
| `GET` | `/api/v1/traces` | Inspect `AgentTrace` execution steps by item, match, or run group |

---

## Local Development

### Backend (Python 3.12+)
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
cp .env.example .env
uvicorn backend.main:app --reload --port 8080
```

### Frontend (Node 20+)
```bash
cd frontend
npm ci
npm run dev
```
Open `http://localhost:5173` (Vite proxies `/api` to `http://127.0.0.1:8080`).

### Running Tests & Linters
```bash
ruff check backend --config backend/pyproject.toml
pytest backend/tests -c backend/pyproject.toml -v

cd frontend
npm run lint
npx tsc --noEmit
npm run test
npm run build
```

---

## Deployment

### Option A: Render (Free Docker Web Service via `render.yaml`)
1. Push this repository to GitHub.
2. In the Render Dashboard, choose **New + -> Blueprint** and connect the repository (`render.yaml` is auto-detected).
3. Optionally set `GEMINI_API_KEY` in the Render Environment tab (or leave blank to run with deterministic offline fallbacks).
4. Render builds the multi-stage `Dockerfile`, binds `$PORT` automatically, and verifies `/api/v1/health`.

### Option B: Google Cloud Run (Single Container)
```bash
gcloud builds submit --tag gcr.io/<PROJECT_ID>/findguard-ai
gcloud run deploy findguard-ai \
  --image gcr.io/<PROJECT_ID>/findguard-ai \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars ENVIRONMENT=production \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

# Expo Evaluation & Demonstration Checklist

> Pre-Flight Operational Checklist for Live Judges and Evaluators

---

## 1. Environment Verification

- [x] **GEMINI_API_KEY Configured**: `.env` populated with valid Google AI Studio Gemini API key.
- [x] **Dependencies Installed**: `node_modules` up to date via `npm install`.
- [x] **Production Build Available**: Verified production build artifacts in `dist/` via `npm run build`.
- [x] **Application Starts**: Development server or production Express server running smoothly on **Port 3000**.
- [x] **Automated Tests Passing**: `npm test` runs with 0 errors across all 4 validation test suites.

---

## 2. Live Demo Readiness

- [x] **Demo Workspace Reset**: Clicked "Reset Demo" to ensure clean, consistent baseline presentation state.
- [x] **Judge Mode Opens**: Navigated to Judge Mode via top button or sidebar navigation item.
- [x] **Live Timer Operates**: Timer tracks seconds, with pause, resume, and restart controls.
- [x] **Keyboard Controls Active**: Tested `[→]` (Next), `[←]` (Previous), `[Space]` (Next), `[Esc]` (Exit), `[R]` (Restart).
- [x] **20 Steps Available**: Verified complete narrative progression across all 20 presentation slides.
- [x] **Agent Network Renders**: Multi-agent topological graph displays all 8 specialized agents with live status badges.
- [x] **Approval Gates Render**: Dual-path approval controls (`Approve Stage` / `Request Revision`) display with active feedback forms.
- [x] **Quality Auditor Renders**: 8-dimension adversarial audit report displays with feasibility scoring and risk checks.
- [x] **Business Intelligence Renders**: 13 deterministic KPIs, pipeline velocity charts, and bottleneck alerts display accurately.
- [x] **Decision Copilot Renders**: High-leverage next best action recommendations display with strategic rationale.
- [x] **Executive Snapshot Renders**: Single-pane-of-glass executive briefing dashboard displays aggregated business state.
- [x] **Export System Functional**: Tested JSON State Backup and Markdown Executive Briefing downloads.

---

## 3. Safety, Trust & Integrity

- [x] **Demo Mode Clearly Labeled**: Prominent `[DEMO DATA]` badges displayed on all pre-seeded sandbox items.
- [x] **Zero Real Credentials Exposed**: Inspected browser console, network requests, and DOM for key leakage.
- [x] **No Automated External Messages Sent**: All sales scripts require manual founder copy/dispatch; no unmonitored outreach.
- [x] **No Live Ad Spend Triggered**: Campaign center enforces strict $10–$15/day micro-testing stop-loss caps with zero external ad network API connections.
- [x] **Sandbox Storage Isolated**: Demo state stored exclusively under `ai_cc_demo_state_v6`; real workspace storage (`ai_cc_state_v6`) remains pristine.

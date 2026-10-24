# Technical Architecture — AI Business Command Center

> Production Full-Stack Architecture for Human-in-the-Loop Multi-Agent Commercial Systems

---

## 1. High-Level Architectural Pipeline

The system enforces a closed-loop sequential and parallel orchestration chain with explicit human verification boundaries crossing each stage:

```
[ User ]
   │ (Founder inputs 5 core grounding fields, budget, and weekly capacity)
   ▼
[ Business Brief ]
   │ (Single Source of Truth anchoring ICP, core offer, and constraints)
   ▼
[ 1. Research Agent ]
   │ (Competitive teardown, buyer pain points, demand signals, market whitespace)
   ▼
[ Human Approval Gate 1 ]
   │ (Human reviews, edits, approves, or requests revision with feedback)
   ▼
[ 2. Product Agent ]
   │ (Product strategy & validation, 3 product tiers, MVP validation scorecard, downstream handoffs)
   ▼
[ Human Approval Gate 2 ]
   ▼
[ 3. Leads Agent ]
   │ (ICP rubric, Boolean search queries, qualified sourcing channels)
   ▼
[ Human Approval Gate 3 ]
   ▼
[ 4. Content Agent ]  ───┬───  [ 5. Ads Agent ]
(7-Day Organic Hooks)    │     ($10-$15/day Micro-Tests, Stop-Loss Caps)
                         ▼
             [ Human Approval Gates 4 & 5 ]
                         ▼
[ 6. Sales Agent ]
   │ (Diagnostic consultative outreach sequences, objection handling matrix)
   ▼
[ Human Approval Gate 6 ]
   ▼
[ 7. Operations Agent ]
   │ (Founder weekly capacity mapping, Kanban sprint board, delivery SOPs)
   ▼
[ Human Approval Gate 7 ]
   ▼
[ 8. Quality & Feasibility Auditor ]
   │ (Adversarial cross-stage audit: feasibility score, contradictions, risks)
   ▼
[ Human Approval Gate 8 ]
   ▼
[ Business Intelligence ]
   │ (13 deterministic KPIs, pipeline velocity, system health scoring)
   ▼
[ Experiment Loop ]
   │ (7-stage empirical learning flywheel: Hypothesis → Test → Evidence → Learning)
   ▼
[ Decision Copilot ]
   │ (Context-aware advisory linking current state to prioritized next action & rationale)
   ▼
[ Executive Snapshot ]
     (Unified business status combining objective, pipeline, tasks, risks & metrics)
```

---

## 2. Frontend Architecture (React 19 + TypeScript + Vite)

- **Framework**: React 19 SPA running on Vite 6 with TypeScript.
- **Styling**: Tailwind CSS v4 with modular dark-theme design tokens, accessible color contrasts, and zero external widget dependencies.
- **Component Organization**:
  - `src/components/`: Modular functional UI components.
    - `TopHeader.tsx` & `Sidebar.tsx`: Global navigation, breadcrumbs, search shortcut (`Ctrl+K`), and live health indicators.
    - `JudgeModeView.tsx`: 20-step interactive Expo presentation walkthrough with live timer, progress indicator, keyboard navigation, and deep-link hooks.
    - `ExecutiveSnapshotView.tsx`: Single-pane-of-glass executive briefing dashboard.
    - `BusinessBriefForm.tsx`: Grounding interface capturing the 5 core business parameters.
    - `ApprovalControls.tsx`: Dual-path human-in-the-loop review interface (`Approve` / `Request Revision`).
    - `AuditorView.tsx`: 8-dimension adversarial audit report display.
    - `BusinessIntelligenceView.tsx`: Deterministic KPI dashboards and bottleneck radar.
    - `ExperimentLoopView.tsx`: Empirical hypothesis testing workspace.
    - `DecisionCopilotCard.tsx`: Grounded recommendation and rationale card.
    - `TrustBadge.tsx`: Visual data provenance badge tagger.
    - `CommandPalette.tsx`: Global keyboard search and fast action launcher.
  - `src/App.tsx`: Central state coordinator orchestrating agent runs, approvals, notifications, and navigation.
  - `src/types.ts`: Strictly typed domain models for agents, brief, pipeline, provenance, and audit logs.

---

## 3. Backend Architecture & Gemini Integration (`server.ts`)

- **Runtime**: Node.js with Express and TypeScript (`tsx server.ts`).
- **AI Integration**: Powered by `@google/genai` (Google Gen AI TypeScript SDK) utilizing `gemini-2.5-flash`.
- **Security Proxy Pattern**:
  - The client UI never accesses the Gemini API directly.
  - All AI requests route through Express endpoints (`/api/run-agent`, `/api/run-all-agents`, `/api/copilot`).
  - `GEMINI_API_KEY` is loaded exclusively on the server from environment variables.
  - The frontend bundle contains zero API keys, secrets, or credential tokens.
- **Resilient Fallback Engine**:
  - Automatically intercepts HTTP 429 (`RESOURCE_EXHAUSTED`) or network interruptions.
  - Seamlessly activates high-conviction deterministic domain templates.
  - Injects appropriate provenance metadata (`AI GENERATED` vs. `DETERMINISTIC FALLBACK`) so the user always knows the exact origin of every deliverable.

---

## 4. State Management, Persistence & Demo Isolation

- **Persistence Layer (`src/services/persistence.ts`)**:
  - **Storage Architecture**: Multi-envelope versioned localStorage keying (`ai_cc_state_v6`) with automatic fallback to in-memory SessionStorage.
  - **Demo Mode Isolation**:
    - When Demo Mode is active, state operations target isolated demo keys (`ai_cc_demo_state_v6`).
    - The user's real business data remains completely untouched and immutable during demo execution.
    - "Reset Demo" purges only demo records and restores clean baseline templates.
  - **Export Sanitization**:
    - Export functions (`exportStateAsJson`, `exportStateAsMarkdown`) traverse the entire state graph and strip internal configuration, secrets, and raw keys before file download.

---

## 5. Human Approval Governance & Gate Invalidation

- **Dual-Path Lifecycle**:
  - **Approve Flow**: `Agent Output → Human Review → Approved → Downstream Agent Unlocks`.
  - **Reject Flow**: `Agent Output → Human Review → Reject with Feedback → Downstream Gates Locked → Revision → Re-evaluation → Approval`.
- **Cascading Invalidation Logic**:
  - When an upstream stage is rejected (e.g., Product Agent), all previously approved downstream stages (Leads, Content, Ads, Sales, Operations) are automatically marked as `pending` with an invalidation notice.
  - Downstream agents cannot execute until the revised upstream deliverable is reviewed and re-approved by the founder.

---

## 6. Deterministic Business Logic & Anti-Fabrication Trust

- **Division-by-Zero Guards**:
  - Response rates, conversion rates, CAC, CPL, and hourly yield calculations are mathematically guarded:
    ```typescript
    const responseRate = outreach > 0 ? (responses / outreach) * 100 : 0;
    const conversionRate = conversations > 0 ? (conversions / conversations) * 100 : 0;
    const netMargin = revenue > 0 ? ((revenue - expenses) / revenue) * 100 : 0;
    const hourlyYield = hours > 0 ? (revenue - expenses) / hours : 0;
    ```
- **Provenance Matrix (`DataProvenanceItem`)**:
  - `USER PROVIDED`: Input directly by the user (Brief, real leads, expenses).
  - `REAL DATA`: Verified external data (CSV imports, tracked responses).
  - `VERIFIED`: Formally confirmed by human audit.
  - `IMPORTED`: Ingested from external records.
  - `AI GENERATED`: Synthesized drafts by Gemini models.
  - `DEMO DATA`: Pre-seeded demonstration sandbox records.
  - `ESTIMATE`: Analytical approximations.
  - `NEEDS VERIFICATION`: Unvalidated assumptions requiring proof.

---

## 7. Testing Architecture

- **Test Suite (`tests/workflow_test.ts`)**:
  - Validates deterministic mathematical calculations.
  - Validates zero-division safeguards under extreme boundary conditions.
  - Validates data provenance typing matrix and integrity.
  - Validates 8-agent sequential topology and handoff orders.
  - Validates Stage 2.2 Orchestrator, Stage 2.3 Zod Schemas, Stage 2.4 Tool Calling, Stage 2.5 RAG Knowledge Layer, and Stage 2.6 Agent Memory Layer.
- **Build Verification**:
  - `npm test`: Executes `tsc --noEmit && tsx tests/workflow_test.ts`.
  - `npm run build`: Bundles Vite frontend assets and esbuild server package (`dist/server.cjs`).

---

## 8. Separation of Workflow State, RAG Knowledge, and Agent Memory

The architecture enforces a strict separation between three distinct context layers:

1. **Workflow State (`AgentWorkflowState`)**: What the current 8-stage pipeline run has generated and which human approval gates are unlocked (`approvedContext`).
2. **RAG Knowledge (`ChromaCompatibleVectorStore`)**: External and internal business documents, SOPs, and playbooks chunked, embedded, and retrieved as grounded evidence (`[DOC:docId#chunk_i]`).
3. **Agent Memory (`AgentMemoryStore`)**: Controlled episodic, semantic, procedural, and working memories retained from human approvals, rejection feedback, completed experiments, and strategic decisions (`[MEM:memoryId@vN]`).


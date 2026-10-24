# Project Credibility & Anti-Fabrication Standards

> Operational Integrity, Risk Governance, and Ethical Engineering Standards of the AI Business Command Center

---

## 1. Zero Synthetic Data Fabrication

1. **No Fake Leads**:
   - The platform never fabricates fake names, synthetic emails, or fictitious corporate domains in production mode.
   - Sourcing queries require actual LinkedIn or CSV imports from the user.
2. **No Fabricated Revenue or Conversions**:
   - Financial KPIs (revenue, CAC, net margin, hourly founder yield) are computed **strictly from user-recorded transactions**.
   - If no transactions or hours have been entered, the platform displays `N/A` or `$0.00` rather than inventing vanity revenue curves.
3. **No Guaranteed Income Claims**:
   - The platform does not claim automated wealth generation, guaranteed ROI, or turnkey financial success.
   - It acts as an operational planning, strategy formulation, and pipeline management cockpit.

---

## 2. Transparent Data Provenance Hierarchy

Every data point within the application carries a cryptographic or structural lineage tag from our 8-tier provenance standard:

| Tag | Lineage Meaning | Allowed Usage |
|---|---|---|
| `USER PROVIDED` | Sourced directly from manual user form submission | Business Brief, manual expenses, personal capacity |
| `REAL DATA` | Empirical verified business data | Ingested sales transactions, verified bank spend, outbound emails |
| `IMPORTED` | Loaded via CSV or external document | Prospect lists, customer tables |
| `VERIFIED` | Formally confirmed by human audit sign-off | Deliverables reviewed and accepted by founder |
| `AI GENERATED` | Synthesized by Google Gemini models | Proposed offer packages, initial email hooks, ad copy |
| `DEMO DATA` | Pre-seeded evaluation demonstration records | Sandbox demo workspace only; clearly badged |
| `ESTIMATE` | Mathematical projection or analytical estimate | Market size estimations, CAC projections |
| `NEEDS VERIFICATION` | Unproven hypothesis or assumption | Experimental hypotheses, unverified buyer pain points |

---

## 3. Demo Sandbox Isolation

- **Storage Sandboxing**:
  - The demo environment uses a dedicated storage namespace (`ai_cc_demo_state_v6`).
  - Actions taken within Demo Mode (editing tasks, adding leads, testing approval gates) never touch, mutate, or overwrite the real workspace (`ai_cc_state_v6`).
- **Reset Safety**:
  - Resetting demo state purges only demo records, restoring clean default presentation baselines without touching user business data.

---

## 4. Human-in-the-Loop Governance & Gate Invalidation

- **No Autonomous Propagation**:
  - AI agents cannot autonomously trigger downstream agents without explicit human sign-off.
- **Cascading Invalidation**:
  - If a founder rejects an upstream deliverable (e.g., changing the product pricing from $497 to $1,500), all downstream approved stages are invalidated and marked as pending revision.
  - This prevents the execution of stale, contradictory, or dangerous commercial strategies.

---

## 5. Security & External Action Safeguards

1. **Server-Side API Key Isolation**:
   - `GEMINI_API_KEY` is loaded exclusively into memory by `server.ts`.
   - The Vite frontend bundle contains zero API keys, secrets, or administrative tokens.
2. **No Automated External Dispatch**:
   - The platform does not connect to unmonitored external dispatchers (no automated cold emails sent without manual founder review, no live credit card charges against ad platforms).
3. **Micro-Budget Stop-Loss Enforcement**:
   - Ad testing protocols are hardcoded with stop-loss criteria ($10–$15/day cap, automatic pause recommendation if 0 conversions after $30 spend).

---

## 6. Deterministic Mathematical Integrity

All performance indicators are computed through deterministic algorithms with strict division-by-zero guards:
```typescript
const responseRate = outreach > 0 ? (responses / outreach) * 100 : 0;
const conversionRate = conversations > 0 ? (conversions / conversations) * 100 : 0;
const netMargin = revenue > 0 ? ((revenue - expenses) / revenue) * 100 : 0;
const cac = conversions > 0 ? expenses / conversions : 0;
const hourlyYield = hours > 0 ? (revenue - expenses) / hours : 0;
```
No random number generators or non-deterministic mathematical approximations are used in business reporting.

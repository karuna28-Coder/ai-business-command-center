# Ads Agent (Agent #5) — Engineering & Architecture Learning Guide

## 1. Overview & Purpose
The **Ads Agent (Agent #5)** transforms approved upstream strategy (**Research → Product → Leads → Content**) into an evidence-grounded, hypothesis-driven **Paid Acquisition, Experimentation & Deterministic Attribution System**.

Unlike generic ad-copy generators that hallucinate ROI guarantees or fake metrics, the Ads Agent enforces strict separation between:
1. **AI-Generated Creative & Targeting Hypotheses** (hooks, angles, copy variants, platform selection).
2. **Deterministic Financial & Attribution Math** (`CTR`, `CPC`, `CPL`, `CPA`, `Conversion Rate`, `ROAS`, `Budget`, `Spend`, and `Campaign Totals`).
3. **Provenance-Tracked Evidence & Human Approval Gates** (no automated ad spend or unreviewed publishing).

---

## 2. Inputs & Upstream Line-of-Sight
The Ads Agent consumes four verified upstream inputs:
1. **Business Brief (`brief`)**:
   - `whatISell`, `whoItIsFor`, `whereCustomersAre`, `budgetAndTime`, `unfairAdvantage`, `thirtyDayGoal`, `userName`, `userRole`.
2. **Approved Product Strategy (`approvedContext.product`) — `Product → Ads`**:
   - Consumes `recommendedOffer.name`, `vision.valueProposition`, `recommendedOffer.targetPriceRange`, and `handoffs.forLeads`.
3. **Approved Lead Intelligence (`approvedContext.leads`) — `Leads → Ads`**:
   - Consumes `idealCustomerProfile`, `buyerProfile`, `firmographicProfile`, `downstreamHandoffs.forAds` (`audienceDefinition`, `targetingHypotheses`, `creativeAngles`, `qualificationCriteria`), and real CRM lead count.
4. **Approved Content Strategy (`approvedContext.content`) — `Content → Ads`**:
   - Consumes `contentStrategy.contentAngle`, `shortFormContent.threeHooks`, `sevenDayPlan`, and `contentStrategy.desiredAction`.

---

## 3. State Management
State is managed across two layers:
- **Application State (`src/App.tsx` & `src/services/persistence.ts`)**:
  - `outputs.ads` holds the complete `AdsOutput` object.
  - `approvals.ads` tracks approval status (`pending`, `approved`, `rejected`), reviewer feedback, and timestamps.
  - Interactive updates in `src/components/AdsView.tsx` (such as logging real campaign spend, clicks, leads, conversions, or updating experiment outcomes) invoke `onUpdateOutput`, which persists changes immediately via `handleSaveEdits('ads', updated)`.
- **Downstream Handoff (`Ads → Sales`)**:
  - Stored in `outputs.ads.downstreamHandoff.forSales`, providing the Sales Agent with the exact hooks prospects clicked, promised offer/CTA framing, pre-call qualification rules, and discovery questions.

---

## 4. Prompt Engineering & Gemini API Call
In `server.ts` (`POST /api/agent/run` with `agentId === "ads"`):
1. **Approval Gate Check**: The server verifies `approvedContext.content` is present before invoking Gemini. If Content is unapproved, the server returns HTTP `400` (`Approval gate enforced`).
2. **System Instruction**: Instructs Gemini to act as Agent #5 and produce a JSON payload containing all **14 Structured Ads Strategy Sections** plus compatible arrays (`concepts`, `audienceTargeting`, `sevenDayTestingPlan`, `budgetFramework`, `creativeTestingMatrix`, `complianceSafety`).
3. **Anti-Fabrication Directives**: Explicitly forbids guaranteeing revenue/ROAS, inventing campaign impressions/clicks/conversions, or fabricating customer testimonials.
4. **Gemini SDK Execution**: Calls `ai.models.generateContent` with `responseMimeType: "application/json"` and `temperature: 0.4`.

---

## 5. Structured Output Schema (14 Core Sections)
Defined in `src/types.ts` (`AdsOutput`) and enforced by `src/utils/adsEngine.ts`:
1. `campaignObjective`: Measurable paid testing objective bounded by the user's actual test budget.
2. `targetAudience`: `{ primarySegment, buyerPersona, firmographicsOrDemographics, buyingTriggers, exclusions, platforms, provenance }`
3. `painPoints`: Verified buyer pain signals from Research and Leads.
4. `valueProposition`: Grounded offer value proposition from Product Strategy.
5. `creativeAngles`: 3 distinct psychological angles (Pain Callout, Rapid Turnkey Outcome, Low-Friction Diagnostic).
6. `adCopyVariants`: Structured variants with `variantId`, `angleName`, `platform`, `hook`, `primaryText`, `headline`, `cta`, `visualDirection`, `targetSegment`, and `provenance`.
7. `cta`: `{ primaryCta, secondaryCta, frictionLevel, destinationType, provenance }`
8. `platformStrategy`: Funnel role, format, targeting approach, bidding/pacing, budget share %, daily test cap, and kill criteria per platform.
9. `budgetPlan`: Deterministic total test budget, daily cap, currency, concept allocations, prerequisites before scaling, and stop-loss rules.
10. `experimentPlan` (`adsExperiments`): Controlled A/B test definitions.
11. `risks`: Policy, budget, audience, creative, and conversion risks with mitigations.
12. `assumptions`: Explicit `[CHECK]` hypotheses requiring live validation.
13. `evidence`: Traceable claims linked to `BUSINESS BRIEF`, `PRODUCT AGENT`, `LEADS AGENT`, `CONTENT AGENT`, or `REAL CRM`.
14. `nextActions`: Sequenced human execution steps.

---

## 6. Validation & Anti-Fabrication Engine
Implemented in `src/utils/adsEngine.ts`:
- `validateAdsAgentOutput(raw)`:
  - Verifies `raw` is a non-null plain object.
  - Checks all 14 required strategy fields (`missingFields`).
  - Runs `detectFabricatedAdsClaims(raw)` to block prohibited patterns (`"guaranteed 10x ROAS"`, `"100% guaranteed results"`, fake star ratings `★★★★★`, or non-zero campaign impressions/clicks/conversions/revenue lacking `USER PROVIDED` or `REAL CRM DATA` provenance).
- `normalizeAndEnrichAdsOutput(raw, brief, approvedContext, defaultProvenance)`:
  - Normalizes arrays and objects, fills any missing sub-structures deterministically from upstream context, computes initial zero-spend campaign records, and attaches `validationStatus`.

---

## 7. Provenance System
Every Ads output and sub-section carries one of 8 strict `AdsProvenance` tags:
- `USER PROVIDED`: Entered or edited directly by the user (e.g., logged campaign actuals or experiment outcomes).
- `AI GENERATED`: Synthesized by Gemini and validated against schema rules.
- `VERIFIED`: Grounded directly in approved upstream Product, Leads, or Content outputs.
- `NEEDS VERIFICATION`: Unverified assumptions (`[CHECK]`) or unexecuted campaign metrics.
- `ESTIMATE`: Budget allocations and pre-launch target benchmarks.
- `REAL CRM DATA`: Grounded in verified non-demo CRM leads.
- `DEMO DATA`: Pre-loaded Expo / sample demonstration data.
- `DETERMINISTIC FALLBACK`: Synthesized by the resilient server fallback engine when Gemini is unavailable or rate-limited.

---

## 8. Deterministic Calculations
Implemented in `calculateAdsMetrics(input, currencySymbol)` in `src/utils/adsEngine.ts`:
- **Budget**: $\sum \text{budget}$
- **Spend**: $\sum \text{spend}$
- **Remaining Budget**: $\max(0, \text{Budget} - \text{Spend})$
- **CTR (%)**: $\text{Impressions} > 0 \implies \text{round}\left(\frac{\text{Clicks}}{\text{Impressions}} \times 100, 2\right)$, else `0` (`"N/A — INSUFFICIENT DATA"`)
- **CPC**: $\text{Clicks} > 0 \implies \text{round}\left(\frac{\text{Spend}}{\text{Clicks}}, 2\right)$, else `0`
- **CPL**: $\text{Leads} > 0 \implies \text{round}\left(\frac{\text{Spend}}{\text{Leads}}, 2\right)$, else `0`
- **CPA**: $\text{Conversions} > 0 \implies \text{round}\left(\frac{\text{Spend}}{\text{Conversions}}, 2\right)$, else `0`
- **Conversion Rate (%)**: $\text{Clicks} > 0 \implies \text{round}\left(\frac{\text{Conversions}}{\text{Clicks}} \times 100, 2\right)$, else `0`
- **ROAS**: $\text{Spend} > 0 \implies \text{round}\left(\frac{\text{Revenue}}{\text{Spend}}, 2\right)$, else `0`

All divisions are guarded against `0`, `NaN`, and `Infinity`. When no real impressions or spend have been logged, `status` is `'INSUFFICIENT_DATA'` and display strings return `"N/A — INSUFFICIENT DATA"`.

---

## 9. Failure Handling & Deterministic Fallback
`classifyAdsFailure(error)` in `src/utils/adsEngine.ts` classifies errors into 6 canonical modes:
1. `RATE_LIMIT` (HTTP 429 / `RESOURCE_EXHAUSTED` / quota)
2. `TIMEOUT` (`ETIMEDOUT` / `DEADLINE_EXCEEDED` / `AbortError`)
3. `NETWORK_ERROR` (`ECONNREFUSED` / `ENOTFOUND` / `fetch failed`)
4. `INVALID_RESPONSE` (malformed JSON / non-object payload)
5. `VALIDATION_ERROR` (missing required schema fields or fabricated claim detected)
6. `INSUFFICIENT_DATA` (missing brief or upstream context)

When any failure occurs, `server.ts` catches it, attaches `failureMetadata`, and invokes `generateFallbackAgentData("ads", ...)` in `serverFallback.ts`, guaranteeing 100% uptime and preserving existing user state.

---

## 10. Ads Experiment Management
Each `AdsExperimentItem` tracks:
- `experimentId`, `hypothesis`, `variable`, `control`, `variant`, `audience`, `primaryMetric`, `successThreshold`, `failureThreshold`, `status` (`PLANNED | RUNNING | PAUSED | COMPLETED | INSUFFICIENT_DATA`), `result`, `decision` (`PENDING | SCALE | ITERATE | KILL | INSUFFICIENT_DATA`), and `provenance`.
- `evaluateAdsExperiment(experiment, metrics)` deterministically evaluates live impression/click/spend/lead numbers against thresholds to recommend `SCALE`, `ITERATE`, `KILL`, or `INSUFFICIENT_DATA`.

---

## 11. Testing Suite
Located in `tests/workflow_test.ts` (`testAdsAgent15PointSuite`) and executed via `npm test`:
- Verifies all 15 required test scenarios: valid output, invalid output, missing fields, Gemini failure modes, deterministic fallback, provenance tags, deterministic KPI math, zero-division guards, insufficient data handling, experiment lifecycle, approval gate enforcement, `Product → Ads`, `Leads → Ads`, `Content → Ads`, and `Ads → Sales`.

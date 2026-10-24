# Ads Agent (Agent #5) — Technical Interview Questions & Answers

Below are 20 architectural and implementation interview questions and answers grounded directly in the implemented **Ads Agent** (`src/utils/adsEngine.ts`, `src/components/AdsView.tsx`, `server.ts`, `serverFallback.ts`, and `src/types.ts`).

---

### 1. What is the core architectural role of the Ads Agent in the 8-agent pipeline?
**Answer:** The Ads Agent is Agent #5 in the sequential pipeline (`Research → Product → Leads → Content → Ads → Sales → Operations → Quality Auditor`). It translates validated upstream strategy (the winning Product offer, the Leads ICP/triggers, and proven Content hooks) into a structured 14-part paid acquisition and experimentation blueprint, while passing high-intent ad hook context downstream to the Sales Agent.

---

### 2. Why does the Ads Agent enforce an upstream Approval Gate, and how is it implemented?
**Answer:** Paid advertising amplifies existing messaging; running ads before the offer, ICP, and organic hooks are approved wastes capital. In `server.ts` (`if (agentId === "ads" && !approvedContext.content)`) and in `verifyAdsApprovalGate()` (`src/utils/adsEngine.ts`), execution is blocked unless the Content stage (and preceding Product and Leads stages) has `status === 'approved'`. In `AdsView.tsx`, an amber lock banner disables the run button and provides a direct navigation shortcut to the Content Agent.

---

### 3. What are the 14 required sections of the structured Ads Strategy output?
**Answer:** Defined in `AdsOutput` (`src/types.ts`) and validated by `validateAdsAgentOutput()` (`src/utils/adsEngine.ts`), the 14 required sections are:
1. `campaignObjective`
2. `targetAudience`
3. `painPoints`
4. `valueProposition`
5. `creativeAngles`
6. `adCopyVariants`
7. `cta`
8. `platformStrategy`
9. `budgetPlan`
10. `experimentPlan`
11. `risks`
12. `assumptions`
13. `evidence`
14. `nextActions`

---

### 4. How does the system prevent Gemini from fabricating campaign results or guaranteed ROI claims?
**Answer:** Two layers enforce anti-fabrication:
1. **Prompt Guardrails (`server.ts`)**: Explicitly instructs Gemini never to invent impressions, clicks, leads, conversions, revenue, testimonials, or guaranteed ROAS.
2. **Deterministic Validator (`detectFabricatedAdsClaims` in `src/utils/adsEngine.ts`)**: Scans the response for regex patterns of prohibited guarantees (e.g., `"guaranteed 10x ROAS"`, `"100% guaranteed results"`, fake star ratings `★★★★★`) and rejects any payload that populates non-zero `impressions`, `clicks`, `conversions`, or `revenue` without `USER PROVIDED`, `REAL CRM DATA`, or `DEMO DATA` provenance.

---

### 5. Why are CTR, CPC, CPL, CPA, Conversion Rate, and ROAS calculated in TypeScript rather than by the LLM?
**Answer:** LLMs are probabilistic token predictors and can make arithmetic errors or hallucinate benchmark numbers. By computing `ctr`, `cpc`, `cpl`, `cpa`, `conversionRate`, `roas`, `budget`, `spend`, and `remainingBudget` inside `calculateAdsMetrics()` (`src/utils/adsEngine.ts`), every financial and attribution metric is 100% deterministic, reproducible, and immune to hallucination.

---

### 6. How does `calculateAdsMetrics()` handle division by zero when a campaign has 0 impressions, 0 clicks, or 0 spend?
**Answer:** Every ratio checks that its denominator is strictly greater than zero before dividing:
- `ctr`: `totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0`
- `cpc`: `totalClicks > 0 ? Number((totalSpend / totalClicks).toFixed(2)) : 0`
- `cpl`: `totalLeads > 0 ? Number((totalSpend / totalLeads).toFixed(2)) : 0`
- `cpa`: `totalConversions > 0 ? Number((totalSpend / totalConversions).toFixed(2)) : 0`
- `conversionRate`: `totalClicks > 0 ? Number(((totalConversions / totalClicks) * 100).toFixed(2)) : 0`
- `roas`: `totalSpend > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : 0`
This guarantees that `NaN` and `Infinity` can never be produced.

---

### 7. How does the Ads Agent represent metrics when no live campaign data has been recorded yet?
**Answer:** By default, newly generated campaign records initialize `spend`, `impressions`, `clicks`, `leads`, `conversions`, and `revenue` to `0` with provenance `'NEEDS VERIFICATION'`. `calculateAdsMetrics()` sets `hasSufficientData = false`, `status = 'INSUFFICIENT_DATA'`, and formats all display fields (`display.ctr`, `display.cpc`, `display.cpl`, `display.cpa`, `display.conversionRate`, `display.roas`, `display.spend`) as `"N/A — INSUFFICIENT DATA"`.

---

### 8. What are the 8 provenance types supported by the Ads Agent, and how are they assigned?
**Answer:** Defined in `AdsProvenance` (`src/types.ts`):
1. `USER PROVIDED`: Assigned when a user edits campaign actuals or logs experiment results in `AdsView.tsx`.
2. `AI GENERATED`: Assigned when Gemini generates valid creative angles and copy variants.
3. `VERIFIED`: Assigned to fields grounded in approved upstream Product, Leads, or Content outputs.
4. `NEEDS VERIFICATION`: Assigned to `[CHECK]` assumptions and unrecorded campaign metrics.
5. `ESTIMATE`: Assigned to `budgetPlan` allocations and pre-launch target benchmarks.
6. `REAL CRM DATA`: Assigned when evidence is backed by verified non-demo CRM leads.
7. `DEMO DATA`: Assigned to pre-built sample scenarios in `src/sampleData.ts`.
8. `DETERMINISTIC FALLBACK`: Assigned when `serverFallback.ts` synthesizes the strategy.

---

### 9. How does the `Product → Ads` handoff work in the implementation?
**Answer:** `buildAdsCrossAgentHandoffs()` (`src/utils/adsEngine.ts`) extracts `recommendedOffer.name`, `vision.valueProposition`, `recommendedOffer.targetPriceRange`, and `whyItWins` from `approvedContext.product` and populates `upstreamLineOfSight.fromProduct` as well as the Ads Strategy's `valueProposition` and `EVID-ADS-01` evidence item.

---

### 10. How does the `Leads → Ads` handoff work in the implementation?
**Answer:** `buildAdsCrossAgentHandoffs()` reads `approvedContext.leads.idealCustomerProfile`, `buyerProfile`, `downstreamHandoffs.forAds` (`audienceDefinition`, `targetingHypotheses`, `qualificationCriteria`), and counts non-demo leads in `sampleLeadsList`. This populates `upstreamLineOfSight.fromLeads`, `targetAudience`, and `painPoints`.

---

### 11. How does the `Content → Ads` handoff work in the implementation?
**Answer:** `buildAdsCrossAgentHandoffs()` extracts `contentStrategy.contentAngle`, `shortFormContent.threeHooks` (or top hooks from `sevenDayPlan`), and `contentStrategy.desiredAction` from `approvedContext.content`. Paid ad hooks and creative angles directly build on these approved organic hooks.

---

### 12. How does the `Ads → Sales` downstream handoff work?
**Answer:** `buildAdsCrossAgentHandoffs()` constructs `downstreamHandoff.forSales`, which packages:
- `winningAnglesToReference`
- `adHooksProspectsSaw`
- `promisedOfferAndCta`
- `qualificationCriteriaBeforeCall`
- `expectedObjectionsFromAdTraffic`
- `recommendedDiscoveryQuestions`
This ensures that when an ad-sourced prospect books a discovery call, the Sales Agent knows the exact hook and promise that brought them in.

---

### 13. How are Ads Experiments structured and evaluated?
**Answer:** Each `AdsExperimentItem` includes `experimentId`, `hypothesis`, `variable`, `control`, `variant`, `audience`, `primaryMetric`, `successThreshold`, `failureThreshold`, `status`, `result`, `decision`, and `provenance`. The deterministic helper `evaluateAdsExperiment()` compares actual impressions, clicks, spend, and leads against minimum sample sizes (`< 200` impressions and `< $20` spend returns `INSUFFICIENT_DATA`) and target CTR/CPL thresholds to return `SCALE`, `ITERATE`, or `KILL`.

---

### 14. What happens if Gemini returns malformed JSON or an incomplete object missing required fields?
**Answer:** In `server.ts`, the response is parsed inside a `try/catch` block, enriched via `normalizeAndEnrichAdsOutput()`, and checked with `validateAdsAgentOutput()`. If JSON parsing fails or validation fails, `classifyAdsFailure()` categorizes the error (`INVALID_RESPONSE` or `VALIDATION_ERROR`), attaches `failureMetadata`, and seamlessly falls back to `generateFallbackAgentData("ads", ...)` so the client receives a valid, complete strategy.

---

### 15. How are the 6 failure modes classified by `classifyAdsFailure()`?
**Answer:** `classifyAdsFailure(error)` inspects the error message and maps it deterministically to one of:
- `RATE_LIMIT`: Matches `429`, `resource_exhausted`, `quota`, `rate limit`.
- `TIMEOUT`: Matches `timeout`, `etimedout`, `deadline_exceeded`, `aborterror`, `504`.
- `NETWORK_ERROR`: Matches `network`, `econnrefused`, `enotfound`, `econnreset`, `fetch failed`.
- `INSUFFICIENT_DATA`: Matches `insufficient data`, `missing required brief`, `missing upstream`.
- `VALIDATION_ERROR`: Matches `validation`, `missing required ads`, `fabricated`.
- `INVALID_RESPONSE`: Default classification for malformed syntax or non-object payloads.

---

### 16. How does `parseBudgetFromBrief()` determine the test budget and currency?
**Answer:** `parseBudgetFromBrief()` in `src/utils/adsEngine.ts` inspects `brief.budgetAndTime`. It detects currency (`₹` / `INR` vs `$`), extracts numeric budget figures via regex, caps the initial 7-day scientific test budget to a lean risk-controlled ceiling (max `$350` or `₹3,500`), and divides by 7 to compute the daily spend cap.

---

### 17. How does the UI allow founders to log real campaign performance without fabricating data?
**Answer:** In `AdsView.tsx` (under the **Budget, 7-Day Plan & KPIs** tab), the **Deterministic Campaign KPI & ROAS Calculator** renders an editable table for each campaign (`budget`, `spend`, `impressions`, `clicks`, `leads`, `conversions`, `revenue`). When the user inputs real numbers, `handleUpdateCampaignMetric()` updates the record's provenance to `'USER PROVIDED'`, recalculates all KPIs deterministically via `calculateAdsMetrics()`, and persists the updated state.

---

### 18. What checks must pass in `verifyAdsApprovalGate()` before the Ads stage is marked ready for approval?
**Answer:** Seven boolean checks in `approvalChecklist` must be `true`:
1. `upstreamContentApproved`
2. `structuredStrategyComplete` (0 missing fields out of 14)
3. `provenanceTagged`
4. `experimentsDefined` (`experimentPlan.length > 0`)
5. `deterministicMetricsGuarded` (no unverified/fabricated live metrics)
6. `noFabricatedResults` (`fabricatedClaimsDetected.length === 0`)
7. `salesHandoffReady` (`downstreamHandoff.forSales` populated)

---

### 19. How is backward compatibility preserved with existing components and legacy data?
**Answer:** `AdsOutput` retains all legacy fields (`concepts`, `campaigns`, `killMetrics`, `audienceTargeting`, `sevenDayTestingPlan`, `budgetFramework`, `creativeTestingMatrix`, `complianceSafety`, `policySensitivityCheck`, `summaryReport`), and `normalizeAndEnrichAdsOutput()` maps between legacy concepts/angles and the new 14-section structure automatically.

---

### 20. How is the Ads Agent tested in automated CI (`npm test`)?
**Answer:** `tests/workflow_test.ts` runs `tsc --noEmit && tsx tests/workflow_test.ts`, which executes `testAdsAgent15PointSuite()`. It deterministically tests all 15 requirements: valid output, invalid output (including fabricated claims), missing fields, all 6 Gemini failure modes, deterministic fallback, all 8 provenance types, multi-campaign KPI math, zero-division safety, insufficient data labeling, experiment threshold decisions, approval gate blocking/unlocking, `Product → Ads`, `Leads → Ads`, `Content → Ads`, `Ads → Sales`, and full 8-agent pipeline regression.

# Production-Grade Structured LLM Outputs & Runtime Schema Validation Guide (Stage 2.3)

## 1. Why LLM Output Must Be Validated at Runtime

Large Language Models (even when prompted with `responseMimeType: "application/json"` and detailed system instructions) are probabilistic token generators. At runtime, an LLM can still produce:
- **Syntactically truncated or fenced JSON** (e.g., markdown code blocks or cut-off strings)
- **Valid JSON with wrong root types** (e.g., `null`, `[]`, or a primitive string instead of a JSON object)
- **Missing required fields** (e.g., omitting `recommendedOffer` in Product or `sevenDayPlan` in Content)
- **Type drift** (e.g., returning `"94"` as a string instead of `94` as a number for `feasibilityScore`, or a string instead of `string[]` for `customerProblems`)
- **Invalid enum values** (e.g., inventing `"SUPER_READY"` instead of `"READY" | "NEEDS RESEARCH" | "INSUFFICIENT CONTEXT" | "NOT READY"` in Sales)
- **Malformed array items** (e.g., a CRM lead missing `sourceLink` or an operations task with negative `estimatedMinutes`)

Without runtime schema validation, malformed fields enter application state and cause downstream prompt corruption, NaN metric calculations, or React UI crashes during `.map()` rendering.

---

## 2. TypeScript Types vs. Runtime Schemas

| Dimension | TypeScript Interfaces (`/src/types.ts`) | Runtime Zod Schemas (`/src/utils/agentSchemas.ts`) |
| :--- | :--- | :--- |
| **When it runs** | Compile time (`tsc --noEmit`) | Runtime (on every Gemini API response and orchestrator step) |
| **Exists in JS bundle?** | Erased completely during compilation | Preserved as executable validation objects |
| **Catches unsafe casts (`as ProductOutput`)?** | No — `JSON.parse(text) as ProductOutput` bypasses compiler checks | Yes — `schema.safeParse()` inspects every field, type, array item, and enum |
| **Role in Architecture** | Static IDE autocomplete & compile-time contracts across components | Gatekeeper at the untrusted LLM boundary before data enters `AgentWorkflowState` |

In our architecture:
```text
TypeScript Interfaces (/src/types.ts)
              +
Runtime Zod Schemas (/src/utils/agentSchemas.ts)
              ↓
Validated Agent Output (safe to enter AgentOrchestrator state)
```

---

## 3. Why Zod Was Chosen as the Single Runtime Schema System

We use **Zod** (`zod`) as the single runtime validation library across server, client orchestrator, and test suites:
- Zero external runtime dependencies and first-class TypeScript type inference (`z.infer<typeof Schema>`).
- Non-throwing `.safeParse()` API that returns structured issue trees with exact field paths (`issue.path`), expected types, and received values.
- Composable sub-schemas (`CompetitorDataSchema`, `RecommendedOfferSchema`, `LeadSheetItemSchema`, `OperationsTaskItemSchema`) that mirror our domain interfaces in `/src/types.ts`.

---

## 4. The 8 Agent Response Schemas (`/src/utils/agentSchemas.ts`)

1. **`ResearchAgentResponse`** (aligns with `ResearchOutput`)
   - Validates `competitors` (`min(1)` array of `CompetitorDataSchema` requiring non-empty `name`, `strengths`, `weaknesses`), `customerProblems` (`min(1)` non-empty strings), `marketGap` (non-empty string), plus optional `trends`, `demandSignals`, `marketVerdict`, `biggestRisk`, `sourcesAndEvidence`, `summaryReport`.
2. **`ProductAgentResponse`** (aligns with `ProductOutput`)
   - Validates `ideas` (`min(1)` array of `ProductIdeaSchema` with bounded 0–10 score dimensions), `recommendedOffer` (`RecommendedOfferSchema` requiring `name`, `offerPositioning`, `targetPriceRange`, `threeConfirmationsBeforeSelling`), and optional `vision`, `tiers` (`MVP/Pilot | Core | Growth/Scale`), `validationSpec`, `feasibility`, `handoffs`, `risks`, `roadmap`, `metricsFramework`, `explainability`.
3. **`LeadsAgentResponse`** (aligns with `LeadsOutput`)
   - Validates `idealCustomerProfile` (`industry`, `companySize`, `buyerPersona`, `painPoints`), `leadSheet` (`min(1)` array of `LeadSheetItemSchema` enforcing valid `verificationStatus` enums, non-empty `source`, and bounded 0–10 scoring dimensions), optional `sampleLeadsList` (preventing malformed leads from entering CRM state), `qualityAudit`, `prospectingWorkflow`, `leadExperiments`, and `downstreamHandoffs`.
4. **`ContentAgentResponse`** (aligns with `ContentOutput`)
   - Validates `sevenDayPlan` (`min(1)` array of `ContentDayPlanSchema` requiring valid `day`, `platform`, `contentType`, `topic`, `hook`, `cta`), plus optional `contentStrategy`, `shortFormContent`, `longFormContent`, `emailContent`.
5. **`AdsAgentResponse`** (aligns with `AdsOutput`)
   - Validates the 14-section Ads Strategy structure (`campaignObjective`, `targetAudience`, `painPoints`, `valueProposition`, `creativeAngles`, `adCopyVariants`, `cta`, `platformStrategy`, `budgetPlan`, `experimentPlan`, `risks`, `assumptions`, `evidence`, `nextActions`), `AdsProvenanceSchema` enums, non-negative `campaignMetricsRecords`, and enforces via `.refine()` that at least one `adCopyVariant` or `concept` is present.
6. **`SalesAgentResponse`** (aligns with `SalesOutput`)
   - Validates the 15-section Sales Intelligence structure, strict `SalesDealStageSchema` (`NEW | QUALIFIED | DISCOVERY | PROPOSAL | NEGOTIATION | WON | LOST`), `SalesReadinessStateSchema` (`READY | NEEDS RESEARCH | INSUFFICIENT CONTEXT | NOT READY`), `SalesFollowUpStateSchema`, `SalesProvenanceSchema`, structured `objectionResponses`, and 7 outreach scripts.
7. **`OperationsAgentResponse`** (aligns with `OperationsOutput`)
   - Validates the 14-section Operations Execution structure, `OperationsTaskItemSchema` (strict `OperationsTaskStateSchema` and `OperationsPriorityLevelSchema`, non-negative `estimatedMinutes`), `blockers`, `dependencies`, `deadlines`, `statusBoard`, `finalBusinessPlan`, and `OperationsProvenanceSchema`.
8. **`AuditorAgentResponse`** (aligns with `AuditorOutput`)
   - Validates `feasibilityScore` (`number` bounded `0..100`), `contradictions` (`string[]`), `unsubstantiatedClaims` (`string[]`), `recommendations` (`min(1)` non-empty strings), and optional `hasContradictions`, `workloadAssessment`, `summaryReport`.

---

## 5. Central Schema Registry (`AGENT_RESPONSE_SCHEMAS`)

Defined in `/src/utils/agentSchemas.ts`:

```ts
export const AGENT_RESPONSE_SCHEMAS: Record<AgentId, z.ZodTypeAny> = {
  research: ResearchAgentResponse,
  product: ProductAgentResponse,
  leads: LeadsAgentResponse,
  content: ContentAgentResponse,
  ads: AdsAgentResponse,
  sales: SalesAgentResponse,
  operations: OperationsAgentResponse,
  auditor: AuditorAgentResponse,
};
```

Both `/server.ts` and `/src/utils/agentOrchestrator.ts` look up schemas by `agentId` in O(1) via `validateAgentResponse(agentId, rawOutput)` without switch statements.

---

## 6. The 5-Layer Validation & Enrichment Pipeline

Every agent execution passes through 5 explicit layers before entering `approvedContext`:

```text
Raw Gemini Output
       │
       ▼
[LAYER 1: Safe JSON Extraction & Parsing]
  extractAndParseAgentJson(agentId, rawOutput)
  - Strips markdown fences, isolates JSON object braces, runs JSON.parse inside try/catch
       │
       ▼
[LAYER 2: Runtime Zod Structural Validation]
  validateAgentResponse(agentId, parsedJson)
  - Looks up AGENT_RESPONSE_SCHEMAS[agentId]
  - Verifies non-null object root, required fields, array item shapes, enums, numeric bounds
       │
       ▼
[LAYER 3: Deterministic Business & Anti-Hallucination Validation]
  - Ads: validateAdsAgentOutput() checks 14 sections & fabricated campaign claims
  - Sales: validateSalesAgentOutput() checks fabricated customer meetings/emails/revenue
  - Operations: validateOperationsAgentOutput() checks fabricated completed tasks & fake staff
       │
       ▼
[LAYER 4: Deterministic Enrichment & Metric Calculation]
  - node.enrich() / normalizeAndEnrich*Output()
  - Computes CTR, CPC, CPL, CPA, ROAS, Conversion Rate, Pipeline Value, Readiness, Blockers
       │
       ▼
[LAYER 5: Human Approval Gate]
  - Stored in state.outputs[agentId] with status = WAITING_FOR_APPROVAL
  - Only promoted into state.approvedContext[agentId] after explicit human approval
```

---

## 7. Normalized Validation Error Structure (`AgentSchemaValidationError`)

When Layer 1 or Layer 2 fails, `validateAgentResponse()` never throws an unhandled exception. Instead, it returns structured `AgentSchemaValidationError` objects and `AgentSchemaValidationMetadata`:

```json
{
  "isValid": false,
  "status": "VALIDATION_ERROR",
  "agentId": "product",
  "errors": [
    {
      "agentId": "product",
      "errorType": "SCHEMA_VALIDATION_ERROR",
      "field": "recommendedOffer.name",
      "message": "Required",
      "expected": "string",
      "received": "undefined"
    }
  ],
  "metadata": {
    "validationStatus": "FAILED",
    "errorCount": 1,
    "agent": "product",
    "failureMode": "VALIDATION_ERROR",
    "timestamp": "2026-09-26T09:58:00.000Z"
  }
}
```

---

## 8. Fallback Behavior on Schema Failure

When `validateAgentResponse()` returns `isValid: false`:
1. The failure is classified as `failureMode: 'VALIDATION_ERROR'`.
2. `validationMetadata` (`validationStatus: 'FAILED'`, `errorCount`, `agent`, `failureMode: 'VALIDATION_ERROR'`, `timestamp`) is recorded on the `WorkflowExecutionHistoryEntry` in `state.executionHistory`.
3. The existing deterministic fallback engine (`generateFallbackAgentData()`) is invoked.
4. The fallback output is enriched, stamped with `provenance: 'DETERMINISTIC FALLBACK'`, and recorded with `status: 'COMPLETED_WITH_FALLBACK'`.
5. No second fallback mechanism is created, and invalid LLM data never enters `state.outputs` or `state.approvedContext`.

---

## 9. Example Malformed vs. Valid Response (`leads`)

### Malformed Response (Rejected at Layer 2)
```json
{
  "idealCustomerProfile": {
    "industry": "D2C Apparel",
    "companySize": "10-50 employees",
    "buyerPersona": "Founder",
    "painPoints": []
  },
  "leadSheet": [
    {
      "company": "Acme Apparel",
      "websiteOrProfile": "",
      "industry": "Apparel",
      "location": "NY",
      "relevantRoleOrPersona": "CEO",
      "whyThisLeadFits": "High ticket volume",
      "source": "",
      "verificationStatus": "TOTALLY_VERIFIED_BY_AI"
    }
  ]
}
```
**Why it is rejected**:
- `idealCustomerProfile.painPoints`: fails `.min(1)` array requirement.
- `leadSheet.0.websiteOrProfile`: fails `NonEmptyString`.
- `leadSheet.0.source`: fails `NonEmptyString`.
- `leadSheet.0.verificationStatus`: fails enum check (`'Verified' | 'Needs Verification' | 'Target Profile' | ...`).

### Valid Response (Accepted at Layer 2)
```json
{
  "idealCustomerProfile": {
    "industry": "D2C Apparel Brands",
    "companySize": "5-25 employees",
    "buyerPersona": "Founder & CEO",
    "painPoints": ["36-hour support ticket backlog during product drops"]
  },
  "leadSheet": [
    {
      "company": "Veloce Apparel",
      "websiteOrProfile": "https://linkedin.com/in/elena-rostova",
      "industry": "D2C Apparel",
      "location": "New York, NY",
      "relevantRoleOrPersona": "Founder & CEO",
      "whyThisLeadFits": "Experiencing seasonal support ticket surge on Shopify Plus",
      "source": "LinkedIn Sales Navigator",
      "verificationStatus": "Target Profile",
      "scoring": {
        "icpFit": 5,
        "painPointFit": 5,
        "buyingSignal": 4,
        "budgetPotential": 4,
        "accessibility": 4,
        "totalScore": 22
      }
    }
  ]
}
```

---

## 10. How This Architecture Scales to 50+ Agents

1. **Declarative Schema Registration**: Adding a new agent requires defining its Zod schema in `agentSchemas.ts` and registering its key in `AGENT_RESPONSE_SCHEMAS`.
2. **Composable Domain Sub-Schemas**: Shared primitives (`NonEmptyString`, provenance enums, risk/assumption/evidence item schemas) are reused across agents.
3. **Zero Orchestrator Boilerplate**: `validateAgentResponse(agentId, rawOutput)` automatically validates any registered agent ID and populates `WorkflowExecutionHistoryEntry.validationMetadata`.

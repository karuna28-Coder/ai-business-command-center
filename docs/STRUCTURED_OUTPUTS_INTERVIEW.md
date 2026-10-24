# Structured LLM Outputs & Schema Validation — 22-Question Interview Guide (Stage 2.3)

## 1. Why do you use runtime schema validation in an LLM application when you already have TypeScript?
**Answer**: TypeScript types only exist at compile time and are completely erased when transpiled to JavaScript. An external LLM API call happens at runtime over the network. Without runtime validation (Zod in `/src/utils/agentSchemas.ts`), casting `JSON.parse(response.text) as ProductOutput` blindly trusts that the LLM obeyed every field name, type, array structure, and enum constraint. Runtime validation inspects the actual parsed JSON payload before it can enter `AgentWorkflowState`.

## 2. What is the difference between TypeScript interfaces and Zod schemas in this codebase?
**Answer**: TypeScript interfaces in `/src/types.ts` (`ResearchOutput`, `ProductOutput`, `LeadsOutput`, `ContentOutput`, `AdsOutput`, `SalesOutput`, `OperationsOutput`, `AuditorOutput`) provide static compile-time contracts across React components, persistence services, and deterministic engines. The Zod schemas in `/src/utils/agentSchemas.ts` (`ResearchAgentResponse` through `AuditorAgentResponse`) enforce those contracts at runtime when raw Gemini responses arrive in `/server.ts` and `/src/utils/agentOrchestrator.ts`.

## 3. Why is `JSON.parse()` insufficient for validating structured LLM outputs?
**Answer**: `JSON.parse()` only checks whether a string is syntactically valid JSON according to RFC 8259. For example, `JSON.parse("null")`, `JSON.parse("[]")`, `JSON.parse("{\"feasibilityScore\": \"ninety\"}")`, and `JSON.parse("{}")` all succeed without throwing a `SyntaxError`, yet every one of them violates the structural contract expected by downstream agents and React views.

## 4. What happens in your system when Gemini returns malformed JSON syntax (e.g., truncated JSON or markdown prose)?
**Answer**: `extractAndParseAgentJson()` in `/src/utils/agentSchemas.ts` strips markdown code fences, extracts the outermost `{ ... }` block, and runs `JSON.parse()` inside a `try/catch`. If parsing fails, it returns a normalized `AgentSchemaValidationError` with `errorType: 'JSON_PARSE_ERROR'` (never throwing an unhandled crash). The orchestrator/server classifies this as `VALIDATION_ERROR`, logs `validationMetadata` with `validationStatus: 'FAILED'`, and invokes `generateFallbackAgentData()` so the workflow recovers cleanly with `COMPLETED_WITH_FALLBACK`.

## 5. What happens when Gemini returns syntactically valid JSON that is structurally incorrect?
**Answer**: `validateAgentResponse(agentId, rawOutput)` passes the parsed object to `AGENT_RESPONSE_SCHEMAS[agentId].safeParse(candidate)`. Zod identifies every structural violation—missing required fields, wrong primitive types, empty strings where `NonEmptyString` is required, invalid enum literals, or malformed nested array objects—and `formatZodErrors()` converts each `ZodIssue` into a normalized `AgentSchemaValidationError` containing `{ agentId, errorType: 'SCHEMA_VALIDATION_ERROR', field, message, expected, received }`.

## 6. Why shouldn't LLM output be blindly cast with `as SomeType`?
**Answer**: Using `JSON.parse(text) as LeadsOutput` silences TypeScript's type checker while offering zero runtime protection. If the LLM returns `leadSheet: "None"` instead of an array, any downstream code calling `output.leadSheet.map(...)` will throw `TypeError: output.leadSheet.map is not a function` at runtime, potentially crashing the React component tree or corrupting persisted localStorage state.

## 7. Walk through the 5-layer validation pipeline implemented in Stage 2.3.
**Answer**:
1. **Layer 1 — Safe JSON Extraction & Parsing**: `extractAndParseAgentJson()` strips markdown fences and parses JSON safely.
2. **Layer 2 — Runtime Zod Structural Validation**: `validateAgentResponse()` validates the object against `AGENT_RESPONSE_SCHEMAS[agentId]`.
3. **Layer 3 — Business & Anti-Hallucination Validation**: Deterministic domain validators (`validateAdsAgentOutput`, `validateSalesAgentOutput`, `validateOperationsAgentOutput`) check for fabricated metrics, fake customer conversations, or fake employees.
4. **Layer 4 — Deterministic Enrichment**: `node.enrich()` / `normalizeAndEnrich*Output()` computes deterministic KPIs (CTR, CPC, CPL, CPA, ROAS, pipeline value, task blockers, readiness states).
5. **Layer 5 — Human Approval Gate**: The validated output is stored in `state.outputs[agentId]` with workflow status `WAITING_FOR_APPROVAL` and is excluded from `state.approvedContext` until explicitly approved by the user.

## 8. Why did you separate Zod schema validation (Layer 2) from business validation (Layer 3) and deterministic calculations (Layer 4)?
**Answer**: Separation of concerns keeps schemas fast, declarative, and focused on data shape/types, while keeping domain rules and math in pure testable TypeScript functions (`adsEngine.ts`, `salesEngine.ts`, `operationsEngine.ts`). Putting division-by-zero guards, ROAS formulas, or cross-agent Brief comparison regexes inside Zod schemas would make schemas brittle, stateful, and hard to unit-test independently.

## 9. How does the central schema registry (`AGENT_RESPONSE_SCHEMAS`) work?
**Answer**: `AGENT_RESPONSE_SCHEMAS` in `/src/utils/agentSchemas.ts` is a typed dictionary mapping each `AgentId` (`research`, `product`, `leads`, `content`, `ads`, `sales`, `operations`, `auditor`) to its corresponding Zod schema (`ResearchAgentResponse` through `AuditorAgentResponse`). `validateAgentResponse(agentId, rawOutput)` validates that `agentId` exists via `isKnownAgentId(agentId)` and retrieves the schema in O(1) without sprawling `switch` statements.

## 10. How do you handle an unknown or invalid `agentId` passed to `validateAgentResponse()`?
**Answer**: `isKnownAgentId(agentId)` checks `Object.prototype.hasOwnProperty.call(AGENT_RESPONSE_SCHEMAS, agentId)`. If false, `validateAgentResponse()` immediately returns `isValid: false`, `status: 'VALIDATION_ERROR'`, and a structured error with `errorType: 'UNKNOWN_AGENT_ERROR'`, listing the 8 valid agent IDs in `expected` and the invalid value in `received`.

## 11. How does your `LeadsAgentResponse` schema prevent malformed leads from polluting the CRM state?
**Answer**: `LeadsAgentResponse` validates both `leadSheet` (via `LeadSheetItemSchema`) and optional `sampleLeadsList` (via `SampleLeadItemSchema`). Every lead sheet entry must have non-empty `company`, `websiteOrProfile`, `industry`, `location`, `relevantRoleOrPersona`, `whyThisLeadFits`, `source`, a strict `verificationStatus` enum (`'Verified' | 'Needs Verification' | 'Target Profile' | ...`), and bounded `0..10` scoring dimensions. Malformed lead objects are rejected before `extractLeadsIntoCrm()` is ever called.

## 12. How do you decide between `.strict()`, `.passthrough()`, and standard object validation in Zod?
**Answer**: Blindly using `.strict()` everywhere would reject legitimate backward-compatible alias fields (such as `title` alongside `name` on `recommendedOffer`), whereas blindly using `.passthrough()` on weak schemas would allow empty objects through. We enforce strict non-empty constraints (`NonEmptyString`), minimum array lengths (`.min(1)`), numeric bounds, and strict `z.enum(...)` values on all core domain fields, while preserving known backward-compatible fields so neither UI components nor legacy exports break.

## 13. How does fallback work when Zod schema validation fails?
**Answer**: Neither `/server.ts` nor `AgentOrchestrator.executeAgent()` creates a duplicate fallback system. When `validateAgentResponse()` returns `isValid: false`, it throws a structured validation error inside the execution `try` block, which is caught by the orchestrator/server recovery handler, classified as `failureMode: 'VALIDATION_ERROR'`, and routed directly to `generateFallbackAgentData()`. The fallback output is then enriched and tagged with `provenance: 'DETERMINISTIC FALLBACK'` and `status: 'COMPLETED_WITH_FALLBACK'`.

## 14. How do you verify that deterministic fallback outputs themselves never violate the Zod schemas?
**Answer**: Test #20 in `testStructuredOutputs25PointSuite()` (`/tests/workflow_test.ts`) iterates over all 8 agents in `STAGE_ORDER`, generates each agent's fallback payload via `generateFallbackAgentData()`, and asserts `validateAgentResponse(stageId, fallbackPayload).isValid === true`.

## 15. What validation metadata is recorded in `executionHistory`?
**Answer**: Every `WorkflowExecutionHistoryEntry` in `state.executionHistory` includes an optional `validationMetadata: AgentSchemaValidationMetadata` object containing:
- `validationStatus`: `'PASSED' | 'FAILED'`
- `errorCount`: number of schema/validation errors
- `agent`: the `AgentId`
- `failureMode`: `'VALIDATION_ERROR'` (when failed)
- `timestamp`: ISO-8601 timestamp
- `errors`: array of normalized `AgentSchemaValidationError` items (without storing huge raw LLM text payloads or secrets).

## 16. How does `AdsAgentResponse` work alongside `adsEngine.ts`?
**Answer**: `AdsAgentResponse` validates structural types, `AdsProvenanceSchema` enums, non-negative numbers on `budgetPlan` and `campaignMetricsRecords`, and `.refine()` checks that at least one `adCopyVariant` or `concept` exists. Once structural validation passes, `adsEngine.ts` (`normalizeAndEnrichAdsOutput` and `validateAdsAgentOutput`) performs deterministic CTR/CPC/CPL/CPA/ROAS math and scans for prohibited fabricated performance claims.

## 17. How does `SalesAgentResponse` work alongside `salesEngine.ts`?
**Answer**: `SalesAgentResponse` enforces valid `SalesDealStageSchema`, `SalesReadinessStateSchema`, `SalesFollowUpStateSchema`, and `SalesObjectionItemSchema` structures. Then `salesEngine.ts` (`validateSalesAgentOutput` and `normalizeAndEnrichSalesOutput`) checks that the LLM did not hallucinate prior calls, meetings, emails, or deal values that do not exist on the real `LeadItem`.

## 18. How does `OperationsAgentResponse` work alongside `operationsEngine.ts`?
**Answer**: `OperationsAgentResponse` validates task arrays (`OperationsTaskItemSchema`), `OperationsTaskStateSchema`, `OperationsPriorityLevelSchema`, non-negative `estimatedMinutes`, `blockers`, and `finalBusinessPlan`. Then `operationsEngine.ts` verifies that no tasks were fabricated as `COMPLETED`, no fictional employees were invented, and all 5 upstream approvals (`Product`, `Leads`, `Content`, `Ads`, `Sales`) are enforced.

## 19. How does `AuditorAgentResponse` protect the final audit stage?
**Answer**: `AuditorAgentResponse` enforces that `feasibilityScore` is a number between `0` and `100`, `contradictions` and `unsubstantiatedClaims` are string arrays, and `recommendations` is a non-empty array of non-empty strings. If Gemini returns a string score like `"94%"` or an out-of-range score like `150`, it is rejected at Layer 2.

## 20. How does this prevent invalid LLM outputs from ever entering `approvedContext`?
**Answer**: First, invalid LLM outputs are rejected at Layer 2 before they can even enter `state.outputs[agentId]` (triggering deterministic fallback instead). Second, even after a stage completes (whether via valid AI output or deterministic fallback), its approval status is set to `'pending'` (`WAITING_FOR_APPROVAL`), and `buildVerifiedApprovedContext()` excludes any stage whose approval status is not `'approved'`.

## 21. How would this schema architecture scale to 50 agents?
**Answer**: Because `validateAgentResponse()` is driven by the declarative `AGENT_RESPONSE_SCHEMAS` registry and shared sub-schemas (`NonEmptyString`, provenance enums, evidence/assumption/risk item schemas), adding 42 more agents requires only adding their Zod schemas to the registry—zero changes are needed in the validation runner, error normalizer, or orchestrator execution loop.

## 22. How would you migrate or pair this with provider-native structured outputs (`responseSchema` in `@google/genai`) later?
**Answer**: Even when passing `responseSchema` in the Gemini request config to constrain token sampling on the server, you still need client/server runtime validation (`validateAgentResponse`) because network proxies, model timeouts, quota errors, or schema complexity limits in provider APIs can still yield partial or fallback responses. Moreover, Zod schemas can be converted directly to JSON Schema for `responseSchema` while remaining the single source of truth for runtime validation.

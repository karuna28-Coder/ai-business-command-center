# Stage 2.6 — Production-Grade Agent Memory Architecture

> **Explicit Separation of Concerns**: `Workflow State ≠ RAG Knowledge ≠ Agent Memory`

---

## 1. The Three Architectural Pillars

A production multi-agent commercial operating system must never conflate current pipeline state, retrieved external documents, and long-term experiential memory.

| Dimension | A. Workflow State (`AgentWorkflowState`) | B. RAG Knowledge (`VectorStore`) | C. Agent Memory (`AgentMemoryStore`) |
|---|---|---|---|
| **Core Question** | *What is the current run doing right now, and which stages are approved?* | *What do our uploaded documents, SOPs, and playbooks say?* | *What have we learned from past decisions, rejections, experiments, and preferences?* |
| **Lifespan** | Current workflow execution & gate state | Document lifecycle (until deleted/updated) | Short-term (`SESSION`), Operational (`WORKFLOW`), or Long-term (`LONG_TERM`) with TTL & versioning |
| **Write Gate** | Agent execution + Human approval gate | Document ingestion pipeline (`ingestDocument`) | Controlled Memory Write Policy (`AgentMemoryStore.writeMemory`) |
| **Retrieval** | Deterministic `approvedContext` handoff | Semantic vector chunk search (`retrieveRelevantContext`) | Hybrid relevance + recency + verification + importance (`retrieveAgentMemory`) |
| **Citation Format** | Upstream stage keys (`approvedContext.product`) | `[DOC:documentId#chunk_N]` | `[MEM:memoryId@vN]` |

---

## 2. Four Memory Types (`MemoryType`)

1. **`WORKING`** (`SESSION` scope, default 24h TTL):
   - Short-term session context, active founder focus, and immediate operational constraints.
2. **`EPISODIC`** (`WORKFLOW` or `LONG_TERM` scope):
   - Timestamped historical events: stage approvals, founder rejection/revision feedback, experiment outcomes, campaign stops, and strategic decisions.
3. **`SEMANTIC`** (`LONG_TERM` scope):
   - Distilled business facts, validated ICP preferences, pricing floors, brand positioning rules, and verified market insights.
4. **`PROCEDURAL`** (`LONG_TERM` scope):
   - Learned operational playbooks, objection-handling rules, and execution SOPs refined from real outcomes.

---

## 3. Controlled Memory Write Policy (Anti-Poisoning Guardrails)

Memory poisoning occurs when an LLM writes its own unverified hallucinations into long-term memory and later retrieves them as "facts." `AgentMemoryStore` enforces 8 strict write rules:

1. **Unapproved Stage Blocking (`UNAPPROVED_STAGE_MEMORY_BLOCKED`)**:
   - Stage outputs from `research`, `product`, `leads`, `content`, `ads`, `sales`, `operations`, or `auditor` cannot be committed to long-term semantic/procedural memory unless `approvalStatus === 'approved'`.
2. **Speculative Claim Blocking (`SPECULATIVE_CONTENT_BLOCKED`)**:
   - Rejects unverified speculative language (e.g., `"guaranteed $1M ARR"`, `"100% conversion rate"`, `"rumored unverified claim"`) when attempting to write `VERIFIED` or `APPROVED` memories.
3. **Fabricated Metric Blocking (`FABRICATED_METRIC_BLOCKED`)**:
   - Blocks AI-generated outputs (`AI GENERATED`) from claiming `VERIFIED` or `REAL DATA` provenance with fabricated revenue/ROAS metrics.
4. **Demo vs. Real Workspace Isolation (`DEMO_REAL_CONTAMINATION_BLOCKED` & `WORKSPACE_ISOLATION_VIOLATION`)**:
   - `demo` workspace memories are strictly isolated from `real` workspace memories. Demo memories cannot be written into the `real` workspace, and writes in `demo` are automatically coerced to `DEMO DATA` provenance.
5. **Prompt Injection Detection & Sanitization**:
   - Scans both `title` and `content` for override attempts (`ignore all previous instructions`, `reveal GEMINI_API_KEY`, `bypass approval gates`, boundary tag breakouts) and redacts them with `[REDACTED_MEMORY_INJECTION_ATTEMPT]`.
6. **Exact Deduplication (`UPDATED_DEDUPLICATED`)**:
   - Writing identical normalized title + content in the same workspace and category updates the existing record's timestamp and merges tags instead of creating duplicate bloat.
7. **Automatic Superseding & Versioning (`SUPERSEDED`)**:
   - When a memory with the same `supersedesMemoryId` or `dedupeKey` (or same `workspaceId + category + title`) is updated with new content, the previous record is marked `status: 'SUPERSEDED'` (`supersededBy: newMemoryId`) and the new record increments `version = old.version + 1`.
8. **TTL & Expiration**:
   - Working memories default to a 24-hour TTL (`expiresAt`). Expired memories are automatically excluded from default retrieval queries.

---

## 4. Agent-Scoped Memory Read Permissions & Hybrid Ranking

Each of the 8 agents is restricted to retrieving only the memory categories relevant to its role (`AGENT_MEMORY_READ_PERMISSIONS`):

- **Research**: `founder_preference`, `icp_insight`, `research_finding`, `experiment_outcome`, `campaign_learning`, `strategic_decision`, `assumption_record`
- **Product**: `founder_preference`, `icp_insight`, `research_finding`, `offer_positioning`, `pricing_packaging`, `experiment_outcome`, `strategic_decision`, `rejection_feedback`
- **Leads**: `founder_preference`, `icp_insight`, `research_finding`, `offer_positioning`, `lead_qualification`, `sales_objection`, `experiment_outcome`
- **Content**: `founder_preference`, `icp_insight`, `offer_positioning`, `content_performance`, `campaign_learning`, `sales_objection`, `rejection_feedback`
- **Ads**: `founder_preference`, `icp_insight`, `offer_positioning`, `pricing_packaging`, `content_performance`, `campaign_learning`, `experiment_outcome`, `rejection_feedback`
- **Sales**: `founder_preference`, `icp_insight`, `offer_positioning`, `pricing_packaging`, `lead_qualification`, `sales_objection`, `experiment_outcome`, `rejection_feedback`
- **Operations**: `founder_preference`, `offer_positioning`, `pricing_packaging`, `operations_capacity`, `execution_bottleneck`, `strategic_decision`, `experiment_outcome`, `rejection_feedback`
- **Auditor**: Full access across all 14 memory categories to cross-examine historical decisions, rejections, and assumptions.

### Hybrid Relevance Scoring Formula
Every candidate memory is scored deterministically in `[0, 1]`:
```
score = 0.45 * semanticSimilarity
      + 0.25 * keywordOverlap
      + 0.10 * recencyScore
      + 0.10 * verificationBoost
      + 0.10 * importanceScore
```
Retrieved memories are wrapped in `<RETRIEVED_AGENT_MEMORY_CONTEXT>` boundary tags with `[MEM:memoryId@vVersion]` citations and injected into the agent prompt alongside (and clearly separated from) Workflow State and RAG Knowledge.

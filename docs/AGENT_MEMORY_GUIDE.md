# Stage 2.6 — Agent Memory Developer & Verification Guide

## Overview
Stage 2.6 adds a production-grade **Agent Memory Layer** (`src/utils/memoryTypes.ts`, `src/utils/memorySchemas.ts`, `src/utils/memoryStore.ts`, `src/utils/memoryRetriever.ts`) that allows the 8 specialized agents to retain, version, and retrieve verified learnings across runs while preventing memory poisoning and workspace contamination.

## Core Modules
- `src/utils/memoryTypes.ts`: Typed contracts for `MemoryType`, `MemoryScope`, `MemoryCategory`, `MemoryVerificationStatus`, `MemoryItem`, `MemoryWriteRequest`, `MemoryQuery`, `ScoredMemoryItem`, `MemoryCitation`, and `AgentMemoryContext`.
- `src/utils/memorySchemas.ts`: Runtime Zod schemas validating every memory write, retrieval query, citation, and context payload.
- `src/utils/memoryStore.ts`: `AgentMemoryStore` with controlled write policy, prompt-injection sanitization, deduplication, superseding/versioning, TTL expiration, and helper hooks for stage approvals, stage rejections, experiment outcomes, and strategic decisions.
- `src/utils/memoryRetriever.ts`: `retrieveAgentMemory` enforcing `AGENT_MEMORY_READ_PERMISSIONS`, `real` vs `demo` workspace isolation, hybrid relevance ranking, duplicate suppression, and `maxContextChars` budget caps.

## Registered Tools
- `retrieve_agent_memory`: Permitted for all 8 agents within their allowed `MemoryCategory` scope.
- `write_agent_memory`: Controlled memory write tool validating approval gates and anti-fabrication rules before persisting.

## API Endpoints (`server.ts`)
- `GET /api/memory/list?workspaceId=real`: Lists active memories and store statistics.
- `POST /api/memory/write`: Validates and writes a memory item via `AgentMemoryStore`.
- `POST /api/memory/query`: Executes agent-scoped hybrid memory retrieval.
- `DELETE /api/memory/:memoryId`: Deletes a specific memory item.
- `POST /api/memory/clear`: Clears session or workspace memory.

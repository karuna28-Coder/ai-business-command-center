# Stage 2.16 — Event-Driven Architecture & Asynchronous Workflows

## 1. Architecture Overview
- **Immutable Event Envelopes (`src/events/eventTypes.ts`, `src/events/eventSchemas.ts`)**: All domain events conform to a strict Zod-validated catalog (`CONTROLLED_EVENT_CATALOG`). Arbitrary client event names are rejected.
- **Event Versioning (`src/events/eventVersioning.ts`)**: Supports current version `v2` and automatic upcasting from `v1`. Unsupported versions (`< 1` or `> 2`) are rejected prior to persistence.
- **Transactional Outbox (`src/events/outbox.ts`, `src/events/outboxPublisher.ts`)**: Business state mutations and `event_outbox` records are committed in a single ACID transaction (`executeWithOutbox`).
- **Event Bus Providers (`src/events/eventBus.ts`)**: Implements `InProcessEventBus` and `DatabaseEventBus` backed by SQLite WAL / PostgreSQL tables (`event_delivery`, `event_processing`, `dead_letter_events`, `event_subscriptions`, `event_offsets`). External brokers (Kafka, NATS, RabbitMQ, Redis Streams) are honestly disclosed as not configured.
- **Durable Consumer Idempotency (`src/events/eventConsumer.ts`)**: Uses deterministic processing key `eventId::consumerId::v{eventVersion}` in `event_processing`.

## 2. Environment Variable & Secret Policy
- **Secret**: `GEMINI_API_KEY` (server-side only; never exposed to browser/client).
- **Optional Runtime Configuration**: All `DISTRIBUTED_*`, `CLUSTER_*`, `EVENT_*`, `OUTBOX_*`, `CONSUMER_*`, and `WORKER_*` settings have built-in safe defaults in `src/config/environment.ts` and are commented out in `.env.example` so AI Studio never prompts users for internal configuration variables.

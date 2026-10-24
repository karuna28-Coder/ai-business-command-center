/**
 * STAGE 2.16 — EVENT SCHEMA EVOLUTION & VERSIONING
 *
 * Implements explicit compatibility rules for event schema evolution:
 * - Current supported version: v2 (default)
 * - Previous compatible version: v1 (automatically upcasted to v2 with provenance note)
 * - Unsupported versions (<= 0 or >= 3): safely rejected before publishing or processing
 */

import type { EventEnvelope, EventPayload, EventType, EventVersion } from './eventTypes';

export const CURRENT_EVENT_VERSION: EventVersion = 2;
export const PREVIOUS_COMPATIBLE_EVENT_VERSION: EventVersion = 1;
export const SUPPORTED_EVENT_VERSIONS: ReadonlyArray<EventVersion> = [
  PREVIOUS_COMPATIBLE_EVENT_VERSION,
  CURRENT_EVENT_VERSION,
];

export interface EventVersionCompatibilityResult {
  readonly compatible: boolean;
  readonly migrated: boolean;
  readonly originalVersion: number;
  readonly targetVersion: number;
  readonly envelope?: EventEnvelope;
  readonly rejectionReason?: string;
}

/**
 * Checks whether an event version is supported and migrates compatible v1 payloads to v2.
 */
export function normalizeAndMigrateEventVersion<TPayload extends EventPayload>(
  envelope: EventEnvelope<TPayload>
): EventVersionCompatibilityResult {
  const version = envelope.eventVersion;

  if (!Number.isInteger(version) || version < PREVIOUS_COMPATIBLE_EVENT_VERSION) {
    return {
      compatible: false,
      migrated: false,
      originalVersion: version,
      targetVersion: CURRENT_EVENT_VERSION,
      rejectionReason: `Unsupported legacy or invalid eventVersion '${version}' for '${envelope.eventType}'. Supported versions: [${SUPPORTED_EVENT_VERSIONS.join(', ')}]`,
    };
  }

  if (version > CURRENT_EVENT_VERSION) {
    return {
      compatible: false,
      migrated: false,
      originalVersion: version,
      targetVersion: CURRENT_EVENT_VERSION,
      rejectionReason: `Unsupported future eventVersion '${version}' for '${envelope.eventType}'. Max supported version is ${CURRENT_EVENT_VERSION}.`,
    };
  }

  if (version === CURRENT_EVENT_VERSION) {
    const frozenPayload = Object.freeze({ ...(envelope.payload || {}) }) as TPayload;
    const frozenEnvelope: EventEnvelope<TPayload> = Object.freeze({
      ...envelope,
      schemaVersion: `${envelope.eventType}@v${CURRENT_EVENT_VERSION}`,
      payload: frozenPayload,
    });
    return {
      compatible: true,
      migrated: false,
      originalVersion: version,
      targetVersion: CURRENT_EVENT_VERSION,
      envelope: frozenEnvelope,
    };
  }

  // Migrate v1 -> v2 (additive backward-compatible upcast)
  const rawPayload: Record<string, unknown> = { ...(envelope.payload || {}) };
  const upcastedPayload = upcastV1PayloadToV2(envelope.eventType, rawPayload);

  const migratedProvenance = Object.freeze({
    ...envelope.provenance,
    schemaCompatibilityNote: `Upcasted from v1 to v2 (${envelope.eventType})`,
  });

  const migratedMetadata = Object.freeze({
    ...envelope.metadata,
    provenance: migratedProvenance,
  });

  const migratedEnvelope: EventEnvelope<TPayload> = Object.freeze({
    ...envelope,
    eventVersion: CURRENT_EVENT_VERSION,
    schemaVersion: `${envelope.eventType}@v${CURRENT_EVENT_VERSION}`,
    payload: Object.freeze(upcastedPayload) as TPayload,
    provenance: migratedProvenance,
    metadata: migratedMetadata,
  });

  return {
    compatible: true,
    migrated: true,
    originalVersion: version,
    targetVersion: CURRENT_EVENT_VERSION,
    envelope: migratedEnvelope,
  };
}

function upcastV1PayloadToV2(
  eventType: EventType,
  v1Payload: Record<string, unknown>
): Record<string, unknown> {
  const next: Record<string, unknown> = {
    ...v1Payload,
    _upcastedFromVersion: 1,
  };

  if (eventType.startsWith('workflow.') && next.executionMode === undefined) {
    next.executionMode = 'SYNC';
  }
  if (eventType.startsWith('agent.') && next.approvalGateEnforced === undefined) {
    next.approvalGateEnforced = true;
  }
  if (eventType.startsWith('rag.') && next.vectorStoreConfirmed === undefined) {
    next.vectorStoreConfirmed = Boolean(v1Payload.indexed ?? false);
  }
  if (eventType.startsWith('memory.') && next.workspaceIsolated === undefined) {
    next.workspaceIsolated = true;
  }

  return next;
}

export const EVENT_VERSIONING_POLICY_DOC = {
  currentVersion: CURRENT_EVENT_VERSION,
  previousCompatibleVersion: PREVIOUS_COMPATIBLE_EVENT_VERSION,
  additiveChangesRule:
    'Optional fields with safe defaults may be added within v2 or upcasted from v1 via normalizeAndMigrateEventVersion.',
  breakingChangesRule:
    'Renaming/removing required payload fields or changing semantic types requires incrementing CURRENT_EVENT_VERSION and registering an explicit upcaster.',
  unsupportedVersionBehavior:
    'Events with version < 1 or > 2 are rejected prior to outbox persistence and bus publication.',
} as const;

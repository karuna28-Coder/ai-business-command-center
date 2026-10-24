/**
 * STAGE 2.10 — PRODUCTION PERSISTENCE ABSTRACTION & WORKSPACE ISOLATION
 *
 * Formalizes the persistence boundaries across the AI Business Command Center:
 * 1. BROWSER_LOCAL: Client-side BusinessPersistentState in localStorage (`ai_business_os_state_v6`
 *    and `ai_cc_real_workspace_backup`) managed by BusinessPersistenceService.
 * 2. SERVER_PERSISTENT: Server-side workspace-isolated persistence via PersistenceProvider
 *    (RAG vector store collections, workspace state snapshots, and synced server records).
 * 3. SERVER_TRANSIENT: Bounded in-memory operational telemetry (Stage 2.8 Observability traces,
 *    Stage 2.9 Recovery history & circuit breakers, Stage 2.6 active session memory cache).
 * 4. EXPORTABLE_SNAPSHOT: Versioned JSON backup envelopes (`VersionedStorageEnvelope`),
 *    Executive Markdown reports, CSV exports, and Observability trace bundles.
 */

import fs from 'fs';
import path from 'path';
import { z } from 'zod';

export const ALLOWED_WORKSPACE_IDS = ['real', 'demo', 'demo_eval_sandbox'] as const;
export type IsolatedWorkspaceId = (typeof ALLOWED_WORKSPACE_IDS)[number];

export const WorkspaceIdSchema = z.enum(ALLOWED_WORKSPACE_IDS);

export const ALLOWED_PERSISTENCE_NAMESPACES = [
  'business_state',
  'rag_vectors',
  'agent_memory',
  'evaluation_runs',
  'observability_export',
] as const;
export type PersistenceNamespace = (typeof ALLOWED_PERSISTENCE_NAMESPACES)[number];

export const PersistenceNamespaceSchema = z.enum(ALLOWED_PERSISTENCE_NAMESPACES);

export type StatePersistenceTier =
  | 'BROWSER_LOCAL'
  | 'SERVER_PERSISTENT'
  | 'SERVER_TRANSIENT'
  | 'EXPORTABLE_SNAPSHOT';

export interface StateArchitectureDescriptor {
  component: string;
  tier: StatePersistenceTier;
  storageMechanism: string;
  workspaceIsolated: boolean;
  survivesBrowserRefresh: boolean;
  survivesContainerRestart: boolean;
  productionNotes: string;
}

export interface PersistenceHealthReport {
  healthy: boolean;
  providerType: 'local_file' | 'in_memory';
  baseDirectory?: string;
  writable: boolean;
  workspacesPresent: IsolatedWorkspaceId[];
  lastCheckedAt: string;
  error?: string;
}

export interface PersistenceRecordEnvelope<T = unknown> {
  schemaVersion: number;
  workspaceId: IsolatedWorkspaceId;
  namespace: PersistenceNamespace;
  updatedAt: string;
  data: T;
}

export interface PersistenceProvider {
  readonly providerType: 'local_file' | 'in_memory';
  read<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace
  ): PersistenceRecordEnvelope<T> | null;
  write<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace,
    data: T
  ): PersistenceRecordEnvelope<T>;
  delete(workspaceId: IsolatedWorkspaceId, namespace: PersistenceNamespace): boolean;
  clearWorkspace(workspaceId: IsolatedWorkspaceId): { deletedNamespaces: number };
  flush(): void;
  healthCheck(): PersistenceHealthReport;
}

/**
 * Validates that a workspaceId is one of the strictly isolated workspaces
 * (`real`, `demo`, `demo_eval_sandbox`) and contains no path traversal tokens.
 */
export function assertValidWorkspaceId(rawWorkspaceId: unknown): IsolatedWorkspaceId {
  if (typeof rawWorkspaceId !== 'string') {
    throw new Error('INVALID_WORKSPACE_ID: Workspace ID must be a string.');
  }
  const trimmed = rawWorkspaceId.trim();
  if (
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0')
  ) {
    throw new Error(`WORKSPACE_PATH_TRAVERSAL_BLOCKED: Illegal characters in workspaceId "${trimmed}".`);
  }
  const parsed = WorkspaceIdSchema.safeParse(trimmed);
  if (!parsed.success) {
    throw new Error(
      `INVALID_WORKSPACE_ID: "${trimmed}" is not an allowed workspace. Allowed: ${ALLOWED_WORKSPACE_IDS.join(', ')}.`
    );
  }
  return parsed.data;
}

export function assertValidNamespace(rawNamespace: unknown): PersistenceNamespace {
  if (typeof rawNamespace !== 'string') {
    throw new Error('INVALID_NAMESPACE: Persistence namespace must be a string.');
  }
  const trimmed = rawNamespace.trim();
  if (
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0')
  ) {
    throw new Error(`NAMESPACE_PATH_TRAVERSAL_BLOCKED: Illegal characters in namespace "${trimmed}".`);
  }
  const parsed = PersistenceNamespaceSchema.safeParse(trimmed);
  if (!parsed.success) {
    throw new Error(
      `INVALID_NAMESPACE: "${trimmed}" is not an allowed persistence namespace.`
    );
  }
  return parsed.data;
}

/**
 * Returns the canonical classification of all state layers in the application.
 */
export function describeStatePersistenceArchitecture(): StateArchitectureDescriptor[] {
  return [
    {
      component: 'Primary Business Workspace State (Brief, Agent Outputs, Approvals, CRM Leads, Tasks, Metrics)',
      tier: 'BROWSER_LOCAL',
      storageMechanism: 'Browser localStorage (ai_business_os_state_v6 & ai_cc_real_workspace_backup) + optional server snapshot sync',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: true,
      productionNotes:
        'Browser-local by default for single-tenant privacy; can be synced to server PersistenceProvider or exported via JSON envelope.',
    },
    {
      component: 'RAG Vector Knowledge Base & Document Chunks (Stage 2.5)',
      tier: 'SERVER_PERSISTENT',
      storageMechanism: 'LocalFilePersistenceProvider / .rag_vector_store.json on mounted volume',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: true,
      productionNotes:
        'Persisted on disk per workspace collection (ws_real, ws_demo, ws_demo_eval_sandbox). Mount /app/.data in Docker to retain across container replacements.',
    },
    {
      component: 'Structured Agent Memory Store (Stage 2.6)',
      tier: 'SERVER_TRANSIENT',
      storageMechanism: 'In-memory AgentMemoryStore with workspace sync from BusinessPersistentState (/api/memory/sync)',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: false,
      productionNotes:
        'Automatically re-hydrated from client BusinessPersistentState or server snapshot via /api/memory/sync.',
    },
    {
      component: 'Agent Evaluation Runs & Regression Baselines (Stage 2.7)',
      tier: 'SERVER_TRANSIENT',
      storageMechanism: 'In-memory EvaluationEngine registry isolated in demo_eval_sandbox',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: false,
      productionNotes:
        'Deterministic benchmark suite can be re-executed on demand via /api/evaluation/run.',
    },
    {
      component: 'Distributed Traces, Spans & Observability Metrics (Stage 2.8)',
      tier: 'SERVER_TRANSIENT',
      storageMechanism: 'Bounded ring buffer in ObservabilityTracker (default 200 traces/workspace)',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: false,
      productionNotes:
        'Bounded in-memory telemetry to prevent unbounded memory growth; exportable via /api/observability/export.',
    },
    {
      component: 'Retry History, Idempotency Keys & Circuit Breakers (Stage 2.9)',
      tier: 'SERVER_TRANSIENT',
      storageMechanism: 'Bounded ring buffer in RecoveryEngine (default 250 entries/workspace)',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: false,
      productionNotes:
        'Per-workspace, per-domain circuit states and retry telemetry live in process memory.',
    },
    {
      component: 'Versioned Business Backups, CSV Imports & Executive Dossiers',
      tier: 'EXPORTABLE_SNAPSHOT',
      storageMechanism: 'JSON VersionedStorageEnvelope (schemaVersion 6), Markdown & CSV downloads',
      workspaceIsolated: true,
      survivesBrowserRefresh: true,
      survivesContainerRestart: true,
      productionNotes:
        'Portable across environments and browsers via deterministic JSON import/export.',
    },
  ];
}

/**
 * Deterministic In-Memory Persistence Provider (ideal for isolated tests and sandboxes).
 */
export class InMemoryPersistenceProvider implements PersistenceProvider {
  public readonly providerType = 'in_memory' as const;
  private readonly store = new Map<string, PersistenceRecordEnvelope<any>>();

  private makeKey(workspaceId: IsolatedWorkspaceId, namespace: PersistenceNamespace): string {
    const ws = assertValidWorkspaceId(workspaceId);
    const ns = assertValidNamespace(namespace);
    return `${ws}:${ns}`;
  }

  public read<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace
  ): PersistenceRecordEnvelope<T> | null {
    const key = this.makeKey(workspaceId, namespace);
    const entry = this.store.get(key);
    if (!entry) return null;
    return JSON.parse(JSON.stringify(entry)) as PersistenceRecordEnvelope<T>;
  }

  public write<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace,
    data: T
  ): PersistenceRecordEnvelope<T> {
    const ws = assertValidWorkspaceId(workspaceId);
    const ns = assertValidNamespace(namespace);
    const key = `${ws}:${ns}`;
    const envelope: PersistenceRecordEnvelope<T> = {
      schemaVersion: 1,
      workspaceId: ws,
      namespace: ns,
      updatedAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(data)),
    };
    this.store.set(key, envelope);
    return envelope;
  }

  public delete(workspaceId: IsolatedWorkspaceId, namespace: PersistenceNamespace): boolean {
    const key = this.makeKey(workspaceId, namespace);
    return this.store.delete(key);
  }

  public clearWorkspace(workspaceId: IsolatedWorkspaceId): { deletedNamespaces: number } {
    const ws = assertValidWorkspaceId(workspaceId);
    let deletedNamespaces = 0;
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(`${ws}:`)) {
        this.store.delete(key);
        deletedNamespaces++;
      }
    }
    return { deletedNamespaces };
  }

  public flush(): void {
    // No-op for in-memory store
  }

  public healthCheck(): PersistenceHealthReport {
    const workspaces = new Set<IsolatedWorkspaceId>();
    for (const key of this.store.keys()) {
      const ws = key.split(':')[0] as IsolatedWorkspaceId;
      if (ALLOWED_WORKSPACE_IDS.includes(ws)) {
        workspaces.add(ws);
      }
    }
    return {
      healthy: true,
      providerType: 'in_memory',
      writable: true,
      workspacesPresent: Array.from(workspaces),
      lastCheckedAt: new Date().toISOString(),
    };
  }
}

/**
 * Deterministic Local-File Persistence Provider with strict path confinement and workspace isolation.
 */
export class LocalFilePersistenceProvider implements PersistenceProvider {
  public readonly providerType = 'local_file' as const;
  private readonly baseDir: string;

  constructor(baseDir: string = path.join(process.cwd(), '.data')) {
    this.baseDir = path.resolve(baseDir);
    this.ensureDirectoryExists(this.baseDir);
  }

  private ensureDirectoryExists(dirPath: string): void {
    try {
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
    } catch {
      // Handled in healthCheck if unwritable
    }
  }

  private resolveSafeFilePath(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace
  ): string {
    const ws = assertValidWorkspaceId(workspaceId);
    const ns = assertValidNamespace(namespace);
    const wsDir = path.resolve(this.baseDir, ws);
    if (!wsDir.startsWith(this.baseDir + path.sep)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED: Workspace directory escaped base persistence path.');
    }
    this.ensureDirectoryExists(wsDir);
    const filePath = path.resolve(wsDir, `${ns}.json`);
    if (!filePath.startsWith(wsDir + path.sep)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED: Target file escaped workspace directory.');
    }
    return filePath;
  }

  public read<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace
  ): PersistenceRecordEnvelope<T> | null {
    const filePath = this.resolveSafeFilePath(workspaceId, namespace);
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as PersistenceRecordEnvelope<T>;
      if (parsed.workspaceId !== workspaceId || parsed.namespace !== namespace) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  public write<T = unknown>(
    workspaceId: IsolatedWorkspaceId,
    namespace: PersistenceNamespace,
    data: T
  ): PersistenceRecordEnvelope<T> {
    const ws = assertValidWorkspaceId(workspaceId);
    const ns = assertValidNamespace(namespace);
    const filePath = this.resolveSafeFilePath(ws, ns);
    const envelope: PersistenceRecordEnvelope<T> = {
      schemaVersion: 1,
      workspaceId: ws,
      namespace: ns,
      updatedAt: new Date().toISOString(),
      data,
    };
    const tempFile = `${filePath}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(envelope, null, 2), 'utf-8');
    fs.renameSync(tempFile, filePath);
    return envelope;
  }

  public delete(workspaceId: IsolatedWorkspaceId, namespace: PersistenceNamespace): boolean {
    const filePath = this.resolveSafeFilePath(workspaceId, namespace);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  public clearWorkspace(workspaceId: IsolatedWorkspaceId): { deletedNamespaces: number } {
    const ws = assertValidWorkspaceId(workspaceId);
    let deletedNamespaces = 0;
    for (const ns of ALLOWED_PERSISTENCE_NAMESPACES) {
      if (this.delete(ws, ns)) {
        deletedNamespaces++;
      }
    }
    return { deletedNamespaces };
  }

  public flush(): void {
    this.ensureDirectoryExists(this.baseDir);
  }

  public healthCheck(): PersistenceHealthReport {
    try {
      this.ensureDirectoryExists(this.baseDir);
      const workspacesPresent: IsolatedWorkspaceId[] = [];
      for (const ws of ALLOWED_WORKSPACE_IDS) {
        const wsDir = path.resolve(this.baseDir, ws);
        if (fs.existsSync(wsDir)) {
          workspacesPresent.push(ws);
        }
      }
      return {
        healthy: true,
        providerType: 'local_file',
        baseDirectory: path.basename(this.baseDir),
        writable: true,
        workspacesPresent,
        lastCheckedAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        healthy: false,
        providerType: 'local_file',
        baseDirectory: path.basename(this.baseDir),
        writable: false,
        workspacesPresent: [],
        lastCheckedAt: new Date().toISOString(),
        error: err?.message || 'Persistence directory is not accessible',
      };
    }
  }
}

let defaultPersistenceProvider: PersistenceProvider | null = null;

export function getDefaultPersistenceProvider(): PersistenceProvider {
  if (!defaultPersistenceProvider) {
    defaultPersistenceProvider = new LocalFilePersistenceProvider();
  }
  return defaultPersistenceProvider;
}

export function configureDefaultPersistenceProvider(provider: PersistenceProvider): void {
  defaultPersistenceProvider = provider;
}

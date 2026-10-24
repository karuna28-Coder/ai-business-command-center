/**
 * STAGE 2.12 — DURABLE PERSISTENCE SERVICE
 *
 * Provides ACID transactions, optimistic concurrency control (version checking),
 * revision history, idempotency ledger, and workspace isolation.
 */

import crypto from 'crypto';
import type { BusinessBrief, BusinessPersistentState } from '../types';
import { type DatabaseProvider, SqliteDatabaseProvider } from './database';
import type {
  IdempotentOperationRecord,
  PersistedBusinessStateRecord,
  SaveBusinessStateInput,
  StateRevisionRecord,
} from './dataTypes';
import { runDatabaseMigrations } from './migrations';

export class OptimisticConcurrencyError extends Error {
  public readonly expectedVersion: number;
  public readonly actualVersion: number;
  public readonly workspaceId: string;

  constructor(workspaceId: string, expectedVersion: number, actualVersion: number) {
    super(
      `Optimistic concurrency conflict on workspace '${workspaceId}': expected version ${expectedVersion}, actual version is ${actualVersion}`
    );
    this.name = 'OptimisticConcurrencyError';
    this.workspaceId = workspaceId;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

export const DEFAULT_DEMO_BRIEF: BusinessBrief = {
  name: 'Veloce Cloud AI',
  businessName: 'Veloce Cloud AI',
  industry: 'B2B Enterprise SaaS & FinOps Automation',
  targetAudience: 'VP of Infrastructure & Cloud FinOps Directors at Series B-D SaaS companies',
  coreProblem: 'Unpredictable Kubernetes & multi-cloud GPU spend causing 28-40% wasted cloud budget',
  productOffer: 'Autonomous real-time Kubernetes & GPU right-sizing engine with zero-downtime commitment orchestration',
  pricePoint: '$2,500/month platform fee + 12% of verified net cloud savings',
  budget: '$45,000/month',
  monthlyGoal: '$125,000 ARR added per month within 90 days',
  uniqueValueProposition: 'Deploys in 15 minutes via read/write IAM controller with guaranteed 22%+ cloud bill reduction in 14 days',
  geography: 'North America & Western Europe',
  competitors: ['Cast AI', 'Vantage', 'CloudHealth'],
  constraints: ['SOC2 Type II strict compliance', 'Zero workload restarts during business hours'],
};

export function createInitialBusinessState(
  workspaceId: string = 'real',
  brief: BusinessBrief = DEFAULT_DEMO_BRIEF
): BusinessPersistentState {
  return {
    workspaceId,
    brief: { ...brief, businessName: brief.businessName || brief.name },
    outputs: {},
    approvals: {},
    leads: [
      {
        id: 'lead-1',
        companyName: 'AetherScale Systems',
        contactName: 'Elena Rostova',
        role: 'VP of Cloud Engineering',
        email: 'elena.rostova@aetherscale.io',
        score: 92,
        status: 'qualified',
        estimatedValue: 48000,
        painPoints: ['GPU cluster idle waste', 'EKS cross-AZ data transfer spikes'],
        nextAction: 'Deliver 14-day telemetry savings audit',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'lead-2',
        companyName: 'Kinetix BioCompute',
        contactName: 'Marcus Vance',
        role: 'Head of Platform & SRE',
        email: 'mvance@kinetixbio.com',
        score: 86,
        status: 'contacted',
        estimatedValue: 36000,
        painPoints: ['Unscheduled spot instance evictions', 'Lack of per-tenant cost attribution'],
        nextAction: 'Schedule technical architecture review',
        updatedAt: new Date().toISOString(),
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Launch interactive Kubernetes waste calculator on landing page',
        owner: 'Growth Engineering',
        priority: 'high',
        status: 'in_progress',
        category: 'Acquisition',
        dueInDays: 5,
        kpiImpact: '+18% MQL conversion rate',
      },
      {
        id: 'task-2',
        title: 'Publish SOC2 Type II zero-downtime controller whitepaper',
        owner: 'Product Marketing',
        priority: 'critical',
        status: 'todo',
        category: 'Enablement',
        dueInDays: 7,
        kpiImpact: 'Reduces enterprise security review cycle by 11 days',
      },
    ],
    experiments: [
      {
        id: 'exp-1',
        name: '14-Day Telemetry Shadow Audit Offer vs Standard Demo CTA',
        hypothesis: 'Offering an automated read-only AWS CUR + EKS waste report increases VP bookings by 35%',
        channel: 'LinkedIn Executive Outbound',
        metric: 'Qualified Pipeline Generated ($)',
        status: 'running',
        confidenceScore: 84,
        expectedLift: '+35% SQL booking rate',
      },
    ],
    decisions: [
      {
        id: 'dec-1',
        timestamp: new Date().toISOString(),
        stage: 'system',
        decision: 'Initialized workspace durable state with approval gates enabled',
        rationale: 'Ensure all downstream GTM & operational stages require explicit human verification',
        actor: 'system',
        impactLevel: 'high',
      },
    ],
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

export class BusinessPersistenceService {
  private readonly db: DatabaseProvider;

  constructor(dbOrPath?: DatabaseProvider | string) {
    if (!dbOrPath || typeof dbOrPath === 'string') {
      this.db = new SqliteDatabaseProvider(typeof dbOrPath === 'string' ? dbOrPath : ':memory:');
    } else {
      this.db = dbOrPath;
    }
    runDatabaseMigrations(this.db);
  }

  public getDatabaseProvider(): DatabaseProvider {
    return this.db;
  }

  public computeChecksum(payload: unknown): string {
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex')
      .slice(0, 24);
  }

  public getOrSeedBusinessState(workspaceId: string = 'real'): PersistedBusinessStateRecord {
    const existing = this.getBusinessState(workspaceId);
    if (existing) return existing;

    const initialState = createInitialBusinessState(workspaceId);
    return this.saveBusinessState({
      workspaceId,
      state: initialState,
      actorUserId: 'system',
    });
  }

  public getBusinessState(workspaceId: string = 'real'): PersistedBusinessStateRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM business_states WHERE workspace_id = ?`,
      [workspaceId]
    );
    if (!row) return null;
    const parsedState = JSON.parse(String(row.state_json)) as BusinessPersistentState;
    return {
      workspaceId: String(row.workspace_id),
      state: {
        ...parsedState,
        workspaceId: String(row.workspace_id),
        version: Number(row.version),
        updatedAt: String(row.updated_at),
      },
      version: Number(row.version),
      checksum: String(row.checksum),
      updatedBy: String(row.updated_by),
      updatedAt: String(row.updated_at),
    };
  }

  public saveBusinessState(input: SaveBusinessStateInput): PersistedBusinessStateRecord {
    return this.db.transaction(() => {
      if (input.idempotencyKey) {
        const existingOp = this.getIdempotentOperation(input.workspaceId, input.idempotencyKey);
        if (existingOp && existingOp.status === 'COMPLETED' && existingOp.responseSnapshot) {
          return {
            ...(existingOp.responseSnapshot as unknown as PersistedBusinessStateRecord),
            duplicateIdempotentHit: true,
          };
        }
      }

      const existingRow = this.db.queryOne<Record<string, any>>(
        `SELECT * FROM business_states WHERE workspace_id = ?`,
        [input.workspaceId]
      );

      const currentVersion = existingRow ? Number(existingRow.version) : 0;
      if (
        input.expectedVersion !== undefined &&
        existingRow &&
        input.expectedVersion !== currentVersion
      ) {
        throw new OptimisticConcurrencyError(
          input.workspaceId,
          input.expectedVersion,
          currentVersion
        );
      }

      const nextVersion = currentVersion + 1;
      const nowIso = new Date().toISOString();
      const actor = input.actorUserId || 'usr_admin_default';

      const normalizedState: BusinessPersistentState = {
        ...input.state,
        workspaceId: input.workspaceId,
        version: nextVersion,
        updatedAt: nowIso,
      };
      const stateJson = JSON.stringify(normalizedState);
      const checksum = this.computeChecksum(normalizedState);

      this.db.execute(
        `INSERT INTO business_states (
          workspace_id, state_json, version, checksum, updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(workspace_id) DO UPDATE SET
          state_json = excluded.state_json,
          version = excluded.version,
          checksum = excluded.checksum,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at`,
        [input.workspaceId, stateJson, nextVersion, checksum, actor, nowIso]
      );

      const revisionId = `rev-${input.workspaceId}-v${nextVersion}-${Date.now()}`;
      this.db.execute(
        `INSERT INTO business_state_revisions (
          revision_id, workspace_id, version, checksum, actor_user_id, summary, state_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          revisionId,
          input.workspaceId,
          nextVersion,
          checksum,
          actor,
          `State updated to v${nextVersion} by ${actor}`,
          stateJson,
          nowIso,
        ]
      );

      const resultRecord: PersistedBusinessStateRecord = {
        workspaceId: input.workspaceId,
        state: normalizedState,
        version: nextVersion,
        checksum,
        updatedBy: actor,
        updatedAt: nowIso,
      };

      if (input.idempotencyKey) {
        this.recordIdempotentOperation({
          workspaceId: input.workspaceId,
          idempotencyKey: input.idempotencyKey,
          operationType: 'SAVE_BUSINESS_STATE',
          status: 'COMPLETED',
          responseSnapshot: resultRecord as unknown as Record<string, unknown>,
        });
      }

      return resultRecord;
    });
  }

  public listStateRevisions(workspaceId: string = 'real', limit = 25): StateRevisionRecord[] {
    const rows = this.db.query<Record<string, any>>(
      `SELECT * FROM business_state_revisions WHERE workspace_id = ? ORDER BY version DESC LIMIT ?`,
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      revisionId: String(r.revision_id),
      workspaceId: String(r.workspace_id),
      version: Number(r.version),
      checksum: String(r.checksum),
      actorUserId: String(r.actor_user_id),
      summary: String(r.summary),
      stateSnapshot: JSON.parse(String(r.state_json)),
      createdAt: String(r.created_at),
    }));
  }

  public getIdempotentOperation(
    workspaceId: string,
    idempotencyKey: string
  ): IdempotentOperationRecord | null {
    const row = this.db.queryOne<Record<string, any>>(
      `SELECT * FROM idempotent_operations WHERE workspace_id = ? AND idempotency_key = ?`,
      [workspaceId, idempotencyKey]
    );
    if (!row) return null;
    return {
      idempotencyKey: String(row.idempotency_key),
      workspaceId: String(row.workspace_id),
      operationType: String(row.operation_type),
      status: row.status,
      responseSnapshot: row.response_json ? JSON.parse(String(row.response_json)) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  public recordIdempotentOperation(params: {
    workspaceId: string;
    idempotencyKey: string;
    operationType: string;
    status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
    responseSnapshot?: Record<string, unknown> | null;
  }): void {
    const nowIso = new Date().toISOString();
    this.db.execute(
      `INSERT INTO idempotent_operations (
        idempotency_key, workspace_id, operation_type, status, response_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, idempotency_key) DO UPDATE SET
        status = excluded.status,
        response_json = excluded.response_json,
        updated_at = excluded.updated_at`,
      [
        params.idempotencyKey,
        params.workspaceId,
        params.operationType,
        params.status,
        params.responseSnapshot ? JSON.stringify(params.responseSnapshot) : null,
        nowIso,
        nowIso,
      ]
    );
  }
}

let defaultPersistenceService: BusinessPersistenceService | null = null;

export function getDefaultPersistenceService(): BusinessPersistenceService {
  if (!defaultPersistenceService) {
    defaultPersistenceService = new BusinessPersistenceService(':memory:');
    defaultPersistenceService.getOrSeedBusinessState('real');
    defaultPersistenceService.getOrSeedBusinessState('demo');
  }
  return defaultPersistenceService;
}

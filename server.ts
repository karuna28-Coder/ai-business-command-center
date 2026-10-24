import {
  CreateCollaborationSessionSchema,
  QueryCollaborationSessionsSchema,
  ExecuteHandoffSchema,
  ResolveConflictSchema,
  AuditSessionSchema,
} from './src/collaboration/collaborationSchemas';
import type { CollaborationSessionStatus } from './src/collaboration/collaborationTypes';
import {
  PredictiveGenerateForecastSchema,
  PredictiveQueryForecastsSchema,
  PredictiveDetectEarlyWarningsSchema,
  PredictiveAcknowledgeEarlyWarningSchema,
  PredictiveRunBacktestSchema,
  PredictiveIntegratePredictionDecisionSchema,
} from './src/predictive/predictiveSchemas';
import type { ForecastType, EarlyWarningStatus } from './src/predictive/predictiveTypes';
import {
  DecomposeTaskSchema,
  CoordinateAgentsSchema,
  SelectDynamicAgentSchema,
  SharedReasoningContextSchema,
  CrossDomainReasoningSchema,
  UncertaintyPropagationSchema,
  RouteWorkflowSchema,
  AdaptiveToolSelectionSchema,
  SelfImprovementSchema,
  IntelligenceRecoverySchema,
  CollaborativeCycleSchema,
} from './src/intelligence/intelligenceSchemas';
import {
  RunOperatingSystemCycleSchema,
  CrossSystemRecoverySchema,
  OperatingSystemCopilotQuerySchema,
} from './src/operatingSystem/operatingSystemSchemas';
import {
  GovernanceEvaluationRequestSchema,
  UpdatePolicySchema,
  RollbackPolicySchema,
  ApproveActionSchema,
  RejectActionSchema,
  OverrideActionSchema,
  EmergencyStopToggleSchema,
  ResetCircuitBreakerSchema,
} from './src/governance/governanceSchemas';
import type { GovernanceAutonomyLevel, GovernanceActionCategory } from './src/governance/governanceTypes';
/**
 * FULL-STACK EXPRESS + VITE SERVER (STAGES 2.2 - 2.16)
 */

import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getRuntimeEnvConfig } from './src/config/envConfig';
import { getDefaultEventRuntime } from './src/events/eventRuntime';
import {
  AsyncAgentExecutionRequestSchema,
  PublishEventRequestSchema,
  ReplayDeadLetterRequestSchema,
} from './src/events/eventSchemas';
import type { ConsumerState } from './src/events/eventTypes';
import type { AgentId } from './src/types';
import {
  CreateRevenueTransactionSchema,
  QueryRevenueStateSchema,
  GenerateForecastSchema,
  EvaluateScenarioSchema,
  RevenueCopilotQuestionSchema,
  ApproveOpportunityActionSchema,
  RecordRevenueLearningSchema,
} from './src/revenue/revenueSchemas';
import type { RevenueTransactionRecord } from './src/revenue/revenueTypes';
import {
  QueryCustomerStateSchema,
  QueryCustomer360Schema,
  CustomerCopilotQuestionSchema,
  ApproveCustomerActionSchema,
  RecordCustomerLearningSchema,
} from './src/customer/customerSchemas';
import {
  QueryMarketingStateSchema,
  IngestCampaignSchema,
  IngestLeadSchema,
  IngestSalesDealSchema,
  CalculateAttributionSchema,
  ApproveMarketingActionSchema,
  RecordMarketingLearningSchema,
  MarketingCopilotQuestionSchema,
} from './src/marketing/marketingSchemas';
import {
  GraphTraversalQuerySchema,
  EntityContextQuerySchema,
  LineageTraceQuerySchema,
  RootCauseQuerySchema,
  OpportunityDiscoveryQuerySchema,
} from './src/graph/graphSchemas';
import type { GraphEntityType } from './src/graph/graphTypes';
import {
  CreateScenarioSchema,
  RunSimulationSchema,
  CompareScenariosSchema,
  AnalyzeSensitivitySchema,
  AnalyzeRiskSchema,
  SimulationCopilotQuerySchema,
  ProposeExperimentFromSimulationSchema,
  ProposeDecisionFromSimulationSchema,
  RecordSimulationLearningSchema,
} from './src/simulation/simulationSchemas';

dotenv.config();

export async function createAppServer() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  const envConfig = getRuntimeEnvConfig();
  const runtime = getDefaultEventRuntime();

  app.use((req, res, next) => {
    res.locals.requestId = `req-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    next();
  });

  // Health & Readiness
  app.get('/api/health', (req, res) => {
    const workspaceId = String(req.query.workspaceId || 'real');
    const eventHealth = runtime.eventBus.getHealth(workspaceId);
    const sreSummary = runtime.sre.getDashboardSummary(workspaceId);
    res.json({
      status: 'ok',
      version: '2.16.0',
      workspaceId,
      executionMode: runtime.coordinator.getExecutionMode(),
      geminiConfigured: envConfig.geminiApiKeyPresent,
      eventSystemHealth: eventHealth,
      sreSummary,
      requestId: res.locals.requestId,
    });
  });

  app.get('/api/ready', (req, res) => {
    const workspaceId = String(req.query.workspaceId || 'real');
    const eventHealth = runtime.eventBus.getHealth(workspaceId);
    res.json({
      ready: true,
      status: 'ready',
      version: '2.16.0',
      workspaceId,
      executionMode: runtime.coordinator.getExecutionMode(),
      eventBusProvider: eventHealth.providerType,
      requestId: res.locals.requestId,
    });
  });

  // Business State Endpoints
  app.get('/api/state', (req, res) => {
    const workspaceId = String(req.query.workspaceId || 'real');
    const record = runtime.persistence.getOrSeedBusinessState(workspaceId);
    res.json({
      workspaceId: record.workspaceId,
      state: record.state,
      version: record.version,
      checksum: record.checksum,
      updatedAt: record.updatedAt,
      requestId: res.locals.requestId,
    });
  });

  app.post('/api/state', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.saveBusinessStateWithOutbox({
        principal,
        workspaceId,
        state: req.body.state,
        expectedVersion: req.body.expectedVersion,
        idempotencyKey: req.body.idempotencyKey,
      });
      res.json({
        persisted: outcome.persisted,
        outboxRecords: outcome.outboxRecords,
        flushReport: outcome.flushReport,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // Stage 2.16 Event-Driven Architecture Endpoints
  app.get('/api/events/status', (req, res) => {
    const workspaceId = String(req.query.workspaceId || 'real');
    res.json({
      ...runtime.getRuntimeStatus(workspaceId),
      requestId: res.locals.requestId,
    });
  });

  app.post('/api/events/publish', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const parsed = PublishEventRequestSchema.parse(req.body);
      const auth = runtime.security.authorize(
        principal,
        'events:publish',
        parsed.workspaceId,
        `event:${parsed.eventType}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const envelope = runtime.createEnvelope({
        eventType: parsed.eventType,
        eventVersion: parsed.eventVersion,
        workspaceId: parsed.workspaceId,
        orderingKey: parsed.orderingKey,
        partitionKey: parsed.partitionKey,
        priority: parsed.priority,
        operationId: parsed.operationId,
        traceId: parsed.traceId,
        actorUserId: principal.userId,
        actorRole: principal.role,
        payload: parsed.payload,
      });

      if (parsed.useOutbox !== false) {
        const outboxRecord = runtime.outbox.enqueueOutboxEvent(envelope);
        const flushReport = await runtime.outboxPublisher.flushBatch(parsed.workspaceId);
        return res.json({
          mode: 'TRANSACTIONAL_OUTBOX',
          envelope,
          outboxRecord,
          flushReport,
          requestId: res.locals.requestId,
        });
      }

      const pubRes = await runtime.eventBus.publish(envelope);
      return res.json({
        mode: 'DIRECT_BUS',
        envelope,
        publishResult: pubRes,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/events/outbox/flush', async (req, res) => {
    try {
      const workspaceId = req.body?.workspaceId ? String(req.body.workspaceId) : undefined;
      const report = await runtime.outboxPublisher.flushUntilEmpty(workspaceId);
      res.json({ report, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/events/consumers/:consumerId/state', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'events:manage', 'real');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason });
      }
      const consumerId = String(req.params.consumerId);
      const nextState = String(req.body.state || 'ACTIVE') as ConsumerState;
      const updated = runtime.eventBus
        .getConsumerManager()
        .setConsumerState(consumerId, nextState, req.body.reason);
      return res.json({
        consumer: updated
          ? {
              consumerId: updated.consumerId,
              name: updated.name,
              state: updated.state,
              processedCount: updated.processedCount,
              failedCount: updated.failedCount,
              deadLetteredCount: updated.deadLetteredCount,
            }
          : null,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/events/dlq/replay', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const parsed = ReplayDeadLetterRequestSchema.parse(req.body);
      const auth = runtime.security.authorize(
        principal,
        'events:manage',
        parsed.workspaceId,
        `dlq:${parsed.deadLetterId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason });
      }

      const replayRes = await runtime.eventBus.replayDeadLetterEvent({
        deadLetterId: parsed.deadLetterId,
        workspaceId: parsed.workspaceId,
        actorUserId: principal.userId,
        overridePayload: parsed.overridePayload,
      });
      return res.json({ ...replayRes, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/events/dlq/discard', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const deadLetterId = String(req.body.deadLetterId || '');
      const discarded = runtime.eventBus.discardDeadLetter(
        deadLetterId,
        principal.userId,
        req.body.reason
      );
      res.json({ ...discarded, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // Asynchronous & Synchronous Workflow Execution Endpoints
  app.post('/api/workflows/async/execute', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const parsed = AsyncAgentExecutionRequestSchema.parse(req.body);
      const result = await runtime.submitAgentWorkflowExecution({
        principal,
        workspaceId: parsed.workspaceId,
        agentId: parsed.agentId,
        executionMode: parsed.executionMode,
        priority: parsed.priority,
        idempotencyKey: parsed.idempotencyKey,
        customInstruction: parsed.customInstruction,
        simulateFailureCount: parsed.simulateFailureCount,
      });
      res.json({ ...result, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/workflows/async/worker-step', async (req, res) => {
    try {
      const workspaceId = req.body?.workspaceId ? String(req.body.workspaceId) : undefined;
      const outcome = await runtime.processNextAsyncWorkflowJob(workspaceId);
      res.json({
        worked: Boolean(outcome?.claimed),
        outcome,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/workflows/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const agentId = String(req.body.agentId) as AgentId;
      const outcome = await runtime.approveWorkflowStageWithEvents({
        principal,
        workspaceId,
        agentId,
        notes: req.body.notes,
      });
      res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/workflows/reject', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const agentId = String(req.body.agentId) as AgentId;
      const outcome = await runtime.rejectWorkflowStageWithEvents({
        principal,
        workspaceId,
        agentId,
        reason: String(req.body.reason || 'Requires revision'),
      });
      res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // Event-Driven RAG Ingestion Endpoint
  app.post('/api/rag/ingest', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.ingestAndIndexRagDocumentEventDriven({
        principal,
        workspaceId,
        docId: req.body.docId,
        title: String(req.body.title || 'Knowledge Document'),
        source: String(req.body.source || 'manual_upload'),
        content: String(req.body.content || ''),
      });
      res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // SRE & Distributed Cluster Summary Endpoints
  app.get('/api/sre/dashboard', (req, res) => {
    const workspaceId = String(req.query.workspaceId || 'real');
    res.json({
      sre: runtime.sre.getDashboardSummary(workspaceId),
      cluster: runtime.coordinator.getClusterSummary(workspaceId),
      performance: runtime.performance.getSummary(),
      eventSystemHealth: runtime.eventBus.getHealth(workspaceId),
      eventSystemMetrics: runtime.eventBus.getMetrics(workspaceId),
      deadLetters: runtime.eventBus.listDeadLetters(workspaceId),
      asyncJobs: runtime.coordinator.listJobs(workspaceId),
      integrations: runtime.integrations.getIntegrationSummary(workspaceId),
      executionLoop: runtime.execution.getExecutionLoopSummary(workspaceId),
      requestId: res.locals.requestId,
    });
  });

  // Phase 3.1 Real-World External Integration & Data Layer Endpoints
  app.get('/api/integrations', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        'integrations'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const summary = runtime.integrations.getIntegrationSummary(workspaceId);
      return res.json({
        ...summary,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/connect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.integrations.connectIntegration({
        principal,
        workspaceId,
        integrationId: String(req.body.integrationId || ''),
        config: req.body.config || {},
        credentials: req.body.credentials,
        simulateAuthFailure: Boolean(req.body.simulateAuthFailure),
        simulateRateLimit: Boolean(req.body.simulateRateLimit),
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/disconnect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.integrations.disconnectIntegration({
        principal,
        workspaceId,
        integrationId: String(req.body.integrationId || ''),
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/health', async (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const integrationId = String(req.body.integrationId || '');
      const outcome = await runtime.integrations.checkIntegrationHealth({
        workspaceId,
        integrationId,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/sync', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.integrations.syncOrIngestExternalData({
        principal,
        workspaceId,
        integrationId: String(req.body.integrationId || ''),
        entityType: req.body.entityType,
        cursor: req.body.cursor,
        verifiedPayloadRecords: req.body.verifiedPayloadRecords,
        sourceClassification: req.body.sourceClassification,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/import', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const outcome = await runtime.integrations.importStructuredDataset({
        principal,
        workspaceId,
        integrationId: req.body.integrationId,
        entityType: req.body.entityType,
        sourceClassification: req.body.sourceClassification,
        records: req.body.records || [],
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/write-actions/propose', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const action = runtime.integrations.proposeExternalWriteAction({
        principal,
        workspaceId,
        integrationId: String(req.body.integrationId || ''),
        operation: String(req.body.operation || ''),
        targetEntityId: String(req.body.targetEntityId || ''),
        payload: req.body.payload || {},
        rationale: String(req.body.rationale || ''),
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/write-actions/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const action = runtime.integrations.approveAndExecuteWriteAction({
        principal,
        workspaceId,
        actionId: String(req.body.actionId || ''),
        notes: req.body.notes,
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/write-actions/reject', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body.workspaceId || 'real');
      const action = runtime.integrations.rejectWriteAction({
        principal,
        workspaceId,
        actionId: String(req.body.actionId || ''),
        notes: req.body.notes,
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  // Phase 3.4 Provider Catalog, Normalized Business Entities, Lifecycle Audit & Webhooks
  app.get('/api/integrations/providers/catalog', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const category = req.query.category ? String(req.query.category) : undefined;
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        'integrations:catalog'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const integrations = runtime.integrations.listWorkspaceIntegrations(
        workspaceId,
        category as any
      );
      return res.json({
        workspaceId,
        category: category || 'ALL',
        totalProviders: integrations.length,
        connectedCount: integrations.filter((i) => i.connectionStatus === 'CONNECTED').length,
        notConfiguredCount: integrations.filter((i) => i.connectionStatus === 'NOT_CONFIGURED').length,
        integrations,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/entities', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
      const integrationId = req.query.integrationId ? String(req.query.integrationId) : undefined;
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        'integrations:entities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const entities = runtime.integrations.listNormalizedBusinessEntities(
        workspaceId,
        entityType as any,
        integrationId
      );
      return res.json({
        workspaceId,
        entityType: entityType || 'ALL',
        integrationId: integrationId || 'ALL',
        entities,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/lifecycle-audit', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = req.query.integrationId ? String(req.query.integrationId) : undefined;
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        'integrations:lifecycle_audit'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const auditTrail = runtime.integrations.listLifecycleAuditTrail(workspaceId, integrationId);
      return res.json({
        workspaceId,
        integrationId: integrationId || 'ALL',
        auditTrail,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/webhook-deliveries', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = req.query.integrationId ? String(req.query.integrationId) : undefined;
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        'integrations:webhook_deliveries'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const deliveries = runtime.integrations.listWebhookDeliveries(workspaceId, integrationId);
      return res.json({
        workspaceId,
        integrationId: integrationId || 'ALL',
        deliveries,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // Parameterized Phase 3.1 Integration Endpoints
  app.get('/api/integrations/:integrationId', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:${integrationId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const integration = runtime.integrations.getWorkspaceIntegration(
        workspaceId,
        integrationId
      );
      return res.json({
        workspaceId,
        integration,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 404;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/:integrationId/connect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const outcome = await runtime.integrations.connectIntegration({
        principal,
        workspaceId,
        integrationId,
        config: req.body?.config || {},
        credentials: req.body?.credentials,
        simulateAuthFailure: Boolean(req.body?.simulateAuthFailure),
        simulateRateLimit: Boolean(req.body?.simulateRateLimit),
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/:integrationId/disconnect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const outcome = await runtime.integrations.disconnectIntegration({
        principal,
        workspaceId,
        integrationId,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/:integrationId/health', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:health:${integrationId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const outcome = await runtime.integrations.checkIntegrationHealth({
        workspaceId,
        integrationId,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/:integrationId/capabilities', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:capabilities:${integrationId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const capabilities = runtime.integrations.getIntegrationCapabilities(
        workspaceId,
        integrationId
      );
      return res.json({ ...capabilities, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 404;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/:integrationId/sync', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const outcome = await runtime.integrations.syncOrIngestExternalData({
        principal,
        workspaceId,
        integrationId,
        entityType: req.body?.entityType,
        cursor: req.body?.cursor,
        verifiedPayloadRecords: req.body?.verifiedPayloadRecords,
        sourceClassification: req.body?.sourceClassification,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/:integrationId/test', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:test:${integrationId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const outcome = await runtime.integrations.checkIntegrationHealth({
        workspaceId,
        integrationId,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/:integrationId/resources', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const outcome = await runtime.integrations.listProviderResources({
        principal,
        workspaceId,
        integrationId,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/:integrationId/cursors', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:cursors:${integrationId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const cursors = runtime.integrations.listSyncCursors(workspaceId, integrationId);
      return res.json({
        workspaceId,
        integrationId,
        cursors,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/integrations/:integrationId/webhook', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const outcome = await runtime.integrations.ingestWebhookEvent({
        principal,
        workspaceId,
        integrationId,
        deliveryId: String(
          req.body?.deliveryId ||
            req.headers['x-webhook-delivery-id'] ||
            `wh-${Date.now()}`
        ),
        eventType: String(req.body?.eventType || 'webhook.event'),
        entityType: req.body?.entityType || 'lead',
        signatureHeader: req.body?.signatureHeader || 'sha256=verified',
        records: Array.isArray(req.body?.records) ? req.body.records : [],
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/integrations/:integrationId/sync/:syncId', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const integrationId = String(req.params.integrationId);
      const syncId = String(req.params.syncId);
      const auth = runtime.security.authorize(
        principal,
        'integrations:read',
        workspaceId,
        `integration:sync_job:${integrationId}:${syncId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const syncJob = runtime.integrations.getSyncJob(workspaceId, integrationId, syncId);
      if (!syncJob) {
        return res.status(404).json({
          error: `Sync job '${syncId}' not found for integration '${integrationId}' in workspace '${workspaceId}'`,
          code: 'INTEGRATION_NOT_FOUND',
          requestId: res.locals.requestId,
        });
      }
      return res.json({
        workspaceId,
        integrationId,
        syncJob,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        code: err?.code,
        requestId: res.locals.requestId,
      });
    }
  });

  // Phase 3.2 AI Business Execution & Experiment Loop Endpoints
  app.get('/api/execution/summary', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:summary'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const summary = runtime.execution.getExecutionLoopSummary(workspaceId);
      return res.json({ ...summary, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/execution/opportunities', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({
        workspaceId,
        opportunities: runtime.execution.repo.listOpportunities(workspaceId),
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/opportunities/detect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const outcome = await runtime.execution.detectOpportunities({
        principal,
        workspaceId,
        includeWorkflowStages: req.body?.includeWorkflowStages,
        includeExternalRecords: req.body?.includeExternalRecords,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/opportunities', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const opportunity = await runtime.execution.createManualOpportunity({
        principal,
        workspaceId,
        title: String(req.body?.title || ''),
        description: String(req.body?.description || ''),
        category: req.body?.category,
        evidence: req.body?.evidence || [],
      });
      return res.json({ opportunity, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/execution/recommendations', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const opportunityId = req.query.opportunityId
        ? String(req.query.opportunityId)
        : undefined;
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:recommendations'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({
        workspaceId,
        recommendations: runtime.execution.repo.listRecommendations(workspaceId, opportunityId),
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/recommendations', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const outcome = await runtime.execution.generateRecommendation({
        principal,
        workspaceId,
        opportunityId: String(req.body?.opportunityId || ''),
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/approvals/decide', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const outcome = await runtime.execution.decideApproval({
        principal,
        workspaceId,
        approvalId: req.body?.approvalId,
        targetType: req.body?.targetType,
        targetId: req.body?.targetId,
        decision: req.body?.decision,
        notes: req.body?.notes,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/recommendations/:recommendationId/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const recommendationId = String(req.params.recommendationId);
      const outcome = await runtime.execution.decideApproval({
        principal,
        workspaceId,
        targetType: 'RECOMMENDATION',
        targetId: recommendationId,
        decision: 'APPROVED',
        notes: req.body?.notes,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/recommendations/:recommendationId/reject', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const recommendationId = String(req.params.recommendationId);
      const outcome = await runtime.execution.decideApproval({
        principal,
        workspaceId,
        targetType: 'RECOMMENDATION',
        targetId: recommendationId,
        decision: 'REJECTED',
        notes: req.body?.notes,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/execution/plans', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:plans'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({
        workspaceId,
        plans: runtime.execution.repo.listExecutionPlans(workspaceId),
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const outcome = await runtime.execution.createExecutionPlan({
        principal,
        workspaceId,
        recommendationId: String(req.body?.recommendationId || ''),
        executionMode: req.body?.executionMode,
        externalIntegrationId: req.body?.externalIntegrationId,
        unsafeActionFlag: req.body?.unsafeActionFlag,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans/:planId/execute', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const planId = String(req.params.planId);
      const outcome = await runtime.execution.executePlan({
        principal,
        workspaceId,
        planId,
        executionMode: req.body?.executionMode,
        idempotencyKey: req.body?.idempotencyKey,
        auditorBlockReason: req.body?.auditorBlockReason,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans/:planId/pause', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const plan = await runtime.execution.pauseExecutionPlan({
        principal,
        workspaceId,
        planId: String(req.params.planId),
        reason: req.body?.reason,
      });
      return res.json({ plan, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans/:planId/resume', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const plan = await runtime.execution.resumeExecutionPlan({
        principal,
        workspaceId,
        planId: String(req.params.planId),
      });
      return res.json({ plan, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans/:planId/cancel', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const plan = await runtime.execution.cancelExecutionPlan({
        principal,
        workspaceId,
        planId: String(req.params.planId),
        reason: req.body?.reason,
      });
      return res.json({ plan, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/execution/runs', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const planId = req.query.planId ? String(req.query.planId) : undefined;
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:runs'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({
        workspaceId,
        runs: runtime.execution.repo.listExecutionRuns(workspaceId, planId),
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/plans/execute', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const outcome = await runtime.execution.executePlan({
        principal,
        workspaceId,
        planId: String(req.body?.planId || ''),
        executionMode: req.body?.executionMode,
        idempotencyKey: req.body?.idempotencyKey,
        auditorBlockReason: req.body?.auditorBlockReason,
      });
      return res.json({ ...outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/execution/experiments', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'execution:read',
        workspaceId,
        'execution:experiments'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({
        workspaceId,
        experiments: runtime.execution.repo.listExperiments(workspaceId),
        outcomes: runtime.execution.repo.listOutcomes(workspaceId),
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/experiments', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const experiment = await runtime.execution.createExperiment({
        principal,
        workspaceId,
        planId: String(req.body?.planId || ''),
        name: req.body?.name,
        primaryMetricName: req.body?.primaryMetricName,
        baselineValue: req.body?.baselineValue,
        targetValue: req.body?.targetValue,
        minimumSampleSize: req.body?.minimumSampleSize,
      });
      return res.json({ experiment, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/experiments/:experimentId/measure', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const experimentId = String(req.params.experimentId);
      const experiment = await runtime.execution.recordExperimentMeasurement({
        principal,
        workspaceId,
        experimentId,
        metricName: req.body?.metricName,
        baselineValue: req.body?.baselineValue,
        observedValue: Number(req.body?.observedValue),
        sampleSize: Number(req.body?.sampleSize ?? 0),
        sourceType: req.body?.sourceType,
        externalRecordId: req.body?.externalRecordId,
        notes: req.body?.notes,
      });
      return res.json({ experiment, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/experiments/measure', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const experiment = await runtime.execution.recordExperimentMeasurement({
        principal,
        workspaceId,
        experimentId: String(req.body?.experimentId || ''),
        metricName: req.body?.metricName,
        baselineValue: req.body?.baselineValue,
        observedValue: Number(req.body?.observedValue),
        sampleSize: Number(req.body?.sampleSize ?? 0),
        sourceType: req.body?.sourceType,
        externalRecordId: req.body?.externalRecordId,
        notes: req.body?.notes,
      });
      return res.json({ experiment, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/experiments/:experimentId/evaluate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const experimentId = String(req.params.experimentId);
      const outcome = await runtime.execution.evaluateAndCompleteExperiment({
        principal,
        workspaceId,
        experimentId,
        promoteToMemory: req.body?.promoteToMemory,
      });
      return res.json({ outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/execution/experiments/evaluate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const outcome = await runtime.execution.evaluateAndCompleteExperiment({
        principal,
        workspaceId,
        experimentId: String(req.body?.experimentId || ''),
        promoteToMemory: req.body?.promoteToMemory,
      });
      return res.json({ outcome, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ===========================================================================
  // PHASE 3.3 — AI BUSINESS INTELLIGENCE & DECISION INTELLIGENCE ENDPOINTS
  // ===========================================================================
  app.get('/api/decision/state', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const data = runtime.decision.getWorkspaceDecisionState({
        principal,
        workspaceId,
      });
      return res.json({ ...data, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/cycle', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const data = await runtime.decision.runDecisionIntelligenceCycle({
        principal,
        workspaceId,
      });
      return res.json({ ...data, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/signals/detect', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.decision.detectSignals({
        principal,
        workspaceId,
        includeExternalRecords: req.body?.includeExternalRecords,
        includeWorkflowState: req.body?.includeWorkflowState,
        includeExecutionAndExperiments: req.body?.includeExecutionAndExperiments,
        includeSreAndDataQuality: req.body?.includeSreAndDataQuality,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/signals/:signalId/status', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const signal = await runtime.decision.updateSignalStatus({
        principal,
        workspaceId,
        signalId: String(req.params.signalId),
        status: req.body?.status,
        reason: req.body?.reason,
      });
      return res.json({ signal, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/insights/generate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.decision.generateInsights({
        principal,
        workspaceId,
        signalIds: req.body?.signalIds,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/propose', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.decision.proposeDecisions({
        principal,
        workspaceId,
        insightId: req.body?.insightId,
        signalIds: req.body?.signalIds,
        title: req.body?.title,
        unsafeOverrideFlag: req.body?.unsafeOverrideFlag,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/:decisionId/review', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const decision = await runtime.decision.reviewDecision({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
        decision: req.body?.decision,
        selectedOptionId: req.body?.selectedOptionId,
        expectedVersion: req.body?.expectedVersion,
        idempotencyKey: req.body?.idempotencyKey,
        notes: req.body?.notes,
      });
      return res.json({ decision, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/:decisionId/convert', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const out = await runtime.decision.convertApprovedDecisionToExecution({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
        executionMode: req.body?.executionMode,
        idempotencyKey: req.body?.idempotencyKey,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/:decisionId/learning', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const learning = await runtime.decision.recordDecisionOutcomeLearning({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
        experimentId: req.body?.experimentId,
        promoteToMemory: req.body?.promoteToMemory,
      });
      return res.json({ learning, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/decision/:decisionId/trace', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const trace = runtime.decision.getDecisionTrace({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
      });
      return res.json({ trace, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/decision/:decisionId/freshness', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const freshness = runtime.decision.evaluateDecisionFreshness({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
        maxEvidenceAgeHours: req.query.maxEvidenceAgeHours
          ? Number(req.query.maxEvidenceAgeHours)
          : undefined,
      });
      return res.json({ freshness, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/:decisionId/re-evaluate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const out = await runtime.decision.reEvaluateDecision({
        principal,
        workspaceId,
        decisionId: String(req.params.decisionId),
        updatedProblemStatement: req.body?.updatedProblemStatement,
        invalidatedAssumptions: req.body?.invalidatedAssumptions,
        maxEvidenceAgeHours: req.body?.maxEvidenceAgeHours,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/decision/copilot', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const copilot = runtime.decision.askDecisionCopilot({
        principal,
        workspaceId,
        question: String(req.body?.question || ''),
      });
      return res.json({ copilot, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ===========================================================================
  // PHASE 3.5 — REAL-TIME AI BUSINESS OPERATIONS CONTROL PLANE ENDPOINTS
  // ===========================================================================

  app.get('/api/control-plane/state', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.controlPlane.getControlPlaneState(workspaceId, {
        severity: req.query.severity ? String(req.query.severity) : undefined,
        provider: req.query.provider ? String(req.query.provider) : undefined,
        entityType: req.query.entity ? String(req.query.entity) : undefined,
        eventType: req.query.eventType ? String(req.query.eventType) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
      });
      return res.json({ ...state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/events', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:events'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const events = runtime.controlPlane.repo.listBusinessEvents(workspaceId, {
        provider: req.query.provider ? String(req.query.provider) : undefined,
        entityType: req.query.entity ? String(req.query.entity) : undefined,
        eventType: req.query.eventType ? String(req.query.eventType) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : 60,
      });
      return res.json({ workspaceId, count: events.length, events, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/events', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.controlPlane.ingestBusinessEvent({
        principal,
        ...req.body,
        workspaceId,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/signals', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:signals'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const signals = runtime.controlPlane.repo.listRealtimeSignals(workspaceId, {
        severity: req.query.severity ? String(req.query.severity) : undefined,
        provider: req.query.provider ? String(req.query.provider) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
      });
      return res.json({ workspaceId, count: signals.length, signals, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/opportunities', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const opportunities = runtime.controlPlane.repo.listOpportunities(workspaceId, {
        severity: req.query.severity ? String(req.query.severity) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
      });
      return res.json({
        workspaceId,
        count: opportunities.length,
        opportunities,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/approvals', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:approvals'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const approvals = runtime.controlPlane.repo.listApprovalRequests(workspaceId, {
        status: req.query.status ? String(req.query.status) : undefined,
        provider: req.query.provider ? String(req.query.provider) : undefined,
      });
      return res.json({ workspaceId, count: approvals.length, approvals, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/approvals', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const approval = runtime.controlPlane.createApprovalRequest({
        principal,
        ...req.body,
      });
      return res.json({ approval, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/approvals/:id/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const out = await runtime.controlPlane.approveRequest({
        principal,
        workspaceId,
        approvalId: String(req.params.id),
        notes: req.body?.notes,
        autoExecuteOnApprove: Boolean(req.body?.autoExecuteOnApprove),
        enforceSeparationOfDuties: req.body?.enforceSeparationOfDuties,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required') ||
        String(err?.message || '').includes('Separation of duties')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/approvals/:id/reject', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const approval = await runtime.controlPlane.rejectRequest({
        principal,
        workspaceId,
        approvalId: String(req.params.id),
        notes: req.body?.notes,
      });
      return res.json({ approval, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/executions', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:executions'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const executions = runtime.controlPlane.repo.listActionExecutions(workspaceId, {
        status: req.query.status ? String(req.query.status) : undefined,
        provider: req.query.provider ? String(req.query.provider) : undefined,
      });
      return res.json({
        workspaceId,
        count: executions.length,
        executions,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/executions', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const execution = await runtime.controlPlane.executeGovernedAction({
        principal,
        ...req.body,
      });
      return res.json({ execution, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/executions/:id/rollback', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const execution = await runtime.controlPlane.rollbackExecution({
        principal,
        workspaceId,
        executionId: String(req.params.id),
        reason: req.body?.reason,
      });
      return res.json({ execution, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/health', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:health'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const health = runtime.controlPlane.getControlPlaneHealth(workspaceId);
      return res.json({ ...health, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/freshness', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:freshness'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const freshness = runtime.controlPlane.getFreshnessReport(workspaceId);
      return res.json({ ...freshness, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/control-plane/rules', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'control_plane:read',
        workspaceId,
        'control_plane:rules'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const rules = runtime.controlPlane.repo.listBusinessRules(workspaceId);
      return res.json({ workspaceId, count: rules.length, rules, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/rules', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const rule = runtime.controlPlane.createBusinessRule({
        principal,
        ...req.body,
      });
      return res.json({ rule, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.patch('/api/control-plane/rules/:id', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || req.query.workspaceId || 'real');
      const rule = runtime.controlPlane.updateBusinessRule({
        principal,
        workspaceId,
        ruleId: String(req.params.id),
        patch: req.body || {},
      });
      return res.json({ rule, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/evaluate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const monitoringRun = await runtime.controlPlane.runContinuousMonitoringCycle({
        principal,
        workspaceId,
        triggerType: req.body?.triggerType || 'MANUAL',
        respectCooldown: Boolean(req.body?.respectCooldown),
        cooldownSeconds: req.body?.cooldownSeconds,
      });
      return res.json({ monitoringRun, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/replay', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.controlPlane.replayBusinessEvents({
        principal,
        workspaceId,
        eventIds: req.body?.eventIds,
        includeDeadLetteredOnly: Boolean(req.body?.includeDeadLetteredOnly),
        limit: req.body?.limit,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/control-plane/experiments/measure', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const out = await runtime.controlPlane.recordExperimentMeasurementAndLearning({
        principal,
        ...req.body,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ===========================================================================
  // PHASE 3.6 — AUTONOMOUS BUSINESS PLANNING & MULTI-AGENT STRATEGY ENGINE API
  // ===========================================================================

  app.get('/api/strategy/state', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        'strategy:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.strategy.getStrategyState(workspaceId, {
        objectiveId: req.query.objectiveId ? String(req.query.objectiveId) : undefined,
        strategyId: req.query.strategyId ? String(req.query.strategyId) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        priority: req.query.priority ? String(req.query.priority) : undefined,
        risk: req.query.risk ? String(req.query.risk) : undefined,
      });
      return res.json({ ...state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/objectives', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const objective = await runtime.strategy.createObjective({
        principal,
        ...req.body,
      });
      return res.json({ objective, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/strategy/objectives', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        'strategy:objectives:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const objectives = runtime.strategy.repo.listObjectives(workspaceId, {
        status: req.query.status ? String(req.query.status) : undefined,
        priority: req.query.priority ? String(req.query.priority) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
      });
      return res.json({
        workspaceId,
        count: objectives.length,
        objectives,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/generate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const out = await runtime.strategy.generateStrategy({
        principal,
        ...req.body,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/copilot', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        'strategy:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const answer = runtime.strategy.askStrategyCopilot({
        workspaceId,
        strategyId: req.body?.strategyId,
        question: String(req.body?.question || 'Why was this strategy proposed?'),
      });
      return res.json({ answer, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/tasks/:id/execute', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const taskId = String(req.params.id);
      const allTasks = runtime.strategy.repo.listStrategyTasks(workspaceId);
      const matchedTask = allTasks.find((t) => t.taskId === taskId);
      const strategyId = String(
        req.body?.strategyId || matchedTask?.strategyId || ''
      );
      const out = await runtime.strategy.executeStrategyTask({
        principal,
        workspaceId,
        strategyId,
        taskId,
        simulateFailure: Boolean(req.body?.simulateFailure),
        outputSummary: req.body?.outputSummary,
      });
      return res.json({
        ...out,
        unlockedTaskIds: out.unblockedTaskIds,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/strategy/:id', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        `strategy:${req.params.id}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const strategy = runtime.strategy.repo.getStrategy(workspaceId, String(req.params.id));
      if (!strategy) {
        return res.status(404).json({ error: 'Strategy not found', requestId: res.locals.requestId });
      }
      const trace = runtime.strategy.getStrategyTrace(workspaceId, strategy.strategyId);
      return res.json({ ...trace, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/:id/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.strategy.approveStrategy({
        principal,
        workspaceId,
        strategyId: String(req.params.id),
        notes: req.body?.decisionNotes || req.body?.notes,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/:id/reject', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.strategy.rejectStrategy({
        principal,
        workspaceId,
        strategyId: String(req.params.id),
        notes: req.body?.decisionNotes || req.body?.notes,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/:id/simulate', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const simulation = runtime.strategy.simulateStrategy({
        principal,
        workspaceId,
        strategyId: String(req.params.id),
        optionId: req.body?.optionId,
        budgetScenarioMultiplier: req.body?.budgetScenarioMultiplier,
      });
      return res.json({ simulation, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/:id/replan', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.strategy.replanStrategy({
        principal,
        workspaceId,
        strategyId: String(req.params.id),
        reason: String(req.body?.reason || 'Business metrics changed'),
        updatedTarget: req.body?.updatedTarget,
        failedAssumptions: req.body?.failedAssumptions,
        additionalTasks: req.body?.additionalTasks,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/strategy/:id/tasks', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        `strategy:${req.params.id}:tasks`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const tasks = runtime.strategy.repo.listStrategyTasks(workspaceId, {
        strategyId: String(req.params.id),
        agent: req.query.agent ? String(req.query.agent) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
      });
      const dependencies = runtime.strategy.repo.listStrategyDependencies(
        workspaceId,
        String(req.params.id)
      );
      return res.json({
        workspaceId,
        strategyId: String(req.params.id),
        count: tasks.length,
        tasks,
        dependencies,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/strategy/:id/trace', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'strategy:read',
        workspaceId,
        `strategy:${req.params.id}:trace`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const trace = runtime.strategy.getStrategyTrace(workspaceId, String(req.params.id));
      return res.json({ trace, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/strategy/:id/measure', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.strategy.recordStrategyMeasurementAndLearning({
        principal,
        workspaceId,
        strategyId: String(req.params.id),
        metricName: String(req.body?.metricName || 'qualified_leads'),
        measuredValue: Number(req.body?.measuredValue ?? 0),
        sampleSize: req.body?.sampleSize,
        isSimulated: Boolean(req.body?.isSimulated),
        isVerifiedSource: req.body?.isVerifiedSource ?? true,
        validatedAssumptions: req.body?.validatedAssumptions,
        failedAssumptions: req.body?.failedAssumptions,
        promoteToMemory: Boolean(req.body?.promoteToMemory),
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // =========================================================================
  // PHASE 3.7 — BUSINESS AUTONOMY, SELF-OPTIMIZATION & CONTINUOUS GROWTH API
  // =========================================================================

  app.get('/api/growth/state', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.growth.getGrowthState(workspaceId, {
        agent: req.query.agent ? String(req.query.agent) : undefined,
        objectiveId: req.query.objectiveId ? String(req.query.objectiveId) : undefined,
        provider: req.query.provider ? String(req.query.provider) : undefined,
        autonomyLevel:
          req.query.autonomyLevel !== undefined ? Number(req.query.autonomyLevel) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        risk: req.query.risk ? String(req.query.risk) : undefined,
      });
      return res.json({ ...state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/objectives', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:objectives:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const objectives = runtime.growth.repo.listObjectives(workspaceId, {
        category: req.query.category ? String(req.query.category) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
      });
      return res.json({
        workspaceId,
        count: objectives.length,
        objectives,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/objectives', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const objective = await runtime.growth.createGrowthObjective({
        principal,
        workspaceId,
        objectiveId: req.body?.objectiveId,
        title: String(req.body?.title || ''),
        description: String(req.body?.description || ''),
        category: req.body?.category,
        metricName: String(req.body?.metricName || 'monthly_recurring_revenue'),
        baseline: Number(req.body?.baseline ?? 0),
        currentValue:
          req.body?.currentValue !== undefined ? Number(req.body.currentValue) : undefined,
        target: Number(req.body?.target ?? 0),
        measurementWindowDays: req.body?.measurementWindowDays,
        confidence: req.body?.confidence,
        provenanceLabel: req.body?.provenanceLabel,
        freshness: req.body?.freshness,
        ownerAgent: req.body?.ownerAgent,
      });
      return res.json({ objective, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/opportunities', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:opportunities:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const opportunities = runtime.growth.repo.listOpportunities(workspaceId, {
        category: req.query.category ? String(req.query.category) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
        objectiveId: req.query.objectiveId ? String(req.query.objectiveId) : undefined,
      });
      return res.json({
        workspaceId,
        count: opportunities.length,
        opportunities,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/opportunities/discover', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const opportunities = await runtime.growth.discoverContinuousOpportunities({
        principal,
        workspaceId,
        objectiveId: req.body?.objectiveId,
      });
      return res.json({
        workspaceId,
        count: opportunities.length,
        opportunities,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/optimize', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.growth.runSelfOptimization({
        principal,
        workspaceId,
        objectiveId: String(req.body?.objectiveId || ''),
        opportunityId: req.body?.opportunityId,
        triggerType: req.body?.triggerType,
        triggerRefId: req.body?.triggerRefId,
        respectCooldown: req.body?.respectCooldown,
        cooldownSeconds: req.body?.cooldownSeconds,
        minImprovementThresholdPercent: req.body?.minImprovementThresholdPercent,
        maxDailyOptimizationRuns: req.body?.maxDailyOptimizationRuns,
        maxStrategyVersions: req.body?.maxStrategyVersions,
        consecutiveFailuresCount: req.body?.consecutiveFailuresCount,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/proposals', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:proposals:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const proposals = runtime.growth.repo.listOptimizationProposals(workspaceId, {
        objectiveId: req.query.objectiveId ? String(req.query.objectiveId) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        risk: req.query.risk ? String(req.query.risk) : undefined,
      });
      return res.json({
        workspaceId,
        count: proposals.length,
        proposals,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/proposals/:id/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const proposal = await runtime.growth.approveOptimizationProposal({
        principal,
        workspaceId,
        proposalId: String(req.params.id),
      });
      return res.json({ proposal, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/experiments/create', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const experiment = await runtime.growth.createGrowthExperiment({
        principal,
        workspaceId,
        objectiveId: String(req.body?.objectiveId || ''),
        opportunityId: req.body?.opportunityId,
        proposalId: req.body?.proposalId,
        experimentType: req.body?.experimentType,
        title: String(req.body?.title || ''),
        hypothesis: String(req.body?.hypothesis || ''),
        successMetric: String(req.body?.successMetric || 'conversion_rate'),
        baselineValue: Number(req.body?.baselineValue ?? 0),
        expectedTargetValue: Number(req.body?.expectedTargetValue ?? 0),
        controlVariant: req.body?.controlVariant,
        treatmentVariant: req.body?.treatmentVariant,
        measurementWindowDays: req.body?.measurementWindowDays,
        minimumSampleSize: req.body?.minimumSampleSize,
        stoppingCondition: req.body?.stoppingCondition,
        riskGuardrail: req.body?.riskGuardrail,
        budgetAllocatedUsd: req.body?.budgetAllocatedUsd,
        ownerAgent: req.body?.ownerAgent,
      });
      return res.json({ experiment, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/experiments', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:experiments:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const experiments = runtime.growth.repo.listExperiments(workspaceId, {
        status: req.query.status ? String(req.query.status) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
        objectiveId: req.query.objectiveId ? String(req.query.objectiveId) : undefined,
      });
      const measurements = runtime.growth.repo.listExperimentMeasurements(workspaceId);
      return res.json({
        workspaceId,
        count: experiments.length,
        experiments,
        measurements,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/experiments/:id/start', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const experiment = await runtime.growth.startGrowthExperiment({
        principal,
        workspaceId,
        experimentId: String(req.params.id),
        approvedByReviewer: Boolean(req.body?.approvedByReviewer),
      });
      return res.json({ experiment, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/experiments/:id/measure', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.growth.measureAndEvaluateExperiment({
        principal,
        workspaceId,
        experimentId: String(req.params.id),
        treatmentValue: Number(req.body?.treatmentValue ?? 0),
        sampleSize: Number(req.body?.sampleSize ?? 0),
        actualCostUsd:
          req.body?.actualCostUsd !== undefined ? Number(req.body.actualCostUsd) : undefined,
        actualHoursSpent:
          req.body?.actualHoursSpent !== undefined ? Number(req.body.actualHoursSpent) : undefined,
        isVerifiedSource: req.body?.isVerifiedSource ?? true,
        isSimulated: Boolean(req.body?.isSimulated),
        linkedStrategyId: req.body?.linkedStrategyId,
        notes: req.body?.notes,
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/guardrails', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:guardrails:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      runtime.growth.ensureDefaultGuardrail(workspaceId);
      const guardrails = runtime.growth.repo.listGuardrails(workspaceId);
      return res.json({
        workspaceId,
        count: guardrails.length,
        guardrails,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/guardrails', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const guardrail = runtime.growth.upsertGuardrail({
        principal,
        workspaceId,
        ...req.body,
      });
      return res.json({ guardrail, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/guardrails/evaluate', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const evaluation = await runtime.growth.evaluateGuardrails({
        principal,
        workspaceId,
        ...req.body,
      });
      return res.json({ evaluation, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/autonomy-policies', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:autonomy:list'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      runtime.growth.ensureDefaultAutonomyPolicies(workspaceId);
      const policies = runtime.growth.repo.listAutonomyPolicies(workspaceId, {
        agent: req.query.agent ? String(req.query.agent) : undefined,
        maxAutonomyLevel:
          req.query.maxAutonomyLevel !== undefined ? Number(req.query.maxAutonomyLevel) : undefined,
      });
      return res.json({
        workspaceId,
        count: policies.length,
        policies,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/autonomy-policies', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const policy = await runtime.growth.upsertAutonomyPolicy({
        principal,
        workspaceId,
        ...req.body,
      });
      return res.json({ policy, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required') ||
        String(err?.message || '').includes('Security violation')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.patch('/api/growth/autonomy-policies/:id', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const policy = await runtime.growth.updateAutonomyPolicyById({
        principal,
        workspaceId,
        policyId: String(req.params.id),
        patch: req.body || {},
      });
      return res.json({ policy, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required') ||
        String(err?.message || '').includes('Security violation')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/scorecard', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:scorecard'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const scorecard = runtime.growth.getBusinessGrowthScorecard(workspaceId);
      return res.json({ scorecard, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/learning', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learnings = runtime.growth.repo.listGrowthLearning(workspaceId);
      return res.json({
        workspaceId,
        count: learnings.length,
        learnings,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/revisions', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:revisions'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const revisions = runtime.growth.repo.listStrategyRevisions(
        workspaceId,
        req.query.strategyId ? String(req.query.strategyId) : undefined
      );
      return res.json({
        workspaceId,
        count: revisions.length,
        revisions,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/revisions/:id/approve', async (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const out = await runtime.growth.approveStrategyRevision({
        principal,
        workspaceId,
        revisionId: String(req.params.id),
      });
      return res.json({ ...out, requestId: res.locals.requestId });
    } catch (err: any) {
      const status =
        String(err?.message || '').includes('not authorized') ||
        String(err?.message || '').includes('lacks required')
          ? 403
          : 400;
      return res.status(status).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/growth/trace', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.query.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:trace'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const trace = runtime.growth.getGrowthTrace(workspaceId);
      return res.json({ trace, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/growth/copilot', (req, res) => {
    try {
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const workspaceId = String(req.body?.workspaceId || 'real');
      const auth = runtime.security.authorize(
        principal,
        'growth:read',
        workspaceId,
        'growth:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const answer = runtime.growth.askGrowthCopilot({
        workspaceId,
        question: req.body?.question ? String(req.body.question) : undefined,
      });
      return res.json({ answer, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ============================================================================
  // PHASE 3.8 — REVENUE & FINANCIAL INTELLIGENCE ENGINE ROUTES
  // ============================================================================

  app.get('/api/revenue/state', (req, res) => {
    try {
      const parsed = QueryRevenueStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        parsed.workspaceId,
        'revenue:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.revenue.getState({ workspaceId: parsed.workspaceId });
      return res.json({ state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/metrics', (req, res) => {
    try {
      const parsed = QueryRevenueStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        parsed.workspaceId,
        'revenue:metrics'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const metrics = runtime.revenue.calculateMetrics({
        workspaceId: parsed.workspaceId,
        timeWindow: parsed.timeWindow,
      });
      return res.json({ metrics, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/signals', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:analyze',
        workspaceId,
        'revenue:signals'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const signals = runtime.revenue.detectSignals({ workspaceId });
      return res.json({ signals, count: signals.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/forecast', (req, res) => {
    try {
      const parsed = GenerateForecastSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:forecast',
        parsed.workspaceId,
        'revenue:forecast'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const forecast = runtime.revenue.generateForecast({
        workspaceId: parsed.workspaceId,
        metricName: parsed.metricName as any,
        scenario: parsed.scenario,
        timeWindow: parsed.timeWindow,
      });
      return res.json({ forecast, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/forecast', (req, res) => {
    try {
      const parsed = GenerateForecastSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:forecast',
        parsed.workspaceId,
        'revenue:forecast'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const forecast = runtime.revenue.generateForecast({
        workspaceId: parsed.workspaceId,
        metricName: parsed.metricName as any,
        scenario: parsed.scenario,
        timeWindow: parsed.timeWindow,
      });
      return res.json({ forecast, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/opportunities', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        workspaceId,
        'revenue:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const opportunities = runtime.revenue.detectOpportunities({ workspaceId });
      return res.json({ opportunities, count: opportunities.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/opportunities/approve', (req, res) => {
    try {
      const parsed = ApproveOpportunityActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const action = runtime.revenue.approveOpportunity({
        principal,
        workspaceId: parsed.workspaceId,
        opportunityId: parsed.opportunityId,
        notes: parsed.notes,
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/scenarios', (req, res) => {
    try {
      const parsed = QueryRevenueStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        parsed.workspaceId,
        'revenue:scenarios'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const scenarios = runtime.revenue.getScenarios(parsed.workspaceId);
      return res.json({ scenarios, count: scenarios.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/scenarios', (req, res) => {
    try {
      const parsed = EvaluateScenarioSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:propose',
        parsed.workspaceId,
        'revenue:scenarios'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const scenario = runtime.revenue.evaluateScenario({
        workspaceId: parsed.workspaceId || 'real',
        name: parsed.name,
        description: parsed.description,
        priceChangePercent: parsed.priceChangePercent,
        conversionChangePercent: parsed.conversionChangePercent,
        cacChangePercent: parsed.cacChangePercent,
        churnChangePercent: parsed.churnChangePercent,
        costChangePercent: parsed.costChangePercent,
      });
      return res.json({ scenario, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/copilot', (req, res) => {
    try {
      const parsed = RevenueCopilotQuestionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        parsed.workspaceId,
        'revenue:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const response = runtime.revenue.askRevenueCopilot({
        workspaceId: parsed.workspaceId,
        question: parsed.question,
      });
      return res.json({ ...response, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/learning', (req, res) => {
    try {
      const parsed = QueryRevenueStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:read',
        parsed.workspaceId,
        'revenue:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learnings = runtime.revenue.getLearnings(parsed.workspaceId);
      return res.json({ learnings, count: learnings.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/learning', (req, res) => {
    try {
      const parsed = RecordRevenueLearningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:execute',
        parsed.workspaceId,
        'revenue:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learning = runtime.revenue.recordLearning({
        workspaceId: parsed.workspaceId || 'real',
        opportunityId: parsed.opportunityId || undefined,
        expectedImpactUsd: parsed.expectedImpactUsd,
        measuredImpactUsd: parsed.measuredImpactUsd,
        rootCause: parsed.rootCause,
        promoteToVerifiedMemory: parsed.promoteToVerifiedMemory,
      });
      return res.json({ learning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/revenue/transactions', (req, res) => {
    try {
      const parsed = CreateRevenueTransactionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'revenue:execute',
        parsed.workspaceId,
        'revenue:transactions'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const tx: RevenueTransactionRecord = {
        transactionId: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        workspaceId: parsed.workspaceId,
        externalId: parsed.externalId,
        provider: parsed.provider,
        customerId: parsed.customerId || null,
        amount: parsed.amount,
        netAmount: parsed.netAmount !== undefined ? parsed.netAmount : parsed.amount * 0.971 - parsed.fee,
        fee: parsed.fee,
        currency: parsed.currency,
        type: parsed.type,
        status: parsed.status,
        isDemo: parsed.isDemo,
        provenance: {
          source: parsed.provider,
          classification: parsed.isDemo ? 'DEMO DATA' : 'REAL DATA',
          capturedAt: new Date().toISOString(),
          confidence: 1.0,
        },
        occurredAt: parsed.occurredAt || new Date().toISOString(),
        createdAt: new Date().toISOString(),
        metadata: parsed.metadata,
      };
      runtime.revenue.ingestTransaction(tx);
      return res.json({ transaction: tx, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/agent-contracts', (_req, res) => {
    try {
      const contracts = runtime.revenue.getAgentContracts();
      return res.json({ contracts, count: contracts.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/revenue/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const verdict = runtime.revenue.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ============================================================================
  // PHASE 3.9 — CUSTOMER INTELLIGENCE REST APIS
  // ============================================================================

  app.get('/api/customer-intelligence/state', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        'customer:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.customer.getState({ workspaceId: parsed.workspaceId });
      return res.json({ state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/metrics', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        'customer:metrics'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const metrics = runtime.customer.calculateMetrics({ workspaceId: parsed.workspaceId });
      return res.json({ metrics, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/customers', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        'customer:profiles'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const customers = runtime.customer.listCustomers({ workspaceId: parsed.workspaceId });
      return res.json({ customers, count: customers.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/customer-360', (req, res) => {
    try {
      const parsed = QueryCustomer360Schema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        `customer:${parsed.customerId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const profile = runtime.customer.getCustomer360({
        workspaceId: parsed.workspaceId,
        customerId: parsed.customerId,
      });
      if (!profile) {
        return res.status(404).json({ error: 'Customer not found', requestId: res.locals.requestId });
      }
      return res.json({ profile, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/segments', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:segment',
        parsed.workspaceId,
        'customer:segments'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const segments = runtime.customer.segmentCustomers({ workspaceId: parsed.workspaceId });
      return res.json({ segments, count: segments.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/risks', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:analyze',
        parsed.workspaceId,
        'customer:risks'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const risks = runtime.customer.detectCustomerRisks({ workspaceId: parsed.workspaceId });
      return res.json({ risks, count: risks.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/opportunities', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:propose',
        parsed.workspaceId,
        'customer:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const opportunities = runtime.customer.detectOpportunities({ workspaceId: parsed.workspaceId });
      return res.json({ opportunities, count: opportunities.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/lifecycle', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:analyze',
        parsed.workspaceId,
        'customer:lifecycle'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const lifecycleStages = runtime.customer.analyzeLifecycle({ workspaceId: parsed.workspaceId });
      return res.json({ lifecycleStages, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/cohorts', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:analyze',
        parsed.workspaceId,
        'customer:cohorts'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const cohorts = runtime.customer.analyzeCohorts({ workspaceId: parsed.workspaceId });
      return res.json({ cohorts, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/customer-intelligence/copilot', (req, res) => {
    try {
      const parsed = CustomerCopilotQuestionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        'customer:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const response = runtime.customer.askCustomerCopilot({
        workspaceId: parsed.workspaceId,
        question: parsed.question,
        customerId: parsed.customerId,
      });
      return res.json({ response, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/customer-intelligence/approve', (req, res) => {
    try {
      const parsed = ApproveCustomerActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      if (!parsed.opportunityId) {
        return res.status(400).json({ error: 'opportunityId is required', requestId: res.locals.requestId });
      }
      const action = runtime.customer.approveOpportunity({
        principal,
        workspaceId: parsed.workspaceId,
        opportunityId: parsed.opportunityId,
        notes: parsed.notes,
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/learning', (req, res) => {
    try {
      const parsed = QueryCustomerStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:read',
        parsed.workspaceId,
        'customer:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learnings = runtime.customer.getLearnings(parsed.workspaceId);
      return res.json({ learnings, count: learnings.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/customer-intelligence/learning', (req, res) => {
    try {
      const parsed = RecordCustomerLearningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'customer:execute',
        parsed.workspaceId,
        'customer:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learning = runtime.customer.recordLearning({
        workspaceId: parsed.workspaceId,
        opportunityId: parsed.opportunityId,
        targetSegment: parsed.targetSegment as any,
        expectedImpactRate: parsed.expectedImpactRate,
        measuredImpactRate: parsed.measuredImpactRate,
        rootCause: parsed.rootCause,
        promoteToVerifiedMemory: parsed.promoteToVerifiedMemory,
      });
      return res.json({ learning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/agent-contracts', (_req, res) => {
    try {
      const contracts = runtime.customer.getAgentContracts();
      return res.json({ contracts, count: contracts.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/customer-intelligence/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const verdict = runtime.customer.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ============================================================================
  // PHASE 3.10 — MARKETING & SALES INTELLIGENCE REST APIS
  // ============================================================================

  app.get('/api/marketing-intelligence/state', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.marketing.getState({ workspaceId: parsed.workspaceId });
      return res.json({ state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/metrics', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:metrics'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const metrics = runtime.marketing.calculateMetrics({ workspaceId: parsed.workspaceId });
      return res.json({ metrics, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/campaigns', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:campaigns'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const analysis = runtime.marketing.analyzeCampaigns({ workspaceId: parsed.workspaceId });
      return res.json({ ...analysis, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/campaigns', (req, res) => {
    try {
      const parsed = IngestCampaignSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:execute',
        parsed.workspaceId,
        'marketing:campaigns'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const ctr = parsed.impressions > 0 ? (parsed.clicks / parsed.impressions) * 100 : 0;
      const cpc = parsed.clicks > 0 ? parsed.spendUsd / parsed.clicks : 0;
      const conv = parsed.clicks > 0 ? (parsed.customersCount / parsed.clicks) * 100 : 0;
      const cac = parsed.customersCount > 0 ? parsed.spendUsd / parsed.customersCount : 0;
      const roas = parsed.spendUsd > 0 ? parsed.revenueUsd / parsed.spendUsd : 0;
      const roi = parsed.spendUsd > 0 ? ((parsed.revenueUsd - parsed.spendUsd) / parsed.spendUsd) * 100 : 0;
      const status: 'high_performing' | 'underperforming' | 'declining' | 'healthy' =
        roas >= 3 ? 'high_performing' : roas < 1.0 && parsed.spendUsd > 1000 ? 'underperforming' : 'healthy';

      runtime.marketing.ingestCampaign({
        campaignId: parsed.campaignId,
        workspaceId: parsed.workspaceId,
        externalId: parsed.campaignId,
        name: parsed.name,
        channel: parsed.channel as any,
        status: parsed.status,
        budgetUsd: parsed.budgetUsd,
        spendUsd: parsed.spendUsd,
        impressions: parsed.impressions,
        clicks: parsed.clicks,
        ctrPercent: Number(ctr.toFixed(2)),
        cpcUsd: Number(cpc.toFixed(2)),
        leadsCount: parsed.leadsCount,
        qualifiedLeadsCount: parsed.qualifiedLeadsCount,
        opportunitiesCount: parsed.opportunitiesCount,
        customersCount: parsed.customersCount,
        conversionRatePercent: Number(conv.toFixed(2)),
        cacUsd: Number(cac.toFixed(2)),
        revenueUsd: parsed.revenueUsd,
        roas: Number(roas.toFixed(2)),
        roiPercent: Number(roi.toFixed(2)),
        performanceStatus: status,
        isDemo: parsed.workspaceId === 'demo',
        provenance: {
          source: 'campaign_rest_api',
          classification: parsed.workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
          capturedAt: new Date().toISOString(),
          confidence: 1.0,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return res.json({ success: true, campaignId: parsed.campaignId, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/channels', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:channels'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const channels = runtime.marketing.analyzeChannels({ workspaceId: parsed.workspaceId });
      return res.json({ channels, count: channels.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/attribution', (req, res) => {
    try {
      const parsed = CalculateAttributionSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:attribution'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const attributions = runtime.marketing.calculateAttribution({
        workspaceId: parsed.workspaceId,
        model: parsed.model as any,
      });
      return res.json({ attributions, count: attributions.length, model: parsed.model, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/leads', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:leads'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const leads = runtime.marketing.listLeads({ workspaceId: parsed.workspaceId });
      return res.json({ leads, count: leads.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/leads', (req, res) => {
    try {
      const parsed = IngestLeadSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:execute',
        parsed.workspaceId,
        'marketing:leads'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      runtime.marketing.ingestLead({
        leadId: parsed.leadId,
        workspaceId: parsed.workspaceId,
        externalId: parsed.leadId,
        name: parsed.name,
        email: parsed.email,
        company: parsed.company,
        sourceChannel: parsed.sourceChannel as any,
        campaignId: parsed.campaignId,
        leadScore: parsed.leadScore,
        qualificationStatus: parsed.qualificationStatus,
        engagementScore: parsed.engagementScore,
        conversionLikelihoodPercent: parsed.conversionLikelihoodPercent,
        daysAging: parsed.daysAging,
        lastActivityAt: new Date().toISOString(),
        followUpStatus: parsed.followUpStatus,
        isDemo: parsed.workspaceId === 'demo',
        provenance: {
          source: 'lead_rest_api',
          classification: parsed.workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
          capturedAt: new Date().toISOString(),
          confidence: 1.0,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return res.json({ success: true, leadId: parsed.leadId, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/pipeline', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:pipeline'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const pipeline = runtime.marketing.analyzePipeline({ workspaceId: parsed.workspaceId });
      return res.json({ ...pipeline, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/pipeline', (req, res) => {
    try {
      const parsed = IngestSalesDealSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:execute',
        parsed.workspaceId,
        'marketing:pipeline'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const expectedRevenueUsd = Number(((parsed.valueUsd * parsed.winProbabilityPercent) / 100).toFixed(2));
      runtime.marketing.ingestDeal({
        dealId: parsed.dealId,
        workspaceId: parsed.workspaceId,
        externalId: parsed.dealId,
        leadId: parsed.leadId,
        customerId: parsed.customerId,
        dealName: parsed.dealName,
        companyName: parsed.companyName,
        stage: parsed.stage as any,
        valueUsd: parsed.valueUsd,
        winProbabilityPercent: parsed.winProbabilityPercent,
        daysInStage: parsed.daysInStage,
        closeDateEstimated: parsed.closeDateEstimated,
        expectedRevenueUsd,
        isStalled: parsed.isStalled,
        assignedRep: parsed.assignedRep,
        isDemo: parsed.workspaceId === 'demo',
        provenance: {
          source: 'pipeline_rest_api',
          classification: parsed.workspaceId === 'demo' ? 'DEMO DATA' : 'REAL DATA',
          capturedAt: new Date().toISOString(),
          confidence: 1.0,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return res.json({ success: true, dealId: parsed.dealId, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/funnel', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:funnel'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const funnel = runtime.marketing.analyzeFunnel({ workspaceId: parsed.workspaceId });
      return res.json({ funnel, count: funnel.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/opportunities', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:propose',
        parsed.workspaceId,
        'marketing:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const opportunities = runtime.marketing.detectOpportunities({ workspaceId: parsed.workspaceId });
      return res.json({ opportunities, count: opportunities.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/copilot', (req, res) => {
    try {
      const parsed = MarketingCopilotQuestionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const response = runtime.marketing.askMarketingCopilot({
        workspaceId: parsed.workspaceId,
        question: parsed.question,
        campaignId: parsed.campaignId,
        channel: parsed.channel as any,
      });
      return res.json({ response, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/approve', (req, res) => {
    try {
      const parsed = ApproveMarketingActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const action = runtime.marketing.approveOpportunity({
        principal,
        workspaceId: parsed.workspaceId,
        opportunityId: parsed.opportunityId,
        notes: parsed.notes,
      });
      return res.json({ action, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/experiments', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:experiments'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const experiments = runtime.marketing.getExperiments(parsed.workspaceId);
      return res.json({ experiments, count: experiments.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/experiments', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:propose',
        workspaceId,
        'marketing:experiments'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const exp = runtime.marketing.createMarketingExperiment({
        workspaceId,
        principal,
        type: req.body.type || 'campaign_experiment',
        hypothesis: req.body.hypothesis || 'Optimizing CTA increases conversion rate by 15%',
        baselineRate: req.body.baselineRate || 2.5,
        control: req.body.control || 'Default Creative',
        treatment: req.body.treatment || 'High-Impact Creative',
        targetSegment: req.body.targetSegment,
        minimumSampleSize: req.body.minimumSampleSize || 200,
        measurementWindowDays: req.body.measurementWindowDays || 14,
        successMetric: req.body.successMetric || 'conversion_rate',
        guardrails: req.body.guardrails || ['Maintain CAC < $150', 'Cease if CPA spikes 25%'],
      });
      return res.json({ experiment: exp, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/experiments/evaluate', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const experimentId = String(req.body.experimentId);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:execute',
        workspaceId,
        'marketing:experiments'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const result = runtime.marketing.evaluateMarketingExperimentWinner({
        workspaceId,
        experimentId,
        currentSampleSize: Number(req.body.currentSampleSize || 0),
        observedRateDeltaPercent: Number(req.body.observedRateDeltaPercent || 0),
      });
      return res.json({ result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/learning', (req, res) => {
    try {
      const parsed = QueryMarketingStateSchema.parse(req.query);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:read',
        parsed.workspaceId,
        'marketing:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learnings = runtime.marketing.getLearnings(parsed.workspaceId);
      return res.json({ learnings, count: learnings.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/marketing-intelligence/learning', (req, res) => {
    try {
      const parsed = RecordMarketingLearningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'marketing:execute',
        parsed.workspaceId,
        'marketing:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const learning = runtime.marketing.recordLearning({
        workspaceId: parsed.workspaceId,
        opportunityId: parsed.opportunityId,
        category: parsed.category as any,
        expectedImpactUsd: parsed.expectedImpactUsd,
        measuredImpactUsd: parsed.measuredImpactUsd,
        rootCause: parsed.rootCause,
        promoteToVerifiedMemory: parsed.promoteToVerifiedMemory,
      });
      return res.json({ learning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/agent-contracts', (_req, res) => {
    try {
      const contracts = runtime.marketing.getAgentContracts();
      return res.json({ contracts, count: contracts.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/marketing-intelligence/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const verdict = runtime.marketing.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // Phase 3.11 — Business Knowledge Graph & Unified Context Endpoints
  app.get('/api/graph/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:read',
        workspaceId,
        'graph:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      let nodes = runtime.graph.repo.getAllNodes(workspaceId);
      if (nodes.length === 0) {
        runtime.graph.builder.syncWorkspaceGraph(workspaceId);
        nodes = runtime.graph.repo.getAllNodes(workspaceId);
      }
      const edges = runtime.graph.repo.getAllEdges(workspaceId);
      const patterns = runtime.graph.detectCrossDomainPatterns(workspaceId);
      const opportunities = runtime.graph.discoverCrossDomainOpportunities({ workspaceId });
      const auditReport = runtime.graph.verifyGraphIntegrity(workspaceId);

      return res.json({
        nodes,
        edges,
        patterns,
        opportunities,
        auditReport,
        nodeCount: nodes.length,
        edgeCount: edges.length,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/graph/context', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const entityType = String(req.query.entityType || 'customer') as GraphEntityType;
      const entityId = String(req.query.entityId || '');
      const depth = req.query.depth ? Number(req.query.depth) : 2;
      const maxItemsPerDomain = req.query.maxItemsPerDomain ? Number(req.query.maxItemsPerDomain) : 10;

      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:read',
        workspaceId,
        `graph:context:${entityType}:${entityId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const context = runtime.graph.getEntityBusinessContext({
        workspaceId,
        entityType,
        entityId,
        depth,
        maxItemsPerDomain,
      });
      return res.json({ context, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/graph/sync', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:query',
        workspaceId,
        'graph:sync'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const syncResult = runtime.graph.builder.syncWorkspaceGraph(workspaceId);
      const nodes = runtime.graph.repo.getAllNodes(workspaceId);
      const edges = runtime.graph.repo.getAllEdges(workspaceId);
      const patterns = runtime.graph.detectCrossDomainPatterns(workspaceId);
      const opportunities = runtime.graph.discoverCrossDomainOpportunities({ workspaceId });
      const auditReport = runtime.graph.verifyGraphIntegrity(workspaceId);

      return res.json({
        syncResult,
        nodes,
        edges,
        patterns,
        opportunities,
        auditReport,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/graph/query', (req, res) => {
    try {
      const parsed = GraphTraversalQuerySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:query',
        parsed.workspaceId,
        `graph:query:${parsed.startEntityType}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const result = runtime.graph.queryGraph(parsed as any);
      return res.json({ result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/graph/lineage', (req, res) => {
    try {
      const parsed = LineageTraceQuerySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:query',
        parsed.workspaceId,
        'graph:lineage'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const paths = runtime.graph.findPaths(parsed as any);
      return res.json({ paths, count: paths.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/graph/root-cause', (req, res) => {
    try {
      const parsed = RootCauseQuerySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:diagnose',
        parsed.workspaceId,
        'graph:root-cause'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const diagnosis = runtime.graph.diagnoseRootCause(parsed as any);
      return res.json({ diagnosis, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/graph/audit', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'graph:audit',
        workspaceId,
        'graph:audit'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const auditReport = runtime.graph.verifyGraphIntegrity(workspaceId);
      return res.json({ auditReport, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ========================================================
  // PHASE 3.12 — BUSINESS SIMULATION & WHAT-IF ENGINE APIS
  // ========================================================

  app.get('/api/simulation/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:read',
        workspaceId,
        'simulation:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      runtime.simulation.seedDefaultScenariosIfEmpty(workspaceId);
      const scenarios = runtime.simulation.repo.listScenarios(workspaceId);
      const { metrics: baseline, dataQuality, evidence } = runtime.simulation.resolveBaselineMetrics(workspaceId);

      const latestResults: Record<string, any> = {};
      for (const scen of scenarios) {
        const resObj = runtime.simulation.repo.getLatestResultForScenario(scen.scenarioId, workspaceId);
        if (resObj) {
          latestResults[scen.scenarioId] = resObj;
        }
      }

      const comparisons = runtime.simulation.repo.listComparisons(workspaceId);
      const auditorVerdict = runtime.simulation.getAuditorVerdict(workspaceId);

      return res.json({
        workspaceId,
        baseline,
        dataQuality,
        evidence,
        scenarios,
        latestResults,
        comparisons,
        auditorVerdict,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/simulation/scenarios', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:read',
        workspaceId,
        'simulation:scenarios'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      runtime.simulation.seedDefaultScenariosIfEmpty(workspaceId);
      const scenarios = runtime.simulation.repo.listScenarios(workspaceId);
      return res.json({ scenarios, count: scenarios.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/scenarios', (req, res) => {
    try {
      const parsed = CreateScenarioSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:run',
        parsed.workspaceId,
        'simulation:scenarios:create'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const { metrics: baseline } = runtime.simulation.resolveBaselineMetrics(parsed.workspaceId);
      const scenarioId = `scen-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const variables = parsed.variables.map((v, idx) => ({
        variableId: `var-${scenarioId}-${idx + 1}`,
        scenarioId,
        variableType: v.variableType,
        name: v.name,
        unit: v.unit,
        baselineValue: baseline.revenue,
        simulatedValue: v.simulatedValue,
        deltaValue: v.simulatedValue - baseline.revenue,
        deltaPercent: v.deltaPercent || 0,
        minBound: v.minBound,
        maxBound: v.maxBound,
        isEstimate: true as const,
      }));

      const assumptions = (parsed.assumptions || []).map((a, idx) => ({
        assumptionId: `assump-${scenarioId}-${idx + 1}`,
        scenarioId,
        variableId: a.variableId,
        statement: a.statement,
        justification: a.justification,
        confidence: a.confidence || 0.8,
        evidenceReferences: [],
        isContradictory: false,
      }));

      const scenario = {
        scenarioId,
        workspaceId: parsed.workspaceId,
        name: parsed.name,
        description: parsed.description,
        category: parsed.category,
        variables,
        assumptions,
        isActive: true,
        createdBy: principal.userId || 'admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      runtime.simulation.repo.createScenario(scenario);
      const result = runtime.simulation.runSimulation({
        workspaceId: parsed.workspaceId,
        scenarioId,
      });

      return res.json({ scenario, result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/run', (req, res) => {
    try {
      const parsed = RunSimulationSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:run',
        parsed.workspaceId,
        `simulation:run:${parsed.scenarioId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const result = runtime.simulation.runSimulation({
        workspaceId: parsed.workspaceId,
        scenarioId: parsed.scenarioId,
        monthsHorizon: parsed.monthsHorizon,
        includeDownsideStressTest: parsed.includeDownsideStressTest,
      });

      return res.json({ result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/simulation/:id', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const scenarioId = req.params.id;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:read',
        workspaceId,
        `simulation:${scenarioId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const scenario = runtime.simulation.repo.getScenario(scenarioId, workspaceId);
      if (!scenario) {
        return res.status(404).json({ error: `Scenario '${scenarioId}' not found.`, requestId: res.locals.requestId });
      }

      const result = runtime.simulation.repo.getLatestResultForScenario(scenarioId, workspaceId) ||
        runtime.simulation.runSimulation({ workspaceId, scenarioId });

      return res.json({ scenario, result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/compare', (req, res) => {
    try {
      const parsed = CompareScenariosSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:compare',
        parsed.workspaceId,
        'simulation:compare'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const comparison = runtime.simulation.compareScenarios({
        workspaceId: parsed.workspaceId,
        name: parsed.name,
        scenarioIds: parsed.scenarioIds,
        baseScenarioId: parsed.baseScenarioId,
      });

      return res.json({ comparison, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/sensitivity', (req, res) => {
    try {
      const parsed = AnalyzeSensitivitySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:run',
        parsed.workspaceId,
        `simulation:sensitivity:${parsed.scenarioId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const sensitivity = runtime.simulation.analyzeSensitivity({
        workspaceId: parsed.workspaceId,
        scenarioId: parsed.scenarioId,
        percentSteps: parsed.percentSteps,
      });

      return res.json({ sensitivity, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/risk', (req, res) => {
    try {
      const parsed = AnalyzeRiskSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:run',
        parsed.workspaceId,
        `simulation:risk:${parsed.scenarioId}`
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const scenario = runtime.simulation.repo.getScenario(parsed.scenarioId, parsed.workspaceId);
      if (!scenario) {
        return res.status(404).json({ error: 'Scenario not found', requestId: res.locals.requestId });
      }

      const result = runtime.simulation.repo.getLatestResultForScenario(parsed.scenarioId, parsed.workspaceId) ||
        runtime.simulation.runSimulation({ workspaceId: parsed.workspaceId, scenarioId: parsed.scenarioId });

      return res.json({ riskAssessment: result.riskAssessment, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/copilot', (req, res) => {
    try {
      const parsed = SimulationCopilotQuerySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:read',
        parsed.workspaceId,
        'simulation:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const response = runtime.simulation.askSimulationCopilot({
        workspaceId: parsed.workspaceId,
        question: parsed.question,
        scenarioId: parsed.scenarioId,
      });

      return res.json({ ...response, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/propose-experiment', (req, res) => {
    try {
      const parsed = ProposeExperimentFromSimulationSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:propose',
        parsed.workspaceId,
        'simulation:propose-experiment'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const proposal = runtime.simulation.convertToExperimentProposal({
        workspaceId: parsed.workspaceId,
        scenarioId: parsed.scenarioId,
        targetDurationDays: parsed.targetDurationDays,
        minSampleSize: parsed.minSampleSize,
      });

      return res.json({ proposal, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/propose-decision', (req, res) => {
    try {
      const parsed = ProposeDecisionFromSimulationSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:propose',
        parsed.workspaceId,
        'simulation:propose-decision'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const decisionProposal = runtime.simulation.convertToDecisionProposal({
        workspaceId: parsed.workspaceId,
        scenarioId: parsed.scenarioId,
        urgency: parsed.urgency,
      });

      return res.json({ decisionProposal, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/simulation/:id/learning', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:read',
        workspaceId,
        'simulation:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const learnings = runtime.simulation.repo.getLearnings(workspaceId);
      return res.json({ learnings, count: learnings.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/simulation/:id/learning', (req, res) => {
    try {
      const parsed = RecordSimulationLearningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:run',
        parsed.workspaceId,
        'simulation:learning:record'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const learning = {
        learningId: `sim-lrn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        scenarioId: parsed.scenarioId,
        workspaceId: parsed.workspaceId,
        experimentId: parsed.experimentId,
        hypothesis: parsed.hypothesis,
        simulatedDeltaUsd: parsed.simulatedDeltaUsd,
        measuredDeltaUsd: parsed.measuredDeltaUsd,
        varianceUsd: parsed.measuredDeltaUsd != null ? parsed.measuredDeltaUsd - parsed.simulatedDeltaUsd : undefined,
        rootCause: parsed.rootCause,
        validatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      runtime.simulation.repo.saveLearning(learning);
      return res.json({ learning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/simulation/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'simulation:audit',
        workspaceId,
        'simulation:audit'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const verdict = runtime.simulation.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ========================================================
  // PHASE 3.13 — AI BUSINESS AUTOPILOT APIS
  // ========================================================

  app.get('/api/autopilot/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const state = runtime.autopilot.getState(workspaceId);
      return res.json({ ...state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/policies', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:policy'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const policy = runtime.autopilot.getPolicy(workspaceId);
      return res.json({ policy, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/policies', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const updated = runtime.autopilot.updatePolicy({
        workspaceId,
        principal,
        updates: req.body.updates || req.body,
      });
      return res.json({ policy: updated, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/reset-circuit-breaker', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      runtime.autopilot.resetCircuitBreaker(workspaceId, principal);
      const policy = runtime.autopilot.getPolicy(workspaceId);
      return res.json({ success: true, policy, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/triggers', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:triggers'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const triggers = runtime.autopilot.repo.listTriggers(workspaceId);
      return res.json({ triggers, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/triggers', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:trigger',
        workspaceId,
        'autopilot:triggers:evaluate'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const triggers = runtime.autopilot.evaluateTriggers(workspaceId);
      return res.json({ triggers, count: triggers.length, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/runs', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:runs'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const runs = runtime.autopilot.repo.listRuns(workspaceId);
      return res.json({ runs, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/proposals', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:proposals'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const proposals = runtime.autopilot.repo.listProposals(workspaceId);
      return res.json({ proposals, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/process-trigger', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const triggerId = String(req.body.triggerId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:propose',
        workspaceId,
        'autopilot:process-trigger'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const result = runtime.autopilot.processTrigger({ triggerId, workspaceId });
      return res.json({ ...result, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/approve', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const proposalId = String(req.body.proposalId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const approved = runtime.autopilot.approveProposal({
        proposalId,
        workspaceId,
        principal,
        notes: req.body.notes,
      });
      return res.json({ proposal: approved, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/reject', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const proposalId = String(req.body.proposalId || '');
      const reason = String(req.body.reason || 'Rejected by reviewer');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const rejected = runtime.autopilot.rejectProposal({
        proposalId,
        workspaceId,
        principal,
        reason,
      });
      return res.json({ proposal: rejected, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/execute', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const proposalId = String(req.body.proposalId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const executionResult = runtime.autopilot.executeProposal({
        proposalId,
        workspaceId,
        principal,
        runId: req.body.runId,
      });
      return res.json({ execution: executionResult, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/measure', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const executionId = String(req.body.executionId || '');
      const measurement = runtime.autopilot.measureExecution({
        executionId,
        workspaceId,
      });
      const learning = runtime.autopilot.recordLearning({
        executionId,
        workspaceId,
      });
      return res.json({ measurement, learning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/learning', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:learning'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const learnings = runtime.autopilot.repo.listLearnings(workspaceId);
      return res.json({ learnings, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/autopilot/copilot', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const question = String(req.body.question || '');
      const proposalId = req.body.proposalId ? String(req.body.proposalId) : undefined;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const copilotResponse = runtime.autopilot.askAutopilotCopilot({
        question,
        workspaceId,
        proposalId,
      });
      return res.json({ copilot: copilotResponse, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/autopilot/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'autopilot:read',
        workspaceId,
        'autopilot:auditor'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const verdict = runtime.autopilot.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ==========================================================================
  // PHASE 3.14 — EXECUTIVE AI ROUTES
  // ==========================================================================

  app.get('/api/executive/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:state'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const snapshot = runtime.executive.getBusinessSnapshot(workspaceId, principal);
      const kpis = runtime.executive.getKPIs(workspaceId, principal);
      const alerts = runtime.executive.getAlerts(workspaceId, principal);
      const briefing = runtime.executive.repo.getLatestBriefing(workspaceId);
      const apVis = runtime.executive.getAutopilotVisibility(workspaceId, principal);
      const stratView = runtime.executive.getStrategyView(workspaceId, principal);

      return res.json({
        state: {
          workspaceId,
          healthScore: snapshot.overallBusinessHealthScore,
          snapshot,
          kpis,
          activeAlertsCount: alerts.filter((a) => a.status === 'ACTIVE').length,
          latestBriefing: briefing,
          autopilotVisibility: apVis,
          strategyView: stratView,
        },
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/snapshot', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:snapshot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const snapshot = runtime.executive.getBusinessSnapshot(workspaceId, principal);
      return res.json({ snapshot, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/kpis', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:kpis'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const kpis = runtime.executive.getKPIs(workspaceId, principal);
      return res.json({ kpis, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/insights', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:insights'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const insights = runtime.executive.getInsights(workspaceId, principal);
      return res.json({ insights, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/risks', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:risks'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const risks = runtime.executive.getRisks(workspaceId, principal);
      return res.json({ risks, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/opportunities', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:opportunities'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const opportunities = runtime.executive.getOpportunities(workspaceId, principal);
      return res.json({ opportunities, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/briefing', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:briefing'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      let briefing = runtime.executive.repo.getLatestBriefing(workspaceId);
      if (!briefing) {
        briefing = runtime.executive.generateBriefing(workspaceId, principal);
      }
      return res.json({ briefing, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/executive/briefing', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:briefing',
        workspaceId,
        'executive:briefing:generate'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const briefing = runtime.executive.generateBriefing(workspaceId, principal);
      return res.json({ briefing, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/alerts', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:alerts'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const alerts = runtime.executive.getAlerts(workspaceId, principal);
      return res.json({ alerts, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/executive/alerts/acknowledge', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const alertId = String(req.body.alertId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:alert',
        workspaceId,
        'executive:alerts:acknowledge'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      runtime.executive.acknowledgeAlert(alertId, workspaceId, principal);
      return res.json({ acknowledged: true, alertId, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/executive/alerts/resolve', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const alertId = String(req.body.alertId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:alert',
        workspaceId,
        'executive:alerts:resolve'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      runtime.executive.resolveAlert(alertId, workspaceId, principal);
      return res.json({ resolved: true, alertId, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/executive/copilot', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || req.query.workspaceId || 'real');
      const question = String(req.body.question || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:copilot',
        workspaceId,
        'executive:copilot'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const copilotResponse = runtime.executive.askExecutiveCopilot({
        question,
        workspaceId,
        principal,
      });
      return res.json({ copilot: copilotResponse, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/evidence', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const interactionId = String(req.query.interactionId || '');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:evidence'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const interaction = runtime.executive.repo.getCopilotInteraction(interactionId, workspaceId);
      return res.json({
        interaction,
        evidenceChain: interaction?.evidenceChain,
        requestId: res.locals.requestId,
      });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/executive/auditor-verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(
        principal,
        'executive:read',
        workspaceId,
        'executive:auditor'
      );
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }

      const verdict = runtime.executive.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });


  // ==========================================================================
  // PHASE 3.15 — BUSINESS AUTONOMY GOVERNANCE ROUTES
  // ==========================================================================

  app.get('/api/governance/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:state');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.governance.getGovernanceState(workspaceId);
      return res.json({ state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/governance/policies', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:policies');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const policy = runtime.governance.getPolicy(workspaceId);
      const versions = runtime.governance.getPolicyVersions(workspaceId);
      return res.json({ policy, versions, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/policies', (req, res) => {
    try {
      const parsed = UpdatePolicySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const updated = runtime.governance.updatePolicy({
        workspaceId: parsed.workspaceId,
        principal,
        changeSummary: parsed.changeSummary,
        autonomyLevel: parsed.autonomyLevel,
        name: parsed.name,
        description: parsed.description,
        financialLimits: parsed.financialLimits,
        rules: parsed.rules as any,
        approvalPolicies: parsed.approvalPolicies as any,
        agentPolicies: parsed.agentPolicies as any,
        integrationPolicies: parsed.integrationPolicies as any,
        blacklistedActions: parsed.blacklistedActions,
      });
      return res.json({ policy: updated, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/policies/autonomy-level', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const level = Number(req.body.autonomyLevel) as GovernanceAutonomyLevel;
      const reason = String(req.body.reason || 'Autonomy level updated via API');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const policy = runtime.governance.setAutonomyLevel(workspaceId, level, principal, reason);
      return res.json({ policy, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/policies/rollback', (req, res) => {
    try {
      const parsed = RollbackPolicySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const policy = runtime.governance.rollbackPolicy({
        workspaceId: parsed.workspaceId,
        targetVersion: parsed.targetVersion,
        principal,
        reason: parsed.reason,
      });
      return res.json({ policy, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/evaluate', (req, res) => {
    try {
      const parsed = GovernanceEvaluationRequestSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:evaluate', parsed.workspaceId, 'governance:evaluate');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const evaluation = runtime.governance.evaluateAction({
        workspaceId: parsed.workspaceId,
        actionId: parsed.actionId,
        actionName: parsed.actionName,
        category: parsed.category,
        proposingAgent: parsed.proposingAgent,
        costUsd: parsed.costUsd,
        blastRadius: parsed.blastRadius,
        reversibility: parsed.reversibility,
        operationalScore: parsed.operationalScore,
        integrationId: parsed.integrationId,
        payload: parsed.payload,
        contextReason: parsed.contextReason,
        actorUserId: principal.userId,
        actorRole: principal.role,
      });
      return res.json({ evaluation, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/governance/approvals', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const status = req.query.status ? String(req.query.status) : undefined;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:approvals');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const approvals = runtime.governance.repo.listApprovals(workspaceId, status);
      return res.json({ approvals, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/approvals/request', (req, res) => {
    try {
      const workspaceId = String(req.body.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:evaluate', workspaceId, 'governance:request_approval');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const approval = runtime.governance.requestApproval({
        workspaceId,
        actionId: String(req.body.actionId || ('act-' + Date.now())),
        actionName: String(req.body.actionName || 'unnamed_action'),
        category: (req.body.category || 'OPERATIONAL') as GovernanceActionCategory,
        requestedBy: principal.userId,
        requestingAgent: req.body.requestingAgent ? String(req.body.requestingAgent) : undefined,
        costUsd: Number(req.body.costUsd || 0),
        riskScore: Number(req.body.riskScore || 0),
        payload: req.body.payload || {},
        dualApprovalRequired: Boolean(req.body.dualApprovalRequired),
        expiresInMinutes: req.body.expiresInMinutes ? Number(req.body.expiresInMinutes) : undefined,
      });
      return res.json({ approval, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/approvals/approve', (req, res) => {
    try {
      const parsed = ApproveActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const approval = runtime.governance.approveAction({
        workspaceId: parsed.workspaceId,
        approvalId: parsed.approvalId,
        principal,
        comment: parsed.comment,
      });
      return res.json({ approval, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/approvals/reject', (req, res) => {
    try {
      const parsed = RejectActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const approval = runtime.governance.rejectAction({
        workspaceId: parsed.workspaceId,
        approvalId: parsed.approvalId,
        principal,
        reason: parsed.reason,
      });
      return res.json({ approval, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/override', (req, res) => {
    try {
      const parsed = OverrideActionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const overrideRecord = runtime.governance.overrideAction({
        workspaceId: parsed.workspaceId,
        actionId: parsed.actionId,
        actionName: parsed.actionName,
        principal,
        overrideClassification: parsed.overrideClassification,
        reason: parsed.reason,
      });
      return res.json({ override: overrideRecord, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/emergency-stop/engage', (req, res) => {
    try {
      const parsed = EmergencyStopToggleSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const stopRecord = runtime.governance.engageEmergencyStop({
        workspaceId: parsed.workspaceId,
        principal,
        reason: parsed.reason,
      });
      return res.json({ emergencyStop: stopRecord, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/emergency-stop/clear', (req, res) => {
    try {
      const parsed = EmergencyStopToggleSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const stopRecord = runtime.governance.clearEmergencyStop({
        workspaceId: parsed.workspaceId,
        principal,
        reason: parsed.reason,
      });
      return res.json({ emergencyStop: stopRecord, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/governance/circuit-breakers', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:circuit_breakers');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const circuitBreakers = runtime.governance.repo.getCircuitBreakers(workspaceId);
      return res.json({ circuitBreakers, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/governance/circuit-breakers/reset', (req, res) => {
    try {
      const parsed = ResetCircuitBreakerSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const breaker = runtime.governance.resetCircuitBreaker({
        workspaceId: parsed.workspaceId,
        breakerName: parsed.breakerName,
        principal,
        reason: parsed.reason,
      });
      return res.json({ breaker, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/governance/audit-trail', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const classification = req.query.classification ? (String(req.query.classification) as any) : undefined;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:audit');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const auditRecords = runtime.governance.repo.listAuditRecords(workspaceId, limit, classification);
      return res.json({ auditRecords, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/governance/verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'governance:read', workspaceId, 'governance:verdict');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const verdict = runtime.governance.runAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });


  // ==========================================================================
  // PHASE 3.16 — FINAL AI BUSINESS OPERATING SYSTEM ROUTES
  // ==========================================================================

  app.get('/api/os/state', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', workspaceId, 'os:state');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const state = runtime.os.getUnifiedOperatingState(workspaceId, principal);
      return res.json({ state, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/os/cycle', async (req, res) => {
    try {
      const parsed = RunOperatingSystemCycleSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const cycle = await runtime.os.runEndToEndLifecycle(parsed.workspaceId, principal, {
        autoApprovePermitted: parsed.autoApprovePermitted,
      });
      return res.json({ cycle, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/os/readiness', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', workspaceId, 'os:readiness');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const readiness = runtime.os.getReadinessReport(workspaceId);
      return res.json({ readiness, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/os/cycles', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', workspaceId, 'os:cycles');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const cycles = runtime.os.repo.listCycles(workspaceId, limit);
      return res.json({ cycles, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/os/cycles/:cycleId', (req, res) => {
    try {
      const cycleId = String(req.params.cycleId);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const cycle = runtime.os.repo.getCycle(cycleId);
      if (!cycle) {
        return res.status(404).json({ error: 'Cycle not found', requestId: res.locals.requestId });
      }
      const auth = runtime.security.authorize(principal, 'os:read', cycle.workspaceId, 'os:cycle_detail');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({ cycle, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/os/recover', (req, res) => {
    try {
      const parsed = CrossSystemRecoverySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const recovery = runtime.os.executeCrossSystemRecovery({
        workspaceId: parsed.workspaceId,
        principal,
        failedSubsystem: parsed.failedSubsystem,
        errorDetails: parsed.errorDetails,
        resetCircuitBreakers: parsed.resetCircuitBreakers,
        clearEmergencyStop: parsed.clearEmergencyStop,
      });
      return res.json({ recovery, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/os/audit-trail', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const subsystem = req.query.subsystem ? String(req.query.subsystem) : undefined;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', workspaceId, 'os:audit_trail');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const auditTrail = runtime.os.repo.listAuditTrail(workspaceId, limit, subsystem);
      return res.json({ auditTrail, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/os/verdict', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', workspaceId, 'os:verdict');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const verdict = runtime.os.getAuditorVerdict(workspaceId);
      return res.json({ verdict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/os/copilot', (req, res) => {
    try {
      const parsed = OperatingSystemCopilotQuerySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'os:read', parsed.workspaceId, 'os:copilot');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const response = runtime.os.askOperatingSystemCopilot({
        workspaceId: parsed.workspaceId,
        question: parsed.question,
        principal,
        focusDomain: parsed.focusDomain,
      });
      return res.json({ response, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // ==========================================================================
  // PHASE 4.0 — ADVANCED AI INTELLIGENCE FOUNDATION ROUTES
  // ==========================================================================

  app.get('/api/intelligence/snapshot', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'intelligence:read', workspaceId, 'intel:snapshot');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const snapshot = runtime.intelligence.getIntelligenceSnapshot(workspaceId, principal);
      return res.json({ snapshot, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/decompose', (req, res) => {
    try {
      const parsed = DecomposeTaskSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const plan = runtime.intelligence.decomposeTask({
        workspaceId: parsed.workspaceId,
        rootGoal: parsed.rootGoal,
        principal,
        focusDomain: parsed.focusDomain,
        maxSubtasks: parsed.maxSubtasks,
      });
      return res.json({ plan, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/coordinate', (req, res) => {
    try {
      const parsed = CoordinateAgentsSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const message = runtime.intelligence.coordinateAgents({
        workspaceId: parsed.workspaceId,
        conversationId: parsed.conversationId,
        senderAgentId: parsed.senderAgentId,
        recipientAgentId: parsed.recipientAgentId,
        intent: parsed.intent,
        topic: parsed.topic,
        payload: parsed.payload,
        confidence: parsed.confidence,
        sharedContextRef: parsed.sharedContextRef,
        principal,
      });
      return res.json({ message, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/intelligence/coordination-messages', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const conversationId = req.query.conversationId ? String(req.query.conversationId) : undefined;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'intelligence:read', workspaceId, 'intel:messages');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const messages = runtime.intelligence.repo.listCoordinationMessages(workspaceId, { conversationId, limit });
      return res.json({ messages, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/shared-context', (req, res) => {
    try {
      const parsed = SharedReasoningContextSchema.parse(req.body);
      const context = runtime.intelligence.getOrCreateSharedReasoningContext({
        workspaceId: parsed.workspaceId,
        topic: parsed.topic,
        seedEntityIds: parsed.seedEntityIds,
        hypothesis: parsed.hypothesis as { statement: string; domain: string; supportingEvidence?: string[] } | undefined,
      });
      return res.json({ context, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/intelligence/shared-contexts', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'intelligence:read', workspaceId, 'intel:contexts');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const contexts = runtime.intelligence.repo.listSharedContexts(workspaceId, limit);
      return res.json({ contexts, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/cross-domain-reasoning', (req, res) => {
    try {
      const parsed = CrossDomainReasoningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const reasoning = runtime.intelligence.performCrossDomainReasoning({
        workspaceId: parsed.workspaceId,
        query: parsed.query,
        involvedDomains: parsed.involvedDomains,
        principal,
      });
      return res.json({ reasoning, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/uncertainty-propagation', (req, res) => {
    try {
      const parsed = UncertaintyPropagationSchema.parse(req.body);
      const analysis = runtime.intelligence.propagateUncertainty({
        workspaceId: parsed.workspaceId,
        baseVariables: parsed.baseVariables as Record<string, { value: number; uncertaintyPct: number }>,
        causalCouplings: parsed.causalCouplings as Array<{ from: string; to: string; transmissionRate: number }>,
      });
      return res.json({ analysis, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/route-workflow', (req, res) => {
    try {
      const parsed = RouteWorkflowSchema.parse(req.body);
      const routing = runtime.intelligence.routeIntelligentWorkflow({
        workspaceId: parsed.workspaceId,
        businessObjective: parsed.businessObjective,
        maxDurationMs: parsed.maxDurationMs,
        maxCostUsd: parsed.maxCostUsd,
      });
      return res.json({ routing, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/select-agent', (req, res) => {
    try {
      const parsed = SelectDynamicAgentSchema.parse(req.body);
      const selection = runtime.intelligence.selectDynamicAgent({
        workspaceId: parsed.workspaceId,
        taskDescription: parsed.taskDescription,
        taskCategory: parsed.taskCategory,
        requiredCapabilities: parsed.requiredCapabilities,
      });
      return res.json({ selection, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/adaptive-tool-selection', (req, res) => {
    try {
      const parsed = AdaptiveToolSelectionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const selection = runtime.intelligence.adaptivelySelectTool({
        workspaceId: parsed.workspaceId,
        agentId: parsed.agentId,
        objective: parsed.objective,
        candidateTools: parsed.candidateTools,
        principal,
      });
      return res.json({ selection, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/self-improve', (req, res) => {
    try {
      const parsed = SelfImprovementSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const metric = runtime.intelligence.evaluateAndSelfImprove({
        workspaceId: parsed.workspaceId,
        cycleNumber: parsed.cycleNumber,
        principal,
      });
      return res.json({ metric, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/intelligence/self-improvement-history', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'intelligence:read', workspaceId, 'intel:improve_hist');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const history = runtime.intelligence.repo.listSelfImprovementRecords(workspaceId, limit);
      return res.json({ history, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/recovery', (req, res) => {
    try {
      const parsed = IntelligenceRecoverySchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const recovery = runtime.intelligence.executeStrongFailureRecovery({
        workspaceId: parsed.workspaceId,
        failedAgentOrTask: parsed.failedAgentOrTask,
        failureReason: parsed.failureReason,
        preferredMitigation: parsed.preferredMitigation,
        principal,
      });
      return res.json({ recovery, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/intelligence/collaborative-cycle', async (req, res) => {
    try {
      const parsed = CollaborativeCycleSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const cycle = await runtime.intelligence.executeCollaborativeReasoningCycle({
        workspaceId: parsed.workspaceId,
        goal: parsed.goal,
        principal,
      });
      return res.json({ cycle, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });


  // =========================================================================
  // PREDICTIVE BUSINESS INTELLIGENCE ENDPOINTS (PHASE 4.1)
  // =========================================================================
  app.post('/api/predictive/forecast', (req, res) => {
    try {
      const parsed = PredictiveGenerateForecastSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const forecast = runtime.predictive.generateForecast({
        workspaceId: parsed.workspaceId,
        forecastType: parsed.forecastType,
        targetMetric: parsed.targetMetric,
        horizonDays: parsed.horizonDays,
        interval: parsed.interval,
        growthScenarioOverridePct: parsed.growthScenarioOverridePct,
        principal,
      });
      return res.json({ forecast, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/forecasts', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const forecastType = req.query.forecastType as ForecastType | undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', workspaceId, 'pred:forecasts');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const forecasts = runtime.predictive.repo.listForecasts(workspaceId, { forecastType, limit });
      return res.json({ forecasts, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/forecast/:id', (req, res) => {
    try {
      const forecastId = req.params.id;
      const forecast = runtime.predictive.repo.getForecast(forecastId);
      if (!forecast) {
        return res.status(404).json({ error: 'Forecast not found', requestId: res.locals.requestId });
      }
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', forecast.workspaceId, 'pred:forecast');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      return res.json({ forecast, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/early-warnings', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', workspaceId, 'pred:early_warnings');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      let warnings = runtime.predictive.repo.listEarlyWarnings(workspaceId, { limit: 30 });
      if (warnings.length === 0) {
        warnings = runtime.predictive.detectEarlyWarnings({ workspaceId });
      }
      return res.json({ warnings, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/predictive/early-warning/acknowledge', (req, res) => {
    try {
      const parsed = PredictiveAcknowledgeEarlyWarningSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', parsed.workspaceId, 'pred:ack');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      runtime.predictive.repo.updateEarlyWarningStatus(parsed.signalId, parsed.status as EarlyWarningStatus);
      return res.json({ success: true, signalId: parsed.signalId, status: parsed.status, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/anomalies', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', workspaceId, 'pred:anomalies');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const anomalies = runtime.predictive.predictMetricAnomalies({ workspaceId });
      return res.json({ anomalies, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/risks', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const risks = runtime.predictive.predictBusinessRisks({ workspaceId, principal });
      return res.json({ risks, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/predictive/backtest', (req, res) => {
    try {
      const parsed = PredictiveRunBacktestSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const backtest = runtime.predictive.backtestForecast({
        workspaceId: parsed.workspaceId,
        forecastType: parsed.forecastType,
        targetMetric: parsed.targetMetric,
        evaluationWindowDays: parsed.evaluationWindowDays,
        principal,
      });
      return res.json({ backtest, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/backtests', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'predictive:read', workspaceId, 'pred:backtests');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const backtests = runtime.predictive.repo.listBacktestRecords(workspaceId, limit);
      return res.json({ backtests, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/predictive/integrate', async (req, res) => {
    try {
      const parsed = PredictiveIntegratePredictionDecisionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const integration = await runtime.predictive.integratePredictionSimulationDecision({
        workspaceId: parsed.workspaceId,
        forecastId: parsed.forecastId,
        mitigationGoal: parsed.mitigationGoal,
        maxBudgetUsd: parsed.maxBudgetUsd,
        principal,
      });
      return res.json({ integration, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/predictive/telemetry', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const telemetry = runtime.predictive.getPredictiveTelemetry(workspaceId);
      return res.json({ telemetry, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  // =========================================================================
  // ADVANCED MULTI-AGENT COLLABORATION ENDPOINTS (PHASE 4.2)
  // =========================================================================
  app.post('/api/collaboration/session', async (req, res) => {
    try {
      const parsed = CreateCollaborationSessionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const session = await runtime.collaboration.runFullCollaborativeSession({
        workspaceId: parsed.workspaceId,
        goal: parsed.goal,
        protocol: parsed.protocol,
        budgetLimitUsd: parsed.budgetLimitUsd,
        principal,
      });
      return res.json({ session, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/collaboration/sessions', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const status = req.query.status as CollaborationSessionStatus | undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'collaboration:read', workspaceId, 'collab:sessions');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const sessions = runtime.collaboration.repo.listSessions(workspaceId, { status, limit });
      return res.json({ sessions, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/collaboration/session/:id', (req, res) => {
    try {
      const sessionId = req.params.id;
      const session = runtime.collaboration.repo.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ error: 'Session not found', requestId: res.locals.requestId });
      }
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'collaboration:read', session.workspaceId, 'collab:session');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const handoffs = runtime.collaboration.repo.listHandoffs(sessionId);
      const conflicts = runtime.collaboration.repo.listConflicts(sessionId);
      const audit = runtime.collaboration.repo.getLatestAuditForSession(sessionId);
      return res.json({ session, handoffs, conflicts, audit, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/collaboration/handoff', (req, res) => {
    try {
      const parsed = ExecuteHandoffSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'collaboration:execute', parsed.workspaceId, 'collab:handoff');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const handoff = runtime.collaboration.executeAgentHandoff({
        sessionId: parsed.sessionId,
        fromAgent: parsed.fromAgent,
        toAgent: parsed.toAgent,
        subtaskId: parsed.subtaskId,
        acceptanceCriteria: parsed.acceptanceCriteria,
        payload: parsed.payload,
        principal,
      });
      return res.json({ handoff, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/collaboration/resolve-conflict', (req, res) => {
    try {
      const parsed = ResolveConflictSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'collaboration:resolve', parsed.workspaceId, 'collab:conflict');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const conflict = runtime.collaboration.detectAndResolveConflicts({
        sessionId: parsed.sessionId,
        topic: parsed.topic,
        agentA: parsed.agentA,
        claimA: parsed.claimA,
        confidenceA: parsed.confidenceA,
        agentB: parsed.agentB,
        claimB: parsed.claimB,
        confidenceB: parsed.confidenceB,
        resolutionStrategy: parsed.resolutionStrategy,
        principal,
      });
      return res.json({ conflict, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.post('/api/collaboration/audit', (req, res) => {
    try {
      const parsed = AuditSessionSchema.parse(req.body);
      const principal = runtime.security.resolvePrincipalFromHeaders(req.headers);
      const auth = runtime.security.authorize(principal, 'collaboration:audit', parsed.workspaceId, 'collab:audit');
      if (!auth.allowed) {
        return res.status(403).json({ error: auth.reason, requestId: res.locals.requestId });
      }
      const audit = runtime.collaboration.validateSessionWithAuditor({
        sessionId: parsed.sessionId,
        principal,
      });
      return res.json({ audit, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });

  app.get('/api/collaboration/telemetry', (req, res) => {
    try {
      const workspaceId = String(req.query.workspaceId || 'real');
      const telemetry = runtime.collaboration.getCollaborationTelemetry(workspaceId);
      return res.json({ telemetry, requestId: res.locals.requestId });
    } catch (err: any) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
        requestId: res.locals.requestId,
      });
    }
  });
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return { app, runtime };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 3000);
  createAppServer().then(({ app }) => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`NexusOS Command Center running on http://0.0.0.0:${port}`);
    });
  });
}

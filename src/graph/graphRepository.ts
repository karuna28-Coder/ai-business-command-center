/**
 * PHASE 3.11 — BUSINESS KNOWLEDGE GRAPH REPOSITORY
 * SQLite persistence layer for Nodes, Edges, and Topology Snapshots
 */

import type { DatabaseProvider } from '../data/database';
import type {
  BusinessGraphEdge,
  BusinessGraphNode,
  GraphEntityType,
  GraphRelationshipType,
} from './graphTypes';

export class GraphRepository {
  constructor(private readonly db: DatabaseProvider) {}

  public makeNodeId(entityType: GraphEntityType, entityId: string): string {
    return `${entityType}:${entityId}`;
  }

  public upsertNode(node: BusinessGraphNode): void {
    const sql = `
      INSERT INTO business_graph_nodes (
        node_id, workspace_id, entity_type, entity_id, label, classification,
        confidence, freshness_timestamp, provenance_json, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(node_id) DO UPDATE SET
        label = excluded.label,
        classification = excluded.classification,
        confidence = excluded.confidence,
        freshness_timestamp = excluded.freshness_timestamp,
        provenance_json = excluded.provenance_json,
        metadata_json = excluded.metadata_json,
        updated_at = excluded.updated_at
    `;

    this.db.execute(sql, [
      node.nodeId,
      node.workspaceId,
      node.entityType,
      node.entityId,
      node.label,
      node.classification,
      node.confidence,
      node.freshnessTimestamp,
      JSON.stringify(node.provenance || {}),
      JSON.stringify(node.metadata || {}),
      node.createdAt,
      node.updatedAt,
    ]);
  }

  public upsertNodes(nodes: BusinessGraphNode[]): void {
    if (nodes.length === 0) return;
    this.db.transaction(() => {
      for (const node of nodes) {
        this.upsertNode(node);
      }
    });
  }

  public upsertEdge(edge: BusinessGraphEdge): void {
    const sql = `
      INSERT INTO business_graph_edges (
        edge_id, workspace_id, from_node_id, from_entity_type, from_entity_id,
        to_node_id, to_entity_type, to_entity_id, relationship_type,
        inference_type, causality_type, weight, confidence, is_hypothetical,
        provenance_json, properties_json, classification, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(edge_id) DO UPDATE SET
        weight = excluded.weight,
        confidence = excluded.confidence,
        inference_type = excluded.inference_type,
        causality_type = excluded.causality_type,
        is_hypothetical = excluded.is_hypothetical,
        provenance_json = excluded.provenance_json,
        properties_json = excluded.properties_json,
        classification = excluded.classification,
        updated_at = excluded.updated_at
    `;

    this.db.execute(sql, [
      edge.edgeId,
      edge.workspaceId,
      edge.fromNodeId,
      edge.fromEntityType,
      edge.fromEntityId,
      edge.toNodeId,
      edge.toEntityType,
      edge.toEntityId,
      edge.relationshipType,
      edge.inferenceType,
      edge.causalityType,
      edge.weight,
      edge.confidence,
      edge.isHypothetical ? 1 : 0,
      JSON.stringify(edge.provenance || {}),
      JSON.stringify(edge.properties || {}),
      edge.classification,
      edge.createdAt,
      edge.updatedAt,
    ]);
  }

  public upsertEdges(edges: BusinessGraphEdge[]): void {
    if (edges.length === 0) return;
    this.db.transaction(() => {
      for (const edge of edges) {
        this.upsertEdge(edge);
      }
    });
  }

  public getNode(workspaceId: string, nodeId: string): BusinessGraphNode | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM business_graph_nodes WHERE workspace_id = ? AND node_id = ?`,
      [workspaceId, nodeId]
    );
    return row ? this.mapNodeRow(row) : null;
  }

  public getNodeByEntity(
    workspaceId: string,
    entityType: GraphEntityType,
    entityId: string
  ): BusinessGraphNode | null {
    const row = this.db.queryOne<any>(
      `SELECT * FROM business_graph_nodes WHERE workspace_id = ? AND entity_type = ? AND entity_id = ?`,
      [workspaceId, entityType, entityId]
    );
    return row ? this.mapNodeRow(row) : null;
  }

  public getNodesByTypes(
    workspaceId: string,
    entityTypes: GraphEntityType[]
  ): BusinessGraphNode[] {
    if (entityTypes.length === 0) return [];
    const placeholders = entityTypes.map(() => '?').join(',');
    const rows = this.db.query<any>(
      `SELECT * FROM business_graph_nodes WHERE workspace_id = ? AND entity_type IN (${placeholders})`,
      [workspaceId, ...entityTypes]
    );
    return rows.map((r) => this.mapNodeRow(r));
  }

  public getAllNodes(workspaceId: string): BusinessGraphNode[] {
    const rows = this.db.query<any>(
      `SELECT * FROM business_graph_nodes WHERE workspace_id = ? ORDER BY created_at ASC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapNodeRow(r));
  }

  public getAllEdges(workspaceId: string): BusinessGraphEdge[] {
    const rows = this.db.query<any>(
      `SELECT * FROM business_graph_edges WHERE workspace_id = ? ORDER BY created_at ASC`,
      [workspaceId]
    );
    return rows.map((r) => this.mapEdgeRow(r));
  }

  public getOutboundEdges(
    workspaceId: string,
    fromNodeId: string,
    allowedRelationships?: GraphRelationshipType[]
  ): BusinessGraphEdge[] {
    let sql = `SELECT * FROM business_graph_edges WHERE workspace_id = ? AND from_node_id = ?`;
    const params: unknown[] = [workspaceId, fromNodeId];
    if (allowedRelationships && allowedRelationships.length > 0) {
      const placeholders = allowedRelationships.map(() => '?').join(',');
      sql += ` AND relationship_type IN (${placeholders})`;
      params.push(...allowedRelationships);
    }
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapEdgeRow(r));
  }

  public getInboundEdges(
    workspaceId: string,
    toNodeId: string,
    allowedRelationships?: GraphRelationshipType[]
  ): BusinessGraphEdge[] {
    let sql = `SELECT * FROM business_graph_edges WHERE workspace_id = ? AND to_node_id = ?`;
    const params: unknown[] = [workspaceId, toNodeId];
    if (allowedRelationships && allowedRelationships.length > 0) {
      const placeholders = allowedRelationships.map(() => '?').join(',');
      sql += ` AND relationship_type IN (${placeholders})`;
      params.push(...allowedRelationships);
    }
    const rows = this.db.query<any>(sql, params);
    return rows.map((r) => this.mapEdgeRow(r));
  }

  public deleteNode(workspaceId: string, nodeId: string): void {
    this.db.transaction(() => {
      this.db.execute(
        `DELETE FROM business_graph_edges WHERE workspace_id = ? AND (from_node_id = ? OR to_node_id = ?)`,
        [workspaceId, nodeId, nodeId]
      );
      this.db.execute(
        `DELETE FROM business_graph_nodes WHERE workspace_id = ? AND node_id = ?`,
        [workspaceId, nodeId]
      );
    });
  }

  public deleteEdge(workspaceId: string, edgeId: string): void {
    this.db.execute(
      `DELETE FROM business_graph_edges WHERE workspace_id = ? AND edge_id = ?`,
      [workspaceId, edgeId]
    );
  }

  public recordSnapshot(params: {
    workspaceId: string;
    nodeCount: number;
    edgeCount: number;
    density: number;
    buildDurationMs: number;
    sourceRecordsIndexed: number;
  }): void {
    const snapshotId = `bgs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    this.db.execute(
      `INSERT INTO business_graph_snapshots (
        snapshot_id, workspace_id, node_count, edge_count, density,
        build_duration_ms, source_records_indexed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshotId,
        params.workspaceId,
        params.nodeCount,
        params.edgeCount,
        params.density,
        params.buildDurationMs,
        params.sourceRecordsIndexed,
        new Date().toISOString(),
      ]
    );
  }

  public getLatestSnapshot(workspaceId: string): any | null {
    return this.db.queryOne<any>(
      `SELECT * FROM business_graph_snapshots WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 1`,
      [workspaceId]
    );
  }

  private mapNodeRow(row: any): BusinessGraphNode {
    return {
      nodeId: row.node_id,
      workspaceId: row.workspace_id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      label: row.label,
      classification: row.classification,
      confidence: Number(row.confidence),
      freshnessTimestamp: row.freshness_timestamp,
      provenance: typeof row.provenance_json === 'string' ? JSON.parse(row.provenance_json) : row.provenance_json,
      metadata: typeof row.metadata_json === 'string' ? JSON.parse(row.metadata_json) : row.metadata_json,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapEdgeRow(row: any): BusinessGraphEdge {
    return {
      edgeId: row.edge_id,
      workspaceId: row.workspace_id,
      fromNodeId: row.from_node_id,
      fromEntityType: row.from_entity_type,
      fromEntityId: row.from_entity_id,
      toNodeId: row.to_node_id,
      toEntityType: row.to_entity_type,
      toEntityId: row.to_entity_id,
      relationshipType: row.relationship_type,
      inferenceType: row.inference_type,
      causalityType: row.causality_type,
      weight: Number(row.weight),
      confidence: Number(row.confidence),
      isHypothetical: Boolean(row.is_hypothetical),
      provenance: typeof row.provenance_json === 'string' ? JSON.parse(row.provenance_json) : row.provenance_json,
      properties: typeof row.properties_json === 'string' ? JSON.parse(row.properties_json) : row.properties_json,
      classification: row.classification,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

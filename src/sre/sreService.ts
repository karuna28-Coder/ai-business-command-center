/**
 * STAGE 2.14 — PRODUCTION SRE, ALERTING & INCIDENT SERVICE
 */

import type { AlertSeverity, SREAlert, SREIncident } from './sreTypes';

export class ProductionSREService {
  private readonly alerts = new Map<string, SREAlert>();
  private readonly incidents = new Map<string, SREIncident>();
  private maintenanceMode = false;
  private maintenanceReason: string | null = null;

  public fireAlert(params: {
    ruleId: string;
    workspaceId?: string;
    severity: AlertSeverity;
    subsystem: string;
    title: string;
    message: string;
  }): SREAlert {
    const workspaceId = params.workspaceId || 'real';
    const key = `${workspaceId}::${params.ruleId}`;
    const existing = this.alerts.get(key);
    if (existing && existing.status === 'FIRING') {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const alert: SREAlert = {
      alertId: `alt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      ruleId: params.ruleId,
      workspaceId,
      severity: params.severity,
      subsystem: params.subsystem,
      title: params.title,
      message: params.message,
      status: 'FIRING',
      firedAt: nowIso,
      resolvedAt: null,
    };
    this.alerts.set(key, alert);

    if (params.severity === 'CRITICAL') {
      this.createIncident({
        workspaceId,
        title: params.title,
        severity: 'CRITICAL',
        subsystem: params.subsystem,
        summary: params.message,
      });
    }

    return alert;
  }

  public resolveAlert(ruleId: string, workspaceId: string = 'real'): SREAlert | null {
    const key = `${workspaceId}::${ruleId}`;
    const existing = this.alerts.get(key);
    if (!existing) return null;
    const resolved: SREAlert = {
      ...existing,
      status: 'RESOLVED',
      resolvedAt: new Date().toISOString(),
    };
    this.alerts.set(key, resolved);
    return resolved;
  }

  public createIncident(params: {
    workspaceId?: string;
    title: string;
    severity: AlertSeverity;
    subsystem: string;
    summary: string;
  }): SREIncident {
    const nowIso = new Date().toISOString();
    const incidentId = `inc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const incident: SREIncident = {
      incidentId,
      workspaceId: params.workspaceId || 'real',
      title: params.title,
      severity: params.severity,
      status: 'OPEN',
      subsystem: params.subsystem,
      summary: params.summary,
      createdAt: nowIso,
      updatedAt: nowIso,
      resolvedAt: null,
    };
    this.incidents.set(incidentId, incident);
    return incident;
  }

  public resolveIncident(incidentId: string, resolutionSummary?: string): SREIncident | null {
    const existing = this.incidents.get(incidentId);
    if (!existing) return null;
    const nowIso = new Date().toISOString();
    const updated: SREIncident = {
      ...existing,
      status: 'RESOLVED',
      summary: resolutionSummary ? `${existing.summary} | Resolution: ${resolutionSummary}` : existing.summary,
      updatedAt: nowIso,
      resolvedAt: nowIso,
    };
    this.incidents.set(incidentId, updated);
    return updated;
  }

  public setMaintenanceMode(enabled: boolean, reason?: string): void {
    this.maintenanceMode = enabled;
    this.maintenanceReason = enabled ? reason || 'Scheduled maintenance' : null;
  }

  public listAlerts(workspaceId?: string): SREAlert[] {
    const all = Array.from(this.alerts.values());
    return workspaceId ? all.filter((a) => a.workspaceId === workspaceId) : all;
  }

  public listIncidents(workspaceId?: string): SREIncident[] {
    const all = Array.from(this.incidents.values());
    return workspaceId ? all.filter((i) => i.workspaceId === workspaceId) : all;
  }

  public getDashboardSummary(workspaceId: string = 'real') {
    const alerts = this.listAlerts(workspaceId);
    const firingAlerts = alerts.filter((a) => a.status === 'FIRING');
    const incidents = this.listIncidents(workspaceId);
    const openIncidents = incidents.filter((i) => i.status !== 'RESOLVED');

    const overallStatus = this.maintenanceMode
      ? 'MAINTENANCE'
      : openIncidents.some((i) => i.severity === 'CRITICAL')
      ? 'CRITICAL'
      : firingAlerts.length > 0
      ? 'DEGRADED'
      : 'HEALTHY';

    return {
      workspaceId,
      overallStatus,
      maintenanceMode: this.maintenanceMode,
      maintenanceReason: this.maintenanceReason,
      firingAlertsCount: firingAlerts.length,
      openIncidentsCount: openIncidents.length,
      alerts,
      incidents,
      checkedAt: new Date().toISOString(),
    };
  }
}

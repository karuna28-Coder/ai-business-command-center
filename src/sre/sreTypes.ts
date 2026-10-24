/**
 * STAGE 2.14 — SRE, MONITORING, ALERTING & INCIDENT TYPES
 */

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface SREAlert {
  alertId: string;
  ruleId: string;
  workspaceId: string;
  severity: AlertSeverity;
  subsystem: string;
  title: string;
  message: string;
  status: 'FIRING' | 'RESOLVED';
  firedAt: string;
  resolvedAt: string | null;
}

export interface SREIncident {
  incidentId: string;
  workspaceId: string;
  title: string;
  severity: AlertSeverity;
  status: 'OPEN' | 'INVESTIGATING' | 'MITIGATED' | 'RESOLVED';
  subsystem: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

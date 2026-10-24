/**
 * PHASE 3.1 — INTEGRATION ERROR TAXONOMY & SAFE ERROR FORMATTING
 *
 * Provides deterministic, typed error classifications for external integrations
 * while ensuring secrets are never leaked in error messages or stack traces.
 */

export type IntegrationErrorCode =
  | 'INTEGRATION_NOT_FOUND'
  | 'INTEGRATION_NOT_CONFIGURED'
  | 'INVALID_CONFIGURATION'
  | 'AUTHENTICATION_FAILED'
  | 'AUTHORIZATION_DENIED'
  | 'RATE_LIMITED'
  | 'PROVIDER_UNAVAILABLE'
  | 'SCHEMA_VALIDATION_FAILED'
  | 'DATA_QUALITY_REJECTED'
  | 'WORKSPACE_ISOLATION_VIOLATION'
  | 'WRITE_APPROVAL_REQUIRED'
  | 'SECRET_EXPOSURE_BLOCKED'
  | 'UNSUPPORTED_OPERATION'
  | 'INTERNAL_INTEGRATION_ERROR';

export class IntegrationError extends Error {
  public readonly code: IntegrationErrorCode;
  public readonly integrationId?: string;
  public readonly workspaceId?: string;
  public readonly retryable: boolean;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(params: {
    code: IntegrationErrorCode;
    message: string;
    integrationId?: string;
    workspaceId?: string;
    retryable?: boolean;
    statusCode?: number;
    details?: Record<string, unknown>;
  }) {
    super(params.message);
    this.name = 'IntegrationError';
    this.code = params.code;
    this.integrationId = params.integrationId;
    this.workspaceId = params.workspaceId;
    this.retryable =
      params.retryable ??
      (params.code === 'RATE_LIMITED' || params.code === 'PROVIDER_UNAVAILABLE');
    this.statusCode = params.statusCode ?? mapErrorCodeToHttpStatus(params.code);
    this.details = params.details;
  }
}

export function mapErrorCodeToHttpStatus(code: IntegrationErrorCode): number {
  switch (code) {
    case 'INTEGRATION_NOT_FOUND':
      return 404;
    case 'INTEGRATION_NOT_CONFIGURED':
    case 'INVALID_CONFIGURATION':
    case 'SCHEMA_VALIDATION_FAILED':
    case 'DATA_QUALITY_REJECTED':
    case 'UNSUPPORTED_OPERATION':
      return 400;
    case 'AUTHENTICATION_FAILED':
      return 401;
    case 'AUTHORIZATION_DENIED':
    case 'WORKSPACE_ISOLATION_VIOLATION':
    case 'WRITE_APPROVAL_REQUIRED':
    case 'SECRET_EXPOSURE_BLOCKED':
      return 403;
    case 'RATE_LIMITED':
      return 429;
    case 'PROVIDER_UNAVAILABLE':
      return 503;
    default:
      return 500;
  }
}

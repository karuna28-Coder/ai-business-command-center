/**
 * CLIENT-SAFE CONFIGURATION (BROWSER)
 *
 * Strictly guarantees that `GEMINI_API_KEY` or any server-side credentials
 * are NEVER included in client configuration or exposed to the browser.
 */

export interface ClientSafeConfig {
  readonly appName: string;
  readonly version: string;
  readonly defaultWorkspaceId: 'real' | 'demo';
}

export function getClientSafeConfig(): ClientSafeConfig {
  return Object.freeze({
    appName: 'NexusOS — AI Business Command Center',
    version: '2.16.0',
    defaultWorkspaceId: 'real',
  });
}

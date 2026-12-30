// Centralized VOS deployment environment reads (exempted in .oxlintrc.json).
const env = process.env;

export function vosModeEnabled(): boolean {
  return env.VOS_MODE === 'true';
}

export function bindHostOverride(): string | undefined {
  const value = env.OPENTV_BIND_HOST?.trim();
  return value || undefined;
}

export function basePathOverride(): string {
  return env.OPENTV_BASE_PATH?.trim() || '';
}

export function vosUserinfoUrl(): string {
  const explicit = env.VOS_OIDC_USERINFO_URL?.trim();
  if (explicit) return explicit;
  const host = env.VOS_HOST_GW_IP?.trim();
  const port = env.VOS_API_GW_PORT_INTERNAL?.trim();
  if (host && port) return `http://${host}:${port}/v1000/oauth2/userinfo`;
  return 'http://172.17.0.1:8105/v1000/oauth2/userinfo';
}

export function viviHarnessBaseUrl(): string {
  return (env.VIVI_HARNESS_BASE_URL?.trim() || 'http://v-harness:8080').replace(/\/+$/, '');
}

export function viviHarnessMcpOrigin(): string {
  const explicit = env.VIVI_HARNESS_OPENTV_MCP_ORIGIN?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return `http://v-opentv:${env.OPENTV_PORT?.trim() || '41730'}`;
}

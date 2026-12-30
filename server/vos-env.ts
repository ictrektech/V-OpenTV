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

export function vosTokenUrl(): string {
  const explicit = env.VOS_TOKEN_URL?.trim();
  if (explicit) return explicit;
  try {
    const url = new URL(vosUserinfoUrl());
    url.pathname = url.pathname.replace(/\/userinfo\/?$/i, '/token');
    return url.href;
  } catch {
    return 'http://172.17.0.1:8105/v1000/oauth2/token';
  }
}

export function vosOidcClientId(): string {
  return env.VOS_OIDC_CLIENT_ID?.trim() || 'com.ictrek.v-opentv';
}

export function vosInternalMcpOrigin(): string {
  const explicit = env.OPENTV_INTERNAL_MCP_ORIGIN?.trim();
  return (explicit || `http://v-opentv:${env.OPENTV_PORT?.trim() || '41730'}`).replace(/\/+$/, '');
}

/** Platform internal HTTP gateway used by VOS apps (no self-signed TLS). */
export function vosInternalGatewayOrigin(): string {
  const host = env.VOS_HOST_GW_IP?.trim() || '172.17.0.1';
  const port = env.VOS_API_GW_PORT_INTERNAL?.trim() || '1182';
  return `http://${host}:${port}`;
}

export function vosInternalGatewayPort(): string {
  return env.VOS_API_GW_PORT_INTERNAL?.trim() || '1182';
}

export function vosInternalGatewayMcpEndpoint(basePath: string): string {
  return `${vosInternalGatewayOrigin()}${basePath}/mcp`;
}

/** Same internal gateway port reached via the host's LAN address (for agents outside the VOS bridge). */
export function vosLanGatewayMcpEndpoint(publicEndpoint: string, basePath: string): string | undefined {
  try {
    const url = new URL(publicEndpoint);
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1') return undefined;
    return `http://${url.hostname}:${vosInternalGatewayPort()}${basePath}/mcp`;
  } catch {
    return undefined;
  }
}

export function viviHarnessBaseUrl(): string {
  return (env.VIVI_HARNESS_BASE_URL?.trim() || 'http://v-harness:8080').replace(/\/+$/, '');
}

export function viviHarnessMcpOrigin(): string {
  const explicit = env.VIVI_HARNESS_OPENTV_MCP_ORIGIN?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return `http://v-opentv:${env.OPENTV_PORT?.trim() || '41730'}`;
}

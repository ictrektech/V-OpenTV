import { vosUserinfoUrl } from './vos-env.ts';

export interface ViviAgentInfo {
  appId: string;
  id: 'v-harness' | 'vivi-chamber' | 'vivi-code';
  label: string;
  engine: 'dsh' | 'opencode' | 'zcode';
  description: string;
  installed: true;
  version?: string;
  state?: string;
}

export const VIVI_AGENT_CATALOG = [
  {
    appId: 'com.ictrek.v-harness',
    id: 'v-harness' as const,
    label: 'ViviHarness',
    engine: 'dsh' as const,
    description: 'ViviHarness（dsh）',
  },
  {
    appId: 'com.ictrek.openchamber',
    id: 'vivi-chamber' as const,
    label: 'ViviChamber',
    engine: 'opencode' as const,
    description: 'ViviChamber（opencode）',
  },
  {
    appId: 'com.ictrek.zcode',
    id: 'vivi-code' as const,
    label: 'ViviCode',
    engine: 'zcode' as const,
    description: 'ViviCode（zcode）',
  },
];

export function vosPlatformOrigin(env: NodeJS.ProcessEnv = process.env): string {
  try {
    const url = new URL(vosUserinfoUrl());
    url.pathname = '';
    url.search = '';
    url.hash = '';
    return url.href.replace(/\/+$/, '');
  } catch {
    const host = env.VOS_HOST_GW_IP?.trim() || '172.17.0.1';
    const port = env.VOS_API_GW_PORT_INTERNAL?.trim() || '8105';
    return `http://${host}:${port}`;
  }
}

interface PlatformAppRow {
  app_id?: unknown;
  installed_app_id?: unknown;
  version?: unknown;
  state?: unknown;
}

/** List installed ViviAgent applications on this VOS device for the current user. */
export async function detectViviAgents(
  token: string | undefined,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8_000,
): Promise<ViviAgentInfo[]> {
  if (!token) return [];
  let payload: unknown;
  try {
    const response = await fetchImpl(`${vosPlatformOrigin()}/v1000/app/list?page_num=1&page_size=200`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return [];
    }
    payload = await response.json();
  } catch {
    return [];
  }
  const record = payload && typeof payload === 'object' ? payload as Record<string, unknown> : undefined;
  const rawList = Array.isArray(record?.data)
    ? record.data
    : Array.isArray((record?.data as Record<string, unknown> | undefined)?.data)
      ? ((record?.data as Record<string, unknown>).data as unknown[])
      : [];
  const byAppId = new Map<string, PlatformAppRow>();
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as PlatformAppRow;
    if (typeof row.app_id !== 'string' || !row.app_id.trim()) continue;
    byAppId.set(row.app_id.trim(), row);
  }
  const agents: ViviAgentInfo[] = [];
  for (const agent of VIVI_AGENT_CATALOG) {
    const row = byAppId.get(agent.appId);
    if (!row) continue;
    agents.push({
      ...agent,
      installed: true,
      version: typeof row.version === 'string' ? row.version : undefined,
      state: typeof row.state === 'string' ? row.state : undefined,
    });
  }
  return agents;
}

import type { Context } from 'hono';
import { hostedApiPrefix, standaloneApiPrefix } from '../shared/api-prefix.ts';
import { buildAssetUrl } from '../shared/asset-urls.ts';
import { publicBasePath, withVosMediaToken } from './public-base.ts';
import { tokenForVosRequest } from './vos-auth.ts';

// The store and event bus are shared by both mounts. Rebase local file URLs
// only on the wire, including nested node outputs, without changing the event.
export function serializeAssets(value: unknown, prefix: string, token?: string | null): string {
  const base = publicBasePath();
  if (prefix === standaloneApiPrefix && !base && !token) return JSON.stringify(value);
  return JSON.stringify(value, (key, item) => {
    if (typeof item !== 'string') return item;
    if (prefix !== standaloneApiPrefix) {
      if (key !== 'url' || !item.startsWith('/')) return item;
      return buildAssetUrl(null, item, prefix) || item;
    }
    const isUrl = key === 'url' || key.endsWith('Url');
    let out = item;
    if (base && (isUrl || key === 'mediaRoot') && (item === standaloneApiPrefix || item.startsWith(standaloneApiPrefix + '/'))) {
      out = base + item;
    }
    return isUrl ? withVosMediaToken(out, token) : out;
  });
}

export function assetResponse(c: Context, value: unknown, status: 200 | 201 = 200) {
  const prefix = c.req.path === hostedApiPrefix || c.req.path.startsWith(hostedApiPrefix + '/') ? hostedApiPrefix : standaloneApiPrefix;
  return c.body(serializeAssets(value, prefix, tokenForVosRequest(c.req.raw)), status, { 'Content-Type': 'application/json' });
}

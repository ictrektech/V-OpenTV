import { standaloneApiPrefix } from '../shared/api-prefix.ts';
import { basePathOverride } from './vos-env.ts';

export function publicBasePath(env?: NodeJS.ProcessEnv): string {
  const raw = env ? env.OPENTV_BASE_PATH?.trim() : basePathOverride();
  if (!raw || raw === '/') return '';
  return '/' + raw.replace(/^\/+|\/+$/g, '');
}

export function publicApiPrefix(env?: NodeJS.ProcessEnv): string {
  return publicBasePath(env) + standaloneApiPrefix;
}

export function publicApiUrl(path: string, env?: NodeJS.ProcessEnv): string {
  if (!path.startsWith(standaloneApiPrefix)) return path;
  const base = publicBasePath(env);
  return base ? base + path : path;
}

export function withVosMediaToken(url: string, token: string | null | undefined, env?: NodeJS.ProcessEnv): string {
  if (!token) return url;
  const base = publicBasePath(env);
  const internal = url.startsWith(standaloneApiPrefix + '/') ||
    (!!base && url.startsWith(base + standaloneApiPrefix + '/'));
  if (!internal || /[?&](?:token|access_token)=/.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);
}

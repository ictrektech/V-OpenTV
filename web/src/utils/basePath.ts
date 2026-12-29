/// <reference types="vite/client" />
import { standaloneApiPrefix } from '../../../shared/api-prefix.ts';
// Runtime application base path. Vite sets BASE_URL to '/' for local builds and
// to '/app/com.ictrek.v-opentv/' for the VOS package.
export const appBasePath = (import.meta.env?.BASE_URL || '/').replace(/\/+$/, '');
export const appApiBase = appBasePath + standaloneApiPrefix;

export function withBasePath(path: string): string {
  if (!appBasePath || !path.startsWith('/')) return path;
  return path === '/' ? appBasePath + '/' : appBasePath + path;
}

export function isAppApiPath(path: string): boolean {
  return path.startsWith(standaloneApiPrefix + '/') ||
    (!!appBasePath && path.startsWith(appApiBase + '/'));
}

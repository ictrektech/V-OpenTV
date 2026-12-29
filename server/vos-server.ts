import type { ProjectStore, UserDataScope } from './projects/store.ts';
import { createVosAuth, type VosAuth, type VosFetch } from './vos-auth.ts';

export interface VosAuthHostOptions {
  vosAuth?: { userinfoUrl?: string; fetch?: VosFetch; now?: () => number; cacheTtlMs?: number; timeoutMs?: number };
  canAccessProject?: (request: Request, projectId: string) => boolean;
  getUserDataScope?: (request: Request) => UserDataScope | undefined;
}

export async function setupVosAuth(store: ProjectStore, options: VosAuthHostOptions, defaultUserinfoUrl: string): Promise<VosAuth> {
  const auth = createVosAuth({
    ownersFile: `${store.projectsRoot}/.vos-owners.json`,
    userinfoUrl: options.vosAuth?.userinfoUrl ?? defaultUserinfoUrl,
    fetchImpl: options.vosAuth?.fetch,
    now: options.vosAuth?.now,
    cacheTtlMs: options.vosAuth?.cacheTtlMs,
    timeoutMs: options.vosAuth?.timeoutMs,
  });
  await auth.load();
  const reserveImportRoot = store.reserveImportRoot.bind(store);
  store.reserveImportRoot = async (archiveId: string) => {
    const reserved = await reserveImportRoot(archiveId);
    const ownerKey = auth.currentOwnerKey();
    if (!ownerKey) throw new Error('Authentication required');
    await auth.recordOwner(reserved.id, ownerKey);
    return reserved;
  };
  options.canAccessProject = (request, projectId) => auth.canAccessProject(request, projectId);
  options.getUserDataScope = request => auth.getUserDataScope(request);
  return auth;
}

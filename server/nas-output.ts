import { mkdir, readFile, realpath, stat, writeFile, access, constants as fsConstants } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ProjectStore } from './projects/store.ts';
import { currentVosIdentity } from './vos-auth.ts';

export interface NasLocation {
  id: string;
  path: string;
  volumeName: string;
  name: string;
  label: string;
  kind: 'public' | 'user';
  writable: boolean;
}

export interface NasBrowseEntry {
  name: string;
  path: string;
  writable: boolean;
}

export interface NasBrowseResult {
  path: string;
  volumeName: string;
  kind: 'public' | 'user';
  writable: boolean;
  dirs: NasBrowseEntry[];
  files: Array<{ name: string; path: string; size: number }>;
}

export interface NasBinding {
  defaultTarget?: string;
  projectTargets: Record<string, string>;
}

function exposedRoot(): string {
  return process.env.OPENTV_NAS_ROOT?.trim() || '/exposed';
}

function toRel(value: string): string {
  return value.split(path.sep).join('/').replace(/^\/+|\/+$/g, '');
}

function safeRel(rel: string): boolean {
  if (!rel || rel.includes('\\') || path.isAbsolute(rel)) return false;
  const parts = rel.split('/');
  return parts.every(p => p !== '' && p !== '.' && p !== '..');
}

function isInside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

async function isWritableDir(p: string): Promise<boolean> {
  try {
    await access(p, fsConstants.W_OK | fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function realIfExists(p: string): Promise<string | undefined> {
  try { return await realpath(p); } catch { return undefined; }
}

interface VolumeInfo {
  absPath: string;
  relPath: string;
  name: string;
}

async function listVolumes(): Promise<VolumeInfo[]> {
  const root = exposedRoot();
  const { readdir } = await import('node:fs/promises');
  let entries: string[];
  try { entries = await readdir(root); } catch { return []; }
  const rootReal = await realIfExists(root);
  if (!rootReal) return [];
  const nickByReal = new Map<string, string>();
  try {
    for (const nick of await readdir(path.join(root, 'volumes'))) {
      if (nick.startsWith('.')) continue;
      const real = await realIfExists(path.join(root, 'volumes', nick));
      if (real) nickByReal.set(real, nick);
    }
  } catch { /* no volumes/ alias directory */ }

  const volumes: VolumeInfo[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (entry === 'volumes' || entry.startsWith('.')) continue;
    const real = await realIfExists(path.join(root, entry));
    if (!real || !isInside(real, rootReal) || seen.has(real)) continue;
    seen.add(real);
    const nick = nickByReal.get(real);
    const relPath = nick ? `volumes/${nick}` : entry;
    const absPath = path.join(root, relPath);
    volumes.push({ absPath, relPath, name: nick || entry });
  }
  return volumes;
}

async function currentUserSegments(): Promise<string[]> {
  const identity = currentVosIdentity();
  return [...new Set([identity?.username, identity?.sub].filter((v): v is string => Boolean(v && v.trim())))];
}

/** Authorized output roots: each public subfolder and the current user's data folder. */
export async function listNasRoots(usernameOverride?: string[]): Promise<NasLocation[]> {
  const volumes = await listVolumes();
  const userNames = usernameOverride ?? await currentUserSegments();
  const roots: NasLocation[] = [];
  for (const vol of volumes) {
    const { readdir } = await import('node:fs/promises');
    // Public subdirectories are individually writable folder targets.
    try {
      const publicAbs = path.join(vol.absPath, 'public');
      for (const pubName of await readdir(publicAbs)) {
        if (pubName.startsWith('.')) continue;
        const abs = path.join(publicAbs, pubName);
        const st = await stat(abs).catch(() => undefined);
        if (!st?.isDirectory()) continue;
        const writable = await isWritableDir(abs);
        roots.push({
          id: `${vol.relPath}/public/${pubName}`,
          path: `${vol.relPath}/public/${pubName}`,
          volumeName: vol.name,
          name: pubName,
          label: `${vol.name} · ${pubName}`,
          kind: 'public',
          writable,
        });
      }
    } catch { /* no public dirs */ }

    for (const userName of userNames) {
      const dataRel = `${vol.relPath}/users/${userName}/data`;
      const abs = path.join(vol.absPath, 'users', userName, 'data');
      const st = await stat(abs).catch(() => undefined);
      if (!st?.isDirectory()) continue;
      const writable = await isWritableDir(abs);
      roots.push({
        id: dataRel,
        path: dataRel,
        volumeName: vol.name,
        name: userName,
        label: `${vol.name} · 我的数据 (${userName})`,
        kind: 'user',
        writable,
      });
      break;
    }
  }
  return roots;
}

export async function getNasOverview() {
  const root = exposedRoot();
  const rootReal = await realIfExists(root);
  const locations = rootReal ? await listNasRoots() : [];
  return {
    available: locations.length > 0,
    exposedMounted: Boolean(rootReal),
    locations,
    binding: await readNasBinding(),
  };
}

async function resolveAllowedTarget(
  relPath: string,
  options: { requireWritable?: boolean } = {},
): Promise<{ abs: string; root: NasLocation; rel: string; subRel: string }> {
  const cleaned = toRel(relPath.trim());
  if (!safeRel(cleaned)) throw new Error('无效的 NAS 目录路径');
  const roots = await listNasRoots();
  const root = roots.find(r => cleaned === r.path || cleaned.startsWith(r.path + '/'));
  if (!root) throw new Error('该目录不在 VOS 授权范围内');
  const baseAbs = path.join(exposedRoot(), root.path);
  const abs = path.resolve(exposedRoot(), cleaned);
  if (!isInside(abs, baseAbs)) throw new Error('目标路径超出授权目录');
  const realAbs = await realIfExists(abs);
  const realBase = await realIfExists(baseAbs);
  if (!realAbs || !realBase || !isInside(realAbs, realBase)) throw new Error('NAS 目录不可访问或符号链接超出授权范围');
  const writable = await isWritableDir(abs);
  if (options.requireWritable !== false && !writable) {
    throw new Error('该目录为只读或未授权写入，请在 VOS「数据访问授权」中开启读写权限');
  }
  const subRel = cleaned === root.path ? '' : cleaned.slice(root.path.length + 1);
  return { abs, root, rel: cleaned, subRel };
}

export async function browseNas(relPath: string): Promise<NasBrowseResult> {
  const { abs, root, rel } = await resolveAllowedTarget(relPath, { requireWritable: false });
  const { readdir } = await import('node:fs/promises');
  const dirents = await readdir(abs, { withFileTypes: true });
  const entries = dirents
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    .map(entry => ({
      name: entry.name,
      path: `${rel}/${entry.name}`,
      writable: false,
    }));
  // Resolve writability concurrently.
  await Promise.all(entries.map(async (entry) => {
    entry.writable = await isWritableDir(path.join(abs, entry.name));
  }));
  const files = await Promise.all(dirents
    .filter(entry => entry.isFile() && !entry.name.startsWith('.') && /\.json$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    .map(async (entry) => {
      const info = await stat(path.join(abs, entry.name)).catch(() => undefined);
      return { name: entry.name, path: `${rel}/${entry.name}`, size: info?.size ?? 0 };
    }));
  return {
    path: rel,
    volumeName: root.volumeName,
    kind: root.kind,
    writable: await isWritableDir(abs),
    dirs: entries,
    files,
  };
}

export async function readNasFile(relPath: string, maxBytes = 2 * 1024 * 1024): Promise<{ name: string; path: string; bytes: Buffer }> {
  const { abs, rel } = await resolveAllowedTarget(relPath, { requireWritable: false });
  const info = await stat(abs).catch(() => undefined);
  if (!info?.isFile()) throw new Error('NAS path is not a file');
  if (info.size > maxBytes) throw new Error('NAS file is too large');
  return { name: path.basename(rel), path: rel, bytes: await readFile(abs) };
}

export async function mkdirInNas(parentRel: string, name: string): Promise<{ path: string; name: string }> {
  const cleanName = name.trim();
  if (!cleanName || cleanName === '.' || cleanName === '..' || /[/\\\x00-\x1f]/.test(cleanName) || cleanName.length > 120) {
    throw new Error('文件夹名称不合法');
  }
  const { abs } = await resolveAllowedTarget(parentRel, { requireWritable: true });
  const target = path.join(abs, cleanName);
  await mkdir(target, { recursive: false }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'EEXIST') throw new Error('同名文件夹已存在');
    throw error;
  });
  const realParent = await realpath(abs);
  const realTarget = await realpath(target);
  if (!isInside(realTarget, realParent)) throw new Error('创建的目录超出授权范围');
  return { name: cleanName, path: `${toRel(parentRel)}/${cleanName}` };
}

function bindingFile(): string {
  // One binding file per VOS user; NAS output paths stay outside provider config.
  const root = path.join(path.dirname(process.env.OPENTV_CONFIG_PATH?.trim() || path.join(process.cwd(), '.opentv', 'config.json')), '.users');
  const identity = currentVosIdentity();
  if (!identity) return path.join(root, 'local', 'nas-binding.json');
  const key = createHashSafe(identity.key);
  return path.join(root, key, 'nas-binding.json');
}

function createHashSafe(value: string): string {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export async function readNasBinding(): Promise<NasBinding> {
  try {
    const raw = JSON.parse(await readFile(bindingFile(), 'utf8')) as Partial<NasBinding>;
    return {
      defaultTarget: typeof raw.defaultTarget === 'string' ? raw.defaultTarget : undefined,
      projectTargets: raw.projectTargets && typeof raw.projectTargets === 'object' ? raw.projectTargets : {},
    };
  } catch {
    return { projectTargets: {} };
  }
}

export async function saveNasBinding(next: Partial<NasBinding>): Promise<NasBinding> {
  const current = await readNasBinding();
  const merged: NasBinding = {
    ...current,
    ...next,
    projectTargets: { ...current.projectTargets, ...(next.projectTargets ?? {}) },
  };
  if (next.defaultTarget === '') delete merged.defaultTarget;
  await mkdir(path.dirname(bindingFile()), { recursive: true, mode: 0o700 });
  const tmp = `${bindingFile()}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(merged, null, 2), { mode: 0o600 });
  const { rename } = await import('node:fs/promises');
  await rename(tmp, bindingFile());
  return merged;
}

async function uniqueFileName(dir: string, desired: string): Promise<string> {
  const ext = path.extname(desired);
  const stem = ext ? desired.slice(0, -ext.length) : desired;
  for (let i = 0; i < 1000; i++) {
    const candidate = i === 0 ? desired : `${stem} (${i})${ext}`;
    try {
      await stat(path.join(dir, candidate));
    } catch {
      return candidate;
    }
  }
  return `${stem}-${Date.now()}${ext}`;
}

export async function saveAssetToNas(
  projectStore: ProjectStore,
  projectId: string,
  assetRelativePath: string,
  targetDir?: string,
  filename?: string,
): Promise<{ ok: true; fileName: string; relativePath: string; path: string }> {
  const rel = String(assetRelativePath || '').replace(/\\/g, '/').trim();
  if (!rel.startsWith('assets/') || !safeRel(rel)) throw new Error('素材路径不合法');
  const rootDir = await realIfExists(await projectStore.resolveProjectRoot(projectId));
  if (!rootDir) throw new Error('项目不存在');
  const source = await realIfExists(path.resolve(rootDir, rel));
  if (!source || !isInside(source, rootDir)) throw new Error('素材不在该项目目录内');
  const st = await stat(source);
  if (!st.isFile()) throw new Error('指定的素材不是文件');

  const binding = await readNasBinding();
  const desiredTarget = targetDir?.trim() || binding.projectTargets[projectId] || binding.defaultTarget || '';
  if (!desiredTarget) throw new Error('请先在「设置 → NAS 输出」绑定默认保存目录');
  const { abs: destDir, rel: destRel } = await resolveAllowedTarget(desiredTarget, { requireWritable: true });

  const rawName = path.basename(filename?.trim() || path.basename(source));
  const safeName = rawName.replace(/[/\\\x00-\x1f]/g, '_').slice(0, 160) || `output-${Date.now()}`;
  const outName = await uniqueFileName(destDir, safeName);
  const tmp = path.join(destDir, `.opentv-upload-${randomUUID()}.tmp`);
  const { copyFile, rename, unlink } = await import('node:fs/promises');
  await copyFile(source, tmp);
  try {
    await rename(tmp, path.join(destDir, outName));
  } catch (error) {
    await unlink(tmp).catch(() => {});
    throw error;
  }
  return { ok: true, fileName: outName, relativePath: `${destRel}/${outName}`, path: path.join(destRel, outName) };
}

export async function resolveNasTargetForBinding(relPath: string): Promise<void> {
  await resolveAllowedTarget(relPath, { requireWritable: true });
}

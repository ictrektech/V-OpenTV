import { useCallback, useEffect, useState } from 'react';
import { Button } from 'open-design-ui/button';
import { api, type NasOverviewInfo } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';

export function NasOutputSection() {
  const locale = useAppStore(s => s.locale);
  const isZh = locale === 'zh-CN';
  const [overview, setOverview] = useState<NasOverviewInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openRoot, setOpenRoot] = useState<string | null>(null);
  const [browsePath, setBrowsePath] = useState('');
  const [subDirs, setSubDirs] = useState<Array<{ name: string; path: string }>>([]);
  const [selectedDir, setSelectedDir] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOverview(await api.getNasLocations());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openBrowse = async (rootPath: string) => {
    setOpenRoot(rootPath);
    await goBrowse(rootPath);
  };

  const goBrowse = async (target: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await api.browseNas(target);
      setBrowsePath(result.path);
      setSelectedDir(result.path);
      setSubDirs(result.dirs.map(d => ({ name: d.name, path: d.path })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleChoose = async (target: string) => {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await api.setNasDefaultTarget(target);
      setNotice(isZh ? '已绑定为默认 NAS 输出目录' : 'Default NAS output folder saved');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await api.setNasDefaultTarget('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolder.trim() || !selectedDir) return;
    setBusy(true);
    try {
      const created = await api.mkdirNas(selectedDir, newFolder);
      setNewFolder('');
      await goBrowse(created.path);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const currentDefault = overview?.binding.defaultTarget;

  return (
    <div className="otv-sc-page">
      <div className="otv-sc-page-inner">
        <div className="otv-sc-page-header">
          <h1 className="otv-sc-page-title">{isZh ? 'NAS 输出' : 'NAS output'}</h1>
          <p className="otv-sc-page-desc">
            {isZh
              ? '把生成的图片、视频、配音直接保存到 NAS 共享目录。目录权限由 VOS「数据访问授权」控制，此处只显示已授权的位置。'
              : 'Save generated videos, images and audio straight to a NAS folder. Access comes from VOS Data Access Authorization.'}
          </p>
        </div>

        {notice && <div className="otv-sc-card otv-sc-card-pad" style={{ color: 'var(--otv-text-1)', marginBottom: 'var(--od-space-12)' }}>{notice}</div>}
        {error && <div className="otv-sc-card otv-sc-card-pad" style={{ color: 'var(--otv-gold, #e5a53b)', marginBottom: 'var(--od-space-12)' }}>{error}</div>}

        <div className="otv-sc-card" style={{ marginBottom: 'var(--od-space-12)' }}>
          <div className="otv-sc-row">
            <div className="otv-sc-row-info">
              <div className="otv-sc-row-label">{isZh ? '默认保存目录' : 'Default save folder'}</div>
              <div className="otv-sc-row-desc" style={{ wordBreak: 'break-all' }}>
                {currentDefault || (isZh ? '未绑定：保存产物时会提示先选择目录' : 'Not bound yet')}
              </div>
            </div>
            <div className="otv-sc-row-actions" style={{ display: 'flex', gap: 'var(--od-space-6)' }}>
              <Button type="button" variant="secondary" size="sm" loading={loading} onClick={() => void load()}>
                {isZh ? '刷新' : 'Refresh'}
              </Button>
              {currentDefault && (
                <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => void handleClear()}>
                  {isZh ? '解除' : 'Unbind'}
                </Button>
              )}
            </div>
          </div>

          {!loading && overview && !overview.available && (
            <div className="otv-sc-card-pad otv-subtle" style={{ borderTop: '1px solid var(--otv-border-subtle)' }}>
              {isZh
                ? '未检测到可写共享目录。请先在 VOS 平台「数据访问授权」中为 V-OpenTV 授权 NAS 目录并选择「读写」，然后点击刷新。'
                : 'No shared folders found. Grant read/write access to V-OpenTV in VOS Data Access Authorization, then refresh.'}
            </div>
          )}

          {overview?.locations.map(loc => {
            const isSelectedRoot = openRoot && browsePath.startsWith(loc.path) ? loc.path : '';
            return (
              <div key={loc.id} className="otv-sc-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--od-space-8)', width: '100%' }}>
                  <div className="otv-sc-row-info">
                    <div className="otv-sc-row-label">
                      {loc.label}
                      {!loc.writable && <span style={{ marginLeft: 8, opacity: 0.6 }}>{isZh ? '（只读）' : ' (read-only)'}</span>}
                      {currentDefault && currentDefault === loc.path && <span style={{ marginLeft: 8 }}>{isZh ? '· 已绑定' : '· Bound'}</span>}
                    </div>
                    <div className="otv-sc-row-desc">{isZh ? '可在此目录内继续选子文件夹' : 'Pick subfolders inside this folder'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--od-space-6)' }}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={!loc.writable || busy}
                      onClick={() => openRoot === loc.path ? setOpenRoot(null) : void openBrowse(loc.path)}
                    >
                      {openRoot === loc.path ? (isZh ? '收起' : 'Close') : (isZh ? '选择目录' : 'Browse')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" disabled={!loc.writable || busy} onClick={() => void handleChoose(loc.path)}>
                      {isZh ? '直接绑定' : 'Bind'}
                    </Button>
                  </div>
                </div>

                {openRoot && isSelectedRoot && (
                  <div style={{ marginTop: 'var(--od-space-8)', borderTop: '1px solid var(--otv-border-subtle)', paddingTop: 'var(--od-space-8)' }}>
                    <div className="otv-subtle" style={{ fontSize: 12, wordBreak: 'break-all', marginBottom: 'var(--od-space-6)' }}>
                      {isZh ? '当前位置：' : 'Current: '}{browsePath}
                    </div>
                    <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {subDirs.map(d => (
                        <div key={d.path} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 8px', borderRadius: 6 }}>
                          <span style={{ fontSize: 13 }}>{d.name}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <Button type="button" size="xs" variant="plain" onClick={() => void goBrowse(d.path)}>{isZh ? '进入' : 'Open'}</Button>
                            <Button type="button" size="xs" variant="secondary" onClick={() => void handleChoose(d.path)}>{isZh ? '选为默认' : 'Use'}</Button>
                          </div>
                        </div>
                      ))}
                      {subDirs.length === 0 && <div className="otv-subtle" style={{ fontSize: 12 }}>{isZh ? '暂无子文件夹' : 'No subfolders'}</div>}
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--od-space-6)', marginTop: 'var(--od-space-8)', alignItems: 'center' }}>
                      <input
                        className="otv-input"
                        style={{ flex: 1 }}
                        value={newFolder}
                        onChange={e => setNewFolder(e.target.value)}
                        placeholder={isZh ? '新建文件夹名称' : 'New folder name'}
                      />
                      <Button type="button" size="sm" variant="secondary" disabled={busy || !newFolder.trim()} onClick={() => void handleCreateFolder()}>
                        {isZh ? '新建' : 'Create'}
                      </Button>
                    </div>

                    <div style={{ marginTop: 'var(--od-space-8)' }}>
                      <Button type="button" size="sm" disabled={busy || !selectedDir} onClick={() => void handleChoose(selectedDir)}>
                        {isZh ? `绑定当前目录` : 'Bind current folder'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="otv-sc-card otv-sc-card-pad otv-subtle" style={{ fontSize: 13 }}>
          {isZh
            ? '怎么保存产物：进入项目的「资产库」抽屉，鼠标悬停素材卡片时点击「保存到 NAS」图标即可复制到默认目录；同名文件会自动加序号，不覆盖原文件。'
            : 'How to save: open the project Asset Library and click the Save to NAS icon on any asset. Existing files are never overwritten.'}
        </div>
      </div>
    </div>
  );
}

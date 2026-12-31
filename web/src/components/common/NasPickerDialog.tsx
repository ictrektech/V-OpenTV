import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import RiArrowLeftLine from 'open-design-ui/icons/arrow-left-line';
import RiCloseLine from 'open-design-ui/icons/close-line';
import RiFileTextLine from 'open-design-ui/icons/file-text-line';
import RiFolder2Line from 'open-design-ui/icons/folder-2-line';
import { Button } from 'open-design-ui/button';
import { IconButton } from 'open-design-ui/icon-button';
import { api, type NasBrowseResultInfo, type NasLocationInfo, type NasOverviewInfo } from '../../api/client';
import { useI18n } from '../../store/useI18n';
import { LazyStyle } from './LazyStyle';
import nasPickerCss from './nas-picker.css?inline';

interface NasPickerDialogProps {
  open: boolean;
  mode: 'folder' | 'template';
  onClose: () => void;
  onPickFolder?: (path: string) => Promise<void> | void;
  onPickTemplate?: (path: string, name: string) => Promise<void> | void;
}

export function NasPickerDialog({ open, mode, onClose, onPickFolder, onPickTemplate }: NasPickerDialogProps) {
  const t = useI18n().nasTransfer;
  const [overview, setOverview] = useState<NasOverviewInfo | null>(null);
  const [root, setRoot] = useState<NasLocationInfo | null>(null);
  const [current, setCurrent] = useState<NasBrowseResultInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [newFolder, setNewFolder] = useState('');

  const title = mode === 'folder' ? t.saveTitle : t.pickTitle;
  const roots = useMemo(() => (overview?.locations ?? []).filter(loc => mode === 'template' || loc.writable), [overview, mode]);

  const browseTo = useCallback(async (path: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await api.browseNas(path);
      setCurrent(result);
      setNewFolder('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.getNasLocations();
      setOverview(result);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return undefined;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let disposed = false;
    setOverview(null);
    setRoot(null);
    setCurrent(null);
    setNewFolder('');
    setError('');
    setLoading(true);
    void (async () => {
      try {
        const result = await api.getNasLocations();
        if (disposed) return;
        setOverview(result);
        const target = mode === 'folder' ? result.binding.defaultTarget : undefined;
        const loc = target
          ? result.locations.find(item => item.writable && (target === item.path || target.startsWith(item.path + '/')))
          : undefined;
        if (loc) {
          setRoot(loc);
          const browse = await api.browseNas(target!);
          if (!disposed) setCurrent(browse);
        }
      } catch (err) {
        if (!disposed) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!disposed) setLoading(false);
      }
    })();
    return () => { disposed = true; };
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, busy, onClose]);

  if (!open) return null;

  const enterRoot = (loc: NasLocationInfo) => {
    setRoot(loc);
    void browseTo(loc.path);
  };

  const goBack = () => {
    if (!root || !current) return;
    if (current.path === root.path) {
      setRoot(null);
      setCurrent(null);
      return;
    }
    const parent = current.path.slice(0, current.path.lastIndexOf('/'));
    if (parent.length >= root.path.length) void browseTo(parent);
  };

  const createFolder = async () => {
    if (!current || !newFolder.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const created = await api.mkdirNas(current.path, newFolder.trim());
      await browseTo(created.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  const pickFolder = async () => {
    if (!current || !onPickFolder || busy) return;
    setBusy(true);
    setError('');
    try {
      await onPickFolder(current.path);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const pickTemplate = async (path: string, name: string) => {
    if (!onPickTemplate || busy) return;
    setBusy(true);
    setError('');
    try {
      await onPickTemplate(path, name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const refreshRoots = () => {
    void loadOverview();
  };

  return createPortal(
    <>
      <LazyStyle id="nas-picker" css={nasPickerCss} />
      <div className="otv-modal-backdrop otv-nas-backdrop">
        <div
          className="otv-modal otv-modal-sm"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          data-testid="nas-picker-dialog"
        >
          <div className="otv-modal-header">
            <strong className="otv-modal-title">{title}</strong>
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              title={t.close}
              aria-label={t.close}
              disabled={busy}
              icon={<RiCloseLine size={14} aria-hidden="true" />}
              onClick={onClose}
            />
          </div>
          <div className="otv-modal-body otv-nas-body">
            {loading ? (
              <div className="otv-nas-hint">{t.loading}</div>
            ) : !root || !current ? (
              <>
                <div className="otv-nas-hint">
                  {mode === 'folder' ? t.rootHintFolder : t.rootHintTemplate}
                </div>
                {roots.length === 0 ? (
                  <div className="otv-muted otv-nas-text">{t.noAccess}</div>
                ) : (
                  <div className="otv-nas-list otv-nas-list-roots">
                    {roots.map(loc => (
                      <Button
                        key={loc.id}
                        type="button"
                        variant="plain"
                        className="otv-nas-row otv-nas-row-root"
                        disabled={busy}
                        onClick={() => enterRoot(loc)}
                      >
                        <RiFolder2Line size={15} aria-hidden="true" />
                        <span className="otv-nas-row-name">{loc.label}</span>
                        {!loc.writable && <span className="otv-badge">{t.readOnly}</span>}
                      </Button>
                    ))}
                  </div>
                )}
                <div>
                  <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={refreshRoots}>
                    {t.refresh}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="otv-nas-path-row">
                  <Button type="button" variant="ghost" size="xs" icon={<RiArrowLeftLine size={12} aria-hidden="true" />} disabled={busy} onClick={goBack}>
                    {t.back}
                  </Button>
                  <span className="otv-nas-hint otv-nas-ellipsis" title={current.path}>
                    {t.current}{current.path}
                  </span>
                </div>
                <div className="otv-nas-list">
                  {current.dirs.map(dir => (
                    <Button
                      key={dir.path}
                      type="button"
                      variant="plain"
                      className="otv-nas-row"
                      disabled={busy || (mode === 'folder' && !dir.writable)}
                      onClick={() => void browseTo(dir.path)}
                    >
                      <RiFolder2Line size={14} aria-hidden="true" />
                      <span className="otv-nas-row-name">{dir.name}</span>
                    </Button>
                  ))}
                  {mode === 'template' && (current.files ?? []).map(file => (
                    <Button
                      key={file.path}
                      type="button"
                      variant="plain"
                      className="otv-nas-row"
                      disabled={busy}
                      onClick={() => void pickTemplate(file.path, file.name)}
                    >
                      <RiFileTextLine size={14} aria-hidden="true" />
                      <span className="otv-nas-row-name">{file.name}</span>
                      <span className="otv-nas-row-meta">
                        {file.size > 1024 * 1024 ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                      </span>
                    </Button>
                  ))}
                  {current.dirs.length === 0 && (mode !== 'template' || (current.files ?? []).length === 0) && (
                    <div className="otv-nas-empty">
                      {mode === 'template' ? t.noTemplates : t.noFolders}
                    </div>
                  )}
                </div>
                {mode === 'template' && (current.files ?? []).length > 0 && (
                  <div className="otv-nas-hint">{t.templatesHint}</div>
                )}
                {mode === 'folder' && current.writable && (
                  <div className="otv-nas-create">
                    <input
                      className="otv-input otv-nas-input"
                      value={newFolder}
                      disabled={busy}
                      onChange={e => setNewFolder(e.target.value)}
                      placeholder={t.newFolderPlaceholder}
                      onKeyDown={e => { if (e.key === 'Enter') void createFolder(); }}
                    />
                    <Button type="button" variant="secondary" size="sm" disabled={busy || !newFolder.trim()} onClick={() => void createFolder()}>
                      {t.create}
                    </Button>
                  </div>
                )}
              </>
            )}
            {error && <div className="otv-nas-error">{error}</div>}
          </div>
          <div className="otv-modal-footer">
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onClose}>
              {t.cancel}
            </Button>
            {mode === 'folder' && root && current && (
              <Button type="button" variant="primary" size="sm" loading={busy} disabled={!current.writable} onClick={() => void pickFolder()}>
                {busy ? t.saving : t.saveHere}
              </Button>
            )}
            {mode === 'template' && busy && (
              <Button type="button" variant="primary" size="sm" loading>
                {t.importing}
              </Button>
            )}
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}

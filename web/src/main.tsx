import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'open-design-ui/fonts.css';
import 'open-design-ui/styles.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/toast.css';
import './components/chrome/login-notice.css';
import './components/billing/billing.css';
import { App } from './App';
import { ConnectionStatus, useServiceOffline } from './components/chrome/ConnectionStatus';
import { initializeStore, useAppStore } from './store/useAppStore';
import { localPreferences } from './store/preferences';
import { installVitePreloadErrorHandler } from './utils/lazyWithRetry';
import { installGlobalClientDiagnostics } from './diagnostics/clientDiagnostics';
import { ensureVOSSession } from './utils/vosAuth';
import { ensureLocaleDictionary } from './i18n/localeLoader';

installVitePreloadErrorHandler();
installGlobalClientDiagnostics();

async function bootstrap() {
  // Acquire the VOS token before store initialization so the first API wave
  // (settings/projects/providers) is authenticated instead of racing a 401.
  await Promise.race([
    ensureVOSSession(),
    new Promise(resolve => setTimeout(resolve, 8_000)),
  ]);
  initializeStore(localPreferences());
  await ensureLocaleDictionary(useAppStore.getState().locale).catch((error: unknown) => {
    console.warn('[opentv] failed to preload locale dictionary', error);
    return false;
  });
  window.addEventListener('opentv:service-offline', () => {
    useServiceOffline.setState(true);
  });
  window.addEventListener('opentv:service-recovered', () => {
    useServiceOffline.setState(false);
    void useAppStore.getState().refreshMcpConfig('recovered');
    const { locale, pushToast } = useAppStore.getState();
    pushToast(locale === 'zh-CN' ? '本地服务已恢复' : 'Local service restored');
  });

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <ConnectionStatus />
    </StrictMode>,
  );
}

void bootstrap();

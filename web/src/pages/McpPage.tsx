import { useEffect } from 'react';
import { SettingsMcpSection } from '../components/settings/SettingsMcpSection';
import { useAppStore } from '../store/useAppStore';

export function McpPage() {
  const refreshMcpConfig = useAppStore((s) => s.refreshMcpConfig);

  useEffect(() => {
    void refreshMcpConfig();
  }, [refreshMcpConfig]);

  return <SettingsMcpSection />;
}

export default McpPage;

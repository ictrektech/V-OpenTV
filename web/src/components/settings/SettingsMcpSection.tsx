import { useState } from 'react';
import { BRAND } from '@shared/brand';
import { Badge } from 'open-design-ui/badge';
import { Button } from 'open-design-ui/button';
import { Tabs, TabsList, TabsTrigger } from 'open-design-ui/tabs';
import RiCheckLine from 'open-design-ui/icons/check-line';
import RiFileCopyLine from 'open-design-ui/icons/file-copy-line';
import RiRefreshLine from 'open-design-ui/icons/refresh-line';
import { api } from '../../api/client';
import { useI18n } from '../../store/useI18n';
import { useAppStore } from '../../store/useAppStore';
import { mcpConfigPreview } from '../../utils/mcpConfigPreview';
import { McpClientAvatar } from '../common/BrandIcons';
import { useScopedTimeout } from '../common/useScopedTimeout';

export function SettingsMcpSection() {
  const t = useI18n();
  const locale = useAppStore((s) => s.locale);
  const isZh = locale === 'zh-CN';
  const mcpConfig = useAppStore((s) => s.mcpConfig);
  const refreshMcpConfig = useAppStore((s) => s.refreshMcpConfig);
  const pushToast = useAppStore((s) => s.pushToast);
  const schedule = useScopedTimeout();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeMcpClient, setActiveMcpClient] = useState<string>('claude');
  const [rotatingToken, setRotatingToken] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      pushToast(t.plugins.copyFailed, 'error');
      return;
    }
    setCopiedId(id);
    pushToast(isZh ? '已复制到剪贴板' : 'Copied to clipboard', 'success');
    schedule(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const rotateMcpToken = async () => {
    setRotatingToken(true);
    try {
      await api.rotateMcpToken();
      await refreshMcpConfig();
      pushToast(t.plugins.tokenRotated, 'success');
    } catch {
      pushToast(t.plugins.tokenRotateFailed, 'error');
    } finally {
      setRotatingToken(false);
    }
  };

  const disconnectConnection = async (id: string) => {
    setDisconnectingId(id);
    try {
      await api.disconnectMcpConnection(id);
      await refreshMcpConfig();
      pushToast(t.plugins.connectionDisconnected, 'success');
    } catch {
      pushToast(t.plugins.connectionDisconnectFailed, 'error');
    } finally {
      setDisconnectingId(null);
    }
  };

  const clients = mcpConfig?.clients ?? [];
  const connections = mcpConfig?.connections ?? [];
  const selectedClient = clients.find((c) => c.id === activeMcpClient) ?? clients[0];
  const mcpToolCount = mcpConfig?.tools?.length;
  const rotateBase = (mcpConfig?.internalEndpoint || mcpConfig?.endpoint || '').replace(/\/mcp\/?$/, '');
  const rotateUrl = rotateBase ? `${rotateBase}/api/mcp/token/rotate` : '';
  const tokenExpiresText = mcpConfig?.tokenExpiresAt ? new Date(mcpConfig.tokenExpiresAt).toLocaleString() : '';
  const buildDesktopPayload = (configText: string) => {
    const lines = [
      t.plugins.desktopPromptHeading,
      '',
      t.plugins.desktopPromptConfigStep,
      '```json',
      configText,
      '```',
      '',
      t.plugins.desktopPromptRulesHeading,
      t.plugins.desktopPromptRuleTools,
    ];
    if (mcpConfig?.vosMode && tokenExpiresText) {
      lines.push(t.plugins.desktopPromptRuleToken
        .replace('{expires}', tokenExpiresText)
        .replace('{rotateUrl}', rotateUrl));
    }
    if (mcpConfig?.vosMode && mcpConfig.endpoint) {
      lines.push(t.plugins.desktopPromptRulePublicFallback
        .replace('{lanEndpoint}', mcpConfig.lanEndpoint ?? mcpConfig.endpoint)
        .replace('{endpoint}', mcpConfig.endpoint));
      lines.push(t.plugins.desktopPromptDshNote);
    }
    lines.push(t.plugins.desktopPromptRuleNoAutoUpdate);
    return lines.join('\n');
  };
  const desktopPayload = selectedClient ? buildDesktopPayload(selectedClient.configText) : '';

  return (
    <div className="otv-sc-page">
      <div className="otv-sc-page-inner">
        <div className="otv-sc-page-header">
          <h1 className="otv-sc-page-title">
            {isZh ? 'MCP · 连接 Agent' : 'MCP · Connect Agent'}
          </h1>
          <p className="otv-sc-page-desc">
            {isZh
              ? `将 ${BRAND.displayName} 的 ${mcpToolCount == null ? '' : `${mcpToolCount} 个 `}Headless 项目、画布、资源与导出工具暴露给外部 Codex、Claude Code、Antigravity、Cursor、WorkBuddy 或 DeepSeek。`
              : `Connect Codex, Claude Code, Antigravity, Cursor, WorkBuddy, or DeepSeek to ${BRAND.displayName}’s ${mcpToolCount == null ? '' : `${mcpToolCount} `}Headless MCP tools.`}
          </p>
        </div>

        <div className="otv-sc-card">
          <div className="otv-sc-card-head">
            <div className="otv-sc-detail-ident">
              <McpClientAvatar clientId={selectedClient?.id} hostId={selectedClient?.hostId} size="md" />
              <div>
                <h2 className="otv-sc-card-title">{t.plugins.desktopCopyTitle}</h2>
                <p className="otv-sc-card-sub">{t.plugins.desktopCopyDesc}</p>
              </div>
            </div>
            {mcpConfig?.vosMode && (
              <Button type="button" variant="secondary" size="sm" loading={rotatingToken} onClick={() => void rotateMcpToken()} data-testid="mcp-rotate-token-btn">
                <span>{t.plugins.rotateToken}</span>
              </Button>
            )}
          </div>
          <div className="otv-sc-card-pad">
            {clients.length > 1 && (
              <Tabs
                variant="pill"
                size="sm"
                value={selectedClient?.id ?? ''}
                onValueChange={(value) => setActiveMcpClient(String(value))}
                className="otv-od-tabs-wrap"
                style={{ alignSelf: 'flex-start' }}
              >
                <TabsList aria-label={isZh ? 'MCP 客户端' : 'MCP clients'}>
                  {clients.map((c) => (
                    <TabsTrigger key={c.id} value={c.id}>
                      <McpClientAvatar clientId={c.id} hostId={c.hostId} size="xs" />
                      <span>{c.name}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            )}
            <div className="otv-mcp-connect-actions">
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={copiedId === 'desktop-payload' ? <RiCheckLine size={13} aria-hidden="true" /> : <RiFileCopyLine size={13} aria-hidden="true" />}
                disabled={!desktopPayload}
                onClick={() => desktopPayload && void copyText(desktopPayload, 'desktop-payload')}
              >
                <span>{copiedId === 'desktop-payload' ? t.app.copied : t.plugins.copyConfigAndPrompt}</span>
              </Button>
              {selectedClient && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={copiedId === selectedClient.id ? <RiCheckLine size={13} aria-hidden="true" /> : <RiFileCopyLine size={13} aria-hidden="true" />}
                  onClick={() => void copyText(selectedClient.configText, selectedClient.id)}
                >
                  <span>{copiedId === selectedClient.id ? t.app.copied : t.plugins.copyConfigOnly}</span>
                </Button>
              )}
              {mcpConfig?.vosMode && tokenExpiresText && (
                <Badge variant="neutral" size="sm">
                  {t.plugins.tokenExpiresBadge.replace('{expires}', tokenExpiresText)}
                </Badge>
              )}
            </div>
            <div className="otv-sc-row-desc">{t.plugins.desktopCopyWarning}</div>
            {selectedClient && (
              <details className="otv-mcp-payload-preview">
                <summary>{t.plugins.promptPreview}</summary>
                <pre className="otv-sc-code">{mcpConfigPreview(desktopPayload)}</pre>
              </details>
            )}
          </div>
        </div>

        <div className="otv-sc-card">
          <div className="otv-sc-card-head">
            <div>
              <h2 className="otv-sc-card-title">{t.plugins.connectionsTitle}</h2>
              <p className="otv-sc-card-sub">{t.plugins.connectionsDesc}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<RiRefreshLine size={13} aria-hidden="true" />}
              onClick={() => void refreshMcpConfig()}
            >
              <span>{t.plugins.connectionsRefresh}</span>
            </Button>
          </div>
          <div className="otv-sc-card-pad">
            {connections.length === 0 ? (
              <div className="otv-sc-row-desc">{t.plugins.connectionsEmpty}</div>
            ) : (
              <div className="otv-mcp-connections">
                {connections.map((conn) => (
                  <div key={conn.id} className="otv-mcp-connection-row" data-testid="mcp-connection-row">
                    <McpClientAvatar clientId={conn.clientApp} hostId={conn.clientApp} size="sm" />
                    <div className="otv-mcp-connection-info">
                      <div className="otv-mcp-connection-name">
                        <span>{conn.clientName || conn.clientApp}</span>
                        {conn.clientVersion && <span className="otv-mcp-connection-version">v{conn.clientVersion}</span>}
                        <Badge variant={conn.active ? 'success' : 'neutral'} size="sm">
                          {conn.active ? t.plugins.connectionActive : t.plugins.connectionOffline}
                        </Badge>
                      </div>
                      <div className="otv-sc-row-desc">
                        {[conn.clientApp, conn.username, conn.via].filter(Boolean).join(' · ')}
                      </div>
                      <div className="otv-sc-row-desc">
                        {t.plugins.connectionLastSeen.replace('{time}', new Date(conn.lastSeenAt).toLocaleString())}
                        {' · '}
                        {t.plugins.connectionRequests
                          .replace('{requests}', String(conn.requests))
                          .replace('{tools}', String(conn.toolCalls))}
                        {conn.lastTool ? ` · ${t.plugins.connectionLastTool.replace('{tool}', conn.lastTool)}` : ''}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={disconnectingId === conn.id}
                      onClick={() => void disconnectConnection(conn.id)}
                    >
                      <span>{t.plugins.connectionDisconnect}</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="otv-sc-card">
          <div className="otv-sc-row">
            <div className="otv-sc-row-info">
              <div className="otv-sc-row-label">Streamable HTTP Endpoint</div>
              <div className="otv-sc-row-desc" style={{ fontFamily: 'var(--otv-font-mono)' }}>
                {mcpConfig?.endpoint}
              </div>
              <div className="otv-sc-row-desc">
                {mcpConfig?.vosMode
                  ? `${t.plugins.vosTokenNote}${tokenExpiresText ? ' ' + t.plugins.vosTokenExpiry.replace('{expires}', tokenExpiresText) : ''}`
                  : `${t.plugins.privateConfig} ${t.plugins.httpSession}`}
              </div>
            </div>
            <Button type="button" variant="secondary" size="sm" icon={copiedId === 'endpoint' ? <RiCheckLine size={13} aria-hidden="true" /> : <RiFileCopyLine size={13} aria-hidden="true" />} disabled={!mcpConfig?.endpoint} onClick={() => mcpConfig?.endpoint && void copyText(mcpConfig.endpoint, 'endpoint')}>
              <span>{t.app.copy}</span>
            </Button>
          </div>
          <div className="otv-sc-row">
            <div className="otv-sc-row-info">
              <div className="otv-sc-row-label">{mcpConfig?.vosMode ? t.plugins.internalEndpointLabel : 'Stdio Command'}</div>
              <div className="otv-sc-row-desc" style={{ fontFamily: 'var(--otv-font-mono)' }}>
                {mcpConfig?.vosMode ? (mcpConfig.internalEndpoint ?? '') : (mcpConfig?.stdioCommand ?? 'npm run mcp')}
              </div>
              {mcpConfig?.vosMode && mcpConfig.lanEndpoint && (
                <div className="otv-sc-row-desc">
                  <span>{t.plugins.lanEndpointLabel}: </span>
                  <span style={{ fontFamily: 'var(--otv-font-mono)' }}>{mcpConfig.lanEndpoint}</span>
                </div>
              )}
            </div>
            <Button type="button" variant="secondary" size="sm" icon={copiedId === 'stdio' ? <RiCheckLine size={13} aria-hidden="true" /> : <RiFileCopyLine size={13} aria-hidden="true" />} onClick={() => void copyText(mcpConfig?.vosMode ? (mcpConfig.internalEndpoint ?? '') : (mcpConfig?.stdioCommand ?? 'npm run mcp'), 'stdio')}><span>{isZh ? '复制' : 'Copy'}</span></Button>
          </div>
        </div>

        {mcpConfig?.tools && mcpConfig.tools.length > 0 && (
          <div className="otv-sc-card">
            <details>
              <summary
                className="otv-sc-row"
                style={{ cursor: 'pointer', listStyle: 'none' }}
              >
                <div className="otv-sc-row-info">
                  <div className="otv-sc-row-label">
                    {isZh ? `可用 MCP 工具（${mcpConfig.tools.length}）` : `Available MCP tools (${mcpConfig.tools.length})`}
                  </div>
                  <div className="otv-sc-row-desc">
                    {isZh ? '展开查看画布读写、节点连线、多模态生成与 FFmpeg 合成工具清单' : 'Expand to inspect all canvas, workflow, multimodal, and FFmpeg tools.'}
                  </div>
                </div>
                <Badge count={mcpConfig.tools.length} variant="neutral" size="sm" />
              </summary>
              <div
                className="otv-sc-card-pad"
                style={{ borderTop: '1px solid var(--otv-border-subtle)', flexDirection: 'row', flexWrap: 'wrap', gap: 'var(--od-space-6)' }}
              >
                {mcpConfig.tools.map((tool) => (
                  <span key={tool.name} className="otv-sc-pill" style={{ fontFamily: 'var(--otv-font-mono)' }}>
                    {tool.name}
                  </span>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}

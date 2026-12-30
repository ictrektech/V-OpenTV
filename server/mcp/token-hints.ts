import { BRAND } from '../../shared/brand.ts';

export const OPENTV_MCP_INSTRUCTIONS =
  `${BRAND.displayName} Headless MCP server for local-first AI short dramas, motion comics, reference-drama adaptation, and infinite-canvas video workflows. Call opentv_doctor to inspect local readiness, read opentv://skills/director for canvas orchestration or opentv://skills/drama-adaptation when breaking down a reference video/URL for adaptation, use opentv_adapt_analyze / opentv_adapt_list_sources / opentv_adapt_get_source / opentv_adapt_draft_script / opentv_adapt_build_workflow for reusable 1-to-N short-drama adaptation shared with the /remake UI, import local files in one step with opentv_import_asset, track jobs with opentv_get_job/opentv_list_jobs, and verify outputs with opentv_inspect_media.`;

export function mcpInstructions(deps?: { tokenExpiresAt?: number; tokenRotateUrl?: string }): string {
  if (!deps?.tokenExpiresAt) return OPENTV_MCP_INSTRUCTIONS;
  const expires = new Date(deps.tokenExpiresAt).toISOString();
  const rotateUrl = deps.tokenRotateUrl ? ` (${deps.tokenRotateUrl})` : '';
  return `${OPENTV_MCP_INSTRUCTIONS} This MCP bearer token expires at ${expires}. Before it expires, rotate it with POST /api/mcp/token/rotate${rotateUrl} using the same Bearer token; the response returns the replacement token and tokenExpiresAt. Save the new token in your MCP configuration so later sessions keep working.`;
}

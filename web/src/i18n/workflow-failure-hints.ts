import { withLocaleFallback } from '../../../shared/i18n-fallback.ts';
import type { Locale } from './locale.ts';

const toastHints = withLocaleFallback({
  'zh-CN': { timeout: "生成超时", upstream: "上游节点未完成，已跳过。请先重试失败的上游节点。" },
  'en-US': { timeout: "Generation timed out", upstream: "Skipped because an upstream node did not finish. Retry the failed upstream node first." },
  'ja-JP': { timeout: "生成がタイムアウトしました", upstream: "上流ノードが完了していないためスキップしました。失敗した上流ノードを先に再試行してください。" },
  'ko-KR': { timeout: "생성 시간 초과", upstream: "상위 노드가 완료되지 않아 건너뛰었습니다. 실패한 상위 노드를 먼저 다시 시도하세요." },
}, 'workflow-failure-hints.toastHints');

const summary = withLocaleFallback<(failed: string, skipped: string) => string>({
  'zh-CN': (failed, skipped) => `${failed} 个节点失败，跳过 ${skipped} 个依赖节点。请重试 `,
  'en-US': (failed, skipped) =>
    `${failed} ${failed === '1' ? 'node' : 'nodes'} failed. ${skipped} dependent ${skipped === '1' ? 'node' : 'nodes'} skipped. Retry `,
  'ja-JP': (failed, skipped) => `${failed} 個のノードが失敗し、依存する ${skipped} 個のノードをスキップしました。再試行してください：`,
  'ko-KR': (failed, skipped) => `노드 ${failed}개가 실패하여 종속 노드 ${skipped}개를 건너뛰었습니다. 다시 시도하세요: `,
}, 'workflow-failure-hints.summary');

// Persisted workflow failures have a server-generated prefix followed by a user-defined node label.
export function localizeWorkflowSummary(message: string, locale: Locale) {
  if (message === toastHints['zh-CN'].upstream) return toastHints[locale].upstream;
  return message.replace(/^(\d+) 个节点失败，跳过 (\d+) 个依赖节点。请重试 /,
    (_, failed, skipped) => summary[locale](failed, skipped));
}

export const workflowFailureToastHints: Record<string, { timeout: string; upstream: string }> = toastHints;

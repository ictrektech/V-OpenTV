import { registerLocaleFallback } from '../../../shared/i18n-fallback.ts';
import data from '../../../shared/i18n-extra/zh-TW.json' with { type: 'json' };

registerLocaleFallback('zh-TW', {
  ...data,
  'workflow-failure-hints.summary': (failed: string, skipped: string) =>
    `${failed} 個節點失敗，略過 ${skipped} 個相依節點。請重試 `,
});

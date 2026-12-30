import { registerLocaleFallback } from '../../../shared/i18n-fallback.ts';
import data from '../../../shared/i18n-extra/ru-RU.json' with { type: 'json' };

function plural(n: string, one: string, few: string, many: string): string {
  const value = Number(n);
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

registerLocaleFallback('ru-RU', {
  ...data,
  'workflow-failure-hints.summary': (failed: string, skipped: string) =>
    `${failed} ${plural(failed, 'узел', 'узла', 'узлов')} не удалось. Пропущено ${skipped} ${plural(skipped, 'зависимый узел', 'зависимых узла', 'зависимых узлов')}. Повторите `,
});

import { registerLocaleFallback } from '../../../shared/i18n-fallback.ts';
import data from '../../../shared/i18n-extra/fr-FR.json' with { type: 'json' };

registerLocaleFallback('fr-FR', {
  ...data,
  'workflow-failure-hints.summary': (failed: string, skipped: string) =>
    `${failed} ${failed === '1' ? 'nœud' : 'nœuds'} en échec. ${skipped} ${skipped === '1' ? 'nœud dépendant ignoré' : 'nœuds dépendants ignorés'}. Réessayez `,
});

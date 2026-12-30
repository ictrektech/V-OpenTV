import { registerLocaleFallback } from '../shared/i18n-fallback.ts';
import zhTw from '../shared/i18n-extra/zh-TW.json' with { type: 'json' };
import fr from '../shared/i18n-extra/fr-FR.json' with { type: 'json' };
import ru from '../shared/i18n-extra/ru-RU.json' with { type: 'json' };

registerLocaleFallback('zh-TW', zhTw);
registerLocaleFallback('fr-FR', fr);
registerLocaleFallback('ru-RU', ru);

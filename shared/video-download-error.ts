import videoErrorCopy from './video-error-copy.json' with { type: 'json' };
import { withLocaleFallback } from './i18n-fallback.ts';

export { isOpenDesignVideoDownloadError } from './video-download-phase.ts';

const VIDEO_DOWNLOAD_AUTH_RE = /\bHTTP\s*401\b|session[_\s]*expired|auth[_\s]*expired/i;

export function isOpenDesignVideoDownloadAuthExpiredMessage(value: string): boolean {
  return VIDEO_DOWNLOAD_AUTH_RE.test(value);
}

const localeForBoolean = { false: 'en-US', true: 'zh-CN' } as const;

type LocaleMap = Record<string, string> & { 'en-US': string };

export function videoDownloadFailureMessage(locale: string | boolean): string {
  const key = typeof locale === 'boolean' ? localeForBoolean[String(locale) as 'false' | 'true'] : locale;
  const messages = withLocaleFallback(videoErrorCopy.videoDownloadFailed as LocaleMap, 'video-error-copy.videoDownloadFailed');
  return messages[key] ?? messages['en-US'];
}

export function videoDownloadAdaptRecoveryMessage(locale: string | boolean): string {
  const key = typeof locale === 'boolean' ? localeForBoolean[String(locale) as 'false' | 'true'] : locale;
  const messages = withLocaleFallback(videoErrorCopy.videoDownloadAdaptRecovery as LocaleMap, 'video-error-copy.videoDownloadAdaptRecovery');
  return messages[key] ?? messages['en-US'];
}

export function videoDownloadAuthExpiredMessage(locale: string | boolean): string {
  const key = typeof locale === 'boolean' ? localeForBoolean[String(locale) as 'false' | 'true'] : locale;
  const messages = withLocaleFallback(videoErrorCopy.videoDownloadAuthExpired as LocaleMap, 'video-error-copy.videoDownloadAuthExpired');
  return messages[key] ?? messages['en-US'];
}

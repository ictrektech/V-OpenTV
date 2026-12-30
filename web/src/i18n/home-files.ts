import type { Locale } from './locale';

const prompts = {
  'zh-CN': (names: string[]) => `请查看并处理我上传的文件（${names.join('、')}）。`,
  'en-US': (names: string[]) => `Please inspect and work with my attached file(s): ${names.join(', ')}.`,
  'ja-JP': (names: string[]) => `添付ファイル（${names.join('、')}）を確認してください。`,
  'ko-KR': (names: string[]) => `첨부 파일(${names.join(', ')})을 확인해 주세요.`,
  'zh-TW': (names: string[]) => `請查看並處理我上傳的檔案（${names.join('、')}）。`,
  'fr-FR': (names: string[]) => `Veuillez examiner et traiter mes fichiers joints : ${names.join(', ')}.`,
  'ru-RU': (names: string[]) => `Пожалуйста, проверьте и обработайте мои вложенные файлы: ${names.join(', ')}.`,
};

// Seed the director node only. The agent receives the original composer text.
export function homeFilePrompt(locale: Locale, files?: File[]) {
  if (!files?.length) return;
  return prompts[locale](files.map(file => file.name));
}

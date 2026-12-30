import { withLocaleFallback } from '../../../shared/i18n-fallback.ts';
import { templateMediaErrors } from '../../../shared/template-media-errors.ts';
import type { Locale } from './locale.ts';

const messages = withLocaleFallback({
  'en-US': {
    source: 'Source asset not found.',
    upload: 'Uploaded file is empty or exceeds the 50 MB limit.',
    ...templateMediaErrors, missing: 'Template not found. Refresh and try again.',
    builtIn: 'Built-in templates cannot be deleted.', name: 'Template name is required.',
    archive: 'This archive contains more than one project folder. Import one project at a time.',
  },
  'zh-CN': {
    source: '未找到源素材文件，请确认素材未被删除',
    upload: '上传文件无效或超出大小限制（最大 50 MB），请检查后重试',
    builtIn: '内置模板不支持删除', name: '请输入模板名称',
    archive: '压缩包里有多个项目文件夹，请每次只导入一个项目',
    missing: '未找到该模板，请刷新后重试',
    corrupt: '模板素材已损坏或格式不符，请替换素材。',
    large: '模板素材过大，单个文件不能超过 256 MB。',
    download: '模板素材下载或缓存失败，请检查链接、网络和磁盘空间后重试。',
  },
  'ja-JP': {
    source: '元の素材ファイルが見つかりません。削除されていないか確認してください。',
    upload: 'アップロードしたファイルが空か、50 MB の上限を超えています。',
    builtIn: '組み込みテンプレートは削除できません。', name: 'テンプレート名を入力してください。',
    archive: 'このアーカイブには複数のプロジェクトフォルダが含まれています。プロジェクトは 1 つずつインポートしてください。',
    missing: 'テンプレートが見つかりません。更新して再試行してください。',
    corrupt: 'テンプレートの素材が破損しているか、未対応の形式です。素材を差し替えてください。',
    large: 'テンプレートの素材は 1 ファイルあたり 256 MB までです。',
    download: 'テンプレートの素材を取得または保存できません。リンク、接続、空き容量を確認して再試行してください。',
  },
  'ko-KR': {
    source: '원본 미디어 파일을 찾을 수 없습니다. 파일이 삭제되었는지 확인하세요.',
    upload: '업로드한 파일이 비어 있거나 50MB 제한을 초과했습니다.',
    builtIn: '기본 템플릿은 삭제할 수 없습니다.', name: '템플릿 이름을 입력하세요.',
    archive: '이 압축 파일에는 프로젝트 폴더가 여러 개 있습니다. 프로젝트를 하나씩 가져오세요.',
    missing: '템플릿을 찾지 못했습니다. 새로고침한 후 다시 시도하세요.',
    corrupt: '템플릿 미디어가 손상되었거나 지원되지 않는 형식입니다. 다른 파일로 교체하세요.',
    large: '템플릿 미디어 파일은 각각 256MB 이하여야 합니다.',
    download: '템플릿 미디어를 다운로드하거나 저장하지 못했습니다. 링크, 네트워크 연결, 디스크 공간을 확인한 후 다시 시도하세요.',
  },
  'zh-TW': {
    source: '找不到來源素材檔案，請確認素材未被刪除',
    upload: '上傳檔案無效或超出大小限制（最大 50 MB），請檢查後重試',
    builtIn: '內建模板不支援刪除', name: '請輸入模板名稱',
    archive: '壓縮檔內有多個專案資料夾，請每次只匯入一個專案',
    missing: '找不到該模板，請重新整理後重試',
    corrupt: '模板素材已損壞或格式不符，請替換素材。',
    large: '模板素材過大，單一檔案不能超過 256 MB。',
    download: '模板素材下載或快取失敗，請檢查連結、網路和磁碟空間後重試。',
  },
  'fr-FR': {
    source: 'Ressource source introuvable.',
    upload: 'Le fichier importé est vide ou dépasse la limite de 50 Mo.',
    builtIn: 'Les modèles intégrés ne peuvent pas être supprimés.', name: 'Le nom du modèle est requis.',
    archive: 'Cette archive contient plusieurs dossiers de projet. Importez un projet à la fois.',
    missing: 'Modèle introuvable. Actualisez et réessayez.',
    corrupt: 'Les ressources du modèle sont endommagées ou au format non pris en charge. Remplacez-les.',
    large: 'Les ressources du modèle sont trop volumineuses : 256 Mo maximum par fichier.',
    download: 'Impossible de télécharger ou mettre en cache les ressources du modèle. Vérifiez le lien, le réseau et l’espace disque, puis réessayez.',
  },
  'ru-RU': {
    source: 'Исходный материал не найден.',
    upload: 'Загруженный файл пуст или превышает лимит 50 МБ.',
    builtIn: 'Встроенные шаблоны нельзя удалить.', name: 'Укажите название шаблона.',
    archive: 'Этот архив содержит несколько папок проектов. Импортируйте проекты по одному.',
    missing: 'Шаблон не найден. Обновите и повторите попытку.',
    corrupt: 'Материалы шаблона повреждены или имеют неподдерживаемый формат. Замените их.',
    large: 'Материалы шаблона слишком велики: не более 256 МБ на файл.',
    download: 'Не удалось загрузить или сохранить материалы шаблона. Проверьте ссылку, сеть и свободное место на диске и повторите попытку.',
  },
});

const actionFallbacks: Partial<Record<Locale, Array<[RegExp, string]>>> = {
  'zh-CN': [
    [/^failed\s+to\s+(instantiate|open)\s+template$/i, '打开模板失败，请稍后重试'],
    [/^failed\s+to\s+save\s+template$/i, '保存模板失败，请稍后重试'],
    [/^failed\s+to\s+delete\s+template$/i, '删除模板失败，请稍后重试'],
  ],
  'zh-TW': [
    [/^failed\s+to\s+(instantiate|open)\s+template$/i, '開啟模板失敗，請稍後重試'],
    [/^failed\s+to\s+save\s+template$/i, '儲存模板失敗，請稍後重試'],
    [/^failed\s+to\s+delete\s+template$/i, '刪除模板失敗，請稍後重試'],
  ],
  'fr-FR': [
    [/^failed\s+to\s+(instantiate|open)\s+template$/i, 'Impossible d’ouvrir le modèle. Réessayez plus tard.'],
    [/^failed\s+to\s+save\s+template$/i, 'Impossible d’enregistrer le modèle. Réessayez plus tard.'],
    [/^failed\s+to\s+delete\s+template$/i, 'Impossible de supprimer le modèle. Réessayez plus tard.'],
  ],
  'ru-RU': [
    [/^failed\s+to\s+(instantiate|open)\s+template$/i, 'Не удалось открыть шаблон. Повторите позже.'],
    [/^failed\s+to\s+save\s+template$/i, 'Не удалось сохранить шаблон. Повторите позже.'],
    [/^failed\s+to\s+delete\s+template$/i, 'Не удалось удалить шаблон. Повторите позже.'],
  ],
};

export function templateMediaMessage(raw: string, locale: Locale) {
  if (/source\s+asset\s+not\s+found/i.test(raw)) return messages[locale].source;
  if (/uploaded\s+file\s+(exceeds|cannot\s+be\s+empty)|missing\s+file\s+in\s+multipart|missing\s+dataBase64/i.test(raw)) {
    return messages[locale].upload;
  }
  if (/cannot\s+delete\s+built-in\s+workflow\s+template/i.test(raw)) return messages[locale].builtIn;
  if (/template\s+name\s+is\s+required/i.test(raw)) return messages[locale].name;
  if (/^Invalid archive: contains \d+ project folders/.test(raw)) return messages[locale].archive;
  for (const [pattern, text] of actionFallbacks[locale] ?? []) if (pattern.test(raw)) return text;
  if (/template\s+not\s+found/i.test(raw)) return messages[locale].missing;
  const key = (Object.keys(templateMediaErrors) as Array<keyof typeof templateMediaErrors>)
    .find(key => templateMediaErrors[key] === raw);
  return key && messages[locale][key];
}

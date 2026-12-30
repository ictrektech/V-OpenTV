import type { ProjectListIssue } from '../../../shared/project-list.ts';
import type { Locale } from './locale.ts';

export const projectListCopy = {
  'en-US': {
    failed: 'Could not load projects.', partial: 'Unreadable items ({count})',
    hint: 'Your project files may still be on disk.', retry: 'Retry', folder: 'Open projects folder',
    unavailable: 'Could not open the projects folder.',
    corrupt_metadata: 'Damaged project metadata', invalid_schema: 'Invalid or unsupported project format',
    permission_denied: 'Permission denied', linked_registry_corrupt: 'Damaged list of linked folders',
    linked_missing: 'Linked folder or project file unavailable', read_error: 'Could not read project data',
  },
  'zh-CN': {
    failed: '无法加载项目列表。', partial: '有 {count} 项无法读取',
    hint: '项目文件可能仍在磁盘上。', retry: '重试', folder: '打开项目目录', unavailable: '无法打开项目目录。',
    corrupt_metadata: '项目信息损坏', invalid_schema: '项目格式无效或版本不受支持',
    permission_denied: '没有读取权限', linked_registry_corrupt: '关联目录列表损坏',
    linked_missing: '关联目录或项目文件不可用', read_error: '无法读取项目数据',
  },
  'ja-JP': {
    failed: 'プロジェクトを読み込めませんでした。', partial: '読み込めない項目（{count} 件）',
    hint: 'プロジェクトファイルはディスクに残っている可能性があります。', retry: '再試行',
    folder: 'プロジェクトフォルダを開く', unavailable: 'プロジェクトフォルダを開けませんでした。',
    corrupt_metadata: 'プロジェクト情報が破損しています', invalid_schema: '形式が無効かサポートされていません',
    permission_denied: '読み取り権限がありません', linked_registry_corrupt: 'リンク先一覧が破損しています',
    linked_missing: 'リンク先またはプロジェクトファイルが見つかりません', read_error: 'プロジェクトデータを読み込めません',
  },
  'ko-KR': {
    failed: '프로젝트를 불러오지 못했습니다.', partial: '읽을 수 없는 항목 {count}개',
    hint: '프로젝트 파일이 디스크에 남아 있을 수 있습니다.', retry: '다시 시도',
    folder: '프로젝트 폴더 열기', unavailable: '프로젝트 폴더를 열 수 없습니다.',
    corrupt_metadata: '프로젝트 정보 손상', invalid_schema: '잘못되었거나 지원되지 않는 프로젝트 형식',
    permission_denied: '읽기 권한 없음', linked_registry_corrupt: '연결된 폴더 목록 손상',
    linked_missing: '연결된 폴더 또는 프로젝트 파일을 찾을 수 없음', read_error: '프로젝트 데이터를 읽을 수 없음',
  },
  'zh-TW': { failed: '無法載入專案列表。', partial: '有 {count} 項無法讀取', hint: '專案檔案可能仍在磁盤上。', retry: '重試', folder: '開啟專案目錄', unavailable: '無法開啟專案目錄。', corrupt_metadata: '專案資訊損壞', invalid_schema: '專案格式無效或版本不受支援', permission_denied: '沒有讀取權限', linked_registry_corrupt: '關聯目錄列表損壞', linked_missing: '關聯目錄或專案檔案不可用', read_error: '無法讀取專案數據' },
  'fr-FR': { failed: 'Impossible de charger la liste des projets.', partial: '{count} éléments illisibles', hint: 'Les fichiers de projet peuvent encore être sur le disque.', retry: 'Réessayer', folder: 'Ouvrir le dossier des projets', unavailable: 'Impossible d’ouvrir le dossier des projets.', corrupt_metadata: 'Métadonnées de projet endommagées', invalid_schema: 'Format de projet invalide ou non pris en charge', permission_denied: 'Permission de lecture refusée', linked_registry_corrupt: 'Registre des dossiers liés endommagé', linked_missing: 'Dossier lié ou fichiers de projet indisponibles', read_error: 'Impossible de lire les données du projet' },
  'ru-RU': { failed: 'Не удалось загрузить список проектов.', partial: 'Нечитаемых элементов: {count}', hint: 'Файлы проекта могут оставаться на диске.', retry: 'Повторить', folder: 'Открыть папку проектов', unavailable: 'Не удалось открыть папку проектов.', corrupt_metadata: 'Метаданные проекта повреждены', invalid_schema: 'Неверный формат проекта или неподдерживаемая версия', permission_denied: 'Нет прав на чтение', linked_registry_corrupt: 'Реестр связанных папок повреждён', linked_missing: 'Связанная папка или файлы проекта недоступны', read_error: 'Не удалось прочитать данные проекта' },
} satisfies Record<Locale, Record<ProjectListIssue['code'] | 'failed' | 'partial' | 'hint' | 'retry' | 'folder' | 'unavailable', string>>;

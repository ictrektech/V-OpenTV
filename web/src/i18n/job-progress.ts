import { localMediaMessage } from './local-media.ts';
import type { Locale } from './locale.ts';

const messages: Record<string, Record<string, string>> = {
  import: { 'zh-CN': '正在导入项目包', 'en-US': 'Importing project', 'ja-JP': 'プロジェクトをインポート中', 'ko-KR': '프로젝트 가져오는 중' },
  unpack: { 'zh-CN': '正在解压项目包', 'en-US': 'Unpacking project', 'ja-JP': 'プロジェクトを解凍中', 'ko-KR': '프로젝트 압축 푸는 중' },
  saveProject: { 'zh-CN': '正在保存项目', 'en-US': 'Saving project', 'ja-JP': 'プロジェクトを保存中', 'ko-KR': '프로젝트 저장 중' },
  register: { 'zh-CN': '正在注册项目', 'en-US': 'Registering project', 'ja-JP': 'プロジェクトを登録中', 'ko-KR': '프로젝트 등록 중' },
  entities: { 'zh-CN': '正在提取实体', 'en-US': 'Extracting entities', 'ja-JP': 'エンティティを抽出中', 'ko-KR': '개체 추출 중' },
  saveEntities: { 'zh-CN': '正在保存实体', 'en-US': 'Saving entities', 'ja-JP': 'エンティティを保存中', 'ko-KR': '개체 저장 중' },
  pack: { 'zh-CN': '正在打包项目', 'en-US': 'Packaging project', 'ja-JP': 'プロジェクトをパッケージ化中', 'ko-KR': '프로젝트 패키징 중' },
  compress: { 'zh-CN': '正在压缩项目', 'en-US': 'Compressing project', 'ja-JP': 'プロジェクトを圧縮中', 'ko-KR': '프로젝트 압축 중' },
  copyAsset: { 'zh-CN': '正在复制素材', 'en-US': 'Copying asset', 'ja-JP': '素材をコピー中', 'ko-KR': '소스 복사 중' },
  saveAsset: { 'zh-CN': '正在保存素材', 'en-US': 'Saving asset', 'ja-JP': '素材を保存中', 'ko-KR': '소스 저장 중' },
  prepare: { 'zh-CN': '正在准备合成', 'en-US': 'Preparing to render', 'ja-JP': '合成を準備中', 'ko-KR': '합성 준비 중' },
  stitch: { 'zh-CN': '正在合成视频…', 'en-US': 'Rendering video…', 'ja-JP': '動画を合成中…', 'ko-KR': '동영상 합성 중…' },
  exported: { 'zh-CN': '成片导出完成', 'en-US': 'Video exported', 'ja-JP': '動画を書き出しました', 'ko-KR': '동영상 내보내기 완료' },
  template: { 'zh-CN': '正在载入模板', 'en-US': 'Loading template', 'ja-JP': 'テンプレートを読み込み中', 'ko-KR': '템플릿 불러오는 중' },
  saveTemplate: { 'zh-CN': '正在保存模板', 'en-US': 'Saving template', 'ja-JP': 'テンプレートを保存中', 'ko-KR': '템플릿 저장 중' },
  model: { 'zh-CN': '正在处理 3D 模型', 'en-US': 'Processing 3D model', 'ja-JP': '3Dモデルを処理中', 'ko-KR': '3D 모델 처리 중' },
  cancelled: { 'zh-CN': '已取消', 'en-US': 'Cancelled', 'ja-JP': 'キャンセル済み', 'ko-KR': '취소됨' },
  workflowCancelled: { 'zh-CN': '工作流已取消', 'en-US': 'Workflow cancelled', 'ja-JP': 'ワークフローをキャンセルしました', 'ko-KR': '워크플로가 취소되었습니다' },
  stopped: { 'zh-CN': '仅停止本地等待，仍可能扣费 / Stopped locally. Charges may still apply.', 'en-US': 'Stopped locally. Charges may still apply.', 'ja-JP': 'ローカルでの待機のみ停止しました。料金が発生する場合があります。', 'ko-KR': '로컬 대기만 중단했습니다. 요금이 부과될 수 있습니다.' },
  done: { 'zh-CN': '已完成', 'en-US': 'Completed', 'ja-JP': '完了', 'ko-KR': '완료' },
  generated: { 'zh-CN': '生成完成', 'en-US': 'Generation complete', 'ja-JP': '生成完了', 'ko-KR': '생성 완료' },
  recovered: { 'zh-CN': '已取回原视频 / Original video recovered', 'en-US': 'Original video recovered', 'ja-JP': '元の動画を復元しました', 'ko-KR': '원본 동영상 복구 완료' },
  slot: { 'zh-CN': '等待视频并发位…', 'en-US': 'Waiting for video slot…', 'ja-JP': '動画生成の空きを待機中…', 'ko-KR': '동영상 생성 순서 대기 중…' },
  queue: { 'zh-CN': '排队等待中…', 'en-US': 'Waiting in queue…', 'ja-JP': '順番待ち…', 'ko-KR': '대기 중…' },
  empty: { 'zh-CN': '画布中没有可运行的节点', 'en-US': 'No runnable nodes on this canvas', 'ja-JP': '実行可能なノードがありません', 'ko-KR': '실행할 수 있는 노드가 없습니다' },
  frames: { 'zh-CN': '正在核对相邻首帧的人物、动作和道具…', 'en-US': 'Checking characters, actions and props across adjacent opening frames…', 'ja-JP': '隣接する冒頭フレームの人物、動作、小道具を確認中…', 'ko-KR': '인접한 첫 프레임의 인물, 동작, 소품 확인 중…' },
  extractFrame: { 'zh-CN': '正在提取上一段收尾画面，接续同一动作…', 'en-US': 'Extracting the previous final frame to continue the action…', 'ja-JP': '動作をつなぐため前のカットの最終フレームを抽出中…', 'ko-KR': '동작을 이어가기 위해 이전 장면의 마지막 프레임 추출 중…' },
  checkFrame: { 'zh-CN': '正在核对上一段的实际收尾、人物位置和道具…', 'en-US': 'Checking the previous ending, character positions and props…', 'ja-JP': '前のカットの終了位置、人物の配置、小道具を確認中…', 'ko-KR': '이전 장면의 끝부분, 인물 위치, 소품 확인 중…' },
  film: { 'zh-CN': '正在审片，核对整集动作、声音和镜头衔接…', 'en-US': 'Reviewing action, sound and shot continuity…', 'ja-JP': '動作、音声、カットのつながりを確認中…', 'ko-KR': '동작, 사운드, 장면 연결 확인 중…' },
  reviewRetake: { 'zh-CN': '正在审片，核对补拍前后衔接…', 'en-US': 'Checking continuity around the retake…', 'ja-JP': '再撮影したカットの前後を確認中…', 'ko-KR': '재촬영 장면의 앞뒤 연결 확인 중…' },
  retryImage: { 'zh-CN': '会员权益服务暂时不可用，正在重试原图片请求…', 'en-US': 'Membership service unavailable. Retrying the original image request…', 'ja-JP': '会員サービスに接続できません。元の画像リクエストを再試行中…', 'ko-KR': '멤버십 서비스를 사용할 수 없어 원래 이미지 요청 재시도 중…' },
  submitImage: { 'zh-CN': '已提交云端，正在生成图片...', 'en-US': 'Submitted to the cloud. Generating image…', 'ja-JP': 'クラウドに送信しました。画像を生成中…', 'ko-KR': '클라우드에 제출했습니다. 이미지 생성 중…' },
  downloadImage: { 'zh-CN': '图片已生成，正在下载...', 'en-US': 'Image generated. Downloading…', 'ja-JP': '画像を生成しました。ダウンロード中…', 'ko-KR': '이미지가 생성되었습니다. 다운로드 중…' },
  submitVideo: { 'zh-CN': '已提交云端，正在排队生成视频...', 'en-US': 'Submitted to the cloud. Waiting for video generation…', 'ja-JP': 'クラウドに送信しました。動画生成の順番待ち…', 'ko-KR': '클라우드에 제출했습니다. 동영상 생성 대기 중…' },
  downloadVideo: { 'zh-CN': '视频已生成，正在下载成片...', 'en-US': 'Video generated. Downloading…', 'ja-JP': '動画を生成しました。ダウンロード中…', 'ko-KR': '동영상이 생성되었습니다. 다운로드 중…' },
  retryVideo: { 'zh-CN': '视频已生成，正在重新下载原视频，无需重拍…', 'en-US': 'Downloading the original video again. No retake needed…', 'ja-JP': '元の動画を再ダウンロード中。再撮影は不要です…', 'ko-KR': '원본 동영상을 다시 다운로드 중입니다. 재촬영할 필요가 없습니다…' },
  image: { 'zh-CN': '生成图片中 ({})...', 'en-US': 'Generating image ({})…', 'ja-JP': '画像を生成中（{}）…', 'ko-KR': '이미지 생성 중 ({})…' },
  orderCheck: { 'zh-CN': '订单待确认', 'en-US': 'Order pending', 'ja-JP': '注文確認待ち', 'ko-KR': '주문 확인 대기' },
  retrieve: { 'zh-CN': '待取回', 'en-US': 'Ready to retrieve', 'ja-JP': '取得待ち', 'ko-KR': '가져오기 대기' },
  previous: { 'zh-CN': '显示上次视频', 'en-US': 'Showing previous video', 'ja-JP': '前の動画を表示中', 'ko-KR': '이전 동영상 표시 중' },
  redrawQueue: { 'zh-CN': '已排队重画', 'en-US': 'Redraw queued', 'ja-JP': '再描画待ち', 'ko-KR': '다시 그리기 대기' },
  shootQueue: { 'zh-CN': '已排队拍摄', 'en-US': 'Shoot queued', 'ja-JP': '撮影待ち', 'ko-KR': '촬영 대기' },
  adjust: { 'zh-CN': '需要调整', 'en-US': 'Changes needed', 'ja-JP': '調整が必要', 'ko-KR': '조정 필요' },
  frameCheck: { 'zh-CN': '首帧待确认', 'en-US': 'First frame pending review', 'ja-JP': '開始フレームの確認待ち', 'ko-KR': '첫 프레임 확인 대기' },
  redrawn: { 'zh-CN': '已重画 · 待复核', 'en-US': 'Redrawn · Awaiting review', 'ja-JP': '再描画済み · 確認待ち', 'ko-KR': '다시 그리기 완료 · 검토 대기' },
  waitingAssets: { 'zh-CN': '等待素材', 'en-US': 'Waiting for assets', 'ja-JP': '素材待ち', 'ko-KR': '소재 대기 중' },
  retakeError: { 'zh-CN': '重拍失败 · 显示上次视频', 'en-US': 'Retake failed · Showing previous video', 'ja-JP': '再撮影失敗 · 前の動画を表示中', 'ko-KR': '재촬영 실패 · 이전 동영상 표시 중' },
  generationError: { 'zh-CN': '生成失败', 'en-US': 'Generation failed', 'ja-JP': '生成失敗', 'ko-KR': '생성 실패' },
  videoReady: { 'zh-CN': '视频已完成', 'en-US': 'Video ready', 'ja-JP': '動画完成', 'ko-KR': '동영상 완료' },
  frameReady: { 'zh-CN': '首帧已出 · 待拍视频', 'en-US': 'First frame ready · Awaiting video', 'ja-JP': '開始フレーム完成 · 撮影待ち', 'ko-KR': '첫 프레임 완료 · 촬영 대기' },
  pendingShot: { 'zh-CN': '待生成', 'en-US': 'Pending generation', 'ja-JP': '生成待ち', 'ko-KR': '생성 대기' },
  shotVideo: { 'zh-CN': '生成视频中…', 'en-US': 'Generating video…', 'ja-JP': '動画を生成中…', 'ko-KR': '동영상 생성 중…' },
  shotFrame: { 'zh-CN': '绘制首帧中…', 'en-US': 'Drawing first frame…', 'ja-JP': '開始フレームを描画中…', 'ko-KR': '첫 프레임 그리는 중…' },
  shotVoice: { 'zh-CN': '配音中…', 'en-US': 'Recording voiceover…', 'ja-JP': '吹き替え中…', 'ko-KR': '더빙 중…' },
  video: { 'zh-CN': '生成视频中 ({})...', 'en-US': 'Generating video ({})…', 'ja-JP': '動画を生成中（{}）…', 'ko-KR': '동영상 생성 중 ({})…' },
  cloudQueue: { 'zh-CN': '云端排队中（已等待 {}）', 'en-US': 'Queued in the cloud (waited {})', 'ja-JP': 'クラウドで順番待ち（{}経過）', 'ko-KR': '클라우드 대기 중 ({} 경과)' },
  cloudProcess: { 'zh-CN': '云端处理中（已等待 {}）', 'en-US': 'Processing in the cloud (waited {})', 'ja-JP': 'クラウドで処理中（{}経過）', 'ko-KR': '클라우드 처리 중 ({} 경과)' },
  cloudGenerate: { 'zh-CN': '云端生成中（已等待 {}）', 'en-US': 'Generating in the cloud (waited {})', 'ja-JP': 'クラウドで生成中（{}経過）', 'ko-KR': '클라우드 생성 중 ({} 경과)' },
  cloudPoll: { 'zh-CN': '云端轮询中（已等待 {}）', 'en-US': 'Checking cloud progress (waited {})', 'ja-JP': 'クラウドの進捗を確認中（{}経過）', 'ko-KR': '클라우드 진행 상황 확인 중 ({} 경과)' },
  cloudConfirm: { 'zh-CN': '云端正在确认任务状态（已等待 {}）', 'en-US': 'Confirming cloud task status (waited {})', 'ja-JP': 'クラウドのタスク状態を確認中（{}経過）', 'ko-KR': '클라우드 작업 상태 확인 중 ({} 경과)' },
  sync: { 'zh-CN': '云端提交状态确认中（{}），正在自动同步任务结果...', 'en-US': 'Confirming submission ({}). Syncing results…', 'ja-JP': '送信状況を確認中（{}）。結果を同期中…', 'ko-KR': '제출 상태 확인 중 ({}). 결과 동기화 중…' },
  run: { 'zh-CN': '正在执行 {}...', 'en-US': 'Running {}…', 'ja-JP': '{}を実行中…', 'ko-KR': '{} 실행 중…' },
  ahead: { 'zh-CN': '等待视频并发位（前方 {} 个）', 'en-US': 'Waiting for video slot ({} ahead)', 'ja-JP': '動画生成の順番待ち（前に{}件）', 'ko-KR': '동영상 생성 대기 중 (앞에 {}개)' },
  start: { 'zh-CN': '开始运行工作流（共 {} 个节点）', 'en-US': 'Starting workflow ({} nodes)', 'ja-JP': 'ワークフローを開始（全{}ノード）', 'ko-KR': '워크플로 시작 (노드 {}개)' },
  nodes: { 'zh-CN': '已完成 {} 个节点', 'en-US': 'Completed {} nodes', 'ja-JP': '{}ノード完了', 'ko-KR': '노드 {}개 완료' },
  finish: { 'zh-CN': '工作流执行完成 ({})', 'en-US': 'Workflow complete ({})', 'ja-JP': 'ワークフロー完了（{}）', 'ko-KR': '워크플로 완료 ({})' },
  retake: { 'zh-CN': '正在补拍第 {} 段，原片仍保留…', 'en-US': 'Retaking shot {}. Keeping the original…', 'ja-JP': 'カット{}を再撮影中。元の映像は保持されます…', 'ko-KR': '{}번 장면 재촬영 중. 원본은 유지됩니다…' },
};

const legacy = Object.entries(messages).map(([key, copy]) => {
  const [prefix, suffix] = copy['zh-CN'].split('{}');
  return { key, prefix, suffix };
});

const extraMessages: Record<'zh-TW' | 'fr-FR' | 'ru-RU', Record<string, string>> = {
  'zh-TW': {
    import: '正在匯入專案包', unpack: '正在解壓縮專案包', saveProject: '正在儲存專案', register: '正在註冊專案',
    entities: '正在擷取實體', saveEntities: '正在儲存實體', pack: '正在打包專案', compress: '正在壓縮專案',
    copyAsset: '正在複製素材', saveAsset: '正在儲存素材', prepare: '正在準備合成', stitch: '正在合成影片…',
    exported: '成片匯出完成', template: '正在載入模板', saveTemplate: '正在儲存模板', model: '正在處理 3D 模型',
    cancelled: '已取消', workflowCancelled: '工作流已取消', stopped: '僅停止本機等待，仍可能扣費',
    done: '已完成', generated: '生成完成', recovered: '已取回原影片', slot: '等待影片並行位…',
    queue: '排隊等待中…', empty: '畫布中沒有可執行的節點',
    frames: '正在核對相鄰首幀的人物、動作和道具…', extractFrame: '正在擷取上一段收尾畫面，接續同一動作…',
    checkFrame: '正在核對上一段的實際收尾、人物位置和道具…', film: '正在審片，核對整集動作、聲音和鏡頭銜接…',
    reviewRetake: '正在審片，核對補拍前後銜接…', retryImage: '會員權益服務暫時不可用，正在重試原圖片請求…',
    submitImage: '已提交雲端，正在生成圖片...', downloadImage: '圖片已生成，正在下載...',
    submitVideo: '已提交雲端，正在排隊生成影片...', downloadVideo: '影片已生成，正在下載成片...',
    retryVideo: '影片已生成，正在重新下載原影片，無需重拍…', image: '生成圖片中 ({})...',
    orderCheck: '訂單待確認', retrieve: '待取回', previous: '顯示上次影片', redrawQueue: '已排隊重畫',
    shootQueue: '已排隊拍攝', adjust: '需要調整', frameCheck: '首幀待確認', redrawn: '已重畫 · 待複核',
    waitingAssets: '等待素材', retakeError: '重拍失敗 · 顯示上次影片', generationError: '生成失敗',
    videoReady: '影片已完成', frameReady: '首幀已出 · 待拍影片', pendingShot: '待生成',
    shotVideo: '生成影片中…', shotFrame: '繪製首幀中…', shotVoice: '配音中…', video: '生成影片中 ({})...',
    cloudQueue: '雲端排隊中（已等待 {}）', cloudProcess: '雲端處理中（已等待 {}）', cloudGenerate: '雲端生成中（已等待 {}）',
    cloudPoll: '雲端輪詢中（已等待 {}）', cloudConfirm: '雲端正在確認任務狀態（已等待 {}）',
    sync: '雲端提交狀態確認中（{}），正在自動同步任務結果...', run: '正在執行 {}...',
    ahead: '等待影片並行位（前方 {} 個）', start: '開始執行工作流（共 {} 個節點）', nodes: '已完成 {} 個節點',
    finish: '工作流執行完成 ({})', retake: '正在補拍第 {} 段，原片仍保留…',
  },
  'fr-FR': {
    import: 'Importation du projet', unpack: 'Décompression du projet', saveProject: 'Enregistrement du projet', register: 'Enregistrement du projet',
    entities: 'Extraction des entités', saveEntities: 'Enregistrement des entités', pack: 'Empaquetage du projet', compress: 'Compression du projet',
    copyAsset: 'Copie de l’actif', saveAsset: 'Enregistrement de l’actif', prepare: 'Préparation du rendu', stitch: 'Rendu de la vidéo…',
    exported: 'Vidéo exportée', template: 'Chargement du modèle', saveTemplate: 'Enregistrement du modèle', model: 'Traitement du modèle 3D',
    cancelled: 'Annulé', workflowCancelled: 'Workflow annulé', stopped: 'Arrêté localement. Des frais peuvent s’appliquer.',
    done: 'Terminé', generated: 'Génération terminée', recovered: 'Vidéo d’origine récupérée', slot: 'En attente d’un créneau vidéo…',
    queue: 'En attente dans la file…', empty: 'Aucun nœud exécutable sur ce canevas',
    frames: 'Vérification des personnages, actions et accessoires entre les premières images adjacentes…',
    extractFrame: 'Extraction de la dernière image précédente pour poursuivre l’action…',
    checkFrame: 'Vérification de la fin précédente, des positions des personnages et des accessoires…',
    film: 'Vérification de l’action, du son et de la continuité des plans…',
    reviewRetake: 'Vérification de la continuité autour de la reprise…',
    retryImage: 'Service d’adhésion indisponible. Nouvelle tentative de la requête d’image d’origine…',
    submitImage: 'Envoyé au cloud. Génération de l’image…', downloadImage: 'Image générée. Téléchargement…',
    submitVideo: 'Envoyé au cloud. En attente de la génération vidéo…', downloadVideo: 'Vidéo générée. Téléchargement…',
    retryVideo: 'Nouveau téléchargement de la vidéo d’origine. Aucune reprise nécessaire…', image: 'Génération de l’image ({})…',
    orderCheck: 'Commande en attente', retrieve: 'Prêt à récupérer', previous: 'Affichage de la vidéo précédente',
    redrawQueue: 'Redessin en file', shootQueue: 'Prise en file', adjust: 'Modifications nécessaires',
    frameCheck: 'Première image en attente de vérification', redrawn: 'Redessiné · En attente de vérification',
    waitingAssets: 'En attente des ressources', retakeError: 'Échec de la reprise · Affichage de la vidéo précédente',
    generationError: 'Échec de la génération', videoReady: 'Vidéo prête', frameReady: 'Première image prête · En attente de la vidéo',
    pendingShot: 'Génération en attente', shotVideo: 'Génération de la vidéo…', shotFrame: 'Dessin de la première image…',
    shotVoice: 'Enregistrement de la voix…', video: 'Génération de la vidéo ({})…',
    cloudQueue: 'En file dans le cloud (attente {})', cloudProcess: 'Traitement dans le cloud (attente {})',
    cloudGenerate: 'Génération dans le cloud (attente {})', cloudPoll: 'Vérification de la progression cloud (attente {})',
    cloudConfirm: 'Confirmation du statut de la tâche cloud (attente {})',
    sync: 'Confirmation de l’envoi ({}). Synchronisation des résultats…', run: 'Exécution de {}…',
    ahead: 'En attente d’un créneau vidéo ({} devant)', start: 'Démarrage du workflow ({} nœuds)',
    nodes: '{} nœuds terminés', finish: 'Workflow terminé ({})', retake: 'Reprise du plan {}. Conservation de l’original…',
  },
  'ru-RU': {
    import: 'Импорт проекта', unpack: 'Распаковка проекта', saveProject: 'Сохранение проекта', register: 'Регистрация проекта',
    entities: 'Извлечение сущностей', saveEntities: 'Сохранение сущностей', pack: 'Упаковка проекта', compress: 'Сжатие проекта',
    copyAsset: 'Копирование актива', saveAsset: 'Сохранение актива', prepare: 'Подготовка к рендеру', stitch: 'Рендеринг видео…',
    exported: 'Видео экспортировано', template: 'Загрузка шаблона', saveTemplate: 'Сохранение шаблона', model: 'Обработка 3D-модели',
    cancelled: 'Отменено', workflowCancelled: 'Воркфлоу отменён', stopped: 'Остановлено локально. Списание всё ещё возможно.',
    done: 'Готово', generated: 'Генерация завершена', recovered: 'Исходное видео восстановлено', slot: 'Ожидание видеослота…',
    queue: 'Ожидание в очереди…', empty: 'На этом холсте нет запускаемых узлов',
    frames: 'Проверка персонажей, действий и реквизита между соседними первыми кадрами…',
    extractFrame: 'Извлечение последнего кадра предыдущего фрагмента для продолжения действия…',
    checkFrame: 'Проверка окончания предыдущего фрагмента, позиций персонажей и реквизита…',
    film: 'Проверка действий, звука и стыков кадров…', reviewRetake: 'Проверка стыков вокруг пересъёмки…',
    retryImage: 'Сервис подписки недоступен. Повтор исходного запроса изображения…',
    submitImage: 'Отправлено в облако. Генерация изображения…', downloadImage: 'Изображение создано. Загрузка…',
    submitVideo: 'Отправлено в облако. Ожидание генерации видео…', downloadVideo: 'Видео создано. Загрузка…',
    retryVideo: 'Повторная загрузка исходного видео. Пересъёмка не нужна…', image: 'Генерация изображения ({})…',
    orderCheck: 'Заказ ожидает подтверждения', retrieve: 'Готово к получению', previous: 'Показано предыдущее видео',
    redrawQueue: 'Перерисовка в очереди', shootQueue: 'Съёмка в очереди', adjust: 'Требуются изменения',
    frameCheck: 'Первый кадр ожидает проверки', redrawn: 'Перерисовано · Ожидает проверки',
    waitingAssets: 'Ожидание материалов', retakeError: 'Пересъёмка не удалась · Показано предыдущее видео',
    generationError: 'Ошибка генерации', videoReady: 'Видео готово', frameReady: 'Первый кадр готов · Ожидает видео',
    pendingShot: 'Ожидает генерации', shotVideo: 'Генерация видео…', shotFrame: 'Рисование первого кадра…',
    shotVoice: 'Запись озвучки…', video: 'Генерация видео ({})…',
    cloudQueue: 'В очереди в облаке (ожидание {})', cloudProcess: 'Обработка в облаке (ожидание {})',
    cloudGenerate: 'Генерация в облаке (ожидание {})', cloudPoll: 'Проверка прогресса в облаке (ожидание {})',
    cloudConfirm: 'Подтверждение статуса облачной задачи (ожидание {})',
    sync: 'Подтверждение отправки ({}). Синхронизация результатов…', run: 'Выполнение {}…',
    ahead: 'Ожидание видеослота (впереди {})', start: 'Запуск воркфлоу ({} узлов)',
    nodes: 'Завершено узлов: {}', finish: 'Воркфлоу завершён ({})', retake: 'Пересъёмка кадра {}. Оригинал сохранён…',
  },
};

function parseProgress(raw: string) {
  const code = /^progress\.([a-zA-Z]+)(?::([\s\S]*))?$/.exec(raw);
  if (code && Object.hasOwn(messages, code[1])) return { key: code[1], value: code[2] };
  for (const { key, prefix, suffix } of legacy) {
    if (suffix === undefined) {
      if (raw === prefix) return { key, value: undefined };
    } else if (raw.startsWith(prefix) && raw.endsWith(suffix)) {
      return { key, value: raw.slice(prefix.length, raw.length - suffix.length) };
    }
  }
}

function duration(value: string, locale: Locale) {
  const old = /^(?:(\d+) 分钟?\s*)?(?:(\d+) 秒)?$/.exec(value);
  const seconds = old ? Number(old[1] || 0) * 60 + Number(old[2] || 0) : Number(value);
  if (!Number.isSafeInteger(seconds) || seconds < 1) return value;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const labels: Record<string, string> = {
    'zh-CN': m ? (s ? `${m} 分 ${s} 秒` : `${m} 分钟`) : `${s} 秒`,
    'en-US': [m && m + 'm', s && s + 's'].filter(Boolean).join(' '),
    'ja-JP': [m && m + '分', s && s + '秒'].filter(Boolean).join(''),
    'ko-KR': [m && m + '분', s && s + '초'].filter(Boolean).join(' '),
    'zh-TW': m ? (s ? `${m} 分 ${s} 秒` : `${m} 分鐘`) : `${s} 秒`,
    'fr-FR': [m && m + ' min', s && s + ' s'].filter(Boolean).join(' '),
    'ru-RU': [m && m + ' мин', s && s + ' с'].filter(Boolean).join(' '),
  };
  return labels[locale] ?? labels['en-US'];
}

export function progressKey(raw?: string) {
  return raw && parseProgress(raw)?.key;
}

export function formatProgress(raw: string, locale: Locale) {
  const parsed = parseProgress(raw);
  if (!parsed) return localMediaMessage(raw, locale) ?? raw;
  const { key, value } = parsed;
  const entry: Record<string, string> = messages[key];
  const template: string = entry[locale] ?? (extraMessages as Partial<Record<Locale, Record<string, string>>>)[locale]?.[key] ?? entry['en-US'] ?? raw;
  if (value === undefined) return template.includes('{}') ? raw : template;
  return template.replace('{}', () => key.startsWith('cloud') ? duration(value, locale) : value);
}

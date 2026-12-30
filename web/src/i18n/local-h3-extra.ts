import type { LocalH3DoctorReport, LocalH3RecommendationCode } from '../../../shared/types.ts';
import type {
  LocalH3EngineModeCopy,
  LocalH3ExternalServerCopy,
  LocalH3SystemRequirementsCopy,
} from './local-h3.ts';

export type LocalH3ExtraLocale = 'zh-TW' | 'fr-FR' | 'ru-RU';

export const LOCAL_H3_SYSTEM_REQUIREMENTS_EXTRA: Record<LocalH3ExtraLocale, LocalH3SystemRequirementsCopy> = {
  'zh-TW': {
    title: '系統配置需求', currentBadge: '目前', expandLabel: '展開', collapseLabel: '收起',
    columns: { item: '配置項', minimum: '最低（可執行）', recommended: '推薦（流暢）' },
    platforms: [
      {
        platform: 'darwin', tabLabel: 'macOS', engine: '內建 Metal h3.c',
        rows: [
          { key: 'chip', label: '晶片', minimum: 'Apple Silicon（M 系列）', recommended: 'M3 / M4 / M5 Max' },
          { key: 'memory', label: '統一記憶體', minimum: '24 GB（SSD 串流載入）', recommended: '64 GB+（峰值約 33–40 GB）' },
          { key: 'os', label: '系統版本', minimum: 'macOS 15+', recommended: 'macOS 15+' },
          { key: 'storage', label: '儲存空間', minimum: '≥ 140 GB NVMe SSD（FL2VA 約 135 GB，支援外接 SSD）' },
          { key: 'engine', label: '推理引擎', minimum: '內建原生 Metal h3.c（無需安裝外部用戶端）' },
        ],
      },
      {
        platform: 'win32', tabLabel: 'Windows', engine: 'h3-ncnn-vulkan / FreeVideo / ComfyUI',
        rows: [
          { key: 'gpu', label: '顯示卡', minimum: '支援 Vulkan 的獨立顯示卡（NVIDIA / AMD / Intel Arc）', recommended: 'NVIDIA RTX 4090 / 5090 或 RX 9060 XT+' },
          { key: 'vram', label: '顯示記憶體', minimum: '6 GB VRAM（h3-ncnn-vulkan 非量化 BF16）', recommended: '16–32 GB VRAM' },
          { key: 'ram', label: '系統記憶體', minimum: '4 GB RAM（磁碟串流載入）', recommended: '32–64 GB+ RAM' },
          { key: 'storage', label: '儲存空間', minimum: '≥ 50 GB SSD（量化包）/ ≥ 140 GB（BF16）', recommended: '≥ 140 GB NVMe SSD（含串流暫存空間）' },
          { key: 'engine', label: '推理引擎', minimum: 'h3-ncnn-vulkan（免 Python/CUDA）、FreeVideo 或 ComfyUI' },
        ],
      },
      {
        platform: 'linux', tabLabel: 'Linux / 遠端', engine: 'h3-ncnn-vulkan / ComfyUI / SGLang',
        rows: [
          { key: 'gpu', label: '顯示卡', minimum: '支援 Vulkan 的 GPU（NVIDIA / AMD / Intel Arc）', recommended: '高顯存單卡 / 多卡 GPU' },
          { key: 'vram', label: '顯示記憶體', minimum: '6 GB VRAM（h3-ncnn-vulkan 非量化 BF16）', recommended: '24–80 GB（BF16 全精度需 2×80 GB）' },
          { key: 'ram', label: '系統記憶體', minimum: '4 GB RAM（磁碟串流載入）', recommended: '64–128 GB+ RAM' },
          { key: 'storage', label: '儲存空間', minimum: '≥ 50 GB SSD（量化包）/ ≥ 140 GB（BF16）', recommended: '≥ 140 GB NVMe SSD' },
          { key: 'engine', label: '推理引擎', minimum: 'h3-ncnn-vulkan（Vulkan）、ComfyUI（8188）或 SGLang（30000 / 8000）' },
        ],
      },
    ],
    cloudNote: '低配獨立顯示卡（最低 4 GB 記憶體 + 6 GB 顯示記憶體，NVIDIA / AMD / Intel Vulkan）可使用 h3-ncnn-vulkan 執行原版非量化 MiniMax H3；無獨立顯示卡或磁碟不足可直接使用雲端 minimax/h3-developer（約 $0.015/s）。',
  },
  'fr-FR': {
    title: 'Configuration requise', currentBadge: 'Actuel', expandLabel: 'Afficher', collapseLabel: 'Masquer',
    columns: { item: 'Composant', minimum: 'Minimum', recommended: 'Recommandé' },
    platforms: [
      {
        platform: 'darwin', tabLabel: 'macOS', engine: 'h3.c Metal intégré',
        rows: [
          { key: 'chip', label: 'Puce', minimum: 'Apple Silicon (série M)', recommended: 'M3 / M4 / M5 Max' },
          { key: 'memory', label: 'Mémoire unifiée', minimum: '24 Go (streaming SSD)', recommended: '64 Go+ (pic ~33–40 Go)' },
          { key: 'os', label: 'OS', minimum: 'macOS 15+', recommended: 'macOS 15+' },
          { key: 'storage', label: 'Stockage', minimum: '≥ 140 Go SSD NVMe (FL2VA ~135 Go, SSD externe pris en charge)' },
          { key: 'engine', label: 'Moteur', minimum: 'h3.c Metal natif intégré (aucune app externe requise)' },
        ],
      },
      {
        platform: 'win32', tabLabel: 'Windows', engine: 'h3-ncnn-vulkan / FreeVideo / ComfyUI',
        rows: [
          { key: 'gpu', label: 'GPU', minimum: 'GPU Vulkan (NVIDIA / AMD / Intel Arc)', recommended: 'NVIDIA RTX 4090 / 5090 ou RX 9060 XT+' },
          { key: 'vram', label: 'VRAM', minimum: '6 Go VRAM (BF16 non quantifié via h3-ncnn-vulkan)', recommended: '16–32 Go VRAM' },
          { key: 'ram', label: 'Mémoire système', minimum: '4 Go RAM (streaming des poids sur disque)', recommended: '32–64 Go+ RAM' },
          { key: 'storage', label: 'Stockage', minimum: '≥ 50 Go SSD (quantisé) / ≥ 140 Go (BF16)', recommended: '≥ 140 Go SSD NVMe' },
          { key: 'engine', label: 'Moteur', minimum: 'h3-ncnn-vulkan (sans Python/CUDA), FreeVideo ou ComfyUI' },
        ],
      },
      {
        platform: 'linux', tabLabel: 'Linux / distant', engine: 'h3-ncnn-vulkan / ComfyUI / SGLang',
        rows: [
          { key: 'gpu', label: 'GPU', minimum: 'GPU Vulkan (NVIDIA / AMD / Intel Arc)', recommended: 'GPU unique ou multiple à forte VRAM' },
          { key: 'vram', label: 'VRAM', minimum: '6 Go VRAM (BF16 non quantifié via h3-ncnn-vulkan)', recommended: '24–80 Go (BF16 complet : 2×80 Go)' },
          { key: 'ram', label: 'Mémoire système', minimum: '4 Go RAM (streaming des poids sur disque)', recommended: '64–128 Go+ RAM' },
          { key: 'storage', label: 'Stockage', minimum: '≥ 50 Go SSD (quantisé) / ≥ 140 Go (BF16)', recommended: '≥ 140 Go SSD NVMe' },
          { key: 'engine', label: 'Moteur', minimum: 'h3-ncnn-vulkan (Vulkan), ComfyUI (8188) ou SGLang (30000 / 8000)' },
        ],
      },
    ],
    cloudNote: 'Les GPU Vulkan à faible VRAM (à partir de 4 Go RAM + 6 Go VRAM chez NVIDIA/AMD/Intel) peuvent exécuter MiniMax H3 BF16 non quantifié via h3-ncnn-vulkan ; sans GPU ou espace SSD, utilisez minimax/h3-developer cloud (~0,015 $/s).',
  },
  'ru-RU': {
    title: 'Системные требования', currentBadge: 'Текущее', expandLabel: 'Показать', collapseLabel: 'Скрыть',
    columns: { item: 'Компонент', minimum: 'Минимум', recommended: 'Рекомендуется' },
    platforms: [
      {
        platform: 'darwin', tabLabel: 'macOS', engine: 'Встроенный Metal h3.c',
        rows: [
          { key: 'chip', label: 'Чип', minimum: 'Apple Silicon (серия M)', recommended: 'M3 / M4 / M5 Max' },
          { key: 'memory', label: 'Объединённая память', minimum: '24 ГБ (потоковая загрузка с SSD)', recommended: '64 ГБ+ (пик ~33–40 ГБ)' },
          { key: 'os', label: 'ОС', minimum: 'macOS 15+', recommended: 'macOS 15+' },
          { key: 'storage', label: 'Накопитель', minimum: '≥ 140 ГБ NVMe SSD (FL2VA ~135 ГБ, поддерживается внешний SSD)' },
          { key: 'engine', label: 'Движок', minimum: 'Встроенный нативный Metal h3.c (внешнее приложение не нужно)' },
        ],
      },
      {
        platform: 'win32', tabLabel: 'Windows', engine: 'h3-ncnn-vulkan / FreeVideo / ComfyUI',
        rows: [
          { key: 'gpu', label: 'GPU', minimum: 'GPU с Vulkan (NVIDIA / AMD / Intel Arc)', recommended: 'NVIDIA RTX 4090 / 5090 или RX 9060 XT+' },
          { key: 'vram', label: 'VRAM', minimum: '6 ГБ VRAM (неквантованный BF16 через h3-ncnn-vulkan)', recommended: '16–32 ГБ VRAM' },
          { key: 'ram', label: 'ОЗУ', minimum: '4 ГБ RAM (потоковая загрузка весов с диска)', recommended: '32–64 ГБ+ RAM' },
          { key: 'storage', label: 'Накопитель', minimum: '≥ 50 ГБ SSD (квантованные) / ≥ 140 ГБ (BF16)', recommended: '≥ 140 ГБ NVMe SSD' },
          { key: 'engine', label: 'Движок', minimum: 'h3-ncnn-vulkan (без Python/CUDA), FreeVideo или ComfyUI' },
        ],
      },
      {
        platform: 'linux', tabLabel: 'Linux / удалённо', engine: 'h3-ncnn-vulkan / ComfyUI / SGLang',
        rows: [
          { key: 'gpu', label: 'GPU', minimum: 'GPU с Vulkan (NVIDIA / AMD / Intel Arc)', recommended: 'Один или несколько GPU с большим объёмом VRAM' },
          { key: 'vram', label: 'VRAM', minimum: '6 ГБ VRAM (неквантованный BF16 через h3-ncnn-vulkan)', recommended: '24–80 ГБ (полный BF16 требует 2×80 ГБ)' },
          { key: 'ram', label: 'ОЗУ', minimum: '4 ГБ RAM (потоковая загрузка весов с диска)', recommended: '64–128 ГБ+ RAM' },
          { key: 'storage', label: 'Накопитель', minimum: '≥ 50 ГБ SSD (квантованные) / ≥ 140 ГБ (BF16)', recommended: '≥ 140 ГБ NVMe SSD' },
          { key: 'engine', label: 'Движок', minimum: 'h3-ncnn-vulkan (Vulkan), ComfyUI (8188) или SGLang (30000 / 8000)' },
        ],
      },
    ],
    cloudNote: 'Vulkan-GPU с малым объёмом VRAM (от 4 ГБ RAM + 6 ГБ VRAM у NVIDIA/AMD/Intel) могут запускать неквантованный BF16 MiniMax H3 через h3-ncnn-vulkan; без GPU или места на SSD используйте облачный minimax/h3-developer (~$0.015/с).',
  },
};

export const LOCAL_H3_ENGINE_MODE_COPY_EXTRA: Record<LocalH3ExtraLocale, LocalH3EngineModeCopy> = {
  'zh-TW': {
    sectionTitle: '推理引擎模式',
    standardTabMac: '標準 · Metal h3.c',
    standardTabOther: '標準 · FreeVideo / ComfyUI',
    ncnnTab: '低配相容 · h3-ncnn-vulkan',
    ncnnTag: '4G 記憶體 + 6G 顯存',
    autoBadge: '預設推薦',
    ncnnSummary:
      'Vulkan 可攜引擎（磁碟權重串流載入 + 分塊 VAE）：最低 4 GB 記憶體 + 6 GB 顯存即可執行原版非量化 BF16 MiniMax H3（影片 + 立體聲音訊），免 Python / CUDA，支援 NVIDIA / AMD / Intel / Mac。',
    standardSummaryMac:
      '內建原生 Metal h3.c 引擎，適合 ≥ 24 GB 統一記憶體的 Apple Silicon；如需低記憶體佔用或體驗 Vulkan 後端，可隨時切換到右側「低配相容 · h3-ncnn-vulkan」。',
    standardSummaryOther:
      '適合 ≥ 8 GB 顯存 NVIDIA RTX 30/40/50 顯示卡；如為 6 GB 低配獨立顯示卡、AMD / Intel 顯示卡或不想安裝 Python/ComfyUI，可切換到右側「低配相容 · h3-ncnn-vulkan」。',
    speedLabel: '低配速度檔位',
    speedFast: '低配加速（rough-mode 2）',
    speedQuality: '標準原畫（50 步 BF16）',
    portableMissingWeightsBadge: '可攜引擎就緒 · 缺權重',
    lowVramReadyBadge: '低配 Vulkan · 可一鍵下載',
    oneClickDownloadCta: '一鍵下載並啟用',
  },
  'fr-FR': {
    sectionTitle: 'Mode du moteur d’inférence',
    standardTabMac: 'Standard · Metal h3.c',
    standardTabOther: 'Standard · FreeVideo / ComfyUI',
    ncnnTab: 'Faible VRAM · h3-ncnn-vulkan',
    ncnnTag: '4 Go RAM + 6 Go VRAM',
    autoBadge: 'Recommandé',
    ncnnSummary:
      'Moteur Vulkan portable (streaming des poids sur disque + VAE tuilé) : exécute MiniMax H3 BF16 non quantifié (vidéo + audio stéréo) dès 4 Go RAM + 6 Go VRAM, sans Python ni CUDA, sur NVIDIA, AMD, Intel et Mac.',
    standardSummaryMac:
      'h3.c Metal natif intégré pour Apple Silicon avec 24 Go+ de RAM unifiée. Passez à h3-ncnn-vulkan faible VRAM à tout moment pour moins de mémoire ou l’inférence Vulkan.',
    standardSummaryOther:
      'Idéal pour les GPU NVIDIA RTX 30/40/50 de 8 Go+. Passez à h3-ncnn-vulkan faible VRAM pour les GPU 6 Go, les GPU Vulkan AMD/Intel ou une installation portable sans Python.',
    speedLabel: 'Vitesse faible VRAM',
    speedFast: 'Rapide (rough-mode 2)',
    speedQuality: 'Qualité exacte (BF16 50 étapes)',
    portableMissingWeightsBadge: 'Moteur portable prêt · Poids manquants',
    lowVramReadyBadge: 'Vulkan faible VRAM · Prêt à télécharger',
    oneClickDownloadCta: 'Télécharger et activer',
  },
  'ru-RU': {
    sectionTitle: 'Режим движка инференса',
    standardTabMac: 'Стандарт · Metal h3.c',
    standardTabOther: 'Стандарт · FreeVideo / ComfyUI',
    ncnnTab: 'Слабый VRAM · h3-ncnn-vulkan',
    ncnnTag: '4 ГБ RAM + 6 ГБ VRAM',
    autoBadge: 'Рекомендуется',
    ncnnSummary:
      'Портативный движок Vulkan (потоковая загрузка весов с диска + тайловый VAE): запускает неквантованный BF16 MiniMax H3 (видео + стерео) от 4 ГБ RAM + 6 ГБ VRAM без Python и CUDA на NVIDIA, AMD, Intel и Mac.',
    standardSummaryMac:
      'Встроенный нативный Metal h3.c для Apple Silicon с 24 ГБ+ объединённой памяти. Переключитесь на h3-ncnn-vulkan при малом VRAM, когда нужно меньше памяти или инференс Vulkan.',
    standardSummaryOther:
      'Оптимально для NVIDIA RTX 30/40/50 с 8 ГБ+ VRAM. Переключитесь на h3-ncnn-vulkan при 6 ГБ GPU, GPU Vulkan AMD/Intel или установке без Python.',
    speedLabel: 'Скорость при малом VRAM',
    speedFast: 'Быстро (rough-mode 2)',
    speedQuality: 'Точное качество (50 шагов BF16)',
    portableMissingWeightsBadge: 'Портативный движок готов · нет весов',
    lowVramReadyBadge: 'Слабый Vulkan · готово к загрузке',
    oneClickDownloadCta: 'Скачать и включить',
  },
};

export const LOCAL_H3_EXTERNAL_SERVER_COPY_EXTRA: Record<LocalH3ExtraLocale, LocalH3ExternalServerCopy> = {
  'zh-TW': {
    title: '連接既有本機 / 區域網路服務（BYO）',
    badge: 'Tela / SGLang / ComfyUI',
    expandLabel: '展開',
    collapseLabel: '收起',
    description:
      '如果您已在本機或區域網路 GPU 主機上自行啟動 tela serve（預設 :8765）、SGLang（:30000）或 ComfyUI（:8188），可直接填寫位址測試並一鍵接入畫布（不打包外部引擎）。',
    urlLabel: '服務位址',
    urlPlaceholder: 'http://127.0.0.1:8765 或 http://192.168.x.x:8765',
    apiKeyLabel: 'API Key（選填）',
    apiKeyPlaceholder: '僅當伺服器啟用 --api-key 時填寫',
    connectCta: '測試並接入',
    connectingCta: '連線中...',
    connectedToast: '已連接並同步外部本機服務',
    connectFailedToast: '連接外部本機服務失敗',
    presetTela: 'Tela :8765',
    presetSglang: 'SGLang :30000',
    presetComfy: 'ComfyUI :8188',
  },
  'fr-FR': {
    title: 'Se connecter à un serveur local / LAN existant (BYO)',
    badge: 'Tela / SGLang / ComfyUI',
    expandLabel: 'Afficher',
    collapseLabel: 'Masquer',
    description:
      'Vous avez déjà lancé votre propre tela serve (:8765), SGLang (:30000) ou ComfyUI (:8188) en local ou sur une machine GPU du LAN ? Vérifiez et connectez-le directement sans embarquer de binaires externes.',
    urlLabel: 'URL du serveur',
    urlPlaceholder: 'http://127.0.0.1:8765 ou http://192.168.x.x:8765',
    apiKeyLabel: 'Clé API (facultative)',
    apiKeyPlaceholder: 'Requise uniquement si le serveur utilise --api-key',
    connectCta: 'Tester et connecter',
    connectingCta: 'Connexion...',
    connectedToast: 'Serveur local externe connecté',
    connectFailedToast: 'Échec de la connexion au serveur externe',
    presetTela: 'Tela :8765',
    presetSglang: 'SGLang :30000',
    presetComfy: 'ComfyUI :8188',
  },
  'ru-RU': {
    title: 'Подключить существующий локальный / LAN-сервер (BYO)',
    badge: 'Tela / SGLang / ComfyUI',
    expandLabel: 'Показать',
    collapseLabel: 'Скрыть',
    description:
      'У вас уже запущен собственный tela serve (по умолчанию :8765), SGLang (:30000) или ComfyUI (:8188) локально или на GPU-машине в LAN? Проверьте и подключите его напрямую без внешних бинарников.',
    urlLabel: 'URL сервера',
    urlPlaceholder: 'http://127.0.0.1:8765 или http://192.168.x.x:8765',
    apiKeyLabel: 'API-ключ (необязательно)',
    apiKeyPlaceholder: 'Нужен только если сервер использует --api-key',
    connectCta: 'Проверить и подключить',
    connectingCta: 'Подключение...',
    connectedToast: 'Внешний локальный сервер подключён',
    connectFailedToast: 'Не удалось подключить внешний сервер',
    presetTela: 'Tela :8765',
    presetSglang: 'SGLang :30000',
    presetComfy: 'ComfyUI :8188',
  },
};

function formatNvidiaName(gpuName?: string): string {
  if (!gpuName) return 'NVIDIA GPU';
  return /^nvidia\b/i.test(gpuName) ? gpuName : `NVIDIA ${gpuName}`;
}

const LOCAL_H3_SUMMARY_EXTRA: Record<LocalH3ExtraLocale, Record<string, string>> = {
  'zh-TW': {
    prefix: '已偵測到 ',
    tela: '，本機 BYO Tela 服務（:8765）正在執行，點擊「一鍵接入本機服務」即可使用。',
    comfyui: '，本機 ComfyUI 正在執行，可直接接入。',
    sglang: '，本機 SGLang 服務正在執行，可直接接入。',
    freevideo: '，本機 FreeVideo 正在執行，可直接接入。',
    freevideoRecommended: '，符合本機 MiniMax H3 執行要求，推薦使用 FreeVideo。',
    osUnsupported: '本機 h3.c 需要 macOS 15 或更高版本。請升級系統，或連接已啟動的本機服務。',
    h3cReady: '，原生 Metal h3.c 引擎與模型權重均已就緒，點擊「一鍵接入本機服務」即可本機生成。',
    h3cLowDisk: '，支援原生 Metal h3.c 推理引擎。注意：MiniMax-H3 FL2VA 完整權重約需 135 GB 磁碟空間（目前剩餘 {free} GB — 可選擇外接 SSD 上的模型資料夾，或改用雲端 MiniMax H3，$0.015/s）。',
    h3cRecommended: '，支援原生 Metal h3.c 推理引擎，推薦使用原生 Metal h3.c（無介面 C 命令列引擎，無需安裝額外用戶端）。',
    ncnnReady: '，Vulkan 低配引擎 h3-ncnn-vulkan 與非量化 BF16 權重均已就緒，點擊「一鍵接入本機服務」即可本機免費生成。',
    ncnnLowDisk: '，支援低配 Vulkan 引擎 h3-ncnn-vulkan（4 GB 記憶體 + 6 GB 顯存即可執行非量化 BF16，無需 Python/CUDA）。注意：權重約需 131 GB SSD（目前剩餘 {free} GB — 可選擇外接 SSD，或改用雲端 MiniMax H3，$0.015/s）。',
    ncnnRecommended: '，推薦使用輕量可攜引擎 h3-ncnn-vulkan（Vulkan 加速，無需 Python/CUDA，4 GB 記憶體 + 6 GB 顯存即可執行原版非量化 BF16 MiniMax H3）。',
    runningService: '偵測到正在執行的本機 {engine} 服務{endpoint}，可直接接入 OpenTV。',
    endpoint: '（{endpoint}）',
    below: '，暫未達到本機推薦執行門檻（需 NVIDIA >= 8 GB 顯存 Compute 8.0+ 或 Apple Silicon >= 24 GB 統一記憶體），建議直接使用 OpenTV 雲端 MiniMax H3（minimax/h3-developer，$0.015/s）。',
    gpuVram: '（{vram} GB 顯存）',
    gpuNoCuda: '（{ram} GB 記憶體，無 CUDA 顯示卡）',
  },
  'fr-FR': {
    prefix: '',
    tela: ' — serveur Tela BYO en cours sur :8765, cliquez sur Connecter pour l’utiliser.',
    comfyui: ' — ComfyUI est déjà en cours, prêt à se connecter.',
    sglang: ' — serveur SGLang déjà en cours, prêt à se connecter.',
    freevideo: ' — FreeVideo est déjà en cours, prêt à se connecter.',
    freevideoRecommended: ' — répond aux exigences locales de MiniMax H3. FreeVideo est recommandé.',
    osUnsupported: 'Le h3.c local nécessite macOS 15 ou plus récent. Mettez macOS à jour ou connectez-vous à un service en cours.',
    h3cReady: ' avec Metal h3.c natif + poids prêts — cliquez sur Connecter pour générer localement.',
    h3cLowDisk: ' prend en charge Metal h3.c natif. Remarque : les poids MiniMax-H3 FL2VA nécessitent ~135 Go SSD ({free} Go libres — choisissez un dossier de modèles sur un SSD externe ou MiniMax H3 cloud à $0.015/s).',
    h3cRecommended: ' prend en charge Metal h3.c natif. Metal h3.c natif (binaire C sans interface, sans app client externe) est recommandé.',
    ncnnReady: ' avec h3-ncnn-vulkan portable + poids BF16 non quantifiés prêts — cliquez sur Connecter pour générer localement.',
    ncnnLowDisk: ' prend en charge h3-ncnn-vulkan faible VRAM (BF16 non quantifié dès 4 Go RAM + 6 Go VRAM, sans Python/CUDA). Remarque : les poids nécessitent ~131 Go SSD ({free} Go libres — choisissez un SSD externe ou MiniMax H3 cloud à $0.015/s).',
    ncnnRecommended: ' — h3-ncnn-vulkan portable (accélération Vulkan, sans Python/CUDA, exécute MiniMax H3 BF16 non quantifié dès 4 Go RAM + 6 Go VRAM) est recommandé.',
    runningService: 'Service {engine} local détecté{endpoint}. Prêt à connecter à OpenTV.',
    endpoint: ' sur {endpoint}',
    below: ' est en dessous du seuil local recommandé (NVIDIA >= 8 Go VRAM Compute 8.0+ ou Apple Silicon >= 24 Go RAM unifiée). Utilisez plutôt MiniMax H3 cloud d’OpenTV (minimax/h3-developer à $0.015/s).',
    gpuVram: ' ({vram} Go VRAM)',
    gpuNoCuda: ' ({ram} Go RAM, pas de GPU CUDA)',
  },
  'ru-RU': {
    prefix: '',
    tela: ' — локальный сервер Tela BYO работает на :8765, нажмите «Подключить», чтобы использовать его.',
    comfyui: ' — ComfyUI уже запущен, можно подключаться.',
    sglang: ' — сервер SGLang уже запущен, можно подключаться.',
    freevideo: ' — FreeVideo уже запущен, можно подключаться.',
    freevideoRecommended: ' — соответствует локальным требованиям MiniMax H3. Рекомендуется FreeVideo.',
    osUnsupported: 'Локальный h3.c требует macOS 15 или новее. Обновите macOS или подключитесь к запущенной службе.',
    h3cReady: ' с нативным Metal h3.c и весами готов — нажмите «Подключить» для локальной генерации.',
    h3cLowDisk: ' поддерживает нативный Metal h3.c. Примечание: веса MiniMax-H3 FL2VA требуют ~135 ГБ SSD (свободно {free} ГБ — выберите папку моделей на внешнем SSD или облачный MiniMax H3 за $0.015/с).',
    h3cRecommended: ' поддерживает нативный Metal h3.c. Рекомендуется нативный Metal h3.c (консольный бинарник на C без внешнего клиента).',
    ncnnReady: ' с портативным h3-ncnn-vulkan и неквантованными весами BF16 готов — нажмите «Подключить» для локальной генерации.',
    ncnnLowDisk: ' поддерживает h3-ncnn-vulkan для слабых GPU (неквантованный BF16 от 4 ГБ RAM + 6 ГБ VRAM, без Python/CUDA). Примечание: веса требуют ~131 ГБ SSD (свободно {free} ГБ — выберите внешний SSD или облачный MiniMax H3 за $0.015/с).',
    ncnnRecommended: ' — рекомендуется портативный h3-ncnn-vulkan (ускорение Vulkan, без Python/CUDA, запускает неквантованный BF16 MiniMax H3 от 4 ГБ RAM + 6 ГБ VRAM).',
    runningService: 'Обнаружена локальная служба {engine}{endpoint}. Можно подключиться к OpenTV.',
    endpoint: ' ({endpoint})',
    below: ' ниже рекомендуемого локального порога (NVIDIA >= 8 ГБ VRAM Compute 8.0+ или Apple Silicon >= 24 ГБ объединённой памяти). Используйте облачный MiniMax H3 в OpenTV (minimax/h3-developer за $0.015/с).',
    gpuVram: ' ({vram} ГБ VRAM)',
    gpuNoCuda: ' ({ram} ГБ ОЗУ, без CUDA GPU)',
  },
};

export function formatLocalH3ExtraSummary(
  report: LocalH3DoctorReport,
  locale: LocalH3ExtraLocale,
  code: LocalH3RecommendationCode,
): string {
  const p = LOCAL_H3_SUMMARY_EXTRA[locale];
  const hw = report.hardware;
  const nvidiaName = formatNvidiaName(hw.gpuName);
  const vram = hw.vramGb ?? '?';
  const sm = hw.computeCapability ?? '?';
  const nvidiaDesc = locale === 'zh-TW'
    ? `${nvidiaName}（${vram} GB 顯存，SM ${sm}）`
    : locale === 'fr-FR'
      ? `${nvidiaName} (${vram} Go VRAM, SM ${sm})`
      : `${nvidiaName} (${vram} ГБ VRAM, SM ${sm})`;
  const appleName = hw.gpuName || 'Apple Silicon';
  const appleDesc = locale === 'zh-TW'
    ? `${appleName}（${hw.totalRamGb} GB 統一記憶體）`
    : locale === 'fr-FR'
      ? `${appleName} (${hw.totalRamGb} Go RAM unifiée)`
      : `${appleName} (${hw.totalRamGb} ГБ объединённой памяти)`;
  const gpuDesc = hw.gpuVendor === 'nvidia'
    ? nvidiaDesc
    : `${hw.gpuName || (hw.gpuVendor === 'amd' ? 'AMD Radeon GPU' : 'Intel GPU')}${hw.vramGb !== undefined ? p.gpuVram.replace('{vram}', String(hw.vramGb)) : ''}`;
  const withPrefix = (desc: string, key: string) => `${p.prefix}${desc}${p[key]}`;

  switch (code) {
    case 'nvidia_tela_running': return withPrefix(nvidiaDesc, 'tela');
    case 'nvidia_comfyui_running': return withPrefix(nvidiaDesc, 'comfyui');
    case 'nvidia_sglang_running': return withPrefix(nvidiaDesc, 'sglang');
    case 'nvidia_freevideo_running': return withPrefix(nvidiaDesc, 'freevideo');
    case 'nvidia_freevideo_recommended': return withPrefix(nvidiaDesc, 'freevideoRecommended');
    case 'apple_tela_running': return withPrefix(appleDesc, 'tela');
    case 'apple_comfyui_running': return withPrefix(appleDesc, 'comfyui');
    case 'apple_sglang_running': return withPrefix(appleDesc, 'sglang');
    case 'apple_freevideo_running': return withPrefix(appleDesc, 'freevideo');
    case 'apple_h3c_os_unsupported': return p.osUnsupported;
    case 'apple_h3c_ready': return withPrefix(appleDesc, 'h3cReady');
    case 'apple_h3c_low_disk': return `${p.prefix}${appleDesc}${p.h3cLowDisk.replace('{free}', String(hw.freeDiskGb))}`;
    case 'apple_h3c_recommended': return withPrefix(appleDesc, 'h3cRecommended');
    case 'vulkan_h3ncnn_ready': return withPrefix(gpuDesc, 'ncnnReady');
    case 'vulkan_h3ncnn_low_disk': return `${p.prefix}${gpuDesc}${p.ncnnLowDisk.replace('{free}', String(hw.freeDiskGb))}`;
    case 'vulkan_h3ncnn_recommended': return withPrefix(gpuDesc, 'ncnnRecommended');
    case 'running_service_detected': {
      const runningService = report.services.find((s) => s.running);
      const engine = report.activeEngine ?? runningService?.engine ?? report.recommendedEngine;
      const endpoint = report.activeEndpoint ?? runningService?.endpoint;
      return p.runningService
        .replace('{engine}', engine)
        .replace('{endpoint}', endpoint ? p.endpoint.replace('{endpoint}', endpoint) : '');
    }
    case 'hardware_below_threshold': {
      const hwDesc = hw.gpuVendor === 'nvidia'
        ? nvidiaDesc
        : hw.appleSilicon
          ? appleDesc
          : `${hw.cpuModel || hw.arch}${p.gpuNoCuda.replace('{ram}', String(hw.totalRamGb))}`;
      return `${hwDesc}${p.below}`;
    }
  }
}

const LOCAL_H3_NCNN_GUIDANCE_EXTRA: Record<'zh-TW' | 'fr-FR' | 'ru-RU', { lowDisk: string; installed: string; download: string }> = {
  'zh-TW': {
    lowDisk: 'h3-ncnn-vulkan 非量化 BF16 權重約 130 GB。請預留 140 GB（含快取與串流暫存空間），或選擇外接 SSD 上的模型資料夾。',
    installed: 'h3-ncnn-vulkan 可攜引擎已就緒。點擊上方「下載權重並啟用」即可在背景自動下載非量化 BF16 權重（約 130 GB，支援續傳、國內鏡像加速與 SHA-256 驗證，下方即時顯示進度與預計剩餘時間）。',
    download: '點擊上方「一鍵下載並啟用」將自動在背景下載 h3-ncnn-vulkan 可攜引擎（約 13–20 MB）與非量化 BF16 權重（約 130 GB，支援續傳、國內鏡像加速、SHA-256 驗證與即時進度條），無需設定 Python 或 CUDA。',
  },
  'fr-FR': {
    lowDisk: 'Prévoyez ~140 Go pour les poids BF16 h3-ncnn-vulkan + l’espace temporaire de streaming, ou choisissez un dossier de modèles sur un SSD externe.',
    installed: 'Le binaire portable h3-ncnn-vulkan est prêt. Cliquez sur Télécharger les poids ci-dessus pour récupérer les poids BF16 non quantifiés (~130 Go) avec reprise, vérification SHA-256 et progression/ETA en direct ci-dessous.',
    download: 'Cliquez sur Télécharger et activer ci-dessus pour télécharger automatiquement le binaire portable h3-ncnn-vulkan (~13–20 Mo) et les poids BF16 non quantifiés (~130 Go) en arrière-plan avec reprise, vérification SHA-256 et barre de progression en direct — sans Python ni CUDA.',
  },
  'ru-RU': {
    lowDisk: 'Зарезервируйте ~140 ГБ для весов BF16 h3-ncnn-vulkan и временного пространства потоковой загрузки или выберите папку моделей на внешнем SSD.',
    installed: 'Портативный бинарник h3-ncnn-vulkan готов. Нажмите «Скачать веса» выше, чтобы загрузить неквантованные веса BF16 (~130 ГБ) с докачкой, проверкой SHA-256 и прогрессом/ETA ниже.',
    download: 'Нажмите «Скачать и включить» выше, чтобы автоматически скачать портативный бинарник h3-ncnn-vulkan (~13–20 МБ) и неквантованные веса BF16 (~130 ГБ) в фоне с докачкой, проверкой SHA-256 и индикатором прогресса — без Python и CUDA.',
  },
};

export function formatLocalH3NcnnGuidanceExtra(
  locale: LocalH3ExtraLocale,
  opts: { isLowDisk: boolean; installed: boolean },
): string {
  const entry = LOCAL_H3_NCNN_GUIDANCE_EXTRA[locale];
  return opts.isLowDisk ? entry.lowDisk : opts.installed ? entry.installed : entry.download;
}

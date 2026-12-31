import type { VideoOrder, WorkflowJob } from '@shared/types';
import type { Locale } from './index';

import { formatProgress } from './job-progress';

export function formatQueuedReason(
  job: Pick<WorkflowJob, 'queueReason' | 'queueAhead'> | undefined,
  locale: Locale,
): string {
  if (job?.queueReason !== 'video_slot') return formatProgress('progress.queue', locale);
  return formatProgress(job.queueAhead && job.queueAhead > 0 ? `progress.ahead:${job.queueAhead}` : 'progress.slot', locale);
}

const queueTranslations = {
  'zh-CN': {
    queued: '排队中',
    queuedEllipsis: '排队中…',
    queuedWaiting: '排队等待中',
    running: '生成中',
    generating: '正在生成…',
    generatingShort: '生成中…',
    done: '已完成',
    cancelled: '已取消',
    failed: '失败',
    cancelQueue: '取消排队',
    cancelQueueShort: '取消排队',
    cancelQueueNoCharge: '移出视频排队（未扣费）',
    cancelGeneration: '取消生成',
    cancelShort: '取消',
    stopAll: '停止全部',
    workflowRunning: '运行中',
    runningCount: (n: number) => `${n} 生成中`,
    queuedCount: (n: number) => `${n} 排队中`,
    videoQueued: '视频正在排队等待生成…',
    imageQueued: '图片正在排队等待生成…',
    audioQueued: '音频排队中…',
    jobKind: {
      workflow: '批量工作流',
      node: '节点生成',
      stitch: '视频合成',
      director: '3D 运镜录制',
      'extract-entities': '角色场景提取',
      export: '项目导出',
      import: '项目导入',
      'template-project': '模板创建',
      'template-canvas': '模板创建',
      'asset-copy': '素材复制',
      'asset-upload': '素材上传',
      'sculta-build': '3D 白模构建',
      'sculta-render': '3D 渲染',
      'agent-compact': '对话整理',
      'agent-message': 'Agent 回复',
    },
  },
  'en-US': {
    queued: 'Queued',
    queuedEllipsis: 'Queued…',
    queuedWaiting: 'Queued',
    running: 'Running',
    generating: 'Generating…',
    generatingShort: 'Generating…',
    done: 'Done',
    cancelled: 'Cancelled',
    failed: 'Failed',
    cancelQueue: 'Remove from queue',
    cancelQueueShort: 'Cancel Queue',
    cancelQueueNoCharge: 'Remove from queue (no charge)',
    cancelGeneration: 'Cancel generation',
    cancelShort: 'Cancel',
    stopAll: 'Stop all',
    workflowRunning: 'Running',
    runningCount: (n: number) => `${n} running`,
    queuedCount: (n: number) => `${n} queued`,
    videoQueued: 'Video clip queued…',
    imageQueued: 'Image queued…',
    audioQueued: 'Audio queued…',
    jobKind: {
      workflow: 'Workflow Run',
      node: 'Node Run',
      stitch: 'Video Stitch',
      director: '3D Recording',
      'extract-entities': 'Entity Extraction',
      export: 'Export',
      import: 'Import',
      'template-project': 'Template Setup',
      'template-canvas': 'Template Setup',
      'asset-copy': 'Asset Copy',
      'asset-upload': 'Asset Upload',
      'sculta-build': '3D Build',
      'sculta-render': '3D Render',
      'agent-compact': 'Context Compact',
      'agent-message': 'Agent Turn',
    },
  },
  'zh-TW': {
    queued: '排隊中', queuedEllipsis: '排隊中…', queuedWaiting: '排隊等待中', running: '生成中',
    generating: '正在生成…', generatingShort: '生成中…', done: '已完成', cancelled: '已取消', failed: '失敗',
    cancelQueue: '取消排隊', cancelQueueShort: '取消排隊', cancelQueueNoCharge: '移出影片排隊（未扣費）',
    cancelGeneration: '取消生成', cancelShort: '取消', stopAll: '停止全部', workflowRunning: '執行中',
    runningCount: (n: number) => `${n} 生成中`, queuedCount: (n: number) => `${n} 排隊中`,
    videoQueued: '影片正在排隊等待生成…', imageQueued: '圖片正在排隊等待生成…', audioQueued: '音訊排隊中…',
    jobKind: {
      workflow: '批次工作流', node: '節點生成', stitch: '影片合成', director: '3D 運鏡錄製',
      'extract-entities': '角色場景擷取', export: '專案匯出', import: '專案匯入',
      'template-project': '模板建立', 'template-canvas': '模板建立', 'asset-copy': '素材複製',
      'asset-upload': '素材上傳', 'sculta-build': '3D 白模建構', 'sculta-render': '3D 算繪',
      'agent-compact': '對話整理', 'agent-message': 'Agent 回覆',
    },
  },
  'fr-FR': {
    queued: 'En file d’attente', queuedEllipsis: 'En file d’attente…', queuedWaiting: 'En attente dans la file', running: 'En cours',
    generating: 'Génération…', generatingShort: 'Génération…', done: 'Terminé', cancelled: 'Annulé', failed: 'Échec',
    cancelQueue: 'Retirer de la file', cancelQueueShort: 'Annuler la file', cancelQueueNoCharge: 'Retirer de la file (sans frais)',
    cancelGeneration: 'Annuler la génération', cancelShort: 'Annuler', stopAll: 'Tout arrêter', workflowRunning: 'En cours',
    runningCount: (n: number) => `${n} en cours`, queuedCount: (n: number) => `${n} en file`,
    videoQueued: 'Clip vidéo en file…', imageQueued: 'Image en file…', audioQueued: 'Audio en file…',
    jobKind: {
      workflow: 'Exécution du workflow', node: 'Exécution du nœud', stitch: 'Montage vidéo', director: 'Enregistrement 3D',
      'extract-entities': 'Extraction d’entités', export: 'Export', import: 'Import',
      'template-project': 'Configuration du modèle', 'template-canvas': 'Configuration du modèle', 'asset-copy': 'Copie d’actif',
      'asset-upload': 'Envoi d’actif', 'sculta-build': 'Construction 3D', 'sculta-render': 'Rendu 3D',
      'agent-compact': 'Compactage du contexte', 'agent-message': 'Tour de l’agent',
    },
  },
  'ru-RU': {
    queued: 'В очереди', queuedEllipsis: 'В очереди…', queuedWaiting: 'Ожидание в очереди', running: 'Выполняется',
    generating: 'Генерация…', generatingShort: 'Генерация…', done: 'Готово', cancelled: 'Отменено', failed: 'Ошибка',
    cancelQueue: 'Убрать из очереди', cancelQueueShort: 'Отменить очередь', cancelQueueNoCharge: 'Убрать из очереди (без списания)',
    cancelGeneration: 'Отменить генерацию', cancelShort: 'Отмена', stopAll: 'Остановить всё', workflowRunning: 'Выполняется',
    runningCount: (n: number) => `${n} выполняется`, queuedCount: (n: number) => `${n} в очереди`,
    videoQueued: 'Видеоклип в очереди…', imageQueued: 'Изображение в очереди…', audioQueued: 'Аудио в очереди…',
    jobKind: {
      workflow: 'Пакетный воркфлоу', node: 'Запуск узла', stitch: 'Монтаж видео', director: 'Запись 3D',
      'extract-entities': 'Извлечение сущностей', export: 'Экспорт', import: 'Импорт',
      'template-project': 'Настройка шаблона', 'template-canvas': 'Настройка шаблона', 'asset-copy': 'Копирование актива',
      'asset-upload': 'Загрузка актива', 'sculta-build': '3D-построение', 'sculta-render': '3D-рендер',
      'agent-compact': 'Сжатие контекста', 'agent-message': 'Ход агента',
    },
  },
};

export const queueCopy: Record<Locale, typeof queueTranslations['zh-CN']> = {
  ...queueTranslations,
  'ja-JP': queueTranslations['en-US'],
  'ko-KR': queueTranslations['en-US'],
};

export function getQueueCopy(isZh: boolean) {
  return queueCopy[isZh ? 'zh-CN' : 'en-US'];
}

const translations = {
  'zh-CN': {
    original: '原工作区',
    timedOut: '等待超时，云端任务可能仍在处理中，仍可能扣费。',
    confirmNew: (id: string, saved: boolean) => `云端任务（${id}）${saved ? '的视频已取回' : '已确认未成功'}。重新下单可能重复扣费。确认提交新订单吗？`,
    pending: '平台已接单，仍可能扣费',
    ready: '生成成功，视频未保存',
    query: '继续查询并取回',
    recover: '取回原视频',
    cancelRisk: '取消仅停止本地等待，仍可能扣费',
    stopped: '仅停止本地等待，仍可能扣费',
    stoppedDuringSubmit: (workspace: string) => `仅停止本地等待，未收到任务号，${workspace} 仍可能扣费。`,
    stoppedToast: (workspace: string) => `仅停止本地等待，${workspace} 仍可能扣费。可在任务队列查询。`,
    queuedCancelledToast: '已取消排队（未扣费）',
    workflowCancelledQueuedToast: '已取消排队任务（未扣费）',
    workflowCancelledNoChargeToast: '已取消任务（未扣费）',
    workflowCancelledMixedToast: (queued: number, dispatched: number) =>
      `已取消 ${queued} 个排队任务（未扣费）；${dispatched} 个已提交镜头仍可能扣费，可在任务队列查询。`,
    workflowCancelledDispatchedToast: (dispatched: number) =>
      `仅停止本地等待，${dispatched} 个已提交镜头仍可能扣费，可在任务队列查询。`,
    regenerate: '已有订单会先查询并取回原视频。另下新单可能重复扣费。继续吗？',
    processing: '平台仍在处理，请稍后再查',
    reconciling: '提交结果待确认，请勿重复下单。可稍后继续查询并取回。',
    failed: '平台任务未成功',
    recovered: '已取回原视频',
    recoveryError: '取回失败',
    switchedEdit: (id: string) => `原订单（${id}）还没有结果。当前视频还没提交，重新下单可能会扣两次费用。`,
    newEdit: '用当前视频重新下单',
    switchedPending: (id: string) => id ? `原订单（${id}）还没有结果。当前设置还没提交，重新下单可能会扣两次费用。`
      : '未收到任务号，请先核对原工作区的订单。重新下单可能会扣两次费用。',
    orderChanged: '视频订单已变化，未提交新订单。请核对后再操作。',
    checkOriginal: '查询原订单',
    confirmNewOnce: '重新下单',
    reorderTitle: '重新下单？',
    reorderCancel: '取消',
    confirmNewOnceWarning: (id: string) => `原订单（${id}）还没有结果，之后仍可能完成并扣费。现在重新下单，可能会扣两次费用。`,
    recoverOriginal: '原订单的结果以后仍能取回，会另存为一个版本。',
    superseded: '已按新设置下单。原订单的结果取回后另存为一个版本，不覆盖当前视频。',
  },
  'en-US': {
    original: 'Original workspace',
    timedOut: 'Local wait timed out. The cloud task may still be processing and charges may apply.',
    confirmNew: (id: string, saved: boolean) => `Cloud task ${id} ${saved ? 'was recovered' : 'did not succeed'}. A new order may incur another charge. Place a new order?`,
    pending: 'Accepted. Charges may still apply.',
    ready: 'Generated. Video not saved.',
    query: 'Check and recover',
    recover: 'Recover original video',
    cancelRisk: 'Cancel stops local waiting only. Charges may still apply.',
    stopped: 'Stopped locally. Charges may still apply.',
    stoppedDuringSubmit: (workspace: string) => `Stopped locally. No task ID received. ${workspace} may still be charged.`,
    stoppedToast: (workspace: string) => `Stopped locally. ${workspace} may still be charged. Check Jobs for updates.`,
    queuedCancelledToast: 'Removed from queue (no charge)',
    workflowCancelledQueuedToast: 'Cancelled queued tasks (no charge)',
    workflowCancelledNoChargeToast: 'Cancelled workflow (no charge)',
    workflowCancelledMixedToast: (queued: number, dispatched: number) =>
      `Cancelled ${queued} queued task(s) (no charge); ${dispatched} submitted shot(s) may still incur charges. Check Jobs for updates.`,
    workflowCancelledDispatchedToast: (dispatched: number) =>
      `Stopped locally. ${dispatched} submitted shot(s) may still incur charges. Check Jobs for updates.`,
    regenerate: 'Existing orders will be checked for the original video. A new order may incur another charge. Continue?',
    processing: 'Still processing. Check again later.',
    reconciling: 'Submission result pending confirmation. Do not place another order. Check and recover later.',
    failed: 'The platform task did not succeed.',
    recovered: 'Original video recovered.',
    recoveryError: 'Recovery failed',
    switchedEdit: (id: string) => `The original order (${id}) is still pending. The current video hasn’t been submitted. Placing a new order may result in two charges.`,
    newEdit: 'Order with current video',
    switchedPending: (id: string) => id ? `The original order (${id}) is still pending. The current settings haven’t been submitted. Placing a new order may result in two charges.`
      : 'No task ID was received. Check orders in the original workspace first. You may be charged twice if you place a new order.',
    orderChanged: 'The video order changed. No new order was placed. Check it and try again.',
    checkOriginal: 'Check original order',
    confirmNewOnce: 'Place a new order',
    reorderTitle: 'Place a new order?',
    reorderCancel: 'Cancel',
    confirmNewOnceWarning: (id: string) => `The original order (${id}) is still pending. You may be charged if it completes. If you place a new order now, you may be charged twice.`,
    recoverOriginal: ' You can retrieve the result of the original order later. It will be saved as a separate version.',
    superseded: 'New order placed. The result of the original order will be saved as a separate version when retrieved.',
  },
};

// Only the model switch copy is translated. Other entries use English.
const switchCopy = {
  'ja-JP': {
    switchedEdit: (id: string) => `元の注文（${id}）はまだ結果が出ていません。現在の動画はまだ送信されていません。再注文すると二重に課金される可能性があります。`,
    newEdit: '現在の動画で再注文',
    switchedPending: (id: string) => id ? `元の注文（${id}）はまだ結果が出ていません。現在の設定ではまだ送信していません。再注文すると二重に課金される可能性があります。`
      : 'タスク ID を受信できませんでした。元のワークスペースで注文を確認してください。再注文すると二重に課金される可能性があります。',
    orderChanged: '動画の注文が変わりました。新規注文は送信していません。確認してからやり直してください。',
    checkOriginal: '元の注文を確認',
    confirmNewOnce: '再注文する',
    reorderTitle: '再注文しますか？',
    reorderCancel: 'キャンセル',
    confirmNewOnceWarning: (id: string) => `元の注文（${id}）はまだ結果が出ていませんが、後から完了して課金される可能性があります。今再注文すると二重に課金される可能性があります。`,
    recoverOriginal: '元の注文の結果は後から取得でき、別のバージョンとして保存されます。',
    superseded: '新しい設定で注文しました。元の注文の結果は取得時に別のバージョンとして保存されます。',
  },
  'ko-KR': {
    switchedEdit: (id: string) => `기존 주문(${id})의 결과가 아직 나오지 않았습니다. 현재 영상은 아직 제출되지 않았습니다. 다시 주문하면 요금이 두 번 청구될 수 있습니다.`,
    newEdit: '현재 동영상으로 다시 주문',
    switchedPending: (id: string) => id ? `기존 주문(${id})의 결과가 아직 나오지 않았습니다. 현재 설정으로는 아직 제출하지 않았습니다. 다시 주문하면 요금이 두 번 청구될 수 있습니다.`
      : '작업 ID를 받지 못했습니다. 먼저 기존 워크스페이스에서 주문을 확인하세요. 다시 주문하면 요금이 두 번 청구될 수 있습니다.',
    orderChanged: '영상 주문이 변경되었습니다. 새 주문은 넣지 않았습니다. 확인한 뒤 다시 시도하세요.',
    checkOriginal: '기존 주문 확인',
    confirmNewOnce: '다시 주문',
    reorderTitle: '다시 주문하시겠습니까?',
    reorderCancel: '취소',
    confirmNewOnceWarning: (id: string) => `기존 주문(${id})의 결과가 아직 나오지 않았지만 나중에 완료되어 요금이 청구될 수 있습니다. 지금 다시 주문하면 요금이 두 번 청구될 수 있습니다.`,
    recoverOriginal: ' 기존 주문의 결과는 나중에 가져올 수 있으며 별도 버전으로 저장됩니다.',
    superseded: '새 설정으로 주문했습니다. 기존 주문의 결과를 가져오면 별도 버전으로 저장됩니다.',
  },
  'zh-TW': {
    original: '原工作區',
    timedOut: '等待逾時，雲端任務可能仍在處理中，仍可能扣費。',
    confirmNew: (id: string, saved: boolean) => `雲端任務（${id}）${saved ? '的影片已取回' : '已確認未成功'}。重新下單可能重複扣費。確認提交新訂單嗎？`,
    pending: '平台已接單，仍可能扣費',
    ready: '生成成功，影片未儲存',
    query: '繼續查詢並取回',
    recover: '取回原影片',
    cancelRisk: '取消僅停止本機等待，仍可能扣費',
    stopped: '僅停止本機等待，仍可能扣費',
    stoppedDuringSubmit: (workspace: string) => `僅停止本機等待，未收到任務編號，${workspace} 仍可能扣費。`,
    stoppedToast: (workspace: string) => `僅停止本機等待，${workspace} 仍可能扣費。可在任務佇列查詢。`,
    queuedCancelledToast: '已取消排隊（未扣費）',
    workflowCancelledQueuedToast: '已取消排隊任務（未扣費）',
    workflowCancelledNoChargeToast: '已取消任務（未扣費）',
    workflowCancelledMixedToast: (queued: number, dispatched: number) =>
      `已取消 ${queued} 個排隊任務（未扣費）；${dispatched} 個已提交鏡頭仍可能扣費，可在任務佇列查詢。`,
    workflowCancelledDispatchedToast: (dispatched: number) =>
      `僅停止本機等待，${dispatched} 個已提交鏡頭仍可能扣費，可在任務佇列查詢。`,
    regenerate: '已有訂單會先查詢並取回原影片。另下新單可能重複扣費。繼續嗎？',
    processing: '平台仍在處理，請稍後再查',
    reconciling: '提交結果待確認，請勿重複下單。可稍後繼續查詢並取回。',
    failed: '平台任務未成功',
    recovered: '已取回原影片',
    recoveryError: '取回失敗',
    switchedEdit: (id: string) => `原訂單（${id}）還沒有結果。目前影片還沒提交，重新下單可能會扣兩次費用。`,
    newEdit: '用目前影片重新下單',
    switchedPending: (id: string) => id ? `原訂單（${id}）還沒有結果。目前設定還沒提交，重新下單可能會扣兩次費用。`
      : '未收到任務編號，請先核對原工作區的訂單。重新下單可能會扣兩次費用。',
    orderChanged: '影片訂單已變更，未提交新訂單。請核對後再操作。',
    checkOriginal: '查詢原訂單',
    confirmNewOnce: '重新下單',
    reorderTitle: '重新下單？',
    reorderCancel: '取消',
    confirmNewOnceWarning: (id: string) => `原訂單（${id}）還沒有結果，之後仍可能完成並扣費。現在重新下單，可能會扣兩次費用。`,
    recoverOriginal: '原訂單的結果之後仍能取回，會另存為一個版本。',
    superseded: '已按新設定下單。原訂單的結果取回後另存為一個版本，不覆蓋目前影片。',
  },
  'fr-FR': {
    original: 'Espace d’origine',
    timedOut: 'L’attente locale a expiré. La tâche cloud peut encore être en cours et des frais peuvent s’appliquer.',
    confirmNew: (id: string, saved: boolean) => `Tâche cloud ${id} ${saved ? 'récupérée' : 'non réussie'}. Une nouvelle commande peut entraîner un autre frais. Passer une nouvelle commande ?`,
    pending: 'Acceptée. Des frais peuvent encore s’appliquer.',
    ready: 'Générée. Vidéo non enregistrée.',
    query: 'Vérifier et récupérer',
    recover: 'Récupérer la vidéo d’origine',
    cancelRisk: 'Annuler arrête uniquement l’attente locale. Des frais peuvent s’appliquer.',
    stopped: 'Arrêté localement. Des frais peuvent s’appliquer.',
    stoppedDuringSubmit: (workspace: string) => `Arrêté localement. Aucun ID de tâche reçu. ${workspace} peut encore être facturé.`,
    stoppedToast: (workspace: string) => `Arrêté localement. ${workspace} peut encore être facturé. Vérifiez les tâches pour les mises à jour.`,
    queuedCancelledToast: 'Retiré de la file (sans frais)',
    workflowCancelledQueuedToast: 'Tâches en file annulées (sans frais)',
    workflowCancelledNoChargeToast: 'Workflow annulé (sans frais)',
    workflowCancelledMixedToast: (queued: number, dispatched: number) =>
      `${queued} tâche(s) en file annulée(s) (sans frais) ; ${dispatched} plan(s) soumis peuvent encore être facturés. Vérifiez les tâches pour les mises à jour.`,
    workflowCancelledDispatchedToast: (dispatched: number) =>
      `Arrêté localement. ${dispatched} plan(s) soumis peuvent encore être facturés. Vérifiez les tâches pour les mises à jour.`,
    regenerate: 'Les commandes existantes seront vérifiées pour la vidéo d’origine. Une nouvelle commande peut entraîner un autre frais. Continuer ?',
    processing: 'Toujours en cours. Vérifiez plus tard.',
    reconciling: 'Résultat de soumission en attente de confirmation. Ne passez pas d’autre commande. Vérifiez et récupérez plus tard.',
    failed: 'La tâche de la plateforme n’a pas réussi.',
    recovered: 'Vidéo d’origine récupérée.',
    recoveryError: 'Échec de la récupération',
    switchedEdit: (id: string) => `La commande d’origine (${id}) est encore en attente. La vidéo actuelle n’a pas été soumise. Passer une nouvelle commande peut entraîner deux frais.`,
    newEdit: 'Commander avec la vidéo actuelle',
    switchedPending: (id: string) => id ? `La commande d’origine (${id}) est encore en attente. Les réglages actuels n’ont pas été soumis. Passer une nouvelle commande peut entraîner deux frais.`
      : 'Aucun ID de tâche reçu. Vérifiez d’abord les commandes dans l’espace d’origine. Vous risquez deux facturations en passant une nouvelle commande.',
    orderChanged: 'La commande vidéo a changé. Aucune nouvelle commande n’a été passée. Vérifiez-la et réessayez.',
    checkOriginal: 'Vérifier la commande d’origine',
    confirmNewOnce: 'Passer une nouvelle commande',
    reorderTitle: 'Passer une nouvelle commande ?',
    reorderCancel: 'Annuler',
    confirmNewOnceWarning: (id: string) => `La commande d’origine (${id}) est encore en attente. Des frais peuvent s’appliquer si elle aboutit. Si vous passez une nouvelle commande maintenant, vous risquez deux facturations.`,
    recoverOriginal: 'Vous pouvez récupérer le résultat de la commande d’origine plus tard. Il sera enregistré comme version distincte.',
    superseded: 'Nouvelle commande passée. Le résultat de la commande d’origine sera enregistré comme version distincte lors de sa récupération.',
  },
  'ru-RU': {
    original: 'Исходное рабочее пространство',
    timedOut: 'Локальное ожидание истекло. Облачная задача может всё ещё выполняться, и списание возможно.',
    confirmNew: (id: string, saved: boolean) => `Облачная задача ${id} ${saved ? 'восстановлена' : 'не завершилась успешно'}. Новый заказ может привести к повторному списанию. Оформить новый заказ?`,
    pending: 'Принято. Списание всё ещё возможно.',
    ready: 'Сгенерировано. Видео не сохранено.',
    query: 'Проверить и восстановить',
    recover: 'Восстановить исходное видео',
    cancelRisk: 'Отмена останавливает только локальное ожидание. Списание всё ещё возможно.',
    stopped: 'Остановлено локально. Списание всё ещё возможно.',
    stoppedDuringSubmit: (workspace: string) => `Остановлено локально. ID задачи не получен. С ${workspace} всё ещё может быть списано.`,
    stoppedToast: (workspace: string) => `Остановлено локально. С ${workspace} всё ещё может быть списано. Проверьте задачи для обновлений.`,
    queuedCancelledToast: 'Убрано из очереди (без списания)',
    workflowCancelledQueuedToast: 'Задачи в очереди отменены (без списания)',
    workflowCancelledNoChargeToast: 'Воркфлоу отменён (без списания)',
    workflowCancelledMixedToast: (queued: number, dispatched: number) =>
      `Отменено задач в очереди: ${queued} (без списания); отправленных кадров: ${dispatched} — списание всё ещё возможно. Проверьте задачи для обновлений.`,
    workflowCancelledDispatchedToast: (dispatched: number) =>
      `Остановлено локально. Отправленных кадров: ${dispatched} — списание всё ещё возможно. Проверьте задачи для обновлений.`,
    regenerate: 'Существующие заказы будут проверены на наличие исходного видео. Новый заказ может привести к повторному списанию. Продолжить?',
    processing: 'Всё ещё обрабатывается. Проверьте позже.',
    reconciling: 'Результат отправки ожидает подтверждения. Не оформляйте новый заказ. Проверьте и восстановите позже.',
    failed: 'Задача платформы не завершилась успешно.',
    recovered: 'Исходное видео восстановлено.',
    recoveryError: 'Не удалось восстановить',
    switchedEdit: (id: string) => `Исходный заказ (${id}) всё ещё в ожидании. Текущее видео не отправлено. Новый заказ может привести к двойному списанию.`,
    newEdit: 'Заказать с текущим видео',
    switchedPending: (id: string) => id ? `Исходный заказ (${id}) всё ещё в ожидании. Текущие настройки не отправлены. Новый заказ может привести к двойному списанию.`
      : 'ID задачи не получен. Сначала проверьте заказы в исходном рабочем пространстве. При новом заказе возможно двойное списание.',
    orderChanged: 'Видеозаказ изменился. Новый заказ не создан. Проверьте его и повторите попытку.',
    checkOriginal: 'Проверить исходный заказ',
    confirmNewOnce: 'Оформить новый заказ',
    reorderTitle: 'Оформить новый заказ?',
    reorderCancel: 'Отмена',
    confirmNewOnceWarning: (id: string) => `Исходный заказ (${id}) всё ещё в ожидании. Если он завершится, возможно списание. Новый заказ сейчас может привести к двойному списанию.`,
    recoverOriginal: 'Результат исходного заказа можно получить позже. Он будет сохранён как отдельная версия.',
    superseded: 'Новый заказ оформлен. Результат исходного заказа будет сохранён как отдельная версия при получении.',
  },
};

export const videoOrders = {
  ...translations,
  'ja-JP': { ...translations['en-US'], ...switchCopy['ja-JP'] },
  'ko-KR': { ...translations['en-US'], ...switchCopy['ko-KR'] },
  'zh-TW': switchCopy['zh-TW'],
  'fr-FR': switchCopy['fr-FR'],
  'ru-RU': switchCopy['ru-RU'],
};

// `needs_reconciliation`: the platform has not confirmed the submission result yet.
export function pendingOrderNotice(copy: typeof translations['en-US'], waitTimedOut?: boolean | 'needs_reconciliation') {
  return waitTimedOut === 'needs_reconciliation' ? copy.reconciling : waitTimedOut ? copy.timedOut : copy.pending;
}

// Keep the promise tied to the original receipt, even when the replacement uses another channel.
// Each of these routes returns video bytes to restoreVideoOrder, which appends a superseded take.
const recoveryRoutes = {
  'openai-videos': true, 'ark-video': true, 'agnes-video': true, 'minimax-video': true, 'sync-lipsync': true,
  'runway-video': true, 'runway-reference': true, 'openrouter-reference': true,
  'runway-video-upscale': true, 'openrouter-video-upscale': true, 'imagineart-video': true,
} satisfies Record<NonNullable<VideoOrder['compatible']>['protocol'], boolean>;

export function replacementConfirmation(copy: typeof videoOrders['en-US'], order: VideoOrder) {
  const channel = order.compatible;
  const recoverable = order.taskId?.trim() && (!channel ||
    (channel.providerId?.trim() && order.take?.modelId?.trim() && recoveryRoutes[channel.protocol] === true));
  const message = order.taskId ? copy.confirmNewOnceWarning(order.taskId) + (recoverable ? copy.recoverOriginal : '')
    : copy.switchedPending('');
  return [message, { title: copy.reorderTitle, confirmLabel: copy.confirmNewOnce, cancelLabel: copy.reorderCancel }] as const;
}

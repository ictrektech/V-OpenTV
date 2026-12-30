import { withLocaleFallback } from '../../../shared/i18n-fallback.ts';
export { localizeWorkflowSummary, workflowFailureToastHints } from './workflow-failure-hints.ts';

export const failureGuide = withLocaleFallback({
  'zh-CN': {
    network: '网络异常或超时 · 检查网络连接', policy: '内容审核未通过 · 换图或修改提示词',
    balance: '余额不足 · 请充值', input: '缺少输入 · 补全素材或提示词',
    order: '订单待核对 · 可能已扣费，请先查看原订单', skipped: '上游失败，已跳过 · 先处理上游节点',
    other: '其他错误 · 查看节点错误详情', locate: '定位到节点', close: '关闭提示',
    timeout: '生成超时', upstream: '上游节点未完成，已跳过。请先重试失败的上游节点。',
    batch: (n: number) => n === 1 ? '重新运行会生成 1 条并重新计费。' : `重新运行会重新生成全部 ${n} 条并重新计费，已成功的不抵扣。`,
  },
  'en-US': {
    network: 'Network error or timeout · Check your connection', policy: 'Content blocked · Replace the image or edit the prompt',
    balance: 'Insufficient balance · Top up', input: 'Missing input · Add media or a prompt',
    order: 'Possible charge · Check the original order first', skipped: 'Skipped · Fix the failed upstream node first',
    other: 'Other error · Check the node for details', locate: 'Locate node', close: 'Dismiss',
    timeout: 'Generation timed out', upstream: 'Skipped because an upstream node did not finish. Retry the failed upstream node first.',
    batch: (n: number) => n === 1 ? 'Running again generates 1 item and charges you again.' : `Running again regenerates and charges for all ${n} items. Successful items are not credited.`,
  },
  'ja-JP': {
    network: '通信エラーまたはタイムアウト · 接続を確認', policy: '審査で拒否 · 画像を変更するかプロンプトを修正',
    balance: '残高不足 · チャージしてください', input: '入力不足 · 素材またはプロンプトを追加',
    order: '課金の可能性あり · 元の注文を先に確認', skipped: 'スキップ · 先に上流ノードのエラーを解決',
    other: 'その他のエラー · ノードで詳細を確認', locate: 'ノードを表示', close: '閉じる',
    timeout: '生成がタイムアウトしました', upstream: '上流ノードが完了していないためスキップしました。失敗した上流ノードを先に再試行してください。',
    batch: (n: number) => n === 1 ? '再実行すると1件が生成され、再度課金されます。' : `再実行すると全${n}件が再生成され、全件分が再度課金されます。成功済みの分も差し引かれません。`,
  },
  'ko-KR': {
    network: '네트워크 오류 또는 시간 초과 · 연결 확인', policy: '콘텐츠 심사 거부 · 이미지 교체 또는 프롬프트 수정',
    balance: '잔액 부족 · 충전하세요', input: '입력 누락 · 미디어 또는 프롬프트 추가',
    order: '결제 가능성 있음 · 기존 주문 먼저 확인', skipped: '건너뜀 · 상위 노드 오류 먼저 해결',
    other: '기타 오류 · 노드에서 세부 정보 확인', locate: '노드로 이동', close: '닫기',
    timeout: '생성 시간 초과', upstream: '상위 노드가 완료되지 않아 건너뛰었습니다. 실패한 상위 노드를 먼저 다시 시도하세요.',
    batch: (n: number) => n === 1 ? '다시 실행하면 1개가 생성되고 비용이 다시 청구됩니다.' : `다시 실행하면 ${n}개 모두 다시 생성되고 전체 비용이 다시 청구됩니다. 이미 성공한 항목도 차감되지 않습니다.`,
  },
  'zh-TW': {
    network: '網路異常或逾時 · 檢查網路連線', policy: '內容審核未通過 · 換圖或修改提示詞',
    balance: '餘額不足 · 請儲值', input: '缺少輸入 · 補全素材或提示詞',
    order: '訂單待核對 · 可能已扣費，請先查看原訂單', skipped: '上游失敗，已略過 · 先處理上游節點',
    other: '其他錯誤 · 查看節點錯誤詳情', locate: '定位到節點', close: '關閉提示',
    timeout: '生成逾時', upstream: '上游節點未完成，已略過。請先重試失敗的上游節點。',
    batch: (n: number) => n === 1 ? '重新執行會生成 1 條並重新計費。' : `重新執行會重新生成全部 ${n} 條並重新計費，已成功的不抵扣。`,
  },
  'fr-FR': {
    network: 'Erreur réseau ou délai dépassé · Vérifiez votre connexion', policy: 'Contenu bloqué · Remplacez l’image ou modifiez le prompt',
    balance: 'Solde insuffisant · Rechargez', input: 'Entrée manquante · Ajoutez un média ou un prompt',
    order: 'Débit possible · Vérifiez d’abord la commande d’origine', skipped: 'Ignoré · Corrigez d’abord le nœud amont en échec',
    other: 'Autre erreur · Vérifiez le nœud pour plus de détails', locate: 'Localiser le nœud', close: 'Fermer',
    timeout: 'Délai de génération dépassé', upstream: 'Ignoré car un nœud amont ne s’est pas terminé. Relancez d’abord le nœud amont en échec.',
    batch: (n: number) => n === 1 ? 'Une nouvelle exécution génère 1 élément et vous facture à nouveau.' : `Une nouvelle exécution régénère et facture les ${n} éléments. Les éléments réussis ne sont pas crédités.`,
  },
  'ru-RU': {
    network: 'Ошибка сети или тайм-аут · Проверьте подключение', policy: 'Контент заблокирован · Замените изображение или измените запрос',
    balance: 'Недостаточно средств · Пополните баланс', input: 'Не хватает данных · Добавьте медиа или запрос',
    order: 'Возможное списание · Сначала проверьте исходный заказ', skipped: 'Пропущено · Сначала исправьте исходный узел с ошибкой',
    other: 'Другая ошибка · Проверьте детали узла', locate: 'Найти узел', close: 'Закрыть',
    timeout: 'Время генерации истекло', upstream: 'Пропущено, так как исходный узел не завершился. Сначала повторите неудавшийся исходный узел.',
    batch: (n: number) => n === 1 ? 'Повторный запуск создаст 1 элемент и снова спишет средства.' : `Повторный запуск заново создаст и спишет средства за все ${n} элементов. Успешные элементы не компенсируются.`,
  },
});

export function warningCount(batchCount?: number) {
  return Math.max(1, Math.min(4, Math.round(batchCount ?? 1)));
}

import { withLocaleFallback } from '../../../shared/i18n-fallback.ts';

export const byokErrorHintCopy = withLocaleFallback({
  'zh-CN': { balance: "供应商账户余额不足，请核对余额或切换到其他已配置的模型。", missing: "找不到这个模型，请同步模型后从供应商列表复制完整的模型 ID。", denied: "密钥无权限，请在供应商后台开通访问权限或换用已授权的密钥。" },
  'en-US': { balance: "Your provider balance is too low. Check the balance or switch to another configured model.", missing: "Model ID not found. Sync models and copy the exact ID from the provider’s list.", denied: "This key lacks permission. Grant access in the provider console or use an authorized key." },
  'ja-JP': { balance: "プロバイダーの残高が不足しています。残高を確認するか、別の設定済みモデルに変更してください。", missing: "モデルが見つかりません。モデルを同期し、一覧から正確なモデル ID をコピーしてください。", denied: "キーに権限がありません。管理画面でアクセスを許可するか、権限のあるキーを使用してください。" },
  'ko-KR': { balance: "공급자 계정 잔액이 부족합니다. 잔액을 확인하거나 다른 설정된 모델로 전환하세요.", missing: "모델을 찾을 수 없습니다. 모델을 동기화하고 목록에서 정확한 모델 ID를 복사하세요.", denied: "키에 권한이 없습니다. 공급자 콘솔에서 권한을 부여하거나 승인된 키를 사용하세요." },
}, 'byok-hints.copy');

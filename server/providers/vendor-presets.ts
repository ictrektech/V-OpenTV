import type { ProviderConfig } from '../../shared/types.ts';

/** Defaults for BYOK vendors kept beside the store to keep its size in check. */
export function vendorProviderPresets(env: Record<string, string | undefined>, now: string): ProviderConfig[] {
  const deepSeekKey = env.DEEPSEEK_API_KEY?.trim() || '';
  const minimaxKey = env.MINIMAX_API_KEY?.trim() || '';
  return [
    {
      id: 'deepseek',
      kind: 'openai-compatible',
      name: 'DeepSeek',
      enabled: Boolean(deepSeekKey),
      baseUrl: 'https://api.deepseek.com/v1',
      ...(deepSeekKey ? { apiKey: deepSeekKey } : {}),
      notes: 'DeepSeek Chat & Reasoner for low-cost scriptwriting and storyboarding.',
      updatedAt: now,
    },
    {
      id: 'minimax',
      kind: 'openai-compatible',
      name: 'MiniMax',
      enabled: Boolean(minimaxKey),
      baseUrl: 'https://api.minimaxi.com/v1',
      ...(minimaxKey ? { apiKey: minimaxKey } : {}),
      notes: 'MiniMax M2.1 / Text / Vision models via OpenAI-compatible endpoint.',
      updatedAt: now,
    },
  ];
}

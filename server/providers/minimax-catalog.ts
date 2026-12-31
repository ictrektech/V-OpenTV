import { isMiniMaxProvider, MINIMAX_VIDEO_MODEL_IDS, minimaxVideoFeatures } from '../../shared/compatible-provider.ts';
import type { CompatibleModelDeclaration } from '../../shared/types.ts';

export function applyMinimaxVideoRows(
  providerId: string,
  baseUrl: string,
  rows: Map<string, CompatibleModelDeclaration>,
): void {
  if (!isMiniMaxProvider(providerId, baseUrl)) return;
  for (const id of MINIMAX_VIDEO_MODEL_IDS) {
    const features = minimaxVideoFeatures(providerId, baseUrl, id);
    if (!features) continue;
    rows.set(id, {
      modality: 'video',
      protocol: 'minimax-video',
      supportedModes: features.supportedModes,
      supportsFirstFrame: features.supportedModes.includes('image-to-video'),
      supportsFirstLastFrame: features.supportedModes.includes('first-last-frame'),
      supportsReferenceImages: features.supportedModes.includes('reference-to-video'),
      audioControl: features.audioControl,
      supportsAudioOutput: features.audioControl !== 'unsupported',
      maxInputImages: features.capabilities.maxInputImages,
    });
  }
}

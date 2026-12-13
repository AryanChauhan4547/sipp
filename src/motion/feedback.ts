import * as H from 'expo-haptics';
import { useHydrationStore } from '../store/hydrationStore';
export function light() {
  if (useHydrationStore.getState().hapticsEnabled)
    void H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {});
}
export function tick() {
  if (useHydrationStore.getState().hapticsEnabled)
    void H.selectionAsync().catch(() => {});
}

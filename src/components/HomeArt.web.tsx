import { lazy, Suspense, type ComponentProps } from 'react';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { DRINK_CATALOG } from '../theme/tokens';
import type { Mix } from '../store/summary';

const base = process.env.EXPO_PUBLIC_WEB_BASE || '';
type WaveProps = ComponentProps<typeof import('./LiquidWaveCanvas').LiquidWaveCanvas>;

// Keep logging, navigation and progress usable even on a slow first download.
function StillWater() {
  return (
    <div aria-hidden style={{
      position: 'absolute', inset: '51% 0 0', pointerEvents: 'none',
      background: 'linear-gradient(#c5e1ee, #86b8d4 34%, #4a8bae)',
      borderTop: '3px solid #467f9e', borderRadius: '50% 25% 0 0 / 8% 6% 0 0',
    }}>
      <img alt="" decoding="async" src={base + '/sipp-180.png'} width="68" height="68"
        style={{ position: 'absolute', left: '72%', top: '16%', transform: 'translateX(-50%)', borderRadius: '50%' }} />
    </div>
  );
}

const Wave = lazy(async () => {
  try {
    await LoadSkiaWeb({ locateFile: () => base + '/canvaskit.wasm' });
    return { default: (await import('./LiquidWaveCanvas')).LiquidWaveCanvas };
  } catch {
    return { default: StillWater };
  }
});

export function LiquidWaveCanvas(props: WaveProps) {
  return <Suspense fallback={<StillWater />}><Wave {...props} /></Suspense>;
}

export function MultiDrinkArc({ radius: r, mix }: { radius: number; mix: Mix }) {
  const path = 'M0 18 A82 82 0 0 1 0 182';
  const offsets = [0];
  for (const item of mix) offsets.push(offsets[offsets.length - 1] + item.ratio);
  return (
    <svg aria-hidden width={r} height={2 * r} viewBox="0 0 100 200" fill="none" strokeWidth={35}>
      <path d={path} stroke="#86B8D433" />
      {mix.map(({ type, ratio }, i) => {
        const start = offsets[i];
        if (!ratio) return null;
        return <path key={type} d={path} pathLength={1}
          stroke={DRINK_CATALOG[type].color}
          strokeDasharray={ratio + ' 1'} strokeDashoffset={-start}
          strokeLinecap={start === 0 ? 'round' : 'butt'}
          style={{ transition: 'stroke-dasharray 240ms ease, stroke-dashoffset 240ms ease' }} />;
      })}
    </svg>
  );
}

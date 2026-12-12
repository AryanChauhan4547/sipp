import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

interface LiquidHeroCanvasProps {
  progress: number;
  colors: [string, string, string];
  bubbleKey: number;
  celebrationKey: number;
}

export function LiquidHeroCanvas({ progress, colors, bubbleKey, celebrationKey }: LiquidHeroCanvasProps) {
  const [height, setHeight] = useState(0);
  const fill = useSharedValue(Math.max(0, Math.min(1, progress)));
  const celebrate = useSharedValue(0);
  useEffect(() => {
    fill.value = withSpring(Math.max(0, Math.min(1, progress)), { damping: 19, stiffness: 62, mass: 1.1 });
  }, [fill, progress]);
  useEffect(() => {
    if (celebrationKey > 0) {
      celebrate.value = 0;
      celebrate.value = withTiming(1, { duration: 1500 });
    }
  }, [celebrate, celebrationKey]);
  const liquidStyle = useAnimatedStyle(() => ({ height: height * fill.value, opacity: fill.value > 0.005 ? 1 : 0 }));
  const celebrationStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - celebrate.value), transform: [{ scale: 0.2 + celebrate.value * 1.2 }] }));
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
    <Animated.View style={[styles.liquid, { backgroundColor: colors[1] }, liquidStyle]}>
      <View style={[styles.wave, { backgroundColor: colors[0] }]} />
      <View style={[styles.waveSecondary, { backgroundColor: colors[2] }]} />
    </Animated.View>
    {bubbleKey > 0 ? Array.from({ length: 7 }, (_, index) => <Bubble key={`${bubbleKey}-${index}`} index={index} color={colors[0]} />) : null}
    {celebrationKey > 0 ? <Animated.View style={[styles.celebration, { borderColor: colors[0] }, celebrationStyle]} /> : null}
  </View>;
}

function Bubble({ index, color }: { index: number; color: string }) {
  const rise = useSharedValue(0);
  useEffect(() => {
    rise.value = withTiming(1, { duration: 1250 });
  }, [rise]);
  const style = useAnimatedStyle(() => ({ opacity: Math.sin(Math.PI * rise.value) * 0.65, transform: [{ translateY: -rise.value * 320 }, { translateX: Math.sin(index * 2.3) * 24 }] }));
  return <Animated.View style={[styles.bubble, { left: `${10 + (index * 13) % 80}%`, bottom: 60 + (index % 3) * 18, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  liquid: { position: 'absolute', bottom: -32, left: '-20%', width: '140%', borderTopLeftRadius: 260, borderTopRightRadius: 260 },
  wave: { position: 'absolute', top: -12, left: 0, right: 0, height: 42, opacity: 0.32, borderRadius: 50 },
  waveSecondary: { position: 'absolute', top: -20, left: '18%', right: '-8%', height: 35, opacity: 0.23, borderRadius: 50 },
  bubble: { position: 'absolute', width: 8, height: 8, borderRadius: 5 },
  celebration: { position: 'absolute', top: '24%', left: '34%', width: 120, height: 120, borderRadius: 60, borderWidth: 2 },
});

import { runInNewContext } from 'node:vm';
import { sceneHTML } from '../src/garden/scene';
import { weatherEffect } from '../src/garden/weather';

test('cold and wet forecast codes preserve precipitation type', () => {
  const map = (weather_code: number) =>
    weatherEffect(
      { weather_code, temperature_2m: 2, wind_speed_10m: 10, is_day: 1 },
      0,
      false,
    );
  expect([48, 56, 57, 66, 67, 77, 80, 81, 85, 86].map(map)).toEqual([
    'Frost',
    'Freezing drizzle',
    'Freezing drizzle',
    'Freezing rain',
    'Freezing rain',
    'Snow grains',
    'Showers',
    'Showers',
    'Snow showers',
    'Snow showers',
  ]);
});
test('every weather can draw one reduced-motion frame with valid gradient colours', () => {
  const gradient = () => ({
    addColorStop(_offset: number, color: string) {
      if (!color) throw new Error('Missing gradient colour');
    },
  });
  const context = new Proxy(
    { createLinearGradient: gradient, createRadialGradient: gradient },
    { get: (target, key) => Reflect.get(target, key) ?? (() => undefined) },
  );
  for (const weather of [
    'Blizzard',
    'Blowing snow',
    'Sleet',
    'Sandstorm',
    'Haze',
    'Sun halo',
    'Sea fog',
    'Heat shimmer',
    'Clear',
    'Clouds',
    'Drizzle',
    'Rain',
    'Heavy rain',
    'Thunderstorm',
    'Snow',
    'Hail',
    'Fog',
    'Wind',
    'Spring',
    'Summer',
    'Autumn',
    'Winter',
    'Dew',
    'Sunbeams',
    'Dust',
    'Mist',
    'Frost',
    'Freezing rain',
    'Freezing drizzle',
    'Snow grains',
    'Snow showers',
    'Showers',
  ]) {
    const html = sceneHTML({
      weather,
      month: 1,
      tree: 215,
      berryId: 71,
      target: 1,
      progress: 1,
      health: 0.7,
      dormant: false,
      thirsty: true,
      stage: 1,
      reviving: false,
      reduced: true,
      eventData: null,
      forecast: null,
    });
    const draw = jest.fn((frame: (ms: number) => void) => frame(100));
    runInNewContext(html.split('<script>')[1].split('</script>')[0], {
      document: {
        querySelector: () => ({ getContext: () => context }),
        addEventListener: () => undefined,
      },
      requestAnimationFrame: draw,
      Path2D: class {},
    });
    expect(draw).toHaveBeenCalledTimes(1);
  }
});

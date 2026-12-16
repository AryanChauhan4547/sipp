import { z } from 'zod';
const schema = z.object({
  temperature_2m: z.number(),
  wind_speed_10m: z.number(),
  weather_code: z.number(),
  is_day: z.union([z.literal(0), z.literal(1)]),
});
export type Conditions = z.infer<typeof schema>;
export function weatherEffect(
  {
    weather_code: code,
    wind_speed_10m: wind,
    temperature_2m: temp,
    is_day,
  }: Conditions,
  month: number,
  south: boolean,
) {
  if (code === 75 && wind >= 45) return 'Blowing snow';
  if ([56, 57].includes(code)) return 'Freezing drizzle';
  if ([66, 67].includes(code)) return 'Freezing rain';
  if (code === 77) return 'Snow grains';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code === 80 || code === 81) return 'Showers';
  if (code === 48) return 'Frost';
  if (code >= 95) return code === 96 || code === 99 ? 'Hail' : 'Thunderstorm';
  if ((code >= 71 && code <= 77) || code >= 85) return 'Snow';
  if ([65, 82].includes(code)) return 'Heavy rain';
  if (code >= 61) return 'Rain';
  if (code >= 51) return 'Drizzle';
  if (code >= 45) return 'Fog';
  if (wind >= 25) return 'Wind';
  if (code >= 2) return 'Clouds';
  if (!is_day) return 'Clear';
  if (temp >= 30) return 'Summer';
  if (temp <= 0) return 'Winter';
  const season = Math.floor(((month + 1 + (south ? 6 : 0)) % 12) / 3);
  return season === 1 ? 'Spring' : season === 3 ? 'Autumn' : 'Clear';
}
export async function conditions(
  lat: number,
  lon: number,
  signal: AbortSignal,
) {
  const response = await fetch(
    'https://api.open-meteo.com/v1/forecast?latitude=' +
      lat.toFixed(1) +
      '&longitude=' +
      lon.toFixed(1) +
      '&current=weather_code,temperature_2m,wind_speed_10m,is_day&timezone=auto',
    { signal },
  );
  if (!response.ok) throw Error('Weather unavailable');
  const data = schema.parse((await response.json()).current);
  return {
    forecast: data,
    weather:
      data.weather_code === 48
        ? 'Fog'
        : data.weather_code <= 1 && data.wind_speed_10m < 25
          ? 'Clear'
          : weatherEffect(data, new Date().getMonth(), lat < 0),
  };
}

// Decorative skies only. No network or location input.
export function gardenSky(date: Date, seed: number) {
  const season = Math.floor(((date.getMonth() + 1) % 12) / 3);
  const skies = [
    [
      'Snow',
      'Winter',
      'Fog',
      'Clouds',
      'Wind',
      'Clear',
      'Snow grains',
      'Snow showers',
      'Frost',
      'Freezing rain',
      'Blizzard',
      'Blowing snow',
      'Sleet',
      'Freezing drizzle',
    ],
    [
      'Spring',
      'Drizzle',
      'Rain',
      'Wind',
      'Clear',
      'Clouds',
      'Sun halo',
      'Sea fog',
      'Haze',
      'Dew',
      'Mist',
      'Sunbeams',
      'Showers',
      'Fog',
    ],
    [
      'Summer',
      'Clear',
      'Clouds',
      'Rain',
      'Thunderstorm',
      'Heavy rain',
      'Dust',
      'Heat shimmer',
      'Sandstorm',
      'Haze',
      'Sunbeams',
      'Hail',
      'Showers',
      'Wind',
    ],
    [
      'Sea fog',
      'Haze',
      'Sun halo',
      'Autumn',
      'Fog',
      'Wind',
      'Rain',
      'Clouds',
      'Clear',
      'Dew',
      'Mist',
      'Frost',
      'Showers',
      'Dust',
    ],
  ][season];
  const slot =
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) *
      6 +
    Math.floor(date.getHours() / 4);
  const sky =
    skies[(((slot * 5 + seed) % skies.length) + skies.length) % skies.length];
  return (sky === 'Summer' ||
    sky === 'Sunbeams' ||
    sky === 'Sun halo' ||
    sky === 'Heat shimmer') &&
    (date.getHours() < 7 || date.getHours() >= 19)
    ? 'Clear'
    : sky;
}

export function sceneWeather(
  observed: string | undefined,
  event: import('./events').GardenEvent,
  decorative: string,
) {
  if (observed) return observed;
  if (!event) return decorative;
  return event.stage === 'Afterglow' ? 'Clear' : event.effect;
}

export function observedLabel(data: Conditions) {
  const names: Record<number, string> = {
    0: 'Clear',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Drizzle',
    55: 'Dense drizzle',
    56: 'Freezing drizzle',
    57: 'Freezing drizzle',
    61: 'Light rain',
    63: 'Rain',
    65: 'Heavy rain',
    66: 'Freezing rain',
    67: 'Freezing rain',
    71: 'Light snow',
    73: 'Snow',
    75: 'Heavy snow',
    77: 'Snow grains',
    80: 'Showers',
    81: 'Showers',
    82: 'Heavy showers',
    85: 'Snow showers',
    86: 'Heavy snow',
    95: 'Thunderstorm',
    96: 'Hail',
    99: 'Hail',
  };
  return names[data.weather_code] ?? 'Local';
}

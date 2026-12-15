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
  if (code >= 95) return code === 96 || code === 99 ? 'Hail' : 'Thunderstorm';
  if ((code >= 71 && code <= 77) || code >= 85) return 'Snow';
  if ([65, 67, 82].includes(code)) return 'Heavy rain';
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
    weather: weatherEffect(data, new Date().getMonth(), lat < 0),
  };
}

// Decorative skies only. No network or location input.
export function gardenSky(date: Date, seed: number) {
  const season = Math.floor(((date.getMonth() + 1) % 12) / 3);
  const skies = [
    ['Snow', 'Winter', 'Fog', 'Clouds', 'Wind', 'Clear'],
    ['Spring', 'Drizzle', 'Rain', 'Wind', 'Clear', 'Clouds'],
    ['Summer', 'Clear', 'Clouds', 'Rain', 'Thunderstorm', 'Heavy rain'],
    ['Autumn', 'Fog', 'Wind', 'Rain', 'Clouds', 'Clear'],
  ][season];
  const slot =
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) *
      6 +
    Math.floor(date.getHours() / 4);
  const sky = skies[(((slot * 5 + seed) % 6) + 6) % 6];
  return sky === 'Summer' && (date.getHours() < 7 || date.getHours() >= 19)
    ? 'Clear'
    : sky;
}

export const vesselNames = {
  cup: 'Small Cup',
  glass: 'Glass',
  bottle: 'Bottle',
  shaker: 'Gym Shaker',
  desk: 'Desk Bottle',
  mug: 'Mug',
  tumbler: 'Tumbler',
  can: 'Soda Can',
  flask: 'Sports Flask',
} as const;
export type VesselIconKey = keyof typeof vesselNames;
export type Vessel = { label: string; ml: number; icon: VesselIconKey };
export const vesselKeys = Object.keys(vesselNames) as VesselIconKey[];
const capacities = {
  glass: 250,
  bottle: 500,
  shaker: 750,
  desk: 1000,
  cup: 150,
  mug: 350,
  tumbler: 600,
  can: 330,
};
export const defaultVessels: Vessel[] = (
  Object.keys(capacities) as (keyof typeof capacities)[]
).map((icon) => ({ label: vesselNames[icon], icon, ml: capacities[icon] }));

// Older installations persisted font characters instead of icon identifiers.
export function resolveVesselIcon(key: string): VesselIconKey {
  if (vesselKeys.includes(key as VesselIconKey)) return key as VesselIconKey;
  switch (key) {
    case '\u25AF':
      return 'bottle';
    case '\u25C7':
      return 'shaker';
    case '\u25A5':
      return 'desk';
    default:
      return 'glass';
  }
}

const drinkDefaults = {
  Water: 'glass',
  Milk: 'glass',
  Electrolytes: 'glass',
  Tea: 'cup',
  Coffee: 'cup',
  soft_drink: 'can',
} as const satisfies Record<
  import('./hydrationMath').DrinkType,
  keyof typeof capacities
>;

// A quick serving stays available even after its saved vessel was edited or removed.
export function drinkVessels(
  drink: keyof typeof drinkDefaults,
  saved: readonly Vessel[],
): Vessel[] {
  const icon = drinkDefaults[drink];
  const ml = capacities[icon];
  const label = vesselNames[icon];
  const preferred = saved.find(
    (v) => v.icon === icon && v.ml === ml && v.label === label,
  ) ?? { icon, ml, label };
  return [preferred, ...saved.filter((v) => v !== preferred)];
}

// Preserve the three familiar shortcuts, then offer the other saved sizes once.
export function waterVolumes(vessels: readonly Vessel[]) {
  return [
    ...new Set([
      150,
      250,
      500,
      ...vessels.map((v) => v.ml).sort((a, b) => a - b),
    ]),
  ];
}

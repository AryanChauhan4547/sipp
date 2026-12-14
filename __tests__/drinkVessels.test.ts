import { defaultVessels, drinkVessels } from '../src/store/vessels';

test.each([
  ['Water', 'Glass', 250],
  ['Milk', 'Glass', 250],
  ['Electrolytes', 'Glass', 250],
  ['Tea', 'Small Cup', 150],
  ['Coffee', 'Small Cup', 150],
  ['soft_drink', 'Soda Can', 330],
] as const)('%s opens with %s first', (drink, label, ml) => {
  const options = drinkVessels(drink, defaultVessels);
  expect(options[0]).toMatchObject({ label, ml });
  expect(options).toHaveLength(defaultVessels.length);
  expect(new Set(options)).toEqual(new Set(defaultVessels));
});

it('keeps personal vessels untouched when the default cup is missing or resized', () => {
  const mug = { label: 'Espresso', icon: 'mug', ml: 150 } as const;
  const cup = { label: 'Small Cup', icon: 'cup', ml: 180 } as const;
  const saved = Object.freeze([mug, cup]);
  expect(drinkVessels('Tea', saved)).toEqual([
    { label: 'Small Cup', icon: 'cup', ml: 150 },
    mug,
    cup,
  ]);
  expect(drinkVessels('Milk', [mug])[0]).toEqual({
    label: 'Glass',
    icon: 'glass',
    ml: 250,
  });
});

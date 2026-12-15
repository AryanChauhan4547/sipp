export const fruits = [
  'Apple',
  'Pear',
  'Cherries',
  'Orange',
  'Plum',
  'Peach',
  'Mango',
  'Lemon',
  'Pomegranate',
  'Fig',
  'Avocado',
  'Persimmon',
];
const extra = [
  'Guava|Lychee|Apricot|Nectarine|Quince|Jamun|Loquat|Pomelo|Sapodilla|Custard apple|Mandarin|Jujube',
  'Jackfruit|Rambutan|Longan|Mangosteen|Durian|Breadfruit|Starfruit|Amla|Bael|Wood apple|Kumquat|Tamarind',
  'Mulberry|Rose apple|Wax apple|Bignay|Soursop|Cherimoya|Feijoa|Grapefruit|Lime|Kinnow|Yuzu|Buddha’s hand',
  'Blood orange|Calamansi|Tangerine|Ugli fruit|Citron|Sudachi|Satsuma|Bergamot|Finger lime|Sweet lime|Tangelo|Kabosu',
  'Asian pear|Damson|Mirabelle|Medlar|Crabapple|Greengage|Pluot|Aprium|White sapote|Black sapote|Canistel|Mamey sapote',
  'Marang|Cempedak|Langsat|Santol|Kaffir lime|Indian jujube|Bilimbi|Ambarella|Surinam cherry|Jabuticaba|Lucuma|Malay apple',
]
  .join('|')
  .split('|');
export const newTrees = [
  {
    shape: 6,
    color: '#ffc432',
    names:
      'Alphonso|Kesar|Dasheri|Langra|Totapuri|Banganapalli|Himsagar|Chaunsa|Neelam|Mallika|Amrapali|Imam Pasand',
  },
  {
    shape: 0,
    color: '#e74747',
    names:
      'Gala|Fuji|Honeycrisp|Pink Lady|Red Delicious|Ambrosia|Jonathan|McIntosh|Braeburn|Empire|Cortland|Jazz',
  },
  {
    shape: 1,
    color: '#b2c844',
    names: 'Bartlett|Anjou|Conference|Comice|Forelle|Seckel',
  },
  {
    shape: 0,
    color: '#a4c840',
    names: 'Granny Smith|Golden Delicious|Mutsu|Antonovka|Bramley|Lodi',
  },
  {
    shape: 3,
    color: '#ff9821',
    names:
      'Valencia orange|Navel orange|Cara Cara|Clementine|Dekopon|Murcott|Chinotto|Daidai|Minneola|Tankan|Hassaku|Ponkan',
  },
  {
    shape: 2,
    color: '#bc2645',
    names:
      'Bing cherry|Rainier cherry|Morello cherry|Montmorency cherry|Lapins cherry|Sweetheart cherry',
  },
  {
    shape: 4,
    color: '#7e3b79',
    names:
      'Sloe|Victoria plum|Santa Rosa plum|Black Amber plum|Italian prune plum|Methley plum',
  },
  {
    shape: 3,
    color: '#f6bf4c',
    names: 'Abiu|Yellow mombin|Burmese grape|Kei apple|Mundu|Pequi',
  },
  {
    shape: 10,
    color: '#7b9e45',
    names:
      'Hass avocado|Fuerte avocado|Reed avocado|Bacon avocado|Zutano avocado|Pinkerton avocado',
  },
  {
    shape: 5,
    color: '#ff9656',
    names:
      'Saturn peach|Elberta peach|Redhaven peach|O’Henry peach|Fuyu persimmon|Hachiya persimmon',
  },
  {
    shape: 2,
    color: '#be3040',
    names:
      'Acerola|Cornelian cherry|Goumi|Bayberry|Nanking cherry|Beach cherry',
  },
].flatMap(({ shape, color, names }) =>
  names.split('|').map((name) => ({ name, shape, color })),
);
export const newBerries = [
  {
    shape: 0,
    color: '#f45560',
    names:
      'Albion strawberry|Chandler strawberry|Honeoye strawberry|Seascape strawberry|Wild strawberry|Musk strawberry',
  },
  {
    shape: 1,
    color: '#5465a7',
    names:
      'Lowbush blueberry|Duke blueberry|Bluecrop blueberry|Elliott blueberry|Rabbiteye blueberry|Saskatoon berry',
  },
  {
    shape: 2,
    color: '#d1355c',
    names:
      'Wineberry|Arctic bramble|Thimbleberry|Japanese raspberry|Mysore raspberry|Korean raspberry',
  },
  {
    shape: 4,
    color: '#483556',
    names:
      'Dewberry|Marionberry|Youngberry|Olallieberry|Kotata berry|Silvanberry',
  },
].flatMap(({ shape, color, names }) =>
  names.split('|').map((name) => ({ name, shape, color })),
);
export const monthly = fruits.concat(
  extra,
  newTrees.map((item) => item.name),
);
export const berries = [
  'Strawberry',
  'Blueberry',
  'Raspberry',
  'Gooseberry',
  'Blackberry',
  'Redcurrant',
  'Golden raspberry',
  'Blackcurrant',
  'White currant',
  'Pink currant',
  'Honeyberry',
  'Cloudberry',
  'Boysenberry',
  'Loganberry',
  'Tayberry',
  'Lingonberry',
  'Cranberry',
  'Bilberry',
  'Alpine strawberry',
  'Pineberry',
  'Black raspberry',
  'Salmonberry',
  'Huckleberry',
  'Jostaberry',
  ...newBerries.map((item) => item.name),
];

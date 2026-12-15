import { createHash } from 'node:crypto';
import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
} from 'node:fs';

const base = '/sipp/';
const html = readFileSync('dist/index.html', 'utf8').replace(
  '</head>',
  `
    <link rel="manifest" href="${base}manifest.webmanifest">
    <link rel="apple-touch-icon" href="${base}sipp-180.png">
    <meta name="theme-color" content="#172B35">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <script defer src="${base}install.js"></script>
  </head>`,
);
if (!html.includes('src="/sipp/_expo/'))
  throw Error('Missing Pages asset base');
writeFileSync('dist/index.html', html);
for (const route of ['garden', 'analytics', 'settings', 'widget-log']) {
  writeFileSync('dist/' + route + '.html', html);
}
for (const file of ['privacy.html', 'support.html', 'style.css', 'drop.jpg']) {
  copyFileSync('docs/' + file, 'dist/' + file);
}
const files = readdirSync('dist', { recursive: true })
  .filter((f) => f !== 'sw.js' && statSync('dist/' + f).isFile())
  .sort();
const worker = readFileSync('web/offline.js', 'utf8');
const hash = createHash('sha256').update(worker);
for (const file of files)
  hash.update(file).update(readFileSync('dist/' + file));
writeFileSync(
  'dist/sw.js',
  'const CACHE = "sipp-web-' +
    hash.digest('hex').slice(0, 16) +
    '";\nconst FILES = ' +
    JSON.stringify(files) +
    ';\n' +
    worker,
);

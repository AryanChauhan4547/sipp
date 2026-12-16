import { createHash } from 'node:crypto';
import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
} from 'node:fs';

const base = '/sipp/';
copyFileSync('dist/sipp-180.png', 'dist/apple-touch-icon.png');
const html = readFileSync('dist/index.html', 'utf8').replace(
  '<div id="root"></div>',
  '<div id="root"><img src="/sipp/apple-touch-icon.png" width="88" height="88" style="margin:auto;border-radius:22px" alt="Sipp"></div>',
).replace(
  '</head>',
  `
    <link rel="icon" type="image/png" sizes="192x192" href="${base}sipp-192.png">
    <link rel="manifest" href="${base}manifest.webmanifest">
    <link rel="apple-touch-icon" sizes="180x180" href="${base}apple-touch-icon.png">
    <meta name="apple-mobile-web-app-title" content="Sipp">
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

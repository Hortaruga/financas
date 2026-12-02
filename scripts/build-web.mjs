// Copia os arquivos do app web para www/, que é o que vai dentro do app Android/iOS.
// O site (GitHub Pages) continua usando os arquivos da raiz, sem build.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const ARQUIVOS = ['index.html', 'voz.js', 'firebase-config.js', 'manifest.webmanifest', 'sw.js', 'privacidade.html', 'icons'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of ARQUIVOS) cpSync(f, 'www/' + f, { recursive: true });
// Firebase local dentro do app (não depende de baixar do CDN a cada abertura).
import { readFileSync, writeFileSync } from 'node:fs';
const FB = 'node_modules/firebase/';
const VER = JSON.parse(readFileSync(FB + 'package.json', 'utf8')).version;
mkdirSync('www/vendor/firebase', { recursive: true });
for (const m of ['app', 'auth', 'firestore', 'messaging']) {
  const f = `firebase-${m}.js`;
  const src = readFileSync(FB + f, 'utf8').replaceAll(`https://www.gstatic.com/firebasejs/${VER}/`, './');
  writeFileSync('www/vendor/firebase/' + f, src);
}
console.log('www/ pronto:', ARQUIVOS.join(', '), '+ firebase', VER);

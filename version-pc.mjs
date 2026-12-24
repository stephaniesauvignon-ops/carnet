// Assemble l'application en un seul fichier, à ouvrir d'un double-clic : node version-pc.mjs <sortie.html> [noms des moyens de paiement, en JSON]
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const l = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const module = f => { const s = l(f), noms = [...s.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(m => m[1]); return `(() => {\n${s.replace(/^import .*$/gm, '').replace(/^export /gm, '')}\nreturn { ${noms.join(', ')} };\n})()`; };
const js = `\nconst N = ${module('noyau.js')};\nconst { nouvelId } = N;\nconst { lireXLSX, lireZip } = ${module('xlsx.js')};\nconst { demo, demoPrevus } = ${module('demo.js')};\n${l('app.js').replace(/^import .*$/gm, '')}\n`;
if (js.includes('</script')) throw Error('balise script dans le code');
const hash = createHash('sha256').update(js).digest('base64');
const html = l('index.html').replace("script-src 'self'", `script-src 'sha256-${hash}'`).replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '').replace(/href="icone-192.png"/, () => `href="data:image/png;base64,${fs.readFileSync(new URL('icone-192.png', import.meta.url)).toString('base64')}"`)
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${l('style.css')}</style>`).replace('<script type="module" src="app.js"></script>', () => `<script type="module">${js}</script>`);
const noms = process.argv[3] ? JSON.stringify(JSON.parse(process.argv[3])).replace(/&/g, '&amp;').replace(/"/g, '&quot;') : '';
fs.writeFileSync(process.argv[2], noms ? html.replace('<html lang="fr"', () => `<html lang="fr" data-noms="${noms}"`) : html);

// Petit lecteur .xlsx en lecture seule, sans bibliothèque externe.
async function gonfler(u) { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
/** Contenu d'un seul fichier d'une archive .zip, choisi par son nom ; null s'il n'y est pas. */
export async function lireZip(buf, choix) {
  const u = new Uint8Array(buf), v = new DataView(buf), T = new TextDecoder(); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('Cette archive .zip est illisible ou incomplète.');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) {
    const n = v.getUint16(p + 28, true), nom = T.decode(u.subarray(p + 46, p + 46 + n)), m = v.getUint16(p + 10, true), t = v.getUint32(p + 20, true), o = v.getUint32(p + 42, true);
    if (choix.test(nom)) { const d = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), z = u.slice(d, d + t); return m ? await gonfler(z) : z; }
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return null;
}
export async function lireXLSX(buf) {
  const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.length), T = new TextDecoder(), F = new Map();
  let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error("Ce fichier n'est pas un classeur .xlsx");
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) {
    const n = v.getUint16(p + 28, true); F.set(T.decode(u.subarray(p + 46, p + 46 + n)), [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint32(p + 42, true)]);
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const xml = async n => {
    const f = F.get(n); if (!f) return null;
    const d = f[2] + 30 + v.getUint16(f[2] + 26, true) + v.getUint16(f[2] + 28, true), z = u.subarray(d, d + f[1]);
    return new DOMParser().parseFromString(T.decode(f[0] ? await gonfler(z) : z), 'application/xml');
  };
  const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)], texte = n => tags(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const ss = await xml('xl/sharedStrings.xml'), S = ss ? tags(ss, 'si').map(texte) : [];
  const rel = Object.fromEntries(tags(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const out = [];
  for (const s of tags(await xml('xl/workbook.xml'), 'sheet')) {
    const c = rel[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')];
    const d = await xml(c.startsWith('/') ? c.slice(1) : 'xl/' + c); if (!d) continue;
    const L = [];
    for (const r of tags(d, 'row')) {
      const l = []; let j = 0;
      for (const k of r.children) {
        const a = k.getAttribute('r'); if (a) { j = 0; for (const x of a.match(/^[A-Z]+/)[0]) j = j * 26 + x.charCodeAt(0) - 64; j--; }
        const t = k.getAttribute('t'), w = tags(k, 'v')[0]?.textContent;
        l[j++] = t === 'inlineStr' ? texte(k) : w == null ? null : t === 's' ? S[+w] : t === 'str' || t === 'd' ? w : t === 'e' ? null : t === 'b' ? w === '1' : Number(w);
      }
      L.push(Array.from(l, x => x ?? null));
    }
    out.push({ nom: s.getAttribute('name'), lignes: L });
  }
  return out;
}

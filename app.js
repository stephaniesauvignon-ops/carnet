import * as N from './noyau.js';
import { lireXLSX, lireZip } from './xlsx.js';
import { demo, demoPrevus } from './demo.js';

// ---------- Outils ----------
const $ = s => document.querySelector(s), vue = $('#vue'), feuille = $('#feuille');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eur = (c, dec = true) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 }).format((Math.round(c) || 0) / 100);
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const maintenant = () => new Date().toISOString();
const jourFr = (d, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', o);
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const ICONES = {
  panier: 'M4 9h16l-2 11H6zM8 9l3-6M16 9l-3-6', couverts: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 9h4', sante: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', cartable: 'M5 9a7 7 0 0 1 14 0v12H5zM9 21v-6h6v6M9 9h6',
  train: 'M6 4h12v12H6zM6 10h12M9 13h0M15 13h0M8 16l-3 5M16 16l3 5', maison: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6', facture: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', cintre: 'M12 8V7a2 2 0 1 0-2-2M12 8l9 8H3z',
  ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10', livre: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', sport: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', ecran: 'M3 5h18v11H3zM9 20h6',
  colis: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', cadeau: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C8 7 7 3 9 3s3 4 3 4 1-4 3-4 1 4-3 4', patte: 'M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5zM5 10v1M9 6v1M15 6v1M19 10v1', coeur: 'M12 20C5 15 3 11 4 8c1-4 6-4 8 0 2-4 7-4 8 0 1 3-1 7-8 12z',
  balance: 'M12 3v18M7 21h10M4 7h16M4 7l-2 7h5zM20 7l-3 7h5z', ciseaux: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8 8l12 11M8 16L20 5', carte: 'M3 6h18v12H3zM3 10h18M7 15h3', rond: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v5M12 16h0', echange: 'M4 8h15l-4-4M20 16H5l4 4', entree: 'M12 3v13M6 11l6 6 6-6M4 21h16', billet: 'M3 7h18v10H3zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  accueil: 'M4 11l8-7 8 7v9H4z', plus: 'M12 4v16M4 12h16', liste: 'M4 6h16M4 12h16M4 18h10', coche: 'M4 12l5 6L20 6', graphe: 'M5 20V11M12 20V4M19 20v-6', agenda: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17h6', roue: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' };
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[n] || ICONES.rond}"/></svg>`;

// Version d'essai : tout reste en mémoire et disparaît à la fermeture.
const ESSAI = document.documentElement.hasAttribute('data-essai');

// ---------- Stockage local (IndexedDB) ----------
let base;
const ouvrir = () => new Promise((ok, non) => { const r = indexedDB.open('mes-depenses', 1); r.onupgradeneeded = () => { r.result.createObjectStore('ops', { keyPath: 'id' }); r.result.createObjectStore('divers'); }; r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const tx = (mode, f) => ESSAI ? Promise.resolve() : new Promise((ok, non) => { const t = base.transaction(['ops', 'divers'], mode), r = f(t.objectStore('ops'), t.objectStore('divers')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); });
let ops = [], C = {};
const CONF = () => ({ cats: structuredClone(N.CATEGORIES), v: 5, membres: N.MEMBRES.map(m => m.id), contextes: [...N.CONTEXTES], regles: {}, lots: [], prevus: [], ecartes: [], groupes: [], benefs: [], voyages: {}, dernier: { compte: 'perso', moyen: 'cb' }, libelles: { ...Object.fromEntries([...N.COMPTES, ...N.MOYENS, ...N.MEMBRES].map(c => [c.id, c.nom])), ...JSON.parse(document.documentElement.dataset.noms || '{}') }, sauvegarde: null, modifs: 0 });
/** Écrit d'abord sur le disque, puis en mémoire : l'écran ne montre jamais ce qui n'est pas enregistré. */
/** Un remboursement relié garde le type d'achat, les personnes et le voyage de sa dépense, même modifiée plus tard. */
function suivent(mod) {
  const M = new Map(mod.map(o => [o.id, o])), av = new Map(ops.map(o => [o.id, o])), r = new Map(), sig = o => [o.cat, o.sous || '', [...(o.pour || [])].sort(), o.voyage || ''].join('|');
  for (const o of mod) if (o.nature === 'depense' && av.has(o.id) && liensDe(o.id).length && sig(av.get(o.id)) !== sig(o)) for (const x of liensDe(o.id)) if (!M.has(x.id) && !r.has(x.id)) r.set(x.id, N.lier(x, x.lies.map(i => M.get(i) || av.get(i)).filter(d => d && !d.supprime), maintenant()));
  return [...r.values()];
}
async function ecrire(mod = [], sup = [], conf = C) {
  mod = [...mod, ...suivent(mod)];
  conf.modifs += mod.filter(o => !o.demo).length + sup.length;
  try { await tx('readwrite', (o, d) => { mod.forEach(x => o.put(x)); sup.forEach(i => o.delete(i)); d.put(conf, 'conf'); }); }
  catch (e) { toast("Enregistrement impossible : l'espace du téléphone est peut-être plein."); throw e; }
  const m = new Map(ops.map(o => [o.id, o])); mod.forEach(o => m.set(o.id, o)); sup.forEach(i => m.delete(i)); ops = [...m.values()];
}
const nomsPour = l => !l.length ? '' : l.length === C.membres.length && l.length > 1 ? 'Tous' : N.enCouple(l) ? nomC('couple') : C.membres.filter(p => l.includes(p)).concat(l.filter(p => !C.membres.includes(p))).map(nomC).join(' + ');
const dico = () => { const d = { famille: C.membres, enfants: C.membres.filter(m => m.startsWith('enfant')) }; for (const m of C.membres) d[N.sansAccent(nomC(m))] = [m]; if (C.libelles.aliasMoi) d[N.sansAccent(C.libelles.aliasMoi)] = ['moi']; return d; };
/** Met les réglages d'une version précédente au format actuel. */
function migrerConf(c) {
  const n = { ...CONF(), ...c }; if (c?.v >= 5 || !c) return n;
  const vieux = c.cats || []; n.v = 5; n.libelles = { ...CONF().libelles, ...c.libelles }; n.regles = N.reglesAJour(n.regles);
  n.cats = [...structuredClone(N.CATEGORIES).map(d => { const v = vieux.find(x => x.id === d.id); return v && v.nom !== v.id ? { ...d, nom: v.nom } : d; }), ...vieux.filter(x => !N.CATEGORIES.some(d => d.id === x.id)).map(x => x.id === 'Beauté / vêtements' ? { ...x, cachee: true } : x)];
  n.regles = Object.fromEntries(Object.entries(n.regles).filter(([, r]) => r.cat !== 'Beauté / vêtements')); n.contextes = [...new Set([...N.CONTEXTES, ...(c.contextes || []).filter(x => !['Enfants', 'Ménage', 'Sortie'].includes(x))])]; delete n.personnes; delete n.noms; delete n.dernierCompte;
  return n;
}
/** Versements reçus sur le compte joint dont on ne sait pas encore de qui ils viennent (données d'avant la version 5). */
function signalerCredits(l) {
  l = l.map(o => o.nature === 'contribution' && o.empreintes?.length && N.estRecharge(o) ? { ...o, nature: 'transfert' } : o);
  const vers = l.filter(o => !o.supprime && o.nature === 'contribution'), pris = new Set();
  return l.map(o => { if (o.supprime || o.compte !== 'joint' || !(o.nature === 'transfert' || o.nature === 'revenu') || o.montant <= 0) return o; const x = vers.find(v => !pris.has(v) && v.montant === -o.montant && N.ecartJours(v.date, o.date) <= 5); if (x) { pris.add(x); return o; } return { ...o, aVerifier: true, motif: 'credit' }; });
}
const sansErreurFrais = l => { const m = new Map(N.corrigerFrais(l, maintenant()).map(o => [o.id, o])); return m.size ? l.map(o => m.get(o.id) || o) : l; };
const actives = () => ops.filter(o => !o.supprime);
const cat = id => C.cats.find(c => c.id === id), nomCat = id => cat(id)?.nom || id;
const nomC = id => C.libelles[id] || (id === 'couple' ? 'Couple' : id), comptes = () => N.COMPTES.map(c => [c.id, nomC(c.id)]), moyens = () => N.MOYENS.map(c => [c.id, nomC(c.id)]);

// ---------- État ----------
const vierge = () => ({ m: '', date: '', ...C.dernier, marchand: '', nature: 'depense', freq: '', fin: '', pour: C.dernier.compte === 'joint' ? [...C.membres] : [] });
/** À augmenter à chaque mise à jour, comme dans sw.js. */
const VERSION = '62, du 31 décembre 2026';
const E = { onglet: 'accueil', s: null, q: '', filtre: null, max: 100, an: null, mois: null, annees: null, cpt: '', memes: true, vue: 'tout', pers: 'enfant1', file: 'classer', par: 'marchand', pq: [], payeurs: ['perso'], sens: 'dep', fiche: null, yAna: 0, pourCat: null, axe: 'cat', imp: null, tri: {}, detail: null, voyNeufs: [], voySaisie: null };
let annulation = null, minuterie;
/** Le message vit dans la fenêtre ouverte : ailleurs, il serait caché derrière elle et ses boutons ne répondraient pas. */
const poserToast = () => (feuille.open ? feuille : document.body).append($('#toast'));
function toast(t, boutons = []) { clearTimeout(minuterie); poserToast(); $('#toast').innerHTML = `<span>${h(t)}</span><span>${boutons.map(([a, l, id]) => `<button data-a="${a}" data-id="${h(id)}">${l}</button>`).join('')}</span>`; $('#toast').className = 'on'; minuterie = setTimeout(() => $('#toast').className = '', boutons.length ? 9000 : 4500); }
let modifiee = false; // une saisie en cours ne se ferme que par un bouton
const ouvrirFeuille = html => { modifiee = false; document.body.append($('#toast')); feuille.innerHTML = html; if (!feuille.open) feuille.showModal(); poserToast(); feuille.scrollTop = 0; };
const titre = t => `<header><h2>${h(t)}</h2><button class="puce" data-a="fermer">Fermer</button></header>`;
const options = (l, v, vide) => (vide != null ? `<option value="">${vide}</option>` : '') + l.map(x => { const [i, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${h(i)}"${i === v ? ' selected' : ''}>${h(n)}</option>`; }).join('') + (v && !l.some(x => (Array.isArray(x) ? x[0] : x) === v) ? `<option selected value="${h(v)}">${h(v)}</option>` : '');
const tuiles = (a, prop, id = '', mis) => `<div class="cats">${C.cats.filter(c => !c.cachee).map(c => `<button data-a="${a}" data-cat="${h(c.id)}" data-id="${h(id)}"${c.id === prop ? ' class="prop"' : ''}${mis === undefined ? '' : ` aria-pressed="${c.id === mis}"`}>${ico(c.ico)}<span>${h(c.nom)}</span></button>`).join('')}</div>`;
const choixPour = (a, l, extra = '') => `<div class="pour" role="group" aria-label="Pour qui">${[...C.membres.map(m => [m, nomC(m), l.includes(m)]), ['couple', nomC('couple'), N.enCouple(l)], ['tous', 'Tous', C.membres.every(m => l.includes(m))]].map(([i, n, x]) => `<button type="button" data-a="${a}" data-v="${h(i)}" ${extra} aria-pressed="${x}">${h(n)}</button>`).join('')}</div>`;
const basculer = (l, v) => v === 'couple' ? (N.enCouple(l) ? [] : ['moi', 'conjoint']) : v === 'tous' ? (C.membres.every(m => l.includes(m)) ? [] : [...C.membres]) : C.membres.filter(m => l.includes(m) !== (m === v));
const icoOp = o => ico({ revenu: 'entree', transfert: 'echange', contribution: 'echange', retrait: 'billet' }[o.nature] || cat(o.cat)?.ico || (o.nature === 'remboursement' ? 'entree' : 'rond'));
const ligneOp = o => `<button class="op${['depense', 'remboursement'].includes(o.nature) ? '' : ' neutre'}" data-a="op" data-id="${h(o.id)}">${icoOp(o)}<span><strong>${h(N.nomLisible(o.marchand) || nomCat(o.cat) || N.NATURES[o.nature])}</strong><small>${h([['depense', 'remboursement'].includes(o.nature) ? nomCat(o.cat) || 'À classer' : N.NATURES[o.nature], N.motifVirement(o), o.sous, nomsPour(o.pour), o.compte === 'partenaire' ? 'payé par ' + nomC('conjoint') : '', o.voyage, o.nature === 'depense' && liensDe(o.id).length ? 'remboursée ' + eur(liensDe(o.id).reduce((s, x) => s + x.montant, 0)) : ''].filter(Boolean).join(' · '))}${o.aVerifier ? ' · à vérifier' : ''}</small></span><span class="m">${o.montant > 0 ? '+' : ''}${eur(o.montant)}</span></button>`;

// ---------- Écrans ----------
const nbVerif = () => groupes().length;
function rendre(garder) {
  N.definirGroupes(C.groupes);
  const y = garder ? vue.scrollTop : 0;
  $('#nav').innerHTML = [['accueil', 'accueil', 'Accueil'], ['ajouter', 'plus', 'Ajouter'], ['operations', 'liste', 'Opérations'], ['avenir', 'agenda', 'À venir'], ['analyse', 'graphe', 'Analyse'], ['reglages', 'roue', '']]
    .map(([i, c, l]) => { const n = i === 'accueil' ? nbVerif() : i === 'avenir' && signaux(); return `<button data-a="onglet" data-id="${i}"${E.onglet === i || (i === 'accueil' && E.onglet === 'verifier') ? ' aria-current="page"' : ''}${l ? '' : ' class="roue" aria-label="Réglages"'}>${ico(c)}${l}${n ? `<b>${n > 99 ? '99+' : n}</b>` : ''}</button>`; }).join('');
  const R = ['ajouter', 'analyse'].includes(E.onglet) && !(C.rappel?.apres > aujourdhui()) && aCharger();
  vue.innerHTML = (R ? `<div class="avis">Relevés ${deMois(R.mois)} à charger. <button data-a="releves">Voir</button></div>` : '') + (ops.some(o => o.demo) ? `<div class="avis">${ESSAI ? 'Version d\'essai, rien n\'est conservé. ' : ''}Données fictives. <button data-a="sansdemo">Les effacer</button></div>` : '') + { accueil: vAccueil, ajouter: vAjouter, operations: vOperations, verifier: vVerifier, avenir: vAvenir, analyse: vAnalyse, reglages: vReglages }[E.onglet]();
  vue.scrollTop = y;
}
const lireSaisie = () => E.s.m ? N.lireMontant(E.s.m.replace(/,$/, '')) : 0;
/** Suggestions pendant la frappe. */
let connus = [];
/** Commerçants de la base, les noms rapprochés réunis. Amazon, écarté des règles, est ajouté ici. */
function connusMaj() {
  const g = new Map(), plus = m => { const nom = N.groupeDe(m.k)?.nom, c = nom || m.k, x = g.get(c); if (!x) g.set(c, { ...m, nom: nom || m.nom }); else { x.n += m.n; x.cats = [...new Set([...x.cats, ...m.cats])]; if (!x.pour.length) x.pour = m.pour; if (m.dernier > x.dernier) x.dernier = m.dernier; } };
  N.marchands(actives()).sort((a, b) => b.n - a.n).forEach(plus);
  const am = actives().filter(o => o.nature === 'depense' && nomVerif(o) === 'Amazon'); if (am.length && !g.has('Amazon')) plus({ k: 'amazon', nom: 'Amazon', n: am.length, dernier: am.reduce((d, o) => o.date > d ? o.date : d, ''), cats: [], pour: [] });
  connus = [...g.values()];
}
/** Propositions sous un champ : elles n'apparaissent qu'à partir de la première lettre. */
const proposer = (q, a) => { const l = q.trim() ? N.completerNom(connus, q).slice(0, 6) : []; return l.map(m => `<button type="button" class="march" data-a="${a}" data-id="${h(m.k)}"><b>${h(m.nom)}</b><small>${h([m.cats.slice(0, 2).map(nomCat).join(' ou '), nomsPour(m.pour), `${m.n} fois`].filter(Boolean).join(' · '))}</small></button>`).join('') || (q.trim() ? '<p class="doux">Nouveau commerçant : je le retiendrai.</p>' : ''); };
const listeMarchands = q => { const l = N.completerNom(connus, q).slice(0, q.trim() ? 8 : 6); return l.length ? `<p class="doux">${q.trim() ? 'Touche le bon :' : 'Tes habitués :'}</p>${l.map(m => `<button type="button" class="march" data-a="marchand" data-id="${h(m.k)}"><b>${h(m.nom)}</b><small>${h([m.cats.slice(0, 2).map(nomCat).join(' ou '), nomsPour(m.pour), `${m.n} fois`].filter(Boolean).join(' · '))}</small></button>`).join('')}` : q.trim() ? '<p class="doux">Nouveau commerçant : je le retiendrai.</p>' : ''; };
/** Choisit un commerçant : ses types d'achat et ses personnes habituels sont proposés. */
function poser(nom, vu) {
  const s = E.s, k = N.cleMarchand(nom), m = vu || nom && N.marchands(actives()).find(x => x.k === k), su = nom && N.suggerer(nom, C.regles), mien = s.pour.length && s.pour !== s.auto && !(s.compte === 'joint' && s.pour.length === C.membres.length);
  s.marchand = nom; s.cats = [...new Set([...(su ? [su.cat] : []), ...(m ? m.cats : [])])].filter(c => c && cat(c) && !cat(c).cachee).slice(0, 3);
  if (!mien) { const p = su?.pour?.length ? su.pour : m?.pour || []; s.auto = s.pour = p.length ? [...p] : s.compte === 'joint' ? [...C.membres] : []; }
}
const jourPlus = (j, n) => { const d = new Date(j + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** Premier et dernier jour de la période qui contient j. La semaine va du lundi au dimanche. */
function bornes(per, j) {
  if (per === 'semaine') { const a = jourPlus(j, -((new Date(j + 'T12:00:00Z').getUTCDay() + 6) % 7)); return [a, jourPlus(a, 6)]; }
  if (per === 'mois') { const a = j.slice(0, 8) + '01'; return [a, jourPlus(jourPlus(a, 31).slice(0, 8) + '01', -1)]; }
  return [j, j];
}
/** Dépenses d'une période, la plus récente d'abord, et leur total. */
function duree(per, j) {
  const V = { vue: 'tout', J: N.moisJoint(ops) }, [a, b] = bornes(per, j), l = actives().filter(o => o.date >= a && o.date <= b && N.effet(o, V)).sort((x, y) => x.date !== y.date ? (x.date < y.date ? 1 : -1) : x.cree < y.cree ? 1 : -1);
  return { l, a, b, V, total: l.reduce((s, o) => s + N.effet(o, V), 0) };
}
const PERIODES = { jour: "Aujourd'hui", semaine: 'Cette semaine', mois: 'Ce mois' };
function feuilleJour(j, per = E.per, y = 0) {
  E.jour = j; E.per = per; const { l, a, b, V, total } = duree(per, j), auj = aujourdhui(), c = { day: 'numeric', month: 'short' };
  const nom = per === 'jour' ? jourFr(j, { weekday: 'long', day: 'numeric', month: 'long' }) : per === 'semaine' ? `${jourFr(a, c)} – ${jourFr(b, c)}` : `${MOIS[+j.slice(5, 7) - 1]} ${j.slice(0, 4)}`;
  const jours = [...new Set(l.map(o => o.date))];
  ouvrirFeuille(`${titre('Mes dépenses')}<div class="puces">${Object.entries(PERIODES).map(([i, n]) => `<button data-a="jour" data-id="${auj}" data-per="${i}" aria-pressed="${i === per && a <= auj && b >= auj}">${n}</button>`).join('')}</div>
  <div class="periode"><button data-a="jour" data-id="${jourPlus(a, -1)}" data-per="${per}" aria-label="Période précédente">‹</button><b>${nom}</b><button data-a="jour" data-id="${jourPlus(b, 1)}" data-per="${per}" aria-label="Période suivante"${b >= auj ? ' disabled' : ''}>›</button></div>
  <div class="gros">${eur(total)}</div>${jours.map(d => { const x = l.filter(o => o.date === d); return (per === 'jour' ? '' : `<h3 class="jour">${jourFr(d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${eur(x.reduce((s, o) => s + N.effet(o, V), 0))}</h3>`) + x.map(ligneOp).join(''); }).join('') || '<p class="vide">Aucune dépense notée sur cette période.</p>'}`);
  feuille.scrollTop = y;
}
/** Ce qui dépend du commerçant : redessiné pendant la frappe sans fermer le clavier. */
function suiteAjout() {
  const s = E.s, su = s.marchand && N.suggerer(s.marchand, C.regles), autre = s.nature !== 'depense' && s.nature !== 'remboursement';
  return `${autre ? '' : `<p class="question">Pour qui ?</p>${choixPour('pour', s.pour.length ? s.pour : su?.pour || [])}${s.cats?.length ? `<p class="question">Comme d'habitude</p><div class="puces">${s.cats.map(c => `<button class="hab" data-a="ajout" data-cat="${h(c)}">${h(nomCat(c))}</button>`).join('')}</div>` : ''}<p class="question">${s.cats?.length ? 'Ou un autre type' : "Quel type d'achat ?"}</p>`}${autre ? `<div class="pile"><button class="plein" data-a="ajout" data-cat="">Enregistrer</button></div>` : tuiles('ajout', s.cats?.[0])}`;
}
// ---------- Accueil : soldes ----------
const SUIVIS = ['perso', 'joint', 'prepayee'], entier = c => eur(c, false), signe = c => (c > 0 ? '+' : '') + eur(c);
const soldeDe = k => N.mouvements(ops, k, C.soldes?.[k]);
/** Fin du mois en cours ; dans les cinq derniers jours, on regarde déjà le mois suivant. */
const horizon = () => { const j = aujourdhui(), f = bornes('mois', j)[1]; return jourPlus(j, 5) > f ? bornes('mois', jourPlus(f, 1))[1] : f; };
const prevoir = (k, x) => { const fin = horizon(), L = N.attendus(prevus(), ops, k, C.soldes[k], aujourdhui(), fin); return { fin, L, total: x.solde + L.reduce((s, e) => s + e.m, 0) }; };
const finMois = f => MOIS[+f.slice(5, 7) - 1].toLowerCase();
function vAccueil() {
  const x = soldeDe('perso'), s = C.soldes?.perso, f = x && prevoir('perso', x), v = nbVerif(), R = aCharger(), ret = prevus().length ? enRetard(suivi()).length : 0, vieille = ops.some(o => !o.demo) && C.modifs > 0 && !(C.sauvegarde?.slice(0, 10) > jourPlus(aujourdhui(), -30));
  const gros = f && [...f.L].sort((a, b) => Math.abs(b.m) - Math.abs(a.m)), vus = gros?.filter((e, i) => e.m > 0 || i < 4) || [], reste = gros?.filter(e => !vus.includes(e)) || [], ligne = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const faire = [v && ['Des opérations sont à vérifier.', 'onglet', 'verifier', 'Vérifier'], R && [`Relevés ${deMois(R.mois)} à charger.`, 'releves', '', 'Voir'], ret && [`${ret} échéance${ret > 1 ? 's' : ''} à confirmer.`, 'onglet', 'avenir', 'Voir'], vieille && [C.sauvegarde ? `Dernière sauvegarde le ${jourAn(C.sauvegarde.slice(0, 10))}.` : 'Aucune sauvegarde pour le moment.', 'sauver', '', 'Sauvegarder']].filter(Boolean);
  return `<div class="tete"><div class="periode seul"><b>${x ? 'Mon solde' : 'Mes soldes'}</b></div>${x ? `<button class="gros solde" data-a="mvts" data-id="perso">${eur(x.solde)}</button><p style="text-align:center;margin:4px auto"><small>${h(nomC('perso'))}, avec tout ce que tu as noté<br>Banque : ${eur(s.montant)} le ${jourCourt(s.date)}</small></p>` : '<p style="text-align:center">Indique une fois le solde de tes comptes. Il suivra ensuite tout ce que tu ajoutes.</p>'}</div>
  <div class="corps"><div class="pile"><button class="${x ? 'plein' : 'bord'}" data-a="onglet" data-id="ajouter">Ajouter une dépense</button>${x ? '' : '<button class="plein" data-a="soldes">Indiquer mes soldes</button>'}</div>
  ${f ? `<div class="carte"><h2>Fin ${finMois(f.fin)}, environ ${entier(f.total)}</h2><table>${ligne("Solde aujourd'hui", eur(x.solde))}${vus.sort((a, b) => a.date < b.date ? -1 : 1).map(e => ligne(`${h(e.p.nom)}, le ${jourCourt(e.date)}`, signe(e.m))).join('')}${reste.length ? ligne('Autres dépenses prévues', signe(reste.reduce((a, e) => a + e.m, 0))) : ''}</table><p class="doux">Seul ce qui est dans « À venir » est compté, pas tes achats du quotidien.${prevus().some(N.entrePrevu) ? '' : ' <button class="lien" data-a="revenu" data-id="">Ajouter mon salaire</button>'}</p></div>` : ''}
  ${C.soldes && Object.keys(C.soldes).length ? `<h2>Mes autres comptes</h2>${SUIVIS.filter(k => k !== 'perso' || !x).map(k => { const y = soldeDe(k), p = y && prevoir(k, y); return `<button class="op deux" data-a="${y ? 'mvts' : 'soldes'}" data-id="${k}"><span><strong>${h(nomC(k))}</strong><small>${y ? (p.L.length ? `fin ${finMois(p.fin)} : environ ${entier(p.total)}` : `banque : ${eur(C.soldes[k].montant)} le ${jourCourt(C.soldes[k].date)}`) : 'solde pas encore indiqué'}</small></span><span class="m">${y ? eur(y.solde) : 'Indiquer'}</span></button>`; }).join('')}
  <div class="pile"><button class="bord" data-a="soldes">Indiquer le solde de ma banque</button><button class="bord" data-a="recharge">J'ai rechargé ma ${h(nomC('prepayee'))}</button></div>` : ''}
  <h2>À faire</h2>${faire.map(([a, b, c, d]) => `<p>${a} <button class="lien" data-a="${b}" data-id="${c}">${d}</button></p>`).join('') || '<p class="doux">Rien, tout est à jour.</p>'}
  ${ops.length ? '' : '<div class="pile"><button class="bord" data-a="fichier">Importer mon historique</button><button class="bord" data-a="demo">Essayer avec des données fictives</button></div>'}</div>`;
}
function feuilleSoldes() {
  ouvrirFeuille(`${titre('Solde de mes comptes')}<form id="fsoldes"><p class="doux">Regarde le <b>solde disponible</b> sur l'application de ta banque. Avant, ajoute ici tes achats déjà faits aujourd'hui. Laisse vide un compte que tu ne veux pas changer.</p>${SUIVIS.map(k => { const y = soldeDe(k); return `<label>${h(nomC(k))} (€)<input name="${k}" inputmode="decimal" autocomplete="off" placeholder="${y ? `ici : ${eur(y.solde)}` : 'Ex. 1240,50'}"></label>`; }).join('')}<label class="choix-l"><input type="checkbox" name="moins"><span>${h(nomC('perso'))} est à découvert (solde négatif)</span></label><div class="pile"><button class="plein">Enregistrer</button></div></form>`);
}
function feuilleMvts(k) {
  const s = C.soldes?.[k], x = soldeDe(k); if (!x) return feuilleSoldes();
  ouvrirFeuille(`${titre(h(nomC(k)))}<div class="gros">${eur(x.solde)}</div><p class="doux">Tout ce qui a changé depuis le ${jourAn(s.date)}, le plus récent en haut.</p>${[...x.liste].reverse().map(({ o, d, m, apres }) => `<button class="op deux" data-a="op" data-id="${h(o.id)}"><span><strong>${h(o.marchand || N.NATURES[o.nature])}</strong><small>${jourCourt(d)} · reste ${eur(apres)}</small></span><span class="m">${signe(m)}</span></button>`).join('') || '<p>Aucun mouvement depuis.</p>'}<div class="op deux"><span><strong>Solde de ta banque</strong><small>${jourAn(s.date)}${s.ecart ? ` · écart corrigé : ${signe(s.ecart)}` : ''}</small></span><span class="m">${eur(s.montant)}</span></div>
  <div class="pile"><button class="bord" data-a="soldes">Indiquer le solde de ma banque</button></div>`);
}
function vAjouter() {
  const s = E.s;
  return `<div class="tete"><div class="montant${s.m ? '' : ' nul'}" id="montant">${h(s.m || '0')} €</div><div class="puces">
  <button data-a="champ" data-id="date">${s.date ? jourFr(s.date, { day: 'numeric', month: 'short' }) : "Aujourd'hui"}</button><button data-a="paiement">${h(nomC(s.compte))} · ${h(nomC(s.moyen))}</button>${s.nature === 'depense' || s.nature === 'contribution' ? `<button data-a="champ" data-id="freq">${s.freq ? N.FREQUENCES[s.freq][0] : 'Se répète ?'}</button>` : ''}<button data-a="coller">Coller une notification</button>${s.nature !== 'depense' ? `<button data-a="champ" data-id="nature">${N.NATURES[s.nature]}</button>` : ''}</div></div>
  ${ops.length ? `<div class="jourj">${Object.entries(PERIODES).map(([i, n]) => `<button data-a="jour" data-id="${aujourdhui()}" data-per="${i}"><small>${n}</small><b>${eur(duree(i, aujourdhui()).total, i === 'jour')}</b></button>`).join('')}</div>` : ''}
  <div class="clavier">${[...'123456789,0'].map(k => `<button data-a="touche" data-id="${k}">${k}</button>`).join('')}<button data-a="touche" data-id="x" aria-label="Effacer le dernier chiffre">⌫</button></div>
  <div class="corps"><label class="champ-mar">Commerçant<input id="qajout" type="text" autocomplete="off" enterkeyhint="done" placeholder="Tape les premières lettres" value="${h(s.marchand)}"></label><div id="lajout"></div><div id="suite">${suiteAjout()}</div>
  <button class="lien" data-a="ajout" data-cat="?">Classer plus tard</button> <button class="lien" data-a="champ" data-id="nature">Pas une dépense ?</button>
  ${!ops.length ? `<div class="carte"><h2>Bienvenue</h2><p>Tape un montant, choisis pour qui, touche un type d'achat : c'est enregistré.</p><div class="pile"><button class="bord" data-a="fichier">Importer mon historique</button><button class="bord" data-a="demo">Essayer avec des données fictives</button></div></div>` : ''}</div>`;
}
function filtrees() {
  const f = E.filtre || {}, v = { vue: f.vue || 'tout', pers: f.pers, J: N.moisJoint(ops) };
  const l = actives().filter(o => (!f.garde || f.garde(o)) && (!f.jm || N.dansMois(o, f.jm)) && (!f.debut || o.date >= f.debut) && (!f.fin || o.date <= f.fin) && (!f.compte || o.compte === f.compte) && (!f.moyen || (f.moyen === 'seul-vir' ? N.estUnVirement(o) : f.moyen === 'seul-prel' ? N.estPrelevement(o) : o.moyen === f.moyen)) && (!f.nature || o.nature === f.nature) && (!f.axe || N.ventiler([o], f.axe, v).has(f.valeur)));
  const M = new Map(l.map(o => [o.id, o])), r = E.q.trim() ? N.chercher(l.map(o => ({ ...o, nomCat: nomCat(o.cat), nomsPour: nomsPour(o.pour) })), E.q).map(o => M.get(o.id)) : l;
  return r.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.maj < b.maj ? 1 : -1);
}
const VIRS = { tous: ['Virements', N.estUnVirement], recu: ['Reçus', N.virementRecu], envoye: ['Envoyés', N.virementEnvoye], prel: ['Prélèvements', N.estPrelevement] };
const resume = l => { if (E.filtre?.vir) { const S = f => eur(Math.abs(l.filter(f).reduce((s, o) => s + o.montant, 0))), k = E.filtre.vir, m = k === 'prel' ? 'prélèvement' : 'virement'; return `${l.length} ${m}${l.length > 1 ? 's' : ''} · ${k === 'prel' ? S(() => true) : [k !== 'envoye' && `${S(o => o.montant > 0)} reçus`, k !== 'recu' && `${S(o => o.montant < 0)} envoyés`].filter(Boolean).join(' · ')}`; } const v = { vue: E.filtre?.vue || 'tout', pers: E.filtre?.pers, J: N.moisJoint(ops) }; return `${l.length} opération${l.length > 1 ? 's' : ''} · ${eur(l.reduce((s, o) => s + N.effet(o, v), 0))} ${E.filtre?.vue === 'marchand' ? `chez ${majuscule(E.filtre.pers)}` : E.filtre?.vue === 'personne' ? E.filtre.pers === 'couple' ? 'en couple' : `pour ${nomC(E.filtre.pers)}, à parts égales` : 'de dépenses nettes'}`; };
function listeOps() {
  const l = filtrees(); let j = '', t = `<p class="doux">${resume(l)}</p>`;
  for (const o of l.slice(0, E.max)) { if (o.date !== j) t += `<h3 class="jour">${jourFr(j = o.date)}</h3>`; t += ligneOp(o); }
  return t + (l.length > E.max ? `<div class="pile"><button class="bord" data-a="plus">Afficher la suite</button></div>` : '') + (l.length ? '' : `<p class="vide">Aucune opération ici.</p>`);
}
function vOperations() {
  const f = E.filtre;
  return `<div class="corps"><h1 style="padding:14px 0">Opérations</h1><input id="q" type="search" placeholder="Commerçant, catégorie, montant…" aria-label="Rechercher" value="${h(E.q)}">
  <div class="duo dates"><label>Du<input id="fdebut" type="date" value="${f?.debut || ''}"></label><label>Au<input id="ffin" type="date" value="${f?.fin || ''}"></label></div>
  <div class="duo" style="margin-top:8px"><select id="fcompte" aria-label="Compte">${options(comptes(), f?.compte, 'Tous les comptes')}</select><select id="fmoyen" aria-label="Moyen de paiement">${options(moyens().flatMap(m => (m.id ?? m[0]) === 'virement' && f?.moyen !== 'virement' ? [['seul-vir', 'Virement'], ['seul-prel', 'Prélèvement']].map(x => m.id ? { id: x[0], nom: x[1] } : x) : [m]), f?.moyen, 'Tous les moyens')}</select><select id="fnature" aria-label="Nature">${options(Object.entries(N.NATURES), f?.nature, 'Toutes les natures')}</select></div>
  <div class="puces" style="margin-top:10px">${Object.entries(VIRS).map(([k, [nom]]) => `<button data-a="filtrevir" data-id="${k}" aria-pressed="${f?.vir === k}">${nom}</button>`).join('')}</div>
  ${f?.titre ? `<p>${h(f.titre)} <button class="lien" data-a="sansfiltre">Tout afficher</button>${f.retour ? ` <button class="lien" data-a="versFiche">Revenir à ${h(nomFiche(f.retour))}</button>` : f.ana ? ' <button class="lien" data-a="versAna">Revenir à l\'analyse</button>' : ''}</p>` : ''}<div id="liste">${listeOps()}</div></div>`;
}
/** Où en est le tri de chaque file : questions passées, question à l'écran et réponse commencée. Gardé sur le téléphone, même application fermée. */
const rang = () => (C.rang ??= {})[E.file] ??= { passes: [], en: null, br: null };
const memoriser = () => tx('readwrite', (o, d) => { d.put(C, 'conf'); }).catch(() => {});
const brouillon = k => { const b = rang().br; return b?.k === k ? b : { k }; };
const noter = (k, x) => { rang().br = { ...brouillon(k), ...x }; memoriser(); };
/** Questions restantes, celle où elle s'est arrêtée en premier. Quand tout a été passé, les passées reviennent. */
function restantes(G) {
  const R = rang(); let r = G.filter(g => !R.passes.includes(g.k)); if (!r.length && G.length) { R.passes = []; r = G; }
  r = devant(r); if (r.length && R.en !== r[0].k) { R.en = r[0].k; if (R.br?.k !== R.en) R.br = null; memoriser(); }
  return r;
}
const revoir = () => rang().passes.length ? `<button class="lien" data-a="revoir">Revoir les passées</button>` : '';
/** Liens de recherche : seul le nom affiché part vers Google, et seulement si on touche le lien. */
function quiEst(l) {
  const q = N.aChercher(l); if (!q) return ''; const u = encodeURIComponent, a = (x, n) => `<a href="${h(x)}" target="_blank" rel="noopener noreferrer">${n}</a>`;
  return `<div class="qui"><small>Qui est-ce ? Chercher « ${h(q)} » :</small><div>${a(`https://www.google.com/search?q=${u(q)}`, 'Google')}${a(`https://www.google.com/maps/search/?api=1&query=${u(q)}`, 'Plan')}${a(`https://www.google.com/search?udm=50&q=${u(`Quel est ce commerçant ou cette société, vu sur un relevé bancaire italien : « ${q} » ? Que vend-il, où se trouve-t-il, et sous quel autre nom est-il connu ?`)}`, 'Recherche approfondie')}</div></div>`;
}
/** Détails appliqués à toutes les opérations d'une question. */
function feuilleLot(g) {
  const b = brouillon(g.k), c = cat(b.cat), o = g.l[0];
  ouvrirFeuille(`${titre('Ajouter des détails')}<p class="doux">Pour les ${g.l.length} opérations de ${h(titreVerif(o))}. Un champ laissé vide ne change rien.</p><form id="flot" autocomplete="off" data-id="${h(g.k)}"><label>Type d'achat<select name="cat">${options(C.cats.map(x => [x.id, x.nom]), b.cat || propose(o) || '', 'À choisir')}</select></label><label>Détail du type<input name="sous" list="dsous"></label><datalist id="dsous">${(c?.subs || []).map(s => `<option value="${h(s)}">`).join('')}</datalist>
  <fieldset><legend>Pour qui</legend>${C.membres.map(m => `<label><input type="checkbox" name="pour" value="${h(m)}"${(b.pour || o.pour).includes(m) ? ' checked' : ''}>${h(nomC(m))}</label>`).join('')}</fieldset>
  <label>Contexte<select name="contexte">${options(C.contextes, '', 'Non précisé')}</select></label><label>Voyage ou séjour<input name="voyage" list="dvoy" value="${h(b.voy || '')}"></label><datalist id="dvoy">${voyages().map(v => `<option value="${h(v)}">`).join('')}</datalist><label>Type (abonnement mensuel, ponctuel…)<input name="type"></label><label>Note<textarea name="note" rows="2"></textarea></label>
  <div class="pile"><button class="plein">Valider les ${g.l.length}</button><button type="button" class="bord" data-a="voirgrp" data-id="${h(g.k)}">Plutôt une par une</button></div></form>`);
}
const propose = o => o.motif === 'double' ? '' : !o.cat || o.motif ? N.suggerer(o.marchand, C.regles)?.cat : o.cat;
/** Clé et titre d'une question : les noms rapprochés n'en font qu'une. */
const cleVerif = o => { const k = N.cleNom(o.marchand), g = N.groupeDe(k); return g ? 'g:' + g.nom : N.estGenerique(o.marchand) ? '' : k; };
const titreVerif = o => N.groupeDe(N.cleNom(o.marchand))?.nom || N.nomLisible(o.marchand) || 'Sans nom';
const nomsReunis = l => { const n = [...new Set(l.map(o => N.nomLisible(o.marchand)))]; return n.length > 1 && N.groupeDe(N.cleNom(l[0].marchand)) ? `<p><small>Noms rapprochés : ${h(n.slice(0, 5).join(', '))}${n.length > 5 ? ` et ${n.length - 5} autres` : ''}</small></p>` : ''; };
const boutonRapp = o => ['depense', 'remboursement'].includes(o.nature) && (!N.estGenerique(o.marchand) || N.motCle(N.cleMarchand(o.marchand))) ? `<button class="lien" data-a="rapp" data-id="${h(N.nomCommercant(o.marchand))}" data-op="${h(o.id)}">Rapprocher d'autres noms</button> <button class="lien" data-a="allermar" data-id="${h(nomVerif(o))}">Ligne par ligne</button>` : '';
const benef = id => C.benefs.find(b => b.id === id);
/** « Vers qui ? » : les bénéficiaires, pour un virement seul (a = benefop) ou pour un groupe (a = benefgrp). */
const choixBenef = (l, a, k) => l.length && l.every(N.estVirement) ? `<p class="question">Vers qui est ce virement ?</p><div class="puces gauche">${C.benefs.map(b => `<button type="button" data-a="${a}" data-id="${h(k)}" data-v="${h(b.id)}" aria-pressed="${l.every(o => o.benef === b.id)}">${h(b.nom)}</button>`).join('')}<button type="button" data-a="benefs" data-id="${h(l[0].benef ? '' : N.nomLisible(l[0].marchand))}">${C.benefs.length ? 'Autre…' : 'Ajouter un bénéficiaire'}</button></div>` : '';
function feuilleBenefs() {
  ouvrirFeuille(`${titre('Bénéficiaires')}<p class="doux">Les comptes vers lesquels tu fais des virements, même s'ils sont à ton nom. La banque n'indique pas le compte d'arrivée : tu ranges les anciens virements une fois, les prochains peuvent suivre tout seuls.</p>
  ${C.benefs.map(b => { const l = actives().filter(o => o.benef === b.id); return `<div class="op" style="grid-template-columns:minmax(0,1fr) auto"><button class="nu" data-a="virs" data-id="${h(b.id)}"><strong>${h(b.nom)}</strong><small>${l.length ? `${l.length} virement${l.length > 1 ? 's' : ''} · ${eur(-l.reduce((s, o) => s + o.montant, 0))}` : 'Aucun virement rangé'}${b.nature === 'transfert' ? ' · hors dépenses' : ''}</small></button><button class="lien" data-a="editbenef" data-id="${h(b.id)}">Modifier</button></div>`; }).join('')}
  <div class="pile">${C.benefs.length ? '<button class="plein" data-a="tri">Ranger mes virements</button>' : ''}<button class="${C.benefs.length ? 'bord' : 'plein'}" data-a="editbenef" data-id="">Ajouter un bénéficiaire</button></div>`);
}
/** Rangement rapide : un appui par virement. Une ligne rangée reste visible jusqu'à la prochaine recherche, pour ne pas faire bouger la liste sous le doigt. */
function listeTri() {
  const t = E.rv, moi = t.moi && !t.q && N.motsMoi(ops), Q = N.sansAccent(t.q).split(' ').filter(Boolean), T = actives().filter(N.estVirement).filter(o => (!moi || N.aMonNom(o, moi)) && (!t.an || o.date.startsWith(t.an)) && Q.every(w => N.sansAccent([o.marchand, o.avantBenef?.marchand, N.texteBanque(o), o.note].join(' ')).includes(w))).sort((a, b) => b.date.localeCompare(a.date));
  const l = T.filter(o => t.tous || !o.benef || t.vus.has(o.id)), reste = T.filter(o => !o.benef);
  return `<p class="doux"><b>${reste.length} à ranger</b> (${eur(-reste.reduce((s, o) => s + o.montant, 0))}), ${T.length - reste.length} rangé${T.length - reste.length > 1 ? 's' : ''}.</p>${l.slice(0, t.max).map(o => `<div class="tri${o.benef ? ' fait' : ''}"><p><b>${jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' })}</b><b>${eur(-o.montant)}</b></p><small>${h(N.texteBanque(o).replace(/^.*?a favore di:?\s*/i, '') || o.marchand)}</small><div class="puces gauche">${C.benefs.map(b => `<button data-a="ranger" data-id="${h(o.id)}" data-v="${h(b.id)}" aria-pressed="${o.benef === b.id}">${o.benef === b.id ? '✓ ' : ''}${h(b.nom)}</button>`).join('')}</div></div>`).join('')}${l.length > t.max ? '<button class="lien" data-a="triplus">Voir la suite</button>' : ''}${l.length ? '' : '<p class="vide">Rien à ranger ici.</p>'}${C.benefs.length > 1 ? '' : '<p class="doux">Il te manque un bénéficiaire ? Ferme, puis ajoute-le : il apparaîtra sous chaque virement.</p>'}`;
}
function feuilleTri() {
  const t = E.rv, ans = [...new Set(actives().filter(N.estVirement).map(o => o.date.slice(0, 4)))].sort().reverse();
  ouvrirFeuille(`${titre('Ranger mes virements')}<p class="doux">Bouton blanc : pas encore rangé. Touche-le si c'est le bon, il devient violet et c'est enregistré. Touche encore pour annuler.</p><label>Chercher un nom, un motif<input id="qtri" type="search" autocomplete="off" placeholder="Dans tous les virements" value="${h(t.q)}"></label>
  <div class="puces gauche">${['', ...ans].map(a => `<button data-a="trian" data-id="${a}" aria-pressed="${t.an === a}">${a || 'Toutes'}</button>`).join('')}<button data-a="trimoi" aria-pressed="${t.moi && !t.q}">À mon nom seulement</button><button data-a="tritous" aria-pressed="${t.tous}">Voir aussi les rangés</button></div><div id="ltri">${listeTri()}</div>`);
}
/** Virements à cocher pour un bénéficiaire. */
const virCoche = o => E.vir.choix.get(o.id) ?? o.benef === E.vir.id;
function corpsVir() {
  const q = N.sansAccent(E.vir.q), Q = q.split(' ').filter(Boolean), mont = /^\d[\d.]*(,\d*)?$/.test(q), T = actives().filter(N.estVirement).sort((a, b) => b.date.localeCompare(a.date));
  const vus = T.filter(o => virCoche(o) || !q || (mont ? N.chercher([o], q).length : Q.every(w => N.sansAccent(o.marchand + ' ' + (o.avantBenef?.marchand || '') + ' ' + N.texteBanque(o) + ' ' + o.note).includes(w)))), l = vus.slice(0, E.vir.tout ? vus.length : 80), on = T.filter(virCoche);
  return `<p class="doux">${vus.length} virement${vus.length > 1 ? 's' : ''}, du plus récent au plus ancien.</p>${l.map(o => { const x = N.texteBanque(o).replace(/^.*?a favore di:?\s*/i, ''); return `<label class="choix-l"><input type="checkbox" data-vir="${h(o.id)}"${virCoche(o) ? ' checked' : ''}><span><b>${jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' })}</b><small>${h(x || o.marchand)}${o.benef && o.benef !== E.vir.id ? ` · déjà : ${h(benef(o.benef)?.nom)}` : ''}</small></span><b>${eur(-o.montant)}</b></label>`; }).join('')}${vus.length > l.length ? `<button type="button" class="lien" data-a="virtout">Voir les ${vus.length}</button>` : ''}
  <div class="valide"><button class="plein" data-a="virok">Enregistrer<small>${on.length} coché${on.length > 1 ? 's' : ''} · ${eur(-on.reduce((s, o) => s + o.montant, 0))}</small></button></div>`;
}
function feuilleVir() { ouvrirFeuille(`${titre(benef(E.vir.id).nom)}<p class="doux">Coche les virements faits vers ce compte.</p><label>Chercher un nom, un motif ou un montant<input id="qvir" type="search" autocomplete="off" value="${h(E.vir.q)}"></label><div id="lvir">${corpsVir()}</div>`); }
/** Voyages : un nom, deux dates, et les achats de ces jours-là à cocher. */
function feuilleVoyages() {
  const g = new Map(); for (const o of actives()) if (o.voyage) (g.get(o.voyage) || g.set(o.voyage, []).get(o.voyage)).push(o);
  const l = [...g].map(([nom, x]) => { const d = x.map(o => N.dateAchat(N.texteBanque(o), o.date)).sort(); return { nom, x, de: C.voyages[nom]?.de || d[0], a: C.voyages[nom]?.a || d.at(-1), t: -x.filter(o => o.nature === 'depense' || o.nature === 'remboursement').reduce((s, o) => s + o.montant, 0) }; }).sort((a, b) => b.a.localeCompare(a.a)), f = d => jourFr(d, { day: 'numeric', month: 'short', year: 'numeric' });
  ouvrirFeuille(`${titre('Voyages')}${l.map(v => `<div class="op" style="grid-template-columns:minmax(0,1fr) auto"><button class="nu" data-a="voyage" data-id="${h(v.nom)}"><strong>${h(v.nom)}</strong><small>${v.x.length} achat${v.x.length > 1 ? 's' : ''}, ${v.de === v.a ? `le ${f(v.de)}` : `du ${f(v.de)} au ${f(v.a)}`}</small></button><b>${eur(v.t)}</b></div>`).join('') || '<p class="doux">Aucun voyage pour l\'instant.</p>'}<div class="pile"><button class="plein" data-a="voyage" data-id="">Ranger un voyage</button></div>`);
}
const voyMis = (o, oui) => E.vy.choix.get(o.id) ?? (o.voyage ? o.voyage === E.vy.anc || (!!E.vy.nom && o.voyage === E.vy.nom) : oui);
/** Coché d'office, sauf un jour déjà passé en revue pour ce voyage. */
const doffice = x => !E.vy.anc || x.d < E.vy.de0 || x.d > E.vy.a0;
/** Tout ce qui est affiché : les achats du séjour, ceux déjà rangés dans ce voyage, et ceux trouvés par la recherche. */
function lignesVoyage() {
  const v = E.vy, ok = v.de && v.a && v.de <= v.a, { oui, peut } = ok ? N.achatsVoyage(ops, v.de, v.a) : { oui: [], peut: [] }, vus = new Set([...oui, ...peut].map(x => x.o.id)), q = N.sansAccent(v.q);
  const autres = actives().filter(o => !vus.has(o.id) && ['depense', 'remboursement'].includes(o.nature)), rang = o => ({ o, d: N.dateAchat(N.texteBanque(o), o.date), k: false });
  const hors = autres.filter(o => (v.choix.has(o.id) ? v.choix.get(o.id) : !!o.voyage && (o.voyage === v.anc || o.voyage === v.nom))).map(rang);
  // Un achat trouvé par la recherche se montre en haut, et une seule fois.
  const O = oui.map(x => ({ ...x, k: doffice(x) })), P = peut.map(x => ({ ...x, k: false })), dej = new Map([...O, ...P, ...hors].map(x => [x.o.id, x])), serre = x => N.sansAccent(x).replace(/[^a-z0-9]/g, '');
  const dep = actives().filter(o => ['depense', 'remboursement'].includes(o.nature)), T = q.length > 2 ? [...new Set([...N.chercher(dep, q), ...(/[a-z]{3}/.test(q) ? dep.filter(o => serre([o.marchand, o.avantBenef?.marchand, N.texteBanque(o)].join(' ')).includes(serre(q))) : [])])].sort((a, b) => b.date.localeCompare(a.date)) : [], F = new Set(T.slice(0, 20).map(o => o.id)), sans = l => l.filter(x => !F.has(x.o.id));
  return { ok, q, nb: T.length, oui: sans(O), peut: sans(P), hors: sans(hors), trouves: T.slice(0, 20).map(o => dej.get(o.id) || rang(o)) };
}
const detailVoyage = o => { const c = cat(o.cat); return `<div class="voyd">${causale([o])}${quiEst(o.marchand)}<label>Type d'achat<select data-voycat="${h(o.id)}">${options(C.cats.filter(x => !x.cachee || x.id === o.cat).map(x => [x.id, x.nom]), o.cat, 'À classer')}</select></label>${c?.subs.length ? `<label>Détail du type<select data-voysous="${h(o.id)}">${options(c.subs, o.sous, 'Non précisé')}</select></label>` : ''}<p class="question">Pour qui ?</p>${choixPour('voyqui', o.pour, `data-id="${h(o.id)}"`)}<div class="pile"><button type="button" class="bord" data-a="voyop" data-id="${h(o.id)}">Tous les détails (note, montant, remboursement…)</button></div></div>`; };
const redessinerVoyage = () => { const y = feuille.scrollTop; $('#lvoy').innerHTML = corpsVoyage(); feuille.scrollTop = y; };
/** Réponse donnée dans l'écran du voyage : enregistrée tout de suite. */
async function repondreVoyage(id, champs) { const o = ops.find(x => x.id === id), y = N.modifier(o, { ...champs, ...(champs.cat != null ? { sous: '', aVerifier: o.nature === 'depense' && !champs.cat, motif: '' } : {}) }, maintenant()); apprendre(y, C.regles); await ecrire([y]); redessinerVoyage(); rendre(true); }
function corpsVoyage() {
  const L = lignesVoyage(), v = E.vy, on = [...L.oui, ...L.peut, ...L.hors, ...L.trouves].filter(x => voyMis(x.o, x.k)).map(x => x.o); let jour = '';
  const li = x => { const j = x.d === jour ? '' : `<h3>${jourFr(jour = x.d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>`; return `${j}<div class="choix-l"><input type="checkbox" data-voyo="${h(x.o.id)}" aria-label="Dans ce voyage"${voyMis(x.o, x.k) ? ' checked' : ''}><button class="nu" data-a="voyouv" data-id="${h(x.o.id)}" aria-expanded="${v.ouv === x.o.id}"><b>${h(N.nomLisible(x.o.marchand) || nomCat(x.o.cat))}</b><small>${x.o.cat ? h(nomCat(x.o.cat) + (x.o.sous ? ' · ' + x.o.sous : '')) : '<span class="motif">À classer</span>'}${x.o.pour.length ? ` · ${h(nomsPour(x.o.pour))}` : ''}${x.o.voyage && x.o.voyage !== v.anc && x.o.voyage !== v.nom ? ` · déjà : ${h(x.o.voyage)}` : ''}</small></button><b>${eur(-x.o.montant)}</b></div>${v.ouv === x.o.id ? detailVoyage(x.o) : ''}`; }, bloc = (t, p, l) => { jour = ''; return l.length ? `<h2>${t}</h2>${p ? `<p class="doux">${p}</p>` : ''}${l.map(li).join('')}` : ''; };
  const cherche = L.q.length < 3 ? '' : L.nb ? bloc(`Trouvé${L.nb > 1 ? 's' : ''} : ${L.nb}`, L.nb > L.trouves.length ? `Les ${L.trouves.length} plus récents. Précise ta recherche pour voir les autres.` : 'Coche pour l\'ajouter au voyage.', L.trouves) : '<p class="motif">Rien trouvé dans tes opérations, toutes dates comprises. Essaie le montant : le nom écrit par la banque est peut-être différent.</p>';
  return `${cherche}${L.ok ? '' : `<p class="doux">${v.de && v.a ? 'La date de fin est avant le début.' : 'Donne les deux dates pour voir les achats.'}</p>`}${bloc('Pendant le voyage', 'Décoche ce qui n\'en fait pas partie. Touche un nom pour choisir le type d\'achat et les personnes.', L.oui)}${bloc('Peut-être', 'Mêmes jours, mais prélèvement, achat en ligne ou commerçant habituel.', L.peut)}${L.ok && !L.oui.length && !L.peut.length ? '<p class="vide">Aucun achat ces jours-là.</p>' : ''}${bloc('Payés avant ou après', '', L.hors)}
  ${on.some(o => !o.pour.length) ? `<h2>Pour qui, d'un coup</h2><p class="doux">Pour les ${on.filter(o => !o.pour.length).length} achats cochés où tu n'as mis personne. Facultatif.</p>${choixPour('voytous', v.pour)}` : ''}<div class="valide"><button type="button" class="plein" data-a="voyok"${on.length || v.anc ? '' : ' disabled'}>Enregistrer<small>${on.length} achat${on.length > 1 ? 's' : ''} · ${eur(-on.reduce((s, o) => s + o.montant, 0))}</small></button></div>`;
}
function feuilleVoyage() {
  const v = E.vy; ouvrirFeuille(`${titre(v.anc || 'Ranger un voyage')}<label>Nom du voyage<input id="vynom" maxlength="40" autocomplete="off" placeholder="Ex. Été en Sicile" value="${h(v.nom)}"></label><div class="duo"><label>Du<input id="vyde" type="date" value="${v.de}"></label><label>Au<input id="vya" type="date" value="${v.a}"></label></div>
  <label>Ajouter un achat fait avant ou après<input id="vyq" type="search" autocomplete="off" placeholder="Billets, hôtel : nom ou montant" value="${h(v.q)}"></label><div id="lvoy">${corpsVoyage()}</div>`);
}
/** Une seule opération par nom, pour que chaque nom rapproché apprenne la réponse. */
const parNom = l => [...new Map([...l].reverse().map(o => [N.cleMarchand(o.marchand), o])).values()];
const majuscule = s => s.replace(/(^| )[a-z]/g, x => x.toUpperCase());
const lesGroupes = () => E.file === 'pour' ? groupesPour() : groupes();
const nomVerif = o => N.nomCommercant(o.marchand);
/** 1 si un mot du nom commence par le texte tapé. */
const debut = (nom, m) => m && (' ' + N.sansAccent(nom)).includes(' ' + m) ? 1 : 0;
const aTraiter = o => o.aVerifier || N.sansPour(o);
function listeChoix(q, max = 80) {
  const m = N.sansAccent(q), g = new Map(); for (const o of actives()) if (aTraiter(o) || (m && ['depense', 'remboursement'].includes(o.nature))) { const k = nomVerif(o); (g.get(k) || g.set(k, []).get(k)).push(o); }
  const l = [...g].filter(([k, x]) => !m || x.some(o => N.sansAccent(k + ' ' + o.marchand).includes(m))).map(([k, x]) => [k, x, x.reduce((s, o) => s + Math.abs(o.montant), 0)]).map(x => [...x, x[1].filter(aTraiter).length, debut(x[0], m)]).sort((a, b) => !!b[3] - !!a[3] || b[4] - a[4] || b[2] - a[2]);
  return l.slice(0, max).map(([k, x, t, n]) => `<button type="button" class="top" data-a="allermar" data-id="${h(k)}"><span>${h(majuscule(k))}</span><b>${eur(t)}</b><small>${n ? '× ' + n : 'traité'}</small></button>`).join('') + (l.length > max ? `<p class="doux">Et ${l.length - max} autres : précise le nom.</p>` : '') || '<p class="doux">Aucun commerçant avec ce nom.</p>';
}
/** Toute la liste, en deux parts : ce qui attend une vérification, et ce à quoi il manque seulement « pour qui ». */
const PARTS = { type: ["Type d'achat", o => o.aVerifier], pour: ['Pour qui ?', o => !o.aVerifier && N.sansPour(o)] };
function listePart(q) {
  if (q.trim()) return listeChoix(q);
  const f = PARTS[E.part][1], g = new Map(); for (const o of actives()) if (f(o)) { const k = nomVerif(o), x = g.get(k) || [0, 0]; g.set(k, [x[0] + 1, x[1] + Math.abs(o.montant)]); }
  return `<div class="puces" style="margin:12px 0">${Object.entries(PARTS).map(([k, [n, f]]) => `<button data-a="part" data-id="${k}" aria-pressed="${E.part === k}">${n} (${actives().filter(f).length})</button>`).join('')}</div><p class="doux">${E.part === 'type' ? "Ce qu'il te reste à vérifier." : "Déjà classées : il manque seulement pour qui c'était. Pas obligatoire."}</p>${[...g].sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, t]]) => `<button type="button" class="top" data-a="allermar" data-id="${h(k)}"><span>${h(majuscule(k))}</span><b>${eur(t)}</b><small>× ${n}</small></button>`).join('') || '<p class="vide">Rien à faire ici.</p>'}`;
}
// ---------- Un commerçant, ligne par ligne. L'état est gardé : on peut passer dans une autre application et revenir. ----------
const lignesMar = () => { const M = C.mar; return actives().filter(o => nomVerif(o) === M.nom && (M.tout || aTraiter(o) || M.faits.includes(o.id))).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1); };
const faite = o => C.mar.faits.includes(o.id) && !o.aVerifier;
const simpleMar = o => ['depense', 'remboursement'].includes(o.nature) && !['double', 'joint', 'credit', 'paypal'].includes(o.motif);
/** Marque la ligne comme faite et ouvre la suivante à traiter. À appeler avant l'enregistrement. */
function suivanteMar(o) {
  const M = C.mar, l = lignesMar(), i = l.findIndex(x => x.id === o.id); M.faits = [...new Set([...M.faits, o.id])];
  const libre = x => x.id !== o.id && simpleMar(x) && aTraiter(x) && !M.faits.includes(x.id), s = l.slice(i + 1).find(libre) || l.find(libre); ouvrirLigne(s?.id); E.qmar = ''; return s;
}
/** Quitter une ligne garde ce qui y a été choisi, même sans toucher le bouton jaune. */
async function garderLigne() {
  const M = C.mar, o = M?.ouv && ops.find(x => x.id === M.ouv), b = M?.b; if (!o || o.supprime || !b || b.maj !== o.maj) return false;
  const ch = {}; if (b.cat && b.cat !== o.cat) Object.assign(ch, { cat: b.cat, sous: '' }); if ([...b.pour].sort().join() !== [...o.pour].sort().join()) ch.pour = [...b.pour]; if (b.note.trim() !== (o.note || '').trim()) ch.note = b.note.trim();
  if (!Object.keys(ch).length) return false;
  const y = N.modifier(o, { ...ch, ...(b.cat && (ch.cat || ch.pour) ? { aVerifier: false, motif: '' } : {}) }, maintenant()); if (!aTraiter(y)) M.faits = [...new Set([...M.faits, o.id])];
  await ecrire([y]); b.maj = y.maj; annulation = { mod: [o], sup: [], mar: o.id }; toast('Ton choix est enregistré', [['annuler', 'Annuler', '']]); return true;
}
function montrerSuivante(s) {
  rendre(true); if (!s) return; if (!document.getElementById('l-' + s.id)) { E.maxMar = 1e4; $('#lmar').innerHTML = listeMar(); }
  document.getElementById('l-' + s.id)?.scrollIntoView({ block: 'center' });
}
function ouvrirLigne(id) { const o = ops.find(x => x.id === id); C.mar.ouv = o ? id : null; C.mar.b = o ? { cat: o.cat || '', pour: [...o.pour], note: o.note || '', maj: o.maj } : null; }
const autresSans = o => actives().filter(x => x.id !== o.id && nomVerif(x) === C.mar.nom && N.sansPour(x) && !['double', 'joint'].includes(x.motif));
function listeMar() {
  // Ligne modifiée ailleurs depuis (fiche complète) : les réponses commencées ne sont plus valables.
  const lo = C.mar.ouv && ops.find(x => x.id === C.mar.ouv); if (lo ? lo.supprime || C.mar.b?.maj !== lo.maj : C.mar.ouv) { ouvrirLigne(lo && !lo.supprime ? lo.id : null); memoriser(); }
  const M = C.mar, tous = lignesMar(), ids = E.qmar?.trim() ? new Set(N.chercher(tous, E.qmar).map(o => o.id)) : null, l = ids ? tous.filter(o => ids.has(o.id)) : tous;
  return l.slice(0, E.maxMar || 100).map(o => {
    const ouv = M.ouv === o.id && simpleMar(o), b = M.b, tb = N.texteBanque(o), infos = [nomCat(o.cat) || (o.nature === 'depense' ? 'À classer' : N.NATURES[o.nature]), nomsPour(o.pour) || (o.nature === 'depense' ? 'sans destinataire' : ''), o.voyage && 'voyage : ' + o.voyage, o.note].filter(Boolean).join(' · ');
    return `<div class="lmar${ouv ? ' ouv' : ''}${faite(o) ? ' faite' : ''}" id="l-${h(o.id)}"><button data-a="${simpleMar(o) ? 'ligne' : 'op'}" data-id="${h(o.id)}"${simpleMar(o) ? ` aria-expanded="${ouv}"` : ''}><span><strong>${faite(o) ? '✓ ' : ''}${jourFr(o.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</strong><small>${h(infos)}</small></span><b>${o.montant > 0 ? '+' : ''}${eur(o.montant)}</b></button>${ouv ? `<div>${tb ? `<p><small>${h(tb)}</small></p>` : ''}${o.motif && N.MOTIFS[o.motif] ? `<p class="motif">${N.MOTIFS[o.motif]}</p>` : ''}
    <label>Type d'achat<select id="mcat">${options(C.cats.filter(c => !c.cachee || c.id === b.cat).map(c => [c.id, c.nom]), b.cat, 'À choisir')}</select></label><p class="question">Pour qui ?</p>${choixPour('marpour', b.pour)}<label>Article ou note (facultatif)<input id="mnote" autocomplete="off" value="${h(b.note)}"></label>
    <div class="pile"><button class="plein" data-a="marok">Enregistrer et passer à la suivante</button>${b.pour.length && autresSans(o).length ? `<button class="bord" data-a="martous">${h(nomsPour(b.pour))} aussi pour les ${autresSans(o).length} autres sans destinataire</button>` : ''}</div><button class="lien" data-a="op" data-id="${h(o.id)}">Tous les détails</button></div>` : ''}</div>`;
  }).join('') + (l.length > (E.maxMar || 100) ? '<div class="pile"><button class="bord" data-a="marplus">Afficher la suite</button></div>' : '') || `<p class="vide">${ids ? 'Aucune ligne trouvée.' : 'Tout est traité pour ce commerçant.'}</p>`;
}
function vMar() {
  const M = C.mar, l = actives().filter(o => nomVerif(o) === M.nom), n = l.filter(o => aTraiter(o) && !faite(o)), lot = groupes().find(g => g.l.length > 1 && nomVerif(g.l[0]) === M.nom);
  return `<div class="corps"><div class="periode mar"><button data-a="marfin" aria-label="Revenir à toutes les questions">‹</button><b>${h(majuscule(M.nom))}</b></div><p class="doux" style="text-align:center">${n.length ? `${n.length} ligne${n.length > 1 ? 's' : ''} à traiter · ${eur(n.reduce((s, o) => s + Math.abs(o.montant), 0))}` : 'Tout est traité'}</p>
  <div class="puces"><button data-a="martout" data-id="" aria-pressed="${!M.tout}">À traiter</button><button data-a="martout" data-id="1" aria-pressed="${!!M.tout}">Toutes (${l.length})</button></div>
  ${/amazon/i.test(M.nom) ? '<div class="pile"><button class="bord" data-a="fichier">Retrouver les articles avec ma liste Amazon</button></div>' : ''}
  <input id="qmar" type="search" placeholder="Chercher un montant, ex. 23,90" aria-label="Chercher un montant ou un article" value="${h(E.qmar || '')}" style="margin-top:10px"><div id="lmar">${listeMar()}</div>
  <p><button class="lien" data-a="rapp" data-id="${h(M.nom)}">Rapprocher d'autres noms</button>${lot ? ` <button class="lien" data-a="allerverif" data-id="${h(lot.k)}">Même réponse pour ${lot.l.length} lignes</button>` : ''}</p></div>`;
}
function groupes() {
  const g = new Map();
  for (const o of ops) if (!o.supprime && o.aVerifier) { const c = cleVerif(o), k = !c || o.motif === 'double' || o.motif === 'joint' || o.motif === 'benef' ? o.id : [c, o.nature, o.motif].join('|'); (g.get(k) || g.set(k, []).get(k)).push(o); }
  const tot = l => l.reduce((s, o) => s + Math.abs(o.montant), 0);
  return [...g].map(([k, l]) => ({ k, l, t: tot(l) })).sort((a, b) => b.t - a.t);
}
function groupesPour() {
  const g = new Map();
  for (const o of ops) if (N.sansPour(o) && (E.pourCat == null || o.cat === E.pourCat)) { const k = E.par === 'cat' ? 'c|' + o.cat : cleVerif(o) ? 'm|' + cleVerif(o) : o.id; (g.get(k) || g.set(k, []).get(k)).push(o); }
  return [...g].map(([k, l]) => ({ k, l, t: l.reduce((s, o) => s - o.montant, 0) })).sort((a, b) => b.t - a.t);
}
const periodeGroupe = l => { const d = l.map(x => x.date).sort(), f = x => jourFr(x, { day: 'numeric', month: 'short', year: 'numeric' }); return l.length > 1 ? `${l.length} opérations, du ${f(d[0])} au ${f(d.at(-1))}` : jourFr(d[0]); };
/** Jours d'achat (celui écrit par la banque plutôt que celui du débit), avec le montant de chacun s'il y en a plusieurs. */
const datesDe = l => { const j = l.map(o => ({ d: N.dateAchat(N.texteBanque(o), o.date), m: -o.montant })).sort((a, b) => b.d.localeCompare(a.d)), f = d => jourFr(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); return l.length === 1 ? f(j[0].d) : j.slice(0, 5).map(x => `${f(x.d)} : ${eur(x.m)}`).join('<br>') + (j.length > 5 ? `<br>et ${j.length - 5} autre${j.length > 6 ? 's' : ''}, depuis le ${f(j.at(-1).d)}` : ''); };
/** Avancement en opérations, avec le travail du jour : le nombre de questions, lui, bouge peu quand on traite un même commerçant. */
function progres() {
  const a = N.avancement(ops, aujourdhui()), n = E.file === 'pour' ? a.pour : a.type; if (!a.total) return '';
  return `<div class="progres"><div><i style="width:${n / a.total * 100}%"></i></div><p><b>${n} sur ${a.total}</b> ${E.file === 'pour' ? 'dépenses ont un destinataire' : "dépenses ont leur type d'achat"}, soit ${Math.floor(n / a.total * 100)} %${a.jour ? `<br><b>Aujourd'hui : ${a.jour} opération${a.jour > 1 ? 's' : ''} traitée${a.jour > 1 ? 's' : ''}</b>` : ''}</p>${N.reponsesPerdues(ops).length ? `<div class="pile"><button class="bord" data-a="perdues">${N.reponsesPerdues(ops).length} « pour qui » effacés : les retrouver</button></div>` : ''}</div>`;
}
const enteteVerif = () => `<button class="lien" data-a="onglet" data-id="accueil">‹ Accueil</button><h1 style="padding:14px 0 10px">À vérifier</h1><div class="puces"><button data-a="file" data-id="classer" aria-pressed="${E.file === 'classer'}">Type d'achat</button><button data-a="file" data-id="pour" aria-pressed="${E.file === 'pour'}">Pour qui ?</button></div>${progres()}`;
/** Groupe en cours de tri « Une par une » : il reste affiché jusqu'à la dernière ligne. */
const serie = () => E.onglet === 'verifier' && E.serie ? (E.file === 'pour' ? groupesPour() : groupes()).find(x => x.k === E.serie) : null;
const devant = r => { const i = r.findIndex(g => g.k === (E.serie || rang().en)); return i > 0 ? [r[i], ...r.slice(0, i), ...r.slice(i + 1)] : r; };
function feuilleGroupe(g) { if (!g) return feuille.close(); const l = [...g.l].sort((a, b) => a.date < b.date ? 1 : -1); ouvrirFeuille(titre(E.file === 'pour' && E.par === 'cat' ? nomCat(l[0].cat) || 'À classer' : titreVerif(l[0])) + '<p class="doux">' + (g.l.length > 1 ? `Il reste ${g.l.length} lignes. Touche une ligne pour la classer seule.` : 'Il reste une ligne.') + '</p>' + l.slice(0, 200).map(o => `<div class="une"><h3 class="jour">${jourFr(o.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</h3>${causale([o])}${ligneOp(o)}</div>`).join('')); }
/** Texte de la banque, seulement s'il dit plus que le nom affiché. */
const causale = l => { const t = [...new Set(l.map(N.texteBanque))].filter(x => x && x.toLowerCase() !== N.nomLisible(l[0].marchand).toLowerCase()); return t.length ? `<div class="causale"><small><b>${t.length > 1 ? 'Textes' : 'Texte'} de la banque</b></small>${t.slice(0, 4).map(x => `<p><small>${h(x)}</small></p>`).join('')}${t.length > 4 ? `<p><small>et ${t.length - 4} autres : touche « Une par une »</small></p>` : ''}</div>` : ''; };
const choisirMar = '<label class="champ-mar">Traiter un commerçant, ligne par ligne<input id="qdir" type="search" autocomplete="off" placeholder="Tape les premières lettres, ex. Vin"></label><div id="ldir"></div><button class="lien" data-a="choisirverif">Voir toute la liste</button>';
function vPour() {
  const G = groupesPour(), r = restantes(G), n = G.reduce((s, g) => s + g.l.length, 0);
  const lim = E.pourCat == null ? '' : `<p><b>Seulement ${h(nomCat(E.pourCat) || 'À classer')}.</b> <button class="lien" data-a="pourTout">Toutes les catégories</button>${E.fiche ? '<button class="lien" data-a="versFiche">Revenir à la fiche</button>' : ''}</p>`;
  if (!r.length) return `<div class="corps">${enteteVerif()}${lim}<p class="vide">Chaque dépense a son destinataire.</p></div>`;
  const { k, l, t } = r[0], o = l[0];
  return `<div class="corps">${enteteVerif()}${lim}<p class="doux">${n} dépense${n > 1 ? 's' : ''} sans destinataire. Regrouper <button class="lien" data-a="par" data-id="${E.par === 'cat' ? 'marchand' : 'cat'}">${E.par === 'cat' ? 'par commerçant' : "par type d'achat, plus rapide"}</button> ${revoir()}</p>${E.par === 'cat' ? '' : choisirMar}
  <div class="carte"><h2>${h(E.par === 'cat' ? nomCat(o.cat) || 'À classer' : titreVerif(o))}</h2><p><b>${eur(t)}</b> · ${periodeGroupe(l)}<br><small>${h(E.par === 'cat' ? [...new Set(l.map(x => x.marchand))].slice(0, 4).join(', ') : `${nomCat(o.cat) || 'À classer'} · ${nomC(o.compte)}`)}</small></p>${E.par === 'cat' ? '' : nomsReunis(l) + causale(l) + quiEst(o.marchand) + boutonRapp(o)}<p>Pour qui ? Plusieurs réponses possibles.</p>${choixPour('pq', E.pq)}
  <div class="pile"><button class="plein" data-a="pqok" data-id="${h(k)}"${E.pq.length ? '' : ' disabled'}>${E.pq.length ? `${h(nomsPour(E.pq))}${l.length > 1 ? ` : appliquer aux ${l.length}` : ''}` : 'Choisis au moins une personne'}</button></div></div>
  <div class="duo" style="margin-top:12px"><button class="bord" data-a="passer" data-id="${h(k)}">Passer</button><button class="bord" data-a="${l.length > 1 ? 'voirgrp' : 'op'}" data-id="${h(l.length > 1 ? k : o.id)}">${l.length > 1 ? 'Une par une' : 'Détails'}</button></div></div>`;
}
function carteReserve() {
  const l = N.reservationsPaypal(ops).flatMap(g => g.fausses);
  return l.length ? `<div class="carte"><p class="motif">${l.length} ligne${l.length > 1 ? 's' : ''} PayPal en trop : ${eur(l.reduce((s, o) => s - o.montant, 0))}</p><p><small>PayPal réserve l'argent avant de le prélever. Ces réservations ont été comptées comme des achats, en plus du vrai paiement.</small></p><div class="pile"><button class="plein" data-a="reserves">Voir et corriger</button></div></div>` : '';
}
function carteInternes() {
  const l = N.internesPaypal(ops), p = l.filter(o => o.montant < 0);
  return l.length ? `<div class="carte"><p class="motif">${l.length} ligne${l.length > 1 ? 's' : ''} PayPal « Altro » sans nom${p.length ? ` : ${eur(p.reduce((s, o) => s - o.montant, 0))}` : ''}</p><p><small>PayPal a seulement déplacé ton argent à l'intérieur de ton compte. Ce n'est ni une dépense ni un revenu.</small></p><p><small>${l.map(o => `${jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' })} : ${eur(o.montant)}`).join('<br>')}</small></p><div class="pile"><button class="plein" data-a="internesok">Ne plus les compter</button></div></div>` : '';
}
function feuilleReserves() {
  const G = N.reservationsPaypal(ops), n = G.reduce((s, g) => s + g.fausses.length, 0), j = o => jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' }), li = o => `${j(o)} : <b>${eur(-o.montant)}</b>`;
  ouvrirFeuille(`${titre('Lignes PayPal en trop')}<p class="doux">Je garde les vrais paiements et je retire les réservations. Tes réponses (type d'achat, pour qui) sont conservées.</p>${G.map(g => `<div class="carte"><p><b>${h(N.nomLisible(g.nom))}</b></p><p><small>Gardé</small><br>${g.vrais.map(li).join('<br>')}</p><p><small>Retiré</small><br>${g.fausses.map(li).join('<br>')}</p></div>`).join('')}
  <div class="pile"><button class="plein" data-a="reservesok">Retirer ces ${n} lignes</button></div>`);
}
function vVerifier() {
  if (C.mar) return vMar();
  if (E.file === 'pour') return vPour();
  const G = groupes(), n = G.reduce((s, g) => s + g.l.length, 0), r = restantes(G);
  const nc = ops.filter(o => !o.supprime && o.motif === 'carburant').length, np = N.propositions(ops, C.regles).reduce((s, g) => s + g.l.length, 0);
  if (!r.length) return `<div class="corps">${enteteVerif()}${carteReserve()}${carteInternes()}<p class="vide">Tous les types d'achat sont vérifiés.</p></div>`;
  const { k, l, t } = r[0], o = l[0], b = brouillon(k), pv = b.pour || o.pour, simple = o.nature === 'depense' || o.nature === 'remboursement';
  const act = (a, x) => `<button class="plein" data-a="grp" data-id="${h(k)}" data-n="${a}">${x}</button>`;
  const rapide = o.motif === 'joint' ? act('contribution', "Oui, c'est un versement au compte joint") : o.motif === 'paypal' ? act('transfert', `Oui, c'est un transfert${l.length > 1 ? ` (${l.length})` : ''}`) + `<button class="bord" data-a="grp" data-id="${h(k)}" data-n="ok">Non, garder en revenu</button>`
    : o.motif === 'credit' ? act('contribution:partenaire', `De ${h(nomC('conjoint'))}`) + act('contribution:perso', 'De moi') + `<button class="bord" data-a="grp" data-id="${h(k)}" data-n="ok">Ni l'un ni l'autre</button>`
    : o.motif === 'double' ? act('ok', 'Deux vrais achats, garder') + `<button class="bord danger" data-a="grp" data-id="${h(k)}" data-n="sup">C'est un doublon, supprimer celui-ci</button>` : o.motif === 'separer' ? '' : o.nature === 'revenu' && !o.motif ? (N.sansAccent(o.marchand).includes(N.sansAccent(nomC('conjoint'))) ? act('transfert', `De ${h(nomC('conjoint'))} : pas un revenu`) + `<button class="bord" data-a="rembourse" data-id="${h(k)}">C'est un remboursement</button><button class="bord" data-a="grp" data-id="${h(k)}" data-n="ok">Garder « Revenu »</button>` : act('ok', 'Garder « Revenu »') + `<button class="bord" data-a="rembourse" data-id="${h(k)}">C'est un remboursement</button><button class="bord" data-a="grp" data-id="${h(k)}" data-n="transfert">Pas un revenu : argent déplacé</button>`) : o.nature !== 'depense' ? act('ok', `Garder « ${h(o.nature === 'depense' ? nomCat(o.cat) : N.NATURES[o.nature])} »`) : '';
  const s = b.cat || propose(o), quoi = [nomCat(s), nomsPour(pv), b.voy ?? o.voyage].filter(Boolean).join(' · ');
  return `<div class="corps">${enteteVerif()}${carteReserve()}${carteInternes()}${nc > 1 ? `<div class="carte"><p class="motif">${nc} dépenses sont marquées « Carburant » par erreur dans ton classeur.</p><p><small>L'application retire ce mot et propose une catégorie d'après le nom du commerçant, sinon « À classer ». Tes propres réponses ne changent pas.</small></p><div class="pile"><button class="plein" data-a="carburant">Corriger d'un coup</button></div></div>` : ''}${np > 2 ? `<button class="bord" data-a="propositions" style="margin-bottom:10px">${np} opérations que je sais classer : voir la liste</button>` : ''}<small>${n} opération${n > 1 ? 's' : ''}, regroupée${n > 1 ? 's' : ''} en ${G.length} question${G.length > 1 ? 's' : ''}. Les plus gros montants d'abord. ${revoir()}</small>${N.aClasser(ops).length > 5 ? '<div class="pile"><button class="bord" data-a="liste1">Faire classer la liste par Claude</button></div>' : ''}${choisirMar}
  <div class="carte"><h2>${h(titreVerif(o))}</h2><p><b>${eur(t)}</b> · ${periodeGroupe(l)}<br><small>${h(nomC(o.compte))} · ${h(nomC(o.moyen))}${o.type ? ' · ' + h(o.type) : ''}</small>${simple && l.length > 1 ? ` <button class="lien" data-a="voirgrp" data-id="${h(k)}">Une par une</button>` : ''}</p>${nomsReunis(l)}${causale(l)}${simple ? quiEst(o.marchand) + boutonRapp(o) : ''}${choixBenef(l, 'benefgrp', k)}${o.motif ? `<p class="motif">${N.MOTIFS[o.motif]}</p>` : ''}
  ${o.nature === 'depense' || o.nature === 'remboursement' ? `<p class="question">Pour qui ? (facultatif)</p>${choixPour('pq', pv, `data-id="${h(k)}"`)}<div class="tags" style="padding-left:0">${choixVoyage('v|' + k, b.voy ?? o.voyage)}</div>` : ''}<div class="pile">${rapide}</div></div>${o.nature === 'depense' || o.nature === 'remboursement' ? `<p class="question">Quel type d'achat ?</p>${tuiles('cht', s, k, s || '')}` : ''}
  <div class="valide">${simple ? `<button class="plein" data-a="valgrp" data-id="${h(k)}"${s ? '' : ' disabled'}>${s ? `Valider${l.length > 1 ? ` les ${l.length}` : ''}<small>${h(quoi)}</small>` : "Choisis un type d'achat"}</button>` : ''}<div class="duo"><button class="bord" data-a="passer" data-id="${h(k)}">Passer</button>${simple ? `<button class="bord" data-a="details" data-id="${h(k)}">Ajouter des détails</button>` : `<button class="bord" data-a="${l.length > 1 ? 'voirgrp' : 'op'}" data-id="${h(l.length > 1 ? k : o.id)}">${l.length > 1 ? 'Une par une' : 'Détails'}</button>`}</div></div></div>`;
}
// ---------- À venir ----------
const prevus = () => C.prevus.filter(p => !p.supprime);
const planDe = o => prevus().find(p => p.id === o.prevu) || prevus().find(p => p.compte === o.compte && p.nature === o.nature && N.memeNom(p.nom, o.marchand));
/** Programme la suite d'une dépense ; elle-même compte comme la première échéance, déjà payée. */
function creerPrevu(o, freq, fin = '') {
  const id = N.nouvelId();
  C.prevus = [...C.prevus, { id, nom: o.marchand || (o.nature === 'contribution' ? 'Versement au compte joint' : nomCat(o.cat) || 'Dépense'), montant: Math.abs(o.montant), nature: o.nature, cat: o.cat, sous: o.sous, pour: [...o.pour], compte: o.compte, moyen: o.moyen, freq, debut: o.date, fin, arret: '', sautes: [], maj: maintenant(), ...(o.demo ? { demo: true } : {}) }];
  return id;
}
const listeFreq = () => Object.entries(N.FREQUENCES).filter(([i]) => i !== 'unique').map(([i, [n]]) => [i, n]);
const champsFreq = (f, fin) => `<div class="duo"><label>Se répète<select name="freq">${options(listeFreq(), f, 'Non')}</select></label><label>Jusqu'au (vide : sans fin)<input name="finRep" type="date" value="${fin || ''}"></label></div>`;
const suivi = () => { const j = aujourdhui(); return N.suivre(prevus(), ops, N.ajouterMois(j, -1), N.ajouterMois(j.slice(0, 7) + '-01', 12).slice(0, 7) + '-31'); };
const enRetard = S => S.filter(e => !e.op && e.date < aujourdhui());
const signaux = () => prevus().length ? enRetard(suivi()).length + N.alertes(prevus(), ops, aujourdhui()).length : 0;
const parAn = p => { const n = N.FREQUENCES[p.freq][1]; return n ? p.montant * 12 / n : p.montant; };
const jourCourt = d => jourFr(d, { day: 'numeric', month: 'short' }), jourAn = d => jourFr(d, { day: 'numeric', month: 'short', year: 'numeric' });
const icoPrevu = p => ico(p.nature === 'contribution' ? 'echange' : cat(p.cat)?.ico);
const ligneEch = (e, plus) => `<button class="op" data-a="prevu" data-id="${h(e.p.id)}">${plus === true ? ico('entree') : icoPrevu(e.p)}<span><strong>${h(e.p.nom)}</strong><small>${h([jourCourt(e.date), nomsPour(e.p.pour), N.FREQUENCES[e.p.freq][0].toLowerCase()].filter(Boolean).join(' · '))}</small></span><span class="m">${plus === true ? '+' : ''}${eur(e.montant)}</span></button>`;
function vAvenir() {
  const auj = aujourdhui(), tousP = prevus(), S = suivi(), dep = E.sens !== 'rev', rev = E.sens !== 'dep', PY = dep ? E.payeurs : E.payeurs.filter(i => i !== 'partenaire'), tout = PY.length >= comptes().length, Pa = i => tout || (PY.length ? PY : ['perso']).includes(i), dedans = Pa('joint') && PY.length > 1, garde = p => !N.entrePrevu(p) && Pa(p.compte) && !(dedans && p.nature === 'contribution'), entre = p => p.nature === 'contribution' ? Pa('joint') && !Pa(p.compte) : p.nature === 'transfert' ? Pa(p.compte) && !Pa('partenaire') : p.nature === 'revenu' && Pa(p.compte), tete = `<div class="tete"><div class="periode seul"><b>À venir</b></div>`;
  const prop = N.proposer(tousP, ops, C.ecartes), blocProp = prop.length ? `<h2>Repérées dans ton historique</h2><p class="doux">Ces paiements reviennent. Ajoute ceux qui vont continuer.</p>${prop.slice(0, 12).map(r => `<div class="op deux"><span><strong>${h(r.nom)}</strong><small>≈ ${eur(r.montant)}, ${N.FREQUENCES[r.freq][0].toLowerCase()} · dernière le ${jourAn(r.dernier)}</small></span><span><button class="lien" data-a="propAjout" data-id="${h(r.op.id)}" data-n="${r.freq}" data-v="${r.montant}">Ajouter</button><button class="lien" data-a="propNon" data-id="${h(r.op.id)}">Ignorer</button></span></div>`).join('')}` : '';
  const propR = N.proposerRevenus(tousP, ops, C.ecartes), blocR = propR.length ? `<h2>Revenu repéré</h2>${propR.map(r => `<div class="op deux"><span><strong>${h(majuscule(N.nomLisible(r.nom).toLowerCase()))}</strong><small>≈ ${eur(r.montant)}, tous les mois · dernier le ${jourAn(r.dernier)}</small></span><span><button class="lien" data-a="propRev" data-id="${h(r.op.id)}">Ajouter</button><button class="lien" data-a="propNon" data-id="${h(r.op.id)}">Ignorer</button></span></div>`).join('')}` : '', bouton = (r, c) => `<button class="${c}" data-a="${r ? 'revenu' : 'prevu'}" data-id="">Programmer ${r ? 'un revenu' : 'une dépense'}</button>`, tousB = !tousP.length || E.sens === 'deux', boutons = `<div class="pile">${tousB ? bouton(0, 'plein') + bouton(1, 'bord') : bouton(rev, 'plein')}</div>`;
  if (!tousP.length) return `${tete}<p style="text-align:center">Programme tes dépenses et tes revenus réguliers pour voir ce qui t'attend.</p></div><div class="corps">${boutons}${blocR}${blocProp}</div>`;
  const futur = S.filter(e => dep && !e.op && e.date >= auj && garde(e.p)), M = Array.from({ length: 12 }, (_, i) => N.ajouterMois(auj.slice(0, 7) + '-01', i).slice(0, 7)), T = M.map(m => futur.filter(e => e.date.startsWith(m))), t = T.map(l => l.reduce((s, e) => s + e.montant, 0)), FE = S.filter(e => rev && !e.op && e.date >= auj && entre(e.p)), TE = M.map(m => FE.filter(e => e.date.startsWith(m))), te = TE.map(l => l.reduce((s, e) => s + e.montant, 0)), E1 = rev && dep && te.some(Boolean), max = Math.max(1, ...t, ...te);
  const nomM = (m, long) => MOIS[+m.slice(5) - 1] + (long || m.slice(0, 4) !== auj.slice(0, 4) ? ' ' + m.slice(0, 4) : ''), ret = enRetard(S).filter(e => garde(e.p) || entre(e.p)), al = N.alertes(tousP, ops, auj);
  const deja = actives().filter(o => o.date.startsWith(M[0]) && Pa(o.compte)).reduce((s, o) => s - (['depense', 'remboursement'].includes(o.nature) || (o.nature === 'contribution' && !dedans) ? o.montant : 0), 0);
  const P = tousP.filter(garde).sort((a, b) => !!a.arret - !!b.arret || parAn(b) - parAn(a)), abo = P.filter(p => !p.arret && !p.fin && p.freq !== 'unique'), aboAn = abo.reduce((s, p) => s + parAn(p), 0);
  const PE = tousP.filter(p => rev && entre(p)).sort((a, b) => !!a.arret - !!b.arret || parAn(b) - parAn(a));
  const choix = `<div class="puces">${[['dep', 'Dépenses'], ['rev', 'Revenus'], ['deux', 'Les deux']].map(([i, n]) => `<button data-a="sens" data-id="${i}" aria-pressed="${E.sens === i}">${n}</button>`).join('')}</div>`, som = l => eur(l.reduce((a, b) => a + b, 0), false), mois0 = nomM(M[0]).toLowerCase();
  const gros = E.sens === 'rev' ? `<div class="gros">${eur(te[0], false)}</div><p style="text-align:center;margin:4px auto"><small>encore à recevoir en ${mois0}</small></p>` : `<div class="gros">${eur(t[0], false)}</div><p style="text-align:center;margin:4px auto"><small>encore à payer en ${mois0}<br>${eur(deja, false)} déjà dépensés, donc au moins ${eur(deja + t[0], false)} à la fin du mois${te[0] ? `<br>et ${eur(te[0], false)} encore à recevoir` : ''}</small></p>`;
  return `${tete}${choix}${gros}</div>
  <div class="corps"><div class="puces" style="margin-top:12px">${(dep ? [...comptes().map(([i, n]) => [i, i === 'perso' ? 'Payé par moi' : i === 'partenaire' ? `Payé par ${nomC('conjoint')}` : n]), ['tous', 'Tout']] : comptes().filter(([i]) => i !== 'partenaire')).map(([i, n]) => `<button data-a="payeur" data-id="${i}" aria-pressed="${i === 'tous' ? tout : !tout && Pa(i)}">${h(n)}</button>`).join('')}</div><small>Tu peux en choisir plusieurs.${dedans ? ' Les versements au compte joint ne sont pas comptés ici, pour ne rien compter deux fois.' : ''}</small>
  ${boutons}${rev ? blocR : ''}
  ${al.map(({ type, p, op }) => `<div class="carte"><p class="motif">${type === 'prix' ? `${h(p.nom)} : le dernier montant est de ${eur(Math.abs(op.montant))}, au lieu de ${eur(p.montant)}.` : `${h(p.nom)} est arrêté, mais ${eur(Math.abs(op.montant))} sont passés le ${jourCourt(op.date)}.`}</p><div class="duo">${type === 'prix' ? `<button class="bord" data-a="prix" data-id="${h(p.id)}" data-v="${Math.abs(op.montant)}" data-n="${op.date}">Mettre à jour</button>` : `<button class="bord" data-a="op" data-id="${h(op.id)}">Voir le paiement</button>`}<button class="bord" data-a="prix" data-id="${h(p.id)}" data-v="" data-n="${op.date}">C'est normal</button></div></div>`).join('')}
  ${ret.length ? `<h2>Passées, à confirmer</h2><p class="doux">La date est passée et je n'ai pas vu le paiement. S'il figure sur un relevé que tu vas importer, tu peux attendre.</p>${ret.map(e => `<div class="op deux"><span><strong>${h(e.p.nom)}</strong><small>${jourCourt(e.date)} · ${eur(e.montant)}</small></span><span><button class="lien" data-a="paye" data-id="${h(e.p.id)}" data-v="${e.date}">${garde(e.p) ? 'Payé' : 'Reçu'}</button><button class="lien" data-a="saute" data-id="${h(e.p.id)}" data-v="${e.date}">Pas cette fois</button></span></div>`).join('')}` : ''}
  <h2>Les 12 prochains mois${E1 ? '' : ` : ${som(dep ? t : te)}`}</h2>${E1 ? `<p class="doux legende"><i style="background:var(--an3)"></i>À recevoir ${som(te)} <i style="background:var(--accent)"></i>À payer ${som(t)}</p>` : ''}<div class="colonnes">${M.map((m, i) => `<button data-a="moisav" data-id="${m}" title="${nomM(m, true)} : ${eur(dep ? t[i] : te[i])}" aria-label="${nomM(m, true)} : ${E1 ? `${eur(te[i])} à recevoir, ` : ''}${eur(dep ? t[i] : te[i])}${E1 ? ' à payer' : ''}"><span>${rev ? `<i style="height:${te[i] / max * 100}%;background:var(--an3)"></i>` : ''}${dep ? `<i style="height:${t[i] / max * 100}%;background:var(--accent)"></i>` : ''}</span>${MOIS[+m.slice(5) - 1][0]}</button>`).join('')}</div>
  ${M.map((m, i) => T[i].length || TE[i].length ? `<details class="moisav" id="m-${m}"${i < 2 ? ' open' : ''}><summary><span>${nomM(m)}</span><b>${!dep ? eur(te[i], false) : te[i] ? `reste ${eur(te[i] - t[i], false)}` : eur(t[i], false)}</b></summary>${dep && te[i] ? `<p class="doux">À recevoir ${eur(te[i], false)}, à payer ${eur(t[i], false)}.</p>` : ''}${[...T[i], ...TE[i]].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).map(e => ligneEch(e, TE[i].includes(e))).join('')}</details>` : '').join('')}
  ${dep ? `<h2>Tout ce qui est programmé</h2>${abo.length ? `<p class="doux">Sans date de fin : ${eur(aboAn / 12, false)} par mois en moyenne, ${eur(aboAn, false)} par an.</p>` : ''}${P.map(p => `<button class="op${p.arret ? ' neutre' : ''}" data-a="prevu" data-id="${h(p.id)}">${icoPrevu(p)}<span><strong>${h(p.nom)}</strong><small>${h([p.arret ? `arrêté le ${jourAn(p.arret)}` : N.FREQUENCES[p.freq][0], p.fin && !p.arret ? `jusqu'au ${jourAn(p.fin)}` : '', nomsPour(p.pour)].filter(Boolean).join(' · '))}</small></span><span class="m">${eur(p.montant)}</span></button>`).join('') || '<p class="doux">Rien pour ce choix.</p>'}` : PE.length ? '' : '<p class="doux">Aucun revenu programmé pour ce choix.</p>'}${PE.length ? `<h2>Argent à recevoir</h2>${PE.map(p => `<button class="op${p.arret ? ' neutre' : ''}" data-a="prevu" data-id="${h(p.id)}">${ico('entree')}<span><strong>${h(p.nom)}</strong><small>${h([p.arret ? `arrêté le ${jourAn(p.arret)}` : N.FREQUENCES[p.freq][0], p.nature === 'revenu' ? '' : `de ${nomC('conjoint')}`].filter(Boolean).join(' · '))}</small></span><span class="m">+${eur(p.montant)}</span></button>`).join('')}` : ''}
  ${dep ? blocProp : ''}</div>`;
}
const resumePrevu = p => { if (!p.montant || !p.debut) return ''; if (p.fin && p.fin < p.debut) return 'La dernière échéance est avant la première.'; const l = N.echeances(p, p.debut, p.fin || p.debut); return p.freq === 'unique' ? `${eur(p.montant)} le ${jourFr(p.debut)}.` : p.fin ? `${l.length} échéance${l.length > 1 ? 's' : ''}, ${eur(l.length * p.montant)} au total, la dernière le ${jourFr(l.at(-1))}.` : `Continue jusqu'à ce que tu l'arrêtes : ${eur(parAn(p))} par an.`; };
function feuillePrevu(p) {
  const o = p || {}, neuf = !C.prevus.some(x => x.id === o.id);
  ouvrirFeuille(`${titre(neuf ? 'Programmer une dépense' : 'Dépense programmée')}<form id="fprevu" data-id="${neuf ? '' : h(o.id)}"><label>Nom (celui du relevé si possible)<input name="nom" required maxlength="80" value="${h(o.nom)}" placeholder="Claude, impôts, salle de sport…"></label>
  <div class="duo"><label>Montant (€)<input name="montant" inputmode="decimal" required value="${o.montant ? (o.montant / 100).toFixed(2).replace('.', ',') : ''}"></label><label>Fréquence<select name="freq">${options([...listeFreq(), ['unique', N.FREQUENCES.unique[0]]], o.freq || 'mensuel')}</select></label>
  <label>Première échéance<input name="debut" type="date" required value="${o.debut || aujourdhui()}"></label><label>Dernière (vide : sans fin)<input name="fin" type="date" value="${o.fin || ''}"></label></div><p class="question" id="resume">${resumePrevu({ freq: 'mensuel', debut: aujourdhui(), ...o })}</p>
  <label>Nature<select name="nature">${options([['depense', 'Dépense'], ['contribution', 'Versement au compte joint']], o.nature || 'depense')}</select></label><label>Type d'achat<select name="cat">${options(C.cats.map(x => [x.id, x.nom]), o.cat, 'À classer')}</select></label>
  <fieldset><legend>Pour qui</legend>${C.membres.map(m => `<label><input type="checkbox" name="pour" value="${h(m)}"${o.pour?.includes(m) ? ' checked' : ''}>${h(nomC(m))}</label>`).join('')}</fieldset>
  <div class="duo"><label>Qui paie<select name="compte">${options(comptes(), o.compte || 'perso')}</select></label><label>Comment<select name="moyen">${options(moyens(), o.moyen || 'cb')}</select></label></div>
  <div class="pile"><button class="plein">Enregistrer</button>${neuf ? '' : `<button type="button" class="bord" data-a="arreter" data-id="${h(o.id)}">${o.arret ? 'Reprendre' : "Arrêter à partir d'aujourd'hui"}</button><button type="button" class="bord danger" data-a="supprevu" data-id="${h(o.id)}">Supprimer de la liste</button>`}</div>${neuf ? '' : '<p class="doux">Modifier ou supprimer ne touche pas aux paiements déjà enregistrés.</p>'}</form>`);
}
function feuilleRevenu(p) {
  const o = p || {}, neuf = !C.prevus.some(x => x.id === o.id), lui = o.nature === 'contribution' || o.nature === 'transfert', k = o.nature === 'contribution' ? 'joint' : o.compte || 'perso';
  ouvrirFeuille(`${titre(neuf ? 'Programmer un revenu' : 'Argent à recevoir')}<form id="frevenu" data-id="${neuf ? '' : h(o.id)}"><label>Nom (celui du relevé si possible)<input name="nom" required maxlength="80" value="${h(o.nom)}" placeholder="Salaire, versement…"></label>
  <div class="duo"><label>Montant (€)<input name="montant" inputmode="decimal" required value="${o.montant ? (o.montant / 100).toFixed(2).replace('.', ',') : ''}"></label><label>Fréquence<select name="freq">${options([...listeFreq(), ['unique', N.FREQUENCES.unique[0]]], o.freq || 'mensuel')}</select></label>
  <label>Prochaine date<input name="debut" type="date" required value="${o.debut || aujourdhui()}"></label><label>Dernière (vide : sans fin)<input name="fin" type="date" value="${o.fin || ''}"></label></div>
  <label>Arrive sur<select name="compte">${options(comptes().filter(([i]) => i !== 'partenaire'), k)}</select></label><label>C'est<select name="de">${options([['revenu', 'Un revenu (salaire, prime…)'], ['conjoint', `Un versement de ${nomC('conjoint')}, pas un revenu`]], lui ? 'conjoint' : 'revenu')}</select></label>
  <div class="pile"><button class="plein">Enregistrer</button>${neuf ? '' : `<button type="button" class="bord" data-a="arreter" data-id="${h(o.id)}">${o.arret ? 'Reprendre' : "Arrêter à partir d'aujourd'hui"}</button><button type="button" class="bord danger" data-a="supprevu" data-id="${h(o.id)}">Supprimer de la liste</button>`}</div>${neuf ? '' : "<p class=\"doux\">Modifier ou supprimer ne touche pas à l'argent déjà reçu.</p>"}</form>`);
}
async function majPrevus(l) { C.prevus = l; C.modifs++; await ecrire(); }
const changer = (id, x) => C.prevus.map(p => p.id === id ? { ...p, ...x, maj: maintenant() } : p);
const AXES = { cat: "Type d'achat", sous: 'Détail du type', pour: 'Pour qui (à parts égales)', ensemble: 'Pour qui (ensemble)', contexte: 'Contexte', voyage: 'Voyage', marchand: 'Commerçant', compte: 'Qui paie (compte)', moyen: 'Moyen de paiement' };
const libelleAxe = (axe, k) => axe === 'cat' ? nomCat(k) : axe === 'compte' || axe === 'moyen' ? nomC(k) : axe === 'pour' || axe === 'ensemble' ? (k.split('+').every(p => C.libelles[p]) ? nomsPour(k.split('+')) : k) : k;
const VUES = () => ({ moi: ['Moi, perso', 'Ce que tu paies, rien que pour toi.'], famille: ['Famille, payé par moi', 'Ce que tu paies pour la famille : achats pour d\'autres que toi, et versements au compte joint.'], nous: [`${nomC('conjoint')} / moi`, 'Toutes les dépenses familiales, peu importe qui paie. Les achats strictement perso sont exclus.'], personne: ['Par personne', 'Tout ce qui est acheté pour cette personne, peu importe qui paie. Un achat pour plusieurs est divisé en parts égales.'], marchand: ['Par commerçant', 'Tout ce qui est acheté chez ce commerçant, peu importe qui paie et pour qui.'], tout: ['Tout', 'Toutes les dépenses enregistrées. Le versement au compte joint ne compte que pour la part sans détail.'] });
/** Chaque année garde sa couleur, quelle que soit la sélection. */
const teinte = a => `var(--an${((a - 2025) % 4 + 4) % 4})`;
const variation = (n, p) => p > 0 ? `${n >= p ? '+' : '−'}${Math.abs(Math.round((n - p) / p * 100))} %` : '';
function etat(sel) {
  const e = N.etatFamille(sel), T = [['moi', e.moi], ['conjoint', e.conjoint]].map(([i, x]) => [i, x, x.direct + x.verse]), tot = T.reduce((s, x) => s + Math.max(0, x[2]), 0);
  return `<div class="carte"><h2>Qui finance la famille ?</h2>${T.map(([i, , t]) => `<div class="barre"><span>${h(nomC(i))}</span><b>${eur(t, false)}${tot ? ` · ${Math.round(Math.max(0, t) / tot * 100)} %` : ''}</b><div><i style="width:${tot ? Math.max(0, t) / tot * 100 : 0}%"></i></div></div>`).join('')}
  <table><tr><th></th>${T.map(x => `<th>${h(nomC(x[0]))}</th>`).join('')}</tr><tr><td>Payé directement</td>${T.map(x => `<td>${eur(x[1].direct, false)}</td>`).join('')}</tr><tr><td>Versé au compte joint</td>${T.map(x => `<td>${eur(x[1].verse, false)}</td>`).join('')}</tr></table>
  <p class="doux">Achats faits avec le compte joint : ${eur(e.joint, false)}, pour ${eur(e.moi.verse + e.conjoint.verse, false)} versés. Seules les dépenses de ${h(nomC('conjoint'))} que tu as saisies sont comptées.</p></div>`;
}
/** Entrées et sorties de la période choisie, sur mes comptes : résumé dans l'analyse, détail dans une feuille. */
const fluxDe = l => N.flux(l, nomC('conjoint'));
const lignesFlux = f => [['Revenus', f.entrees], ...(f.recu ? [[`Reçu de ${h(nomC('conjoint'))}`, f.recu]] : []), ['Dépenses payées par moi', -f.depenses], ['Versé au compte joint', -f.verse], ...(f.especes ? [["Espèces retirées, sans détail", -f.especes]] : [])].map(([a, x]) => `<tr><td>${a}</td><td>${x > 0 ? '+' : ''}${eur(x, false)}</td></tr>`).join('') + (f.entrees ? `<tr><td><b>${f.reste < 0 ? 'Dépensé en plus' : 'Reste'}</b></td><td><b>${eur(Math.abs(f.reste), false)}</b></td></tr>` : '');
function carteFlux() {
  const f = fluxDe(actives().filter(dansPeriode)); if (!f.entrees && !f.depenses && !f.verse) return '';
  return `<div class="carte"><h2>Mes entrées et sorties</h2><table>${lignesFlux(f)}</table>${f.entrees ? '' : `<p class="doux">Aucun revenu enregistré en ${nomPeriode()}. Il apparaîtra avec le relevé de ton compte.</p>`}<div class="pile"><button class="bord" data-a="flux">Voir mes revenus</button></div></div>`;
}
const estRevenuDe = (o, k) => o.nature === 'revenu' && o.compte === 'perso' && o.motif !== 'paypal' && dansPeriode(o) && !fluxDe([o]).recu && N.nomCommercant(o.marchand) === k;
function feuilleFlux() {
  const l = actives(), f = fluxDe(l.filter(dansPeriode)), avant = fluxDe(l.filter(o => o.date.startsWith(E.mois ? `${E.an - 1}-${String(E.mois).padStart(2, '0')}` : `${E.an - 1}`)));
  const M = MOIS.map((m, i) => [m, fluxDe(l.filter(o => o.date.startsWith(`${E.an}-${String(i + 1).padStart(2, '0')}`)))]).filter(([, x]) => x.entrees || x.depenses || x.verse), plein = M.filter(([, x]) => x.entrees), moy = plein.reduce((s, [, x]) => s + x.reste, 0) / (plein.length || 1), S = [...f.sources].sort((a, b) => b[1] - a[1]);
  // Noms qui commencent par les deux mêmes mots (« Institut Prova Roma », « Institut Prova Italia ») : sans doute la même source.
  const pareils = new Map(); for (const x of N.clesVues(l.filter(o => o.nature === 'revenu' && o.compte === 'perso' && !fluxDe([o]).recu))) { const k = x.k.split(' ').slice(0, 2).join(' '); if (k.includes(' ')) (pareils.get(k) || pareils.set(k, new Set()).get(k)).add(N.nomDeCle(x.k)); }
  const reunir = [...pareils].filter(([, x]) => x.size > 1);
  ouvrirFeuille(`${titre('Mes entrées et sorties')}<p class="doux" style="text-align:center">${majuscule(nomPeriode())}</p><table>${lignesFlux(f)}</table>${E.mois && avant.entrees && f.entrees ? `<p class="doux">Revenus en ${nomPeriode().replace(E.an, E.an - 1)} : ${eur(avant.entrees, false)}.</p>` : ''}
  <h2>D'où vient l'argent</h2>${S.map(([k, x]) => { const L = l.filter(o => estRevenuDe(o, k)).sort((a, b) => b.date.localeCompare(a.date)); return `<details class="source"${S.length === 1 || L.length === 1 ? ' open' : ''}><summary><span>${h(majuscule(k || 'Sans nom'))} <small>× ${L.length}</small></span><b>${eur(x)}</b></summary>${L.map(o => `<button class="op neutre" data-a="op" data-id="${h(o.id)}">${icoOp(o)}<span><strong>${jourFr(o.date, { day: 'numeric', month: 'long', year: 'numeric' })}</strong><small>${h(N.motifVirement(o) || o.note || 'Sans motif sur le relevé')}</small></span><span class="m">+${eur(o.montant)}</span></button>`).join('')}<button class="lien" data-a="voirrev" data-id="${h(k)}">Voir dans les opérations</button></details>`; }).join('') || '<p class="doux">Aucun revenu sur cette période.</p>'}${reunir.map(([k, x]) => `<div class="pile"><button class="bord" data-a="rapp" data-rev="1" data-id="${h([...x][0])}" data-v="${h(k)}">Réunir les ${x.size} noms « ${h(majuscule(k))} »</button></div>`).join('')}${f.aVerifier ? `<p class="motif">${f.aVerifier} revenu${f.aVerifier > 1 ? 's' : ''} à vérifier : le total peut encore changer.</p>` : ''}
  <h2>${E.an}, mois par mois</h2><table><tr><th>Mois</th><th>Entrées</th><th>Sorties</th><th>Reste</th></tr>${M.map(([m, x]) => `<tr><td>${m}</td><td>${eur(x.entrees + x.recu, false)}</td><td>${eur(x.entrees + x.recu - x.reste, false)}</td><td>${x.entrees ? eur(x.reste, false) : '–'}</td></tr>`).join('')}</table>${plein.length > 1 ? `<p>En moyenne, ${moy < 0 ? 'tu dépenses' : 'il te reste'} <b>${eur(Math.abs(moy), false)}</b> ${moy < 0 ? 'de plus que ce qui rentre, chaque mois' : 'par mois'}, sur ${plein.length} mois avec un revenu.</p>` : ''}
  <p class="doux">Seulement tes comptes : ni le salaire de ${h(nomC('conjoint'))}, ni les achats payés avec le compte joint. Les remboursements sont déduits des dépenses et l'argent déplacé entre tes comptes ne compte pas. « Sorties » = dépenses, versements au compte joint et espèces sans détail.</p>`);
}
/** Années affichées, mois comparables et données manquantes : la base commune des écrans d'analyse. */
function cadre(l) {
  const auj = aujourdhui(), mm = E.mois && String(E.mois).padStart(2, '0');
  const toutes = [...new Set(l.map(o => +o.date.slice(0, 4)))].sort(), Y = (E.annees ? toutes.filter(a => E.annees.has(a)) : toutes).slice(-4), base = E.mois ? l.filter(o => o.date.slice(5, 7) === mm) : l;
  const jm = N.memesMois(base, Y, auj), nm = Object.keys(jm).sort(), utile = Y.length > 1 && nm.length > 0 && base.some(o => Y.includes(+o.date.slice(0, 4)) && !N.dansMois(o, jm)), memes = utile && E.memes;
  return { toutes, Y, base, jm, nm, utile, memes, vide: Y.map(a => !base.some(o => +o.date.slice(0, 4) === a)), de: (x, a) => x.filter(o => +o.date.slice(0, 4) === a && (!mm || o.date.slice(5, 7) === mm) && (!memes || N.dansMois(o, jm))) };
}
const parMois = (l, a, V) => { const t = Array(12).fill(0); for (const o of l) if (+o.date.slice(0, 4) === a) t[+o.date.slice(5, 7) - 1] += N.effet(o, V); return t; };
const choixAnnees = ({ toutes, Y }) => `<h2>Comparer les années</h2><div class="annees">${toutes.length > 1 ? `<label><input type="checkbox" id="an-tout" ${!E.annees || toutes.every(a => E.annees.has(a)) ? 'checked' : ''}>Toutes</label>` : ''}${toutes.map(a => `<label><input type="checkbox" id="an-${a}" data-annee="${a}" ${Y.includes(a) ? 'checked' : ''}><i style="background:${teinte(a)}"></i>${a}</label>`).join('')}</div>${toutes.length > 4 ? '<small>Quatre années affichées au maximum.</small>' : ''}`;
function colonnes({ Y }, T) {
  const max = Math.max(1, ...T.flat());
  return `<h2>Mois par mois</h2><div class="colonnes">${MOIS.map((m, i) => { const t = `${m} : ${Y.map((a, y) => `${eur(T[y][i])} en ${a}`).join(', ')}`; return `<button data-a="mois" data-id="${i + 1}" aria-pressed="${E.mois === i + 1}" title="${t}" aria-label="${t}"><span>${Y.map((a, y) => `<i style="height:${Math.max(0, T[y][i] / max * 100)}%;background:${teinte(a)}"></i>`).join('')}</span>${m[0]}</button>`; }).join('')}</div>
  <small>${E.mois ? `${MOIS[E.mois - 1]} : ${Y.map((a, y) => `${eur(T[y][E.mois - 1])} en ${a}`).join(', ')}. <button class="lien" data-a="toutan">Revenir à l'année</button>` : 'Touche un mois pour le détailler.'}</small>`;
}
function caseMemes({ Y, nm, jm, utile, memes, vide }) {
  const listeMois = nm.length > 2 && +nm.at(-1) - +nm[0] === nm.length - 1 ? `de ${MOIS[+nm[0] - 1].toLowerCase()} à ${MOIS[+nm.at(-1) - 1].toLowerCase()}` : nm.map(m => MOIS[+m - 1].toLowerCase()).join(', '), coupeR = Object.values(jm).some(j => j !== '31');
  return `${utile ? `<label class="case"><input type="checkbox" id="memes" ${memes ? 'checked' : ''}>${nm.length === 12 ? "Comparer jusqu'au même jour de l'année" : `Comparer seulement les mêmes mois (${listeMois}${coupeR ? ', au même jour' : ''})`}</label>` : ''}${vide.some(Boolean) ? `<p class="doux">Aucune donnée en ${Y.filter((_, i) => vide[i]).join(', ')} sur cette période.</p>` : ''}`;
}
const variantes = (R, dernier) => [...new Set(R.flatMap(r => [...r.keys()]))].map(k => [k, R.map(r => r.get(k) || 0)]).sort((a, b) => (a[0] === dernier) - (b[0] === dernier) || b[1].at(-1) - a[1].at(-1) || Math.max(...b[1]) - Math.max(...a[1]));
/** Une barre par année et par ligne. tot : totaux par année, pour afficher la part de chaque ligne. */
function barres(v, { Y, vide }, { nom, act = 'detail', titreAct = () => false, tot, choisi }) {
  const mv = Math.max(1, ...v.flatMap(x => x[1])), att = k => `data-a="${act}" data-id="${h(k)}"`;
  return v.map(([k, x]) => `<div class="groupe${choisi === k ? ' choisi' : ''}">${titreAct(k) ? `<button class="nomg" ${att(k)}${tot ? ` aria-pressed="${choisi === k}"` : ''}><strong>${h(nom(k))}</strong><em>${choisi === k ? '✕' : '›'}</em></button>` : `<strong>${h(nom(k))}</strong>`}${Y.map((a, y) => vide[y] ? '' : `<button ${att(k)} data-an="${a}"><span>${a}</span><div><i style="width:${Math.max(0, x[y] / mv * 100)}%;background:${teinte(a)}"></i></div><b>${eur(x[y], false)}</b><small>${tot ? (tot[y] > 0 ? `${Math.round(x[y] / tot[y] * 100)} %` : '') : y && !vide[y - 1] ? variation(x[y], x[y - 1]) : ''}</small></button>`).join('')}</div>`).join('');
}
const nomPayeur = k => k === 'perso' ? nomC('moi') : k === 'partenaire' ? nomC('conjoint') : nomC(k);
const nomFiche = f => nomCat(f.cat) || f.cat;
/** Période choisie dans l'analyse : un mois, ou l'année entière. */
const dansPeriode = o => o.date.startsWith(E.mois ? `${E.an}-${String(E.mois).padStart(2, '0')}` : `${E.an}`), nomPeriode = () => (E.mois ? MOIS[E.mois - 1].toLowerCase() + ' ' : '') + E.an;
/** La fiche garde la période choisie. Un mois s'affiche seul ; les autres années viennent si on coche « Comparer ». */
const compareFiche = f => f.cmp ?? !E.mois;
const cadreFiche = (l, f) => { const K = cadre(l); return compareFiche(f) ? K : { ...K, Y: [E.an], vide: [false], memes: false, utile: false, de: (x, a) => x.filter(o => +o.date.slice(0, 4) === a && (!E.mois || +o.date.slice(5, 7) === E.mois)) }; };
/** Fiche d'une catégorie : qui a payé, pour qui, puis le détail. Les deux premiers blocs se filtrent l'un l'autre. */
function vFiche() {
  const f = E.fiche, l = actives(), K = cadreFiche(l, f), { Y } = K, cmp = compareFiche(f), V = N.vueCroisee(f), tout = N.vueCroisee({}), vues = VUES();
  const sel = N.croiser(l, f), somme = (x, v) => x.reduce((s, o) => s + N.effet(o, v), 0), parAn = (x, v) => Y.map(a => somme(K.de(x, a), v));
  const vent = (x, axe, v, dernier) => variantes(Y.map(a => N.ventiler(K.de(x, a), axe, v)), dernier);
  const t = parAn(sel, V), per = sel.filter(dansPeriode), tp = somme(per, V), av = N.comparer(E.mois ? sel.filter(o => +o.date.slice(5, 7) === E.mois) : sel, E.an, V, aujourdhui()), nbMois = new Set(l.filter(dansPeriode).map(o => o.date.slice(0, 7))).size;
  const pay = N.croiser(l, f, 'compte'), dest = N.croiser(l, f, 'qui'), axeQui = f.rep ? 'pour' : 'ensemble', vPay = vent(pay, 'compte', V), vQui = vent(dest, axeQui, tout, 'Non précisé');
  const vSous = vent(sel, 'sous', V, 'Non précisé'), vMar = vent(sel, 'marchand', V), sp = sel.filter(N.sansPour).length, nb = per.length;
  const qui = f.qui && libelleAxe(axeQui, f.qui);
  return `<div class="tete"><div class="periode"><button data-a="ficheRetour" aria-label="Revenir à l'analyse">‹</button><b>${h(nomFiche(f))}</b></div><div class="gros">${eur(tp, false)}</div><p style="text-align:center;margin:4px auto"><small>${nomPeriode()}${f.compte ? `, payé par ${h(f.compte === 'perso' ? nomPayeur(f.compte).toLowerCase() : nomPayeur(f.compte))}` : ''}${qui ? `, ${f.qui === 'Non précisé' ? 'sans destinataire' : `pour ${h(f.qui === 'moi' ? qui.toLowerCase() : qui)}${f.rep ? f.qui === 'moi' ? ' (ma part)' : ' (sa part)' : ''}`}` : ''}${!E.mois && nbMois > 1 ? `<br>${eur(tp / nbMois, false)} par mois en moyenne, sur ${nbMois} mois` : ''}${av.mois.length && av.p > 0 ? `<br>${variation(av.n, av.p)} par rapport à ${E.an - 1} (${eur(av.p, false)}${av.n !== tp ? ', sur la même période' : ''})` : ''}</small></p></div>
  <div class="corps">${f.compte || f.qui ? `<div class="puces" style="margin-top:12px">${f.compte ? `<button data-a="ficheCompte" data-id="${h(f.compte)}" aria-pressed="true">Payé par ${h(nomPayeur(f.compte))} ✕</button>` : ''}${qui ? `<button data-a="ficheQui" data-id="${h(f.qui)}" aria-pressed="true">${f.qui === 'Non précisé' ? 'Non précisé' : 'Pour ' + h(qui)} ✕</button>` : ''}</div>` : ''}
  ${['moi', 'famille', 'nous'].includes(E.vue) ? `<p class="doux">Ici, tous les payeurs et toutes les personnes sont comptés. Le total peut donc dépasser celui de « ${h(vues[E.vue][0])} ».</p>` : ''}
  ${K.toutes.length > 1 ? `<label class="case" style="margin-top:14px"><input type="checkbox" id="fcmp"${cmp ? ' checked' : ''}>Comparer avec les autres années</label>` : ''}${cmp ? choixAnnees(K) + caseMemes(K) : ''}
  <h2>Qui a payé</h2>${barres(vPay, K, { nom: nomPayeur, act: 'ficheCompte', titreAct: () => true, tot: parAn(pay, V), choisi: f.compte }) || '<p class="doux">Rien sur cette période.</p>'}
  <h2>Pour qui</h2><div class="puces"><button data-a="ficheRep" data-id="" aria-pressed="${!f.rep}">Tel que saisi</button><button data-a="ficheRep" data-id="1" aria-pressed="${!!f.rep}">Réparti par personne</button></div>${f.rep ? '<p class="doux">Les achats pour plusieurs sont divisés en parts égales.</p>' : ''}
  ${barres(vQui, K, { nom: k => libelleAxe(axeQui, k), act: 'ficheQui', titreAct: () => true, tot: parAn(dest, tout), choisi: f.qui }) || '<p class="doux">Rien sur cette période.</p>'}
  ${sp ? `<p class="motif">${sp} dépense${sp > 1 ? 's' : ''} de cette catégorie sans « pour qui », toutes périodes. <button class="lien" data-a="fichePour">Préciser</button></p>` : ''}
  <div class="pile"><button class="plein" data-a="ficheOps"${nb ? '' : ' disabled'}>Voir ${nb > 1 ? `les ${nb} opérations` : nb ? "l'opération" : 'les opérations'}${E.mois ? ` de ${nomPeriode()}`.replace(/ de (?=[ao])/, " d'") : ` de ${E.an}`}</button></div>
  ${colonnes(K, Y.map(a => parMois(sel, a, V)))}
  ${vSous.length > 1 ? `<h2>Détail du type</h2>${barres(vSous, K, { nom: k => k, act: 'ficheSous', tot: t })}` : ''}
  ${vMar.length ? `<h2>Principaux commerçants</h2>${barres(vMar.slice(0, 10), K, { nom: k => k, act: 'ficheMar', tot: t })}` : ''}</div>`;
}
/** Nombre d'achats de la période et moyenne par mois de l'année. */
function bilanMar(l, sel, V) {
  const x = sel.filter(o => o.nature === 'depense' && N.effet(o, V)), n = x.length, t = sel.reduce((s, o) => s + N.effet(o, V), 0), m = new Set(sel.map(o => o.date.slice(0, 7))).size;
  return n ? `<br>${n} achat${n > 1 ? 's' : ''}${!E.mois && m > 1 ? `, ${eur(t / m, false)} par mois en moyenne sur ${m} mois` : ''}` : '<br>aucun achat sur cette période';
}
/** Personne ou commerçant choisi dans la vue d'analyse. */
const persA = () => E.vue === 'marchand' ? E.marA ??= classeMar()[0]?.[0] : E.pers;
/** Commerçants du plus gros total au plus petit : sur l'année affichée d'abord, puis les autres. */
function classeMar() {
  const t = new Map(), an = String(E.an || ''); for (const o of actives()) if (o.nature === 'depense' || o.nature === 'remboursement') { const k = nomVerif(o), x = t.get(k) || t.set(k, [k, 0, 0]).get(k); x[2] -= o.montant; if (o.date.startsWith(an)) x[1] -= o.montant; }
  return [...t.values()].filter(x => x[0] !== 'Sans nom').sort((a, b) => b[1] - a[1] || b[2] - a[2]);
}
function pucesMar() {
  const l = classeMar(), v = l.slice(0, 7).map(x => x[0]); if (E.marA && !v.includes(E.marA)) v.unshift(E.marA);
  return `<label class="champ-mar">Commerçant<input id="qana" type="search" autocomplete="off" placeholder="Tape les premières lettres, ex. Vin"></label><div id="lana"></div><div class="puces" style="margin-top:8px">${v.map(k => `<button data-a="marA" data-id="${h(k)}" aria-pressed="${E.marA === k}">${h(majuscule(k))}</button>`).join('')}${l.length > 7 ? `<button data-a="autreMar">Toute la liste (${l.length})</button>` : ''}</div>`;
}
const listeMarA = (q, max = 80) => { const m = N.sansAccent(q), l = classeMar().filter(x => !m || N.sansAccent(x[0]).includes(m)).sort((a, b) => debut(b[0], m) - debut(a[0], m)); return l.slice(0, max).map(x => `<button type="button" class="march" data-a="marA" data-id="${h(x[0])}">${h(majuscule(x[0]))}<small>${eur(x[1])} en ${E.an}</small></button>`).join('') + (l.length > max ? `<p class="doux">Et ${l.length - max} autres : précise le nom.</p>` : '') || '<p class="doux">Aucun commerçant avec ce nom.</p>'; };
function vAnalyse() {
  if (E.fiche) return vFiche();
  const tousL = actives(), l = E.cpt ? tousL.filter(o => o.compte === E.cpt) : tousL, V = { vue: E.vue, pers: persA(), J: N.moisJoint(ops) }, vues = VUES();
  if (!tousL.length) return `<div class="corps"><h1 style="padding:14px 0">Analyse</h1><p class="vide">Tes analyses apparaîtront dès la première dépense.</p></div>`;
  const an = E.an ??= +tousL.reduce((m, o) => o.date > m ? o.date : m, '').slice(0, 4), mm = E.mois && String(E.mois).padStart(2, '0');
  const per = o => o.date.startsWith(E.mois ? `${an}-${mm}` : `${an}`), selT = tousL.filter(per), sel = l.filter(per), b = N.bilan(sel, V), auj = aujourdhui(), sp = sel.filter(o => N.sansPour(o) && (o.compte === 'perso' || E.vue === 'personne'));
  const cmp = N.comparer(E.mois ? l.filter(o => o.date.slice(5, 7) === mm) : l, an, V, auj);
  const K = cadre(l), { Y, jm, base, memes } = K, T = Y.map(a => parMois(l, a, V));
  const R = Y.map(a => N.ventiler(base.filter(o => +o.date.slice(0, 4) === a && (!memes || N.dansMois(o, jm))), E.axe, V));
  const v = [...new Set(R.flatMap(r => [...r.keys()]))].map(k => [k, R.map(r => r.get(k) || 0)]).sort((a, b) => b[1].at(-1) - a[1].at(-1) || Math.max(...b[1]) - Math.max(...a[1])), mv = Math.max(1, ...v.flatMap(x => x[1]));
  const cm = cmp.mois.length === 1 ? MOIS[+cmp.mois[0] - 1].toLowerCase() : `${cmp.mois.length} mois présents dans les deux années`, coupe = `${an}-` === auj.slice(0, 5) && cmp.mois.includes(auj.slice(5, 7));
  const vides = E.mois ? [] : MOIS.filter((_, i) => !l.some(o => o.date.startsWith(`${an}-${String(i + 1).padStart(2, '0')}`)) && `${an}-${String(i + 1).padStart(2, '0')}` <= auj.slice(0, 7));
  const rec = N.recurrents(l.filter(o => N.effet(o, V) && o.date <= `${an}-12-31` && o.date > `${an - 1}-06-30`));
  const parC = N.ventiler(selT, 'compte', V), cpts = comptes().map(([i, n]) => [i, n, parC.get(i) || 0]).filter(x => x[2] || x[0] === E.cpt), tc = cpts.reduce((s, x) => s + Math.max(0, x[2]), 0) || 1, mc = Math.max(1, ...cpts.map(x => x[2]));
  const top = [...N.ventiler(sel, 'cat', V)].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), tt = top.reduce((s, x) => s + x[1], 0), gros = sel.filter(o => o.nature === 'depense' && N.effet(o, V) > 0).sort((a, b) => N.effet(b, V) - N.effet(a, V)).slice(0, 5);
  // Part de chaque compte dans une barre : les remboursements qui dépassent les achats d'un compte ne donnent pas de part.
  const PC = cpts.filter(x => !E.cpt || x[0] === E.cpt).map(([i, n]) => [i, n, N.ventiler(sel.filter(o => o.compte === i), 'cat', V)]);
  const parts = K => { const p = PC.map(([i, n, m]) => [i, n, K.reduce((s, k) => s + (m.get(k) || 0), 0)]).filter(x => x[2] > 0), t = p.reduce((s, x) => s + x[2], 0) || 1; return { barre: p.map(([i, , x]) => `<u class="c-${i}" style="width:${x / t * 100}%"></u>`).join(''), texte: !E.cpt && p.length > 1 ? p.map(([, n, x]) => `${h(n)} ${eur(x, false)}`).join(' · ') : '' }; };
  // On détaille jusqu'à ce que le reste pèse moins de 10 % (au moins 5 lignes), ou tout si elle le demande.
  let nt = Math.min(5, top.length); const somme = l => l.reduce((s, x) => s + x[1], 0); while (nt < top.length && somme(top.slice(nt)) > tt * .1) nt++; if (nt >= top.length - 1) nt = top.length;
  const pliable = nt < top.length; if (E.toutTop) nt = top.length;
  const reste = somme(top.slice(nt)), rang = (n, x, k, K = [k], P = parts(K)) => `<${k ? `button data-a="${k === '+' ? 'toutTop' : 'topcat'}" data-id="${h(k)}"` : 'div'} class="top"><span>${h(n)}</span><b>${eur(x, false)}</b><small>${Math.round(x / tt * 100)} %</small><i class="parts" style="width:${Math.min(100, Math.max(1, x / top[0][1] * 100))}%">${P.barre}</i>${P.texte ? `<small class="rep">${P.texte}</small>` : ''}</${k ? 'button' : 'div'}>`;
  const ceMois = E.mois === +auj.slice(5, 7) && an === +auj.slice(0, 4);
  return `<div class="tete"><div class="puces periodes"><button data-a="periode" data-id="mois" aria-pressed="${ceMois}">Ce mois</button><button data-a="periode" data-id="an" aria-pressed="${!E.mois}">Année</button></div><div class="periode"><button data-a="an" data-id="-1" aria-label="Période précédente">‹</button><b>${E.mois ? MOIS[E.mois - 1] + ' ' : ''}${an}</b><button data-a="an" data-id="1" aria-label="Période suivante">›</button></div>
  <div class="gros">${eur(b.net, false)}</div><p style="text-align:center;margin:4px auto"><small>${h(E.vue === 'personne' && E.pers === 'couple' ? 'en couple' : E.vue === 'personne' ? 'pour ' + nomC(E.pers) : E.vue === 'marchand' ? 'chez ' + majuscule(E.marA || '') : vues[E.vue][0])}${E.cpt ? ` · ${h(nomC(E.cpt))}` : ''}${E.vue === 'marchand' ? bilanMar(l, sel, V) : ''}${cmp.mois.length ? `<br>${variation(cmp.n, cmp.p)} par rapport à ${an - 1} (${eur(cmp.n, false)} contre ${eur(cmp.p, false)}, sur ${cm}${coupe ? ', au même jour' : ''})` : ''}</small></p></div>
  <div class="corps"><div class="puces" style="margin-top:12px">${Object.entries(vues).map(([i, [n]]) => `<button data-a="vue" data-id="${i}" aria-pressed="${E.vue === i}">${h(n)}</button>`).join('')}</div>${E.vue === 'personne' ? `<div class="pour rang" style="margin-top:8px">${[...C.membres, 'couple'].map(m => `<button data-a="pers" data-id="${h(m)}" aria-pressed="${E.pers === m}">${h(nomC(m))}</button>`).join('')}</div>` : E.vue === 'marchand' ? pucesMar() : ''}
  <p class="doux">${E.vue === 'personne' && E.pers === 'couple' ? `Les achats pour ${h(nomC('moi').toLowerCase())} et ${h(nomC('conjoint'))} seulement, en entier. Ils comptent aussi pour moitié dans le total de chacun.` : vues[E.vue][1]}${E.vue === 'personne' && E.pers !== 'couple' ? ` Dont ${eur(sel.reduce((s, o) => s + (o.pour.length === 1 ? N.effet(o, V) : 0), 0))} rien que pour ${h(nomC(E.pers))}.` : ''}</p>
  ${sp.length && !['tout', 'marchand'].includes(E.vue) ? `<p class="motif">${sp.length} dépense${sp.length > 1 ? 's' : ''} (${eur(sp.reduce((s, o) => s - o.montant, 0), false)}) sans « pour qui » ${sp.length > 1 ? 'ne sont pas comptées' : "n'est pas comptée"} ici. <button class="lien" data-a="versPour">Préciser</button></p>` : ''}${E.vue === 'nous' ? etat(selT) : ''}
  ${b.nAVerifier ? `<p class="motif">${b.nAVerifier} opération${b.nAVerifier > 1 ? 's' : ''} à vérifier (${eur(b.aVerifier, false)}) : la répartition peut encore changer. <button class="lien" ${E.vue === 'marchand' ? `data-a="allermar" data-id="${h(E.marA)}"` : 'data-a="onglet" data-id="verifier"'}>Vérifier</button></p>` : ''}${vides.length ? `<p class="doux">Aucune donnée pour : ${vides.join(', ').toLowerCase()}.</p>` : ''}
  ${['tout', 'moi'].includes(E.vue) && !E.cpt ? carteFlux() : ''}
  ${cpts.length > 1 || E.cpt ? `<h2>Par compte</h2><p class="doux">${E.cpt ? `Toute la page ne montre que ${h(nomC(E.cpt))}. <button class="lien" data-a="cpt" data-id="">Tous les comptes</button>` : 'Chaque compte a sa couleur, reprise dans les barres plus bas. Touche un compte pour voir seulement ses dépenses.'}</p>${cpts.map(([i, n, x]) => `<button class="top${E.cpt && E.cpt !== i ? ' pale' : ''}" data-a="cpt" data-id="${h(i)}" aria-pressed="${E.cpt === i}"><span>${h(n)}${E.cpt === i ? ' ✕' : ''}</span><b>${eur(x, false)}</b><small>${Math.round(Math.max(0, x) / tc * 100)} %</small><i class="c-${i}" style="width:${Math.max(1, x / mc * 100)}%"></i></button>`).join('')}` : ''}
  ${top.length ? `<h2>Où part l'argent${E.cpt ? ` : ${h(nomC(E.cpt))}` : ''}</h2>${top.slice(0, nt).map(([k, x]) => rang(libelleAxe('cat', k), x, k === 'Versement au compte joint' ? '' : k, [k])).join('')}${reste > 0 ? rang(`Tout le reste (${top.length - nt}) : voir le détail`, reste, '+', top.slice(nt).map(x => x[0])) : pliable ? '<button class="lien" data-a="toutTop">Réduire la liste</button>' : ''}` : '<p class="vide">Aucune dépense sur cette période.</p>'}
  ${gros.length ? `<h2>Les plus grosses dépenses</h2>${gros.map(ligneOp).join('')}` : ''}
  ${choixAnnees(K)}
  ${colonnes(K, T)}
  <details><summary>Voir en tableau</summary><table><tr><th>Mois</th>${Y.map(a => `<th>${a}</th>`).join('')}</tr>${MOIS.map((m, i) => `<tr><td>${m}</td>${T.map(t => `<td>${eur(t[i], false)}</td>`).join('')}</tr>`).join('')}</table></details>
  <h2>Comparer en détail${E.mois ? `, ${MOIS[E.mois - 1].toLowerCase()}` : ''}</h2><select id="axe" aria-label="Répartir par">${options(Object.entries(AXES), E.axe)}</select>
  ${caseMemes(K)}
  ${E.axe === 'cat' && E.vue !== 'marchand' ? '<p class="doux">Touche une catégorie pour voir qui a payé et pour qui.</p>' : ''}${E.axe === 'marchand' ? `<p class="doux">Touche un nom pour tout voir. Le même commerçant apparaît sous plusieurs noms ? Rapproche-les.</p><div class="pile"><button class="bord" data-a="rapp">Rapprocher des commerçants</button></div>` : ''}${barres(v.slice(0, E.axe !== 'marchand' ? 60 : E.tousMar ? v.length : 30), K, { nom: k => libelleAxe(E.axe, k), titreAct: k => (E.axe === 'cat' || E.axe === 'marchand') && k !== 'Versement au compte joint' })}${E.axe === 'marchand' && v.length > 30 ? `<div class="pile"><button class="bord" data-a="tousMar">${E.tousMar ? 'Voir seulement les 30 premiers' : `Voir les ${v.length} commerçants`}</button></div>` : ''}
  <details class="pli"><summary>Dépenses récurrentes repérées (${Math.min(15, rec.length)})</summary>${rec.length ? rec.slice(0, 15).map(r => `<div class="op" style="grid-template-columns:minmax(0,1fr) auto"><span><strong>${h(r.nom)}</strong><small>vue sur ${r.mois} mois, dernière le ${jourFr(r.dernier, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="m">≈ ${eur(r.montant)}</span></div>`).join('') : '<p class="doux">Rien de régulier sur au moins 3 mois.</p>'}</details>
  <details class="pli"><summary>Comment ce total est calculé</summary><table>${(E.vue === 'tout' ? x => x : x => x.slice(0, 3))([['Dépenses', b.brut], ['Remboursements déduits', -b.rembourse], ['Dépenses nettes', b.net], ['Revenus (à part)', b.revenus], ['Transferts (non comptés)', b.transferts], ["Retraits d'espèces (non comptés)", b.retraits]]).map(([a, x]) => `<tr><td>${a}</td><td>${eur(x)}</td></tr>`).join('')}</table>
  ${b.retraits && E.vue === 'tout' ? `<p class="doux">Un retrait n'est pas encore une dépense : note tes achats en liquide avec le moyen « ${h(nomC('especes'))} ». Liquide pas encore détaillé, toutes périodes : ${comptes().filter(([i]) => i !== 'partenaire').map(([i, n]) => `${h(n)} ${eur(N.poche(l, i))}`).join(', ')}.</p>` : ''}</details></div>`;
}
// ---------- Commerçants : tout voir, rapprocher ----------
const opsDe = nom => actives().filter(o => (o.nature === 'depense' || o.nature === 'remboursement') && N.nomCommercant(o.marchand) === nom);
function feuilleMarchand(nom, periode) {
  const l = opsDe(nom), g = C.groupes.find(x => x.nom === nom), an = new Map(), net = x => x.reduce((s, o) => s - o.montant, 0); if (!l.length) return feuille.close();
  for (const o of l) { const a = o.date.slice(0, 4); (an.get(a) || an.set(a, []).get(a)).push(o); }
  const noms = N.clesVues(l), d = l.map(o => o.date).sort(), j = x => jourFr(x, { day: 'numeric', month: 'short', year: 'numeric' }), dep = l.filter(o => o.nature === 'depense');
  const pe = periode ? l.filter(dansPeriode) : [];
  ouvrirFeuille(`${titre(nom)}${periode ? `<div class="carte"><h2>${majuscule(nomPeriode())}</h2><p><b>${eur(net(pe))}</b> · ${pe.length} opération${pe.length > 1 ? 's' : ''}</p>${pe.length ? `<div class="pile"><button class="plein" data-a="toutvoir" data-id="${h(nom)}" data-v="1">Voir seulement ${nomPeriode()}</button></div>` : ''}</div><h2>Toutes périodes</h2>` : ''}<div class="gros">${eur(net(l))}</div><p class="doux" style="text-align:center">${dep.length} achat${dep.length > 1 ? 's' : ''}${l.length > dep.length ? `, ${l.length - dep.length} remboursement${l.length - dep.length > 1 ? 's' : ''}` : ''}${dep.length ? `, ${eur(net(dep) / dep.length)} en moyenne` : ''}<br>${d[0] === d.at(-1) ? j(d[0]) : `du ${j(d[0])} au ${j(d.at(-1))}`}, tous comptes</p>
  <table><tr><th>Année</th><th>Opérations</th><th>Total net</th></tr>${[...an].sort((a, b) => b[0] - a[0]).map(([a, x]) => `<tr><td>${a}</td><td>${x.length}</td><td>${eur(net(x))}</td></tr>`).join('')}</table>
  <div class="pile"><button class="plein" data-a="toutvoir" data-id="${h(nom)}">Tout voir (${l.length})</button><button class="bord" data-a="bilanmar" data-id="${h(nom)}">Bilan par mois et par année</button>${l.some(N.estVirement) ? `<button class="bord" data-a="benefs" data-id="${h(l.some(o => o.benef) ? '' : nom)}">Dire vers qui sont ces virements</button>` : ''}<button class="bord" data-a="rapp" data-id="${h(nom)}">${g ? 'Modifier le rapprochement' : "Rapprocher d'autres noms"}</button>${g ? `<button class="bord" data-a="separernoms" data-id="${h(nom)}">Séparer à nouveau</button>` : ''}</div>
  ${noms.length > 1 ? `<h2>Noms regroupés</h2>${noms.map(x => `<p>${h(x.k)}<br><small>${x.n} opération${x.n > 1 ? 's' : ''} · ${eur(x.t)}</small></p>`).join('')}` : ''}`);
}
const motRapp = () => N.sansAccent(E.rapp.q).replace(/[^a-z&' ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Noms affichés dans la feuille, avec leur coche : ceux du groupe, ceux du mot cherché, ceux cochés à la main. */
function lignesRapp() {
  const R = E.rapp, q = motRapp(); return R.vues.flatMap(x => {
    const g = N.groupeDe(x.k), ailleurs = g && g.nom !== R.ancien ? g.nom : '', m = q.length >= 3 && x.k.includes(q), mis = R.choix.get(x.k) ?? (R.base.has(x.k) || (m && !ailleurs));
    return m || mis || R.base.has(x.k) ? [{ ...x, mis, ailleurs }] : [];
  });
}
function corpsRapp() {
  const l = lignesRapp(), on = l.filter(x => x.mis), q = motRapp(), idees = l.length ? [] : N.rapprochementsPossibles(E.rapp.vues).slice(0, 8);
  return `${l.map(x => `<label class="choix-l"><input type="checkbox" data-rapp="${h(x.k)}"${x.mis ? ' checked' : ''}><span><b>${h(x.k)}</b><small>${x.n} opération${x.n > 1 ? 's' : ''}${x.ailleurs ? ` · déjà dans « ${h(x.ailleurs)} »` : ''}</small></span><b>${x.r ? `+${eur(x.r)}` : eur(x.t)}</b></label>`).join('')}
  ${l.length ? `<p><b>${on.length} nom${on.length > 1 ? 's' : ''} coché${on.length > 1 ? 's' : ''}${on.some(x => x.r) ? ` : ${eur(on.reduce((s, x) => s + (x.r || 0), 0))} reçus` : ` : ${eur(on.reduce((s, x) => s + x.t, 0))}`}</b></p>` : q.length >= 3 ? '<p class="doux">Aucun commerçant avec ce nom.</p>' : ''}
  ${idees.length && q.length < 3 ? `<p class="doux">Noms qui se ressemblent :</p><div class="puces">${idees.map(x => `<button type="button" data-a="rappmot" data-id="${h(x.mot)}">${h(majuscule(x.mot))} (${x.noms})</button>`).join('')}</div>` : ''}`;
}
function feuilleRapp() {
  const R = E.rapp;
  ouvrirFeuille(`${titre('Rapprocher des commerçants')}<form id="frapp" autocomplete="off"><p class="doux">Cherche un nom, décoche ce qui n'en fait pas partie. Tes opérations ne changent pas, ces noms sont seulement comptés et vérifiés ensemble.</p>
  <label>Chercher<input id="qrapp" type="search" placeholder="Ex. Vinted" value="${h(R.q)}"></label><div id="lrapp">${corpsRapp()}</div>
  <label>Nom à afficher<input name="nom" maxlength="40" value="${h(R.nom)}"></label>
  <label class="case"><input type="checkbox" name="futur"${R.futur ? ' checked' : ''}>Ajouter aussi les prochains noms qui contiennent le mot cherché</label>
  <div class="pile"><button class="plein">Rapprocher</button></div></form>`);
}
function vReglages() {
  const j = C.sauvegarde ? Math.floor((Date.now() - Date.parse(C.sauvegarde)) / 864e5) : null;
  return `<div class="corps"><h1 style="padding:14px 0 0">Réglages</h1><p class="doux">Version ${VERSION}</p>
  <h2>Sauvegarde</h2><p${C.modifs && (j == null || j > 14) ? ' class="motif"' : ''}>${j == null ? "Aucune sauvegarde pour l'instant." : `Dernière sauvegarde : ${j ? `il y a ${j} jour${j > 1 ? 's' : ''}` : "aujourd'hui"}, ${C.modifs} modification${C.modifs > 1 ? 's' : ''} depuis.`} Tes données n'existent que sur cet appareil.</p>
  <div class="pile"><button class="plein" data-a="sauver">Sauvegarder (fichier chiffré)</button><button class="bord" data-a="restaurer">Restaurer une sauvegarde</button><button class="bord" data-a="csv">Exporter pour Excel (CSV, non chiffré)</button></div>
  <h2>Import</h2><p class="doux">Classeur historique, relevés Excel (.xlsx) ou CSV, export de commandes Amazon (.zip). Le fichier est seulement lu, et tu vois le résultat avant de valider.</p><button class="bord" data-a="fichier">Importer un fichier</button><button class="bord" style="margin-top:10px" data-a="couverture">Voir les périodes chargées, et celles qui manquent</button><button class="bord" style="margin-top:10px" data-a="doublons">Contrôler les doublons</button>
  ${C.lots.map(l => `<div class="op" style="grid-template-columns:minmax(0,1fr) auto"><span><strong>${h(l.nom)}</strong><small>${new Date(l.date).toLocaleDateString('fr-FR')} · ${l.amazon ? `${l.rapproches} articles Amazon` : l.releve === 'paypal' && !l.nouveaux ? `${l.rapproches} noms complétés` : `${l.nouveaux} ajoutées, ${l.rapproches} rapprochées`}</small></span><button class="lien" data-a="annulerlot" data-id="${h(l.id)}">Annuler</button></div>`).join('')}
  <h2>Types d'achat</h2>${C.cats.map((c, i) => `<div class="ligne"><button data-a="editcat" data-id="${h(c.id)}">${h(c.nom)}${c.cachee ? ' <small>(masquée)</small>' : ''}</button><button data-a="bouger" data-id="${i}" data-n="-1" aria-label="Monter">↑</button><button data-a="bouger" data-id="${i}" data-n="1" aria-label="Descendre">↓</button><button data-a="editcat" data-id="${h(c.id)}" aria-label="Modifier">…</button></div>`).join('')}<button class="lien" data-a="editcat" data-id="">Ajouter un type d'achat</button>
  <h2>Autres listes</h2><div class="duo"><button class="bord" data-a="noms">Comptes et paiements</button><button class="bord" data-a="membres">Personnes</button><button class="bord" data-a="benefs" data-id="">Bénéficiaires</button><button class="bord" data-a="voyages">Voyages</button><button class="bord" data-a="liste" data-id="contextes">Contextes</button></div>
  <h2>Effacement</h2>${ops.length ? '' : '<button class="bord" data-a="demo">Charger des données fictives</button>'}<div class="pile"><button class="bord danger" data-a="toutefface">Tout effacer sur cet appareil</button></div></div>`;
}

// ---------- Feuilles ----------
const lisible = (c, v) => (c === 'montant' ? eur(v) : c === 'pour' ? nomsPour(v || []) : c === 'lies' ? `${v?.length || 0} dépense(s)` : c === 'cat' ? nomCat(v) : c === 'nature' ? N.NATURES[v] : c === 'compte' || c === 'moyen' ? nomC(v) : v) || 'vide';
let cacheLiens = [null, null];
const liensDe = id => { if (cacheLiens[0] !== ops) cacheLiens = [ops, N.liens(ops)]; return cacheLiens[1].get(id) || []; };
/** Bloc « remboursement » d'une fiche. E.lien garde les cases cochées pendant la recherche. */
function blocLien(o, nature) {
  const sens = nature === 'remboursement' ? 'dep' : nature === 'depense' && o.compte !== 'partenaire' ? 'remb' : null; if (!sens) { E.lien = null; return ''; }
  if (E.lien?.id !== o.id || E.lien.sens !== sens) E.lien = { id: o.id, sens, q: '', ids: new Set((sens === 'dep' ? o.lies || [] : liensDe(o.id).map(x => x.id)).filter(i => ops.some(x => x.id === i && !x.supprime))) };
  const base = nature === 'remboursement' ? { ...o, montant: Math.abs(o.montant) } : o;
  return `<details class="lien-bloc"${sens === 'dep' || E.lien.ids.size ? ' open' : ''}><summary>${sens === 'dep' ? 'Quelle dépense est remboursée ?' : `Quelqu'un l'a remboursée ?${E.lien.ids.size ? ` (${E.lien.ids.size})` : ''}`}</summary><p class="doux">${sens === 'dep' ? "Coche-la : le type d'achat, les personnes et le voyage sont repris. Plusieurs choix possibles." : "Argent reçu sur un compte : coche-le ici. Espèces : note-les juste en dessous."}</p><input id="qlien" type="search" placeholder="Chercher un nom ou un montant" aria-label="Chercher" value="${h(E.lien.q)}"><div id="llien">${listeLien(base)}</div>${sens === 'remb' ? `<div class="liquide"><p class="question">On t'a rendu des espèces ?</p><div class="duo"><label>Montant reçu (€)<input id="rmont" inputmode="decimal" autocomplete="off" placeholder="Ex. 20"></label><label>Le<input id="rdate" type="date" value="${o.date}"></label></div><label>Qui te les a données ? (facultatif)<input id="rqui" maxlength="60" autocomplete="off" placeholder="Ex. un prénom"></label><p class="doux" id="rreste">Puis touche « Enregistrer » en bas : le remboursement est créé tout seul.</p></div>` : ''}</details>`;
}
function listeLien(o) {
  const { sens, ids, q } = E.lien, mis = ops.filter(x => ids.has(x.id)), C0 = N.candidats(ops, o, sens), ind = new Map(C0.map(c => [c.o.id, c.indice]));
  const large = x => !x.supprime && x.id !== o.id && (sens === 'dep' ? x.nature === 'depense' && x.compte !== 'partenaire' : x.montant > 0 && ['revenu', 'remboursement', 'transfert'].includes(x.nature));
  const typ = sens === 'dep' && !q.trim() ? $('#fop')?.elements.cat.value || o.cat : '', T = N.memeType(ops, o, typ).filter(x => !ids.has(x.id)), TI = new Set(T.map(x => x.id));
  const l = (q.trim() ? N.chercher(ops.filter(large).map(x => ({ ...x, nomCat: nomCat(x.cat) })), q).sort((a, b) => a.date < b.date ? 1 : -1) : C0.map(c => c.o)).filter(x => !ids.has(x.id) && !TI.has(x.id)).slice(0, q.trim() ? 15 : 6), som = mis.reduce((s, x) => s + Math.abs(x.montant), 0);
  const li = x => `<label class="choix-l"><input type="checkbox" data-lien="${h(x.id)}"${ids.has(x.id) ? ' checked' : ''}><span><b>${h(N.nomLisible(x.marchand) || nomCat(x.cat) || 'Sans nom')}</b><small>${h([jourFr(x.date, { day: 'numeric', month: 'short', year: 'numeric' }), sens === 'dep' ? nomCat(x.cat) || 'À classer' : N.NATURES[x.nature], nomsPour(x.pour), ind.get(x.id)].filter(Boolean).join(' · '))}</small></span><b>${eur(Math.abs(x.montant))}</b></label>`;
  const M = Math.abs(o.montant), autres = sens === 'dep' && new Set(mis.map(x => x.cat)).size > 1;
  return `${mis.map(li).join('')}${mis.length ? `<p><small>${sens === 'dep' ? `Dépense${mis.length > 1 ? 's' : ''} : ${eur(som)}, remboursé : ${eur(M)}.${som > M ? ` Reste à ta charge : <b>${eur(som - M)}</b>.` : ''}${autres ? " Ces dépenses n'ont pas le même type d'achat : tout le remboursement ira dans celui de la plus grosse." : ''}` : `Remboursé : ${eur(som)}. ${M > som ? `Reste à ta charge : <b>${eur(M - som)}</b>.` : ''}`}</small></p>` : ''}${T.length ? `<p class="question">${h(nomCat(typ))}, pas encore remboursées</p>${T.slice(0, 40).map(li).join('')}${T.length > 40 ? '<p class="doux">Les plus anciennes ne sont pas affichées : cherche leur nom.</p>' : ''}${l.length ? '<p class="question">Autres dépenses possibles</p>' : ''}` : ''}${l.map(li).join('') || T.length && ' ' || (mis.length ? '' : `<p class="doux">Rien trouvé${q.trim() ? '' : " d'évident. Cherche par nom ou par montant"}.</p>`)}`;
}
function feuilleOp(id, nature) {
  const o = ops.find(x => x.id === id); if (!o) return; const nat = nature || o.nature; E.lien = null;
  const qui = o.pour.length ? o.pour : nat === 'revenu' && o.compte === 'perso' ? ['moi'] : []; // un revenu sur mon compte est pour moi
  const catP = E.detail && o.aVerifier && N.propositions(ops, C.regles).find(g => g.k === E.detail.k)?.cat || o.cat, c = cat(catP), voyages = [...new Set(ops.map(x => x.voyage).filter(Boolean))];
  ouvrirFeuille(`${titre('Modifier')}${causale([o])}${['depense', 'remboursement'].includes(o.nature) && !o.benef ? quiEst(o.marchand) + (o.marchand && !N.estGenerique(o.marchand) ? `<p><button class="lien" data-a="rapp" data-id="${h(N.nomCommercant(o.marchand))}">Rapprocher d'autres noms</button></p>` : '') : ''}${choixBenef([o], 'benefop', o.id)}<form id="fop" autocomplete="off" data-id="${h(id)}"><div class="duo"><label>Montant (€)<input name="montant" inputmode="decimal" required value="${(Math.abs(o.montant) / 100).toFixed(2).replace('.', ',')}"></label><label>Date<input name="date" type="date" required value="${o.date}"></label></div>
  <label>Commerçant<input name="marchand" autocomplete="off" value="${h(o.marchand)}"></label><div id="lop"></div><label>Type d'achat<select name="cat">${options(C.cats.map(x => [x.id, x.nom]), catP, 'À classer')}</select></label><label>Détail du type<input name="sous" list="dsous" value="${h(o.sous)}"></label><datalist id="dsous">${(c?.subs || []).map(s => `<option value="${h(s)}">`).join('')}</datalist>
  <fieldset><legend>Pour qui</legend>${C.membres.map(m => `<label><input type="checkbox" name="pour" value="${h(m)}"${qui.includes(m) ? ' checked' : ''}>${h(nomC(m))}</label>`).join('')}</fieldset>
  <div class="duo"><label>Contexte<select name="contexte">${options(C.contextes, o.contexte, 'Non précisé')}</select></label><label>Nature<select name="nature">${options(Object.entries(N.NATURES), nat)}</select></label><label>Qui paie<select name="compte">${options(comptes(), o.compte)}</select></label><label>Comment<select name="moyen">${options(moyens(), o.moyen)}</select></label></div>
  <div id="liens">${blocLien(o, nat)}</div>
  ${!['depense', 'contribution'].includes(o.nature) ? '' : planDe(o) ? `<p>Se répète : ${N.FREQUENCES[planDe(o).freq][0].toLowerCase()}. <button type="button" class="lien" data-a="prevu" data-id="${h(planDe(o).id)}">Voir la programmation</button></p>` : champsFreq('', '')}
  <label>Voyage ou séjour<input name="voyage" list="dvoy" placeholder="Ex. Été en Sicile" value="${h(o.voyage)}"></label><datalist id="dvoy">${voyages.map(v => `<option value="${h(v)}">`).join('')}</datalist><label>Type (abonnement mensuel, ponctuel…)<input name="type" value="${h(o.type)}"></label><label>Article ou note<textarea name="note" rows="2">${h(o.note)}</textarea></label>
  <div class="pile"><button class="plein">Enregistrer</button><button type="button" class="bord danger" data-a="supprimer" data-id="${h(id)}">Supprimer</button></div></form>
  ${o.histo?.length ? `<details><summary>Corrections (${o.histo.length})</summary>${o.histo.map(x => `<p><small>${new Date(x.t).toLocaleString('fr-FR')} · ${h(x.champ)} : ${h(lisible(x.champ, x.avant))} → ${h(lisible(x.champ, x.apres))}</small></p>`).join('')}</details>` : ''}
  ${o.bruts?.length ? `<details><summary>Ligne d'origine du relevé</summary>${o.bruts.map(b => `<pre>${h(Object.entries(b.donnees).map(([k, v]) => `${k} : ${/^dat/i.test(k) && typeof v === 'number' ? N.lireDate(v) || v : v}`).join('\n'))}</pre>`).join('')}</details>` : ''}`);
}
function feuillePrecision(id) {
  const o = ops.find(x => x.id === id), plan = planDe(o), c = cat(o.cat), p = (k, l) => `<div class="puces">${l.map(x => `<button data-a="preciser" data-id="${h(id)}" data-k="${k}" data-v="${h(x)}" aria-pressed="${o[k] === x}">${h(x)}</button>`).join('')}</div>`;
  ouvrirFeuille(`${titre(`${eur(Math.abs(o.montant))} · ${nomCat(o.cat) || 'À classer'}`)}${c?.subs.length ? `<h2>Plus précisément</h2>${p('sous', c.subs)}` : ''}<h2>Pour qui</h2>${choixPour('preciserPour', o.pour, `data-id="${h(id)}"`)}<h2>Se répète ?</h2><div class="puces">${[['', 'Non'], ['mensuel', 'Tous les mois'], ['trimestriel', 'Tous les 3 mois'], ['annuel', 'Une fois par an']].map(([i, n]) => `<button data-a="repeter" data-id="${h(id)}" data-v="${i}" aria-pressed="${(plan?.freq || '') === i}">${n}</button>`).join('')}</div>${plan ? `<p class="doux">Les prochaines sont dans « À venir ». <button class="lien" data-a="prevu" data-id="${h(plan.id)}">Date de fin et réglages</button></p>` : ''}<h2>Contexte</h2>${p('contexte', C.contextes)}<div class="pile"><button class="plein" data-a="fermer">Terminé</button><button class="bord" data-a="op" data-id="${h(id)}">Tous les champs</button></div>`);
}
/** Voyages connus, du plus récent au plus ancien, avec ceux créés pendant ce tri. */
const voyages = () => [...new Set([...E.voyNeufs, ...actives().filter(o => o.voyage).sort((a, b) => a.date < b.date ? 1 : -1).map(o => o.voyage)])];
const choixVoyage = (k, v, V = voyages()) => E.voySaisie === k ? `<input class="tag" data-voyn="${h(k)}" maxlength="40" placeholder="Nom du voyage" aria-label="Nom du voyage">`
  : `<select class="tag${v ? ' mis' : ''}" data-voy="${h(k)}" aria-label="Voyage"><option value="">Voyage ?</option>${V.map(x => `<option${x === v ? ' selected' : ''}>${h(x)}</option>`).join('')}<option value="+">Nouveau voyage…</option></select>`;
const avecVoyage = (o, v) => v ? { voyage: v, ...(o.contexte ? {} : { contexte: 'Voyage' }) } : {};
/** Choix faits dans la liste, gardés pendant qu'on ouvre un détail. */
const tri = g => E.tri[g.k] || { off: false, pour: g.l.length === 1 && g.l[0].pour.length ? g.l[0].pour : g.pour, voyage: '' };
let affichees = []; // lignes à l'écran : évite de tout recalculer à chaque appui
const trier = (k, x) => { const g = affichees.find(g => g.k === k); if (g) E.tri[k] = { ...tri(g), ...x }; };
function feuillePropositions(y = 0) {
  const G = affichees = N.propositions(ops, C.regles), nb = l => l.reduce((s, g) => s + g.l.length, 0), V = voyages(); E.detail = null;
  const ligne = g => { const t = tri(g); return `<div class="prop-l"><div><input type="checkbox" name="k" value="${h(g.k)}" aria-label="Classer"${t.off ? '' : ' checked'}><button type="button" data-a="propdet" data-id="${h(g.k)}"><b>${h(N.nomLisible(g.l[0].marchand))}</b><small>${h(nomCat(g.cat))} · ${g.l.length > 1 ? `${g.l.length} fois` : jourFr(g.l[0].date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></button><small>${eur(g.l.reduce((s, o) => s + o.montant, 0))}</small></div>
    <div class="tags">${[...C.membres.map(m => [m, nomC(m), t.pour.includes(m)]), ['couple', nomC('couple'), N.enCouple(t.pour)], ['tous', 'Tous', C.membres.every(m => t.pour.includes(m))]].map(([i, n, x]) => `<button type="button" class="tag" data-a="proppour" data-id="${h(g.k)}" data-v="${h(i)}" aria-pressed="${x}">${h(n)}</button>`).join('')}${choixVoyage(g.k, t.voyage, V)}</div></div>`; };
  const bloc = (t, p, l) => l.length ? `<h2>${t} (${nb(l)})</h2><p class="doux">${p}</p>${l.map(ligne).join('')}` : '';
  ouvrirFeuille(`${titre('Je sais les classer')}${G.length ? `<form id="fprop"><p class="doux">Décoche ce qui est faux. Touche un nom pour ouvrir le détail et tout modifier. Les personnes et le voyage sont facultatifs.</p>${bloc('Commerçants que tu as déjà classés', 'Je reprends ton choix.', G.filter(g => g.sur))}${bloc("Idées d'après le nom", 'À relire : je peux me tromper.', G.filter(g => !g.sur))}<div class="pile colle"><button class="plein">Classer les lignes cochées</button></div></form>` : '<p>Rien à proposer pour le moment.</p>'}`);
  feuille.scrollTop = y;
}
/** Détail d'une ligne de la liste : la fiche, ou les opérations du groupe. */
function feuilleDetail() {
  const g = N.propositions(ops, C.regles).find(g => g.k === E.detail.k); if (!g || !E.detail.plusieurs) return feuillePropositions(E.detail.y);
  ouvrirFeuille(titre(N.nomLisible(g.l[0].marchand) || 'Sans nom') + `<p class="doux">Touche une ligne pour la modifier seule. « Fermer » revient à la liste.</p>` + [...g.l].sort((a, b) => a.date < b.date ? 1 : -1).map(o => `<div class="une"><h3 class="jour">${jourFr(o.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</h3>${causale([o])}${ligneOp(o)}</div>`).join(''));
}
/** Où revenir après une fiche : le détail de la liste, le groupe en cours, ou l'écran. */
const revenirVoyage = () => { E.vy.fiche = false; feuilleVoyage(); feuille.scrollTop = E.vy.y; };
const revenir = () => E.vy?.fiche ? revenirVoyage() : E.jour ? feuilleJour(E.jour, E.per, E.yJour) : E.detail ? feuilleDetail() : feuilleGroupe(serie());
function feuilleDoublons() {
  const l = N.nonConfirmees(ops), a = l.filter(x => x.b), s = l.filter(x => !x.b), li = (t, o) => `<p><small>${t} : ${jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${h(nomC(N.releve(o)))} · ${h(N.nomLisible(o.marchand) || 'Sans nom')}</small></p>`;
  ouvrirFeuille(`${titre('Contrôler les doublons')}<p class="doux">Opérations de ton classeur que la banque n'a pas confirmées, alors que son relevé couvre cette date.</p>${l.length ? '' : '<p><b>Tout est en ordre.</b> Aucun doublon possible entre ton classeur et les relevés de la banque.</p>'}
  ${a.length ? `<h2>Peut-être comptées deux fois (${a.length})</h2>${a.map(({ o, b }) => `<div class="carte"><p><b>${eur(o.montant)}</b></p>${li('Classeur', o)}${li('Banque', b)}<button class="bord" data-a="reunir" data-id="${h(o.id)}" data-v="${h(b.id)}">C'est la même, compter une fois</button></div>`).join('')}<p class="doux">Si ce sont deux achats différents, ne touche à rien.</p>` : ''}
  ${s.length ? `<h2>Seulement dans ton classeur (${s.length})</h2><p class="doux">Aucune ligne de la banque n'a ce montant. Touche une ligne pour la corriger ou la supprimer.</p>${s.map(({ o }) => ligneOp(o) + li('Classeur', o)).join('')}` : ''}`);
}
/** Rappel du mois : ce qui reste à charger. C.rappel = { mois, rien: relevés sans mouvement, apres: date avant laquelle on se tait }. */
const aCharger = () => { const m = N.ajouterMois(aujourdhui().slice(0, 7) + '-01', -1).slice(0, 7); return N.aCharger(actives(), aujourdhui(), C.lots, C.rappel?.mois === m ? C.rappel.rien : []); };
const deMois = m => { const x = MOIS[+m.slice(5) - 1].toLowerCase(); return (/^[ao]/.test(x) ? "d'" : 'de ') + x; };
function feuilleReleves() {
  const R = aCharger(); if (!R) { feuille.close(); rendre(true); return toast('Tous les relevés du mois dernier sont chargés.'); }
  ouvrirFeuille(`${titre(`Relevés ${deMois(R.mois)} ${R.mois.slice(0, 4)}`)}<p class="doux">Télécharge-les sur les sites de tes banques, puis importe-les un par un. Le rappel disparaît quand tout est chargé.</p>
  ${R.liste.map(c => `<div class="op deux"><span><strong>${h(nomC(c.id))}</strong><small>${c.rien ? 'Rien ce mois-là' : c.fait ? 'Chargé' : '<b class="manque">À charger</b>'}</small></span>${c.fait ? (c.rien ? `<button class="lien" data-a="relrien" data-id="${c.id}">Remettre</button>` : '✓') : `<button class="lien" data-a="relrien" data-id="${c.id}">Pas utilisé</button>`}</div>`).join('')}
  <div class="pile"><button class="plein" data-a="fichier">Importer un relevé</button><button class="bord" data-a="relplus">Me le rappeler dans 3 jours</button></div>`);
}
function feuilleCouverture() {
  const { mois, comptes: K } = N.couverture(ops, aujourdhui(), C.lots), nm = m => `${MOIS[+m.slice(5) - 1].toLowerCase()} ${m.slice(0, 4)}`, lire = l => N.suites(l).map(([a, b]) => a === b ? nm(a) : `${nm(a)} à ${nm(b)}`).join(', '), cour = aujourdhui().slice(0, 7);
  const phrase = c => !c.premier ? '<b class="manque">Aucun relevé chargé.</b>' : [c.manquants.length ? `<b class="manque">Il manque : ${lire(c.manquants)}.</b>` : 'Aucun mois manquant.', c.douteux.length ? `À contrôler : ${c.douteux.map(m => `${nm(m)} (rien après le ${c.vus.get(m).a})`).join(', ')}.` : '', c.premier > mois[0] ? `Commence en ${nm(c.premier)}.` : '', c.vus.has(cour) ? `Mois en cours : jusqu'au ${c.vus.get(cour).a}.` : ''].filter(Boolean).join(' ');
  ouvrirFeuille(`${titre('Périodes chargées')}${K.some(c => c.premier) ? `${K.map(c => `<p><strong>${h(nomC(c.id))}</strong><br>${phrase(c)}</p>`).join('')}
  <h2>Mois par mois</h2><p class="doux">Nombre de lignes de relevé. « ? » : le mois semble s'arrêter tôt. Un mois vide peut aussi être un mois sans mouvement.</p><table class="couv"><tr><th>Mois</th>${K.map(c => `<th>${h(nomC(c.id))}</th>`).join('')}</tr>${[...mois].reverse().map(m => `<tr><td>${jourFr(m + '-01', { month: 'short', year: '2-digit' })}</td>${K.map(c => { const x = c.vus.get(m); return x ? `<td>${x.n || '✓'}${c.douteux.includes(m) ? ' ?' : ''}</td>` : c.premier && m > c.premier ? '<td class="manque">manque</td>' : '<td>–</td>'; }).join('')}</tr>`).join('')}</table>` : '<p>Aucun relevé importé pour l\'instant.</p>'}`);
}
/** PayPal : on complète les débits déjà présents, on n'ajoute rien. */
function apercuPaypal(plan, r) {
  const de = e => plan.map((p, i) => [p, i]).filter(([p]) => p.etat === e), d = x => jourFr(x, { day: 'numeric', month: 'short', year: '2-digit' }), ok = de('rapproche'), sans = de('sans');
  return `<p><b>Aucune dépense ne sera ajoutée.</b> Tes achats PayPal sont déjà débités de ton compte ou de ta carte. Ce fichier sert seulement à leur donner le nom du commerçant.</p>
  <table>${[['Débits qui vont recevoir leur vrai nom', ok.length], ['Déjà complétés', de('connu').length], ['Débit pas trouvé, rien ne sera ajouté', sans.length], ['Mouvements internes à PayPal, ignorés', de('interne').length], ['Lignes sans date ou sans montant', r.erreurs.length], ['Autres devises, ignorées', r.devises || 0]].filter((x, i) => i < 2 || x[1]).map(([a, x]) => `<tr><td>${a}</td><td>${x}</td></tr>`).join('')}</table>
  ${ok.length ? `<details><summary>Voir les correspondances (${ok.length})</summary>${ok.slice(0, 300).map(([p, i]) => `<div class="op deux"><span><strong>${h(p.l.marchand)}</strong><small class="plis"><b>${eur(p.l.montant)}</b> · PayPal le ${d(p.l.date)}, débité le ${d(p.op.date)} · ${h(nomC(N.releve(p.op)))}</small></span><button class="lien" data-a="separer" data-id="${i}">Ce n'est pas lui</button></div>`).join('')}</details>` : ''}
  ${sans.length ? `<details><summary>Voir les achats sans débit trouvé (${sans.length})</summary><p class="doux">Souvent, ce sont des montants seulement réservés : pour des courses en ligne, le commerçant bloque une somme, puis débite le montant réel. Il se peut aussi que le relevé du compte ou de la carte de cette période ne soit pas encore chargé : charge-le, puis réimporte ce fichier.</p>${sans.slice(0, 300).map(([p, i]) => `<div class="op deux"><span><strong>${h(p.l.marchand)}</strong><small>${d(p.l.date)}</small></span><span class="m">${eur(p.l.montant)}${E.imp.separer.has(i) ? `<button class="lien" data-a="separer" data-id="${i}">Remettre</button>` : ''}</span></div>`).join('')}</details>` : ''}
  <div class="pile"><button class="plein" data-a="valider"${ok.length ? '' : ' disabled'}>${ok.length ? `Compléter ${ok.length} débit${ok.length > 1 ? 's' : ''}` : 'Rien à compléter'}</button></div>`;
}
function feuilleImport() {
  const I = E.imp, hist = I.format === 'hist';
  if (!hist && !I.compte) return ouvrirFeuille(`${titre('De quel relevé vient ce fichier ?')}<p class="doux">${h(I.nom)}</p><div class="pile">${N.RELEVES.map(i => `<button class="bord" data-a="impcompte" data-id="${i}">${h(nomC(i))}</button>`).join('')}</div>`);
  const L = I.L, m = I.m, col = (L[m?.ligne] || []).map((x, i) => [String(i), String(x || `Colonne ${i + 1}`)]);
  const inv = `<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="m-inv" style="width:24px;min-height:24px;margin:0"${I?.inverser ? ' checked' : ''}>Ce sont des dépenses, même sans signe moins</label>`;
  const champs = hist ? '' : `<details${m.note ? '' : ' open'}><summary>Colonnes reconnues (à corriger si besoin)</summary><label>Ligne des titres<input id="m-ligne" data-m="ligne" type="number" min="1" value="${m.ligne + 1}"></label>${[['date', 'Date'], ['montant', 'Montant signé'], ['sortie', 'Sorties (dare)'], ['entree', 'Entrées (avere)']].map(([k, t]) => `<label>${t}<select id="m-${k}" data-m="${k}">${options(col, m[k] == null ? '' : String(m[k]), 'Aucune')}</select></label>`).join('')}<label>Libellé<select id="m-lib" data-m="libelle">${options(col, String(m.libelles[0] ?? ''), 'Aucun')}</select></label>${I.sansMoins || I.inverser ? '' : inv}</details>${I.sansMoins || I.inverser ? `<p class="motif">Aucun montant n'a de signe moins dans ce fichier.</p>${inv}` : ''}`;
  let r, plan = [], err = '';
  if (hist) r = I.res ??= N.lignesHistorique(L, dico());
  else if (m.date == null || (m.montant == null && m.sortie == null)) err = 'Indique au moins la colonne de la date et celle du montant.';
  else r = N.lignesBanque(L, m, I.compte, I.regles ??= { ...N.habitudes(ops), ...C.regles }, I.inverser, C.membres);
  if (r && !hist) N.versements(r.lignes, ops.filter(o => !o.demo && !(o.empreintes || []).some(e => e.format === 'banque' && r.lignes.some(l => l.empreinte === e.cle))));
  const pp = !hist && I.compte === 'paypal'; if (r && pp) { plan = N.completer(ops.filter(o => !o.demo), r.lignes); I.plan = plan; I.fmt = r.format; plan.forEach((p, i) => { if (I.separer.has(i)) p.etat = 'sans'; }); }
  else if (r) { plan = N.rapprocher(ops.filter(o => !o.demo), r.lignes, r.format); I.plan = plan; I.fmt = r.format; plan.forEach((p, i) => { if (I.separer.has(i)) p.etat = 'nouveau'; }); }
  const dep = plan.filter(p => p.etat === 'nouveau' && p.l.nature === 'depense').length, dbl = hist || pp || !r ? [] : N.ailleurs(plan, ops.filter(o => !o.demo)), alerte = dbl.length >= 4 && dbl.length >= dep * .25 ? `<div class="carte"><p class="motif"><b>Attention, sans doute un mauvais fichier.</b> ${dbl.length} dépenses sur ${dep} sont déjà dans « ${h(nomC(N.releve(dbl[0].o)))} ». Les importer ici les compterait deux fois.</p>${dbl.slice(0, 3).map(({ l, o }) => `<p><small>${h(l.marchand)}, ${eur(l.montant)} : déjà là le ${jourFr(o.date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></p>`).join('')}<p>Vérifie que tu as exporté la bonne carte, ou touche « Changer » si le compte indiqué est faux.</p></div>` : '';
  const nb = e => plan.filter(p => p.etat === e).length, rap = plan.map((p, i) => [p, i]).filter(([p, i]) => p.etat === 'rapproche' || I.separer.has(i)), nv = plan.filter(p => p.etat === 'nouveau');
  let ctrl = ''; if (hist && r) { const app = r.lignes.reduce((s, l) => s - (['depense', 'remboursement', 'retrait'].includes(l.nature) ? l.montant : 0), 0); I.ecart = app - r.netFichier; ctrl = `<p${I.ecart ? ' class="motif"' : ''}>Contrôle : ${eur(r.netFichier)} de sorties nettes dans le classeur, ${eur(app)} relues par l'application, retraits compris.</p>`; }
  ouvrirFeuille(`${titre("Aperçu avant import")}<p class="doux">${h(I.nom)}</p>${hist ? '' : `<p>Relevé : <b>${h(nomC(I.compte))}</b> <button class="lien" data-a="impcompte" data-id="">Changer</button></p>`}${hist || m.libelles.length ? '' : '<p class="motif">Je n\'ai pas trouvé la colonne des descriptions. Ouvre « Colonnes reconnues » et choisis-la dans « Libellé » avant d\'importer.</p>'}${alerte}${champs}${err ? `<p class="motif">${err}</p>` : pp ? apercuPaypal(plan, r) : `<table>${[['Nouvelles opérations', nb('nouveau')], ['Rapprochées avec une opération existante', nb('rapproche')], ['Déjà importées, ignorées', nb('connu')], ['Déjà connues mais modifiées dans le fichier, ignorées', nb('conflit')], ['À vérifier après import', nv.filter(p => p.l.aVerifier || p.voisin).length], ['Lignes sans date ou sans montant, non importées', r.erreurs.length], ['Autres devises, non importées', r.devises || 0]].filter((x, i) => i < 3 || x[1]).map(([a, x]) => `<tr><td>${a}</td><td>${x}</td></tr>`).join('')}</table>${ctrl}
  ${r.erreurs.length ? `<details><summary>Voir les lignes non importées</summary><p class="doux">Ce sont souvent des soldes, des totaux ou des notes de la banque. Aucune ne devrait être un achat.</p>${r.erreurs.slice(0, 30).map(n => `<p><small>${h((L[n - 1] || []).filter(x => x != null && x !== '').join(' · ').slice(0, 120))}</small></p>`).join('')}</details>` : ''}${rap.length ? `<h2>Rapprochements proposés</h2><p class="doux">L'application pense que ces lignes sont <b>déjà enregistrées</b> : même montant, dates proches. Chaque encadré montre la ligne du fichier et l'opération déjà présente dans l'application. Elles seront réunies pour ne compter qu'une fois.</p><details><summary>Quand faut-il « Séparer » ?</summary><p class="doux"><b>Presque jamais.</b> Seulement si ce sont deux achats différents qui ont par hasard le même montant, par exemple deux cafés à 1,50 € pris deux jours de suite. « Séparer » garde alors les deux. Si tu sépares à tort, la dépense est comptée deux fois ; si tu ne sépares pas alors qu'il le fallait, il en manque une. « Réunir » annule ton choix.</p></details>${rap.slice(0, 100).map(([p, i]) => { const sep = I.separer.has(i), d = x => jourFr(x, { day: 'numeric', month: 'short', year: 'numeric' }), lig = (t, x, nom, jour) => `<tr><td>${t}</td><td>${d(jour)}</td><td>${h(nomC(N.releve(x)))}</td><td>${h(nom)}</td></tr>`;
    return `<div class="paire"><div><b>${eur(p.l.montant)}</b><span>${sep ? 'Comptées toutes les deux' : p.incertain ? 'Comptée une fois · à contrôler' : 'Comptée une fois'}</span><button class="lien" data-a="separer" data-id="${i}">${sep ? 'Réunir' : 'Séparer'}</button></div><table>${lig('Ce fichier', p.l, p.l.marchand, p.l.date)}${lig('Déjà là', p.op, p.op.marchand || nomCat(p.op.cat) || 'saisie', p.op.date)}</table></div>`; }).join('')}` : ''}
  ${!hist && nv.length ? `<h2>Premières lignes</h2>${nv.slice(0, 5).map(p => `<p><small>${jourFr(p.l.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${h(p.l.marchand)} · <b>${eur(p.l.montant)}</b> · ${N.NATURES[p.l.nature]}</small></p>`).join('')}` : ''}
  <div class="pile"><button class="plein" data-a="valider"${nb('nouveau') + nb('rapproche') ? '' : ' disabled'}>${nb('nouveau') + nb('rapproche') ? alerte ? 'Importer quand même' : 'Importer' : 'Rien de nouveau à importer'}</button></div>`}`);
}
/** Le nom du fichier contient le nom donné au compte (sans la parenthèse). */
const nomme = (k, n) => { const m = N.sansAccent(nomC(k).replace(/\(.*/, '')).replace(/\W/g, ''); return m.length > 3 && n.replace(/\W/g, '').includes(m); };
const choisir = (accept, f) => { const i = Object.assign(document.createElement('input'), { type: 'file', accept }); i.onchange = () => i.files[0] && f(i.files[0]); i.click(); };
async function lireFichier(f) {
  try {
    const buf = await f.arrayBuffer(), u = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)); let L;
    if (u[0] === 0x50 && u[1] === 0x4b) {
      const c = await lireZip(buf, /(^|\/)Order History\.csv$/i);
      if (c) { const d = await lireZip(buf, /(^|\/)Digital Content Orders\.csv$/i), art = [c, d].filter(Boolean).flatMap(x => { const T = N.lireCSV(N.decoder(x)); return N.estCommandes(T) ? N.lignesAmazon(T) : []; }); return importAmazon(f.name, art); }
      if (/\.zip$/i.test(f.name)) throw Error("Je n'ai pas trouvé de liste de commandes Amazon dans cette archive.");
 const F = await lireXLSX(buf); L = (F.find(s => N.estHistorique(s.lignes)) || F.map(s => [N.reperer(s.lignes).note, s]).sort((a, b) => b[0] - a[0])[0]?.[1])?.lignes; }
    else if (u[0] === 0xd0 || u[0] === 0x25) throw Error("Ce format n'est pas lu : enregistre le fichier en .xlsx ou en .csv.");
    else L = N.lireCSV(N.decoder(buf));
    if (!L?.length) throw Error('Ce fichier est vide.');
    if (N.estCommandes(L)) return importAmazon(f.name, N.lignesAmazon(L));
    const n = N.sansAccent(f.name), hist = N.estHistorique(L), m = N.reperer(L);
    const v = hist || m.montant == null ? [] : L.slice(m.ligne + 1).map(r => N.lireMontant(r[m.montant])).filter(Boolean);
    E.imp = { nom: f.name, L, m, format: hist ? 'hist' : 'banque', compte: /prepag/.test(n) ? 'prepayee' : /paypal/.test(n) ? 'paypal' : /giunto/.test(n) ? 'joint' : ['perso', 'joint'].find(k => nomme(k, n)) || null, inverser: v.length > 0 && v.every(x => x > 0), sansMoins: v.length > 0 && v.every(x => x > 0), separer: new Set() };
    feuilleImport();
  } catch (e) { toast(e.message || 'Fichier illisible.'); }
}
/** Aperçu des articles Amazon retrouvés. Rien n'est écrit avant la validation. */
function importAmazon(nom, art) {
  if (!art.length) throw Error('Aucune commande lisible dans ce fichier.');
  const r = N.rapprocherAmazon(ops.filter(o => ESSAI || !o.demo), art); E.amz = { nom, ...r, non: new Set(r.plan.filter(p => p.incertain).map(p => p.op.id)) }; feuilleAmazon();
}
function feuilleAmazon() {
  const { plan, sans, dernier, non, nom } = E.amz, sur = plan.filter(p => !p.incertain), dou = plan.filter(p => p.incertain), n = plan.length - non.size, tard = sans.filter(o => o.date > dernier).length, reste = sans.length - tard, j = d => jourFr(d, { day: 'numeric', month: 'short', year: '2-digit' });
  const li = p => `<label class="choix-l"><input type="checkbox" data-amz="${h(p.op.id)}"${non.has(p.op.id) ? '' : ' checked'}><span><b>${h(p.note)}</b><small>${j(p.op.date)} · ${h(nomCat(p.op.cat && p.op.cat !== 'Achats en ligne / Amazon' && p.op.motif !== 'suggestion' ? p.op.cat : p.cat) || 'type à choisir')}${p.mixte ? ' · plusieurs types' : ''}</small></span><b>${eur(p.op.montant)}</b></label>`;
  ouvrirFeuille(`${titre('Articles Amazon retrouvés')}<p class="doux">${h(nom)}</p><p><b>${plan.length} paiement${plan.length > 1 ? 's' : ''} sur ${plan.length + sans.length}</b> correspondent à une commande, au centime près.</p><p class="doux">L'article sera écrit dans la note et un type d'achat proposé, à confirmer. Aucune dépense n'est ajoutée. Ce que tu as déjà classé ou noté ne change pas.</p>
  <div class="pile"><button class="plein" id="amzok" data-a="amzok"${n ? '' : ' disabled'}>Ajouter ${n} article${n > 1 ? 's' : ''}</button></div>
  ${dou.length ? `<h2>À contrôler (${dou.length})</h2><p class="doux">Plusieurs commandes possibles, ou dates éloignées. Coche celles qui sont justes.</p>${dou.map(li).join('')}` : ''}
  ${sur.length ? `<h2>Trouvés (${sur.length})</h2>${sur.map(li).join('')}` : ''}
  ${sans.length ? `<details class="pli"><summary>Non retrouvés (${sans.length})</summary><p class="doux">${tard ? `${tard} après le ${j(dernier)}, fin de ta liste. ` : ''}${reste ? `${reste} autre${reste > 1 ? 's' : ''} : bon cadeau, paiement partagé, autre compte Amazon ou service comme Prime.` : ''} Ils restent à classer à la main.</p>${sans.slice(0, 200).map(o => `<p><small>${j(o.date)} · <b>${eur(o.montant)}</b> · ${h(N.nomLisible(o.marchand))}</small></p>`).join('')}</details>` : ''}`);
}
async function livrer(nom, contenu, type) {
  if (ESSAI) throw toast("Les fichiers ne peuvent pas être créés dans la version d'essai.");
  const f = new File([contenu], nom, { type });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: nom }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
const feuilleMdp = (id, t, p, b, extra = '') => ouvrirFeuille(`${titre(t)}<form id="${id}"><p>${p}</p><label>Mot de passe<input name="mdp" type="password" minlength="8" required autocomplete="off"></label>${extra}<label class="case"><input type="checkbox" data-voirmdp>Voir ce que je tape</label><p class="erreur" role="alert"></p><div class="pile"><button class="plein">${b}</button></div></form>`);
/** Mot de passe refusé : message dans la fenêtre, champs vidés, prêt à ressaisir. */
const refuserMdp = (f, t) => { f.querySelectorAll('[name^=mdp]').forEach(c => { c.value = ''; }); f.querySelector('.erreur').textContent = t; f.mdp.focus(); };
const confirmer = (t, p, a, id, b) => ouvrirFeuille(`${titre(t)}<p>${p}</p><div class="pile"><button class="bord danger" data-a="${a}" data-id="${h(id)}">${b}</button><button class="plein" data-a="fermer">Ne rien changer</button></div>`);
const apprendre = (o, regles) => { if (o.nature === 'depense' && o.cat && !N.estGenerique(o.marchand)) { const k = N.cleMarchand(o.marchand); regles[k] = { cat: o.cat, sous: o.sous || '', pour: o.pour.length ? [...o.pour] : regles[k]?.pour || [] }; }; };

// ---------- Actions ----------
let restauration, occupe = false;
const A = {
  onglet: async d => { $('#toast').className = ''; if (E.onglet === 'verifier') await garderLigne(); E.pq = []; E.pourCat = null; E.fiche = null; E.onglet = d.id; E.sens = 'dep'; if (d.id === 'operations') { E.filtre = null; E.max = 100; } rendre(); },
  touche: d => { const s = E.s; if (d.id === 'x') s.m = s.m.slice(0, -1); else if (d.id === ',') { if (!s.m.includes(',')) s.m = (s.m || '0') + ','; } else if (!/,\d\d$/.test(s.m) && s.m.length < 9) s.m = s.m === '0' ? d.id : s.m + d.id; $('#montant').textContent = (s.m || '0') + ' €'; $('#montant').classList.toggle('nul', !s.m); },
  champ: d => { const s = E.s, k = d.id; if (k === 'marchand') connusMaj();
    ouvrirFeuille(titre({ date: 'Date', marchand: 'Commerçant', nature: "Nature de l'opération", freq: 'Cette dépense se répète ?' }[k]) + (k === 'freq' ? `<form id="ffreq"><p class="doux">Elle sera enregistrée maintenant, et les suivantes apparaîtront dans « À venir ».</p>${champsFreq(s.freq, s.fin)}<div class="pile"><button class="plein">Valider</button></div></form>` : k === 'nature' ? `<div class="pile">${Object.entries(N.NATURES).map(([i, n]) => `<button class="${s[k] === i ? 'plein' : 'bord'}" data-a="choix" data-k="${k}" data-v="${i}">${n}</button>`).join('')}</div>`
      : `<form id="fchamp" data-k="${k}"><label>${k === 'date' ? 'Date de la dépense' : 'Nom'}<input name="v" type="${k === 'date' ? 'date' : 'text'}" autocomplete="off" value="${h(k === 'date' ? s.date || aujourdhui() : s.marchand)}" autofocus></label>${k === 'marchand' ? `<div id="lmarch">${listeMarchands(s.marchand)}</div>` : ''}<div class="pile"><button class="plein">Valider</button></div></form>`)); },
  paiement: () => { const s = E.s, p = (k, l) => `<div class="puces">${l.map(([i, n]) => `<button data-a="payer" data-k="${k}" data-v="${i}" aria-pressed="${s[k] === i}">${h(n)}</button>`).join('')}</div>`;
    ouvrirFeuille(`${titre('Paiement')}<h2>Qui paie, avec quel compte ?</h2>${p('compte', comptes())}<h2>Comment ?</h2>${p('moyen', moyens().filter(([i]) => s.compte === 'perso' || i !== 'prepayee'))}${s.moyen === 'especes' ? `<p class="doux">Choisis le compte d'où venait le liquide. Le retrait lui-même n'est pas compté, seul ton achat l'est.</p>` : ''}<div class="pile"><button class="plein" data-a="fermer">Terminé</button></div>`); },
  pour: d => { const s = E.s, su = s.marchand && N.suggerer(s.marchand, C.regles); s.pour = basculer(s.pour.length ? s.pour : su?.pour || [], d.v); rendre(true); },
  payer: d => { E.s[d.k] = d.v; if (d.k === 'compte' && d.v === 'joint' && !E.s.pour.length) E.s.pour = [...C.membres]; if (E.s.compte !== 'perso' && E.s.moyen === 'prepayee') E.s.moyen = 'cb'; A.paiement(); },
  marchand: d => { const m = connus.find(m => m.k === d.id); if (m) poser(m.nom, m); feuille.close(); rendre(true); },
  nomop: d => { const m = connus.find(m => m.k === d.id), i = $('#fop [name=marchand]'); if (m && i) { i.value = m.nom; modifiee = true; } $('#lop').innerHTML = ''; },
  choix: d => { E.s[d.k] = d.v; feuille.close(); rendre(); },
  coller: async () => {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch { /* refusé ou impossible : on colle à la main */ }
    if (t.length < 500 && N.lireNotification(t).montant) { remplir(t); return rendre(); }
    ouvrirFeuille(`${titre('Coller une notification')}<form id="fnotif"><label>Texte du message de la banque<textarea name="t" rows="5" autofocus></textarea></label><p class="doux">Le montant et le commerçant seront remplis. Le texte reste sur ton téléphone.</p><div class="pile"><button class="plein">Remplir</button></div></form>`);
  },
  periode: d => { const auj = aujourdhui(); if (d.id === 'mois') { E.an = +auj.slice(0, 4); E.mois = +auj.slice(5, 7); } else E.mois = null; rendre(); },
  toutTop: () => { E.toutTop = !E.toutTop; rendre(true); },
  topcat: d => { E.axe = 'cat'; A.detail({ id: d.id }); },
  ajout: async d => {
    const s = E.s, m = lireSaisie(); if (!m) return toast("Tape d'abord le montant.");
    const su = N.suggerer(s.marchand, C.regles), plus = d.cat === '?', c = plus ? '' : d.cat, t = maintenant();
    const o = { id: N.nouvelId(), date: s.date || aujourdhui(), montant: N.signer(s.nature, m), nature: s.nature, compte: s.compte, moyen: s.moyen, marchand: s.marchand, cat: c, sous: '', type: '', pour: s.nature === 'depense' || s.nature === 'remboursement' ? (s.pour.length ? s.pour : su?.pour || []) : [], contexte: '', voyage: '', note: '', aVerifier: plus, motif: '', empreintes: [], bruts: [], histo: [], cree: t, maj: t };
    const r = c && N.suggerer(s.marchand, C.regles); if (r?.sur && r.cat === c) o.sous = r.sous;
    apprendre(o, C.regles); if (s.freq && ['depense', 'contribution'].includes(o.nature)) o.prevu = creerPrevu(o, s.freq, s.fin); if (s.compte !== 'partenaire') C.dernier = { compte: s.compte, moyen: s.moyen }; await ecrire([o]); annulation = { mod: [], sup: [o.id], prevu: o.prevu }; E.s = vierge(); rendre();
    const ks = N.effetCompte(o, N.doubles(ops))[0]?.[0], so = ks && soldeDe(ks);
    toast(`${eur(m)} enregistré${o.prevu ? ' et programmé' : ''}${so ? `. ${nomC(ks)} : ${eur(so.solde)}` : ''}`, [['annuler', 'Annuler', ''], ['precision', 'Préciser', o.id]]);
  },
  annuler: async () => { if (!annulation) return; const a = annulation; annulation = null; if (a.regles) C.regles = a.regles; if (a.benefs) C.benefs = a.benefs; if (a.groupes) { C.groupes = a.groupes; E.marA = a.marA; if (a.marnom && C.mar) C.mar.nom = a.marnom; } if (a.mar && C.mar) { C.mar.faits = C.mar.faits.filter(i => i !== a.mar); ops = ops.map(o => a.mod.find(x => x.id === o.id) || o); ouvrirLigne(a.mar); } if (a.br) { const R = (C.rang ??= {}).classer ??= { passes: [] }; R.en = a.br.k; R.br = a.br; } if (a.prevu) C.prevus = C.prevus.filter(p => p.id !== a.prevu); await ecrire(a.mod, a.sup); $('#toast').className = ''; rendre(true); },
  precision: d => { $('#toast').className = ''; feuillePrecision(d.id); },
  preciserPour: async d => { const o = ops.find(x => x.id === d.id), y = N.modifier(o, { pour: basculer(o.pour, d.v) }, maintenant()); apprendre(y, C.regles); await ecrire([y]); const s = feuille.scrollTop; feuillePrecision(d.id); feuille.scrollTop = s; },
  preciser: async d => { const o = ops.find(x => x.id === d.id), y = N.modifier(o, { [d.k]: o[d.k] === d.v ? '' : d.v }, maintenant()); if (d.k === 'sous') apprendre(y, C.regles); await ecrire([y]); const s = feuille.scrollTop; feuillePrecision(d.id); feuille.scrollTop = s; },
  op: d => {
    if (E.jour) E.yJour = feuille.scrollTop; feuilleOp(d.id); const b = E.onglet === 'verifier' && C.mar?.ouv === d.id && C.mar.b, f = b && $('#fop'); if (!f) return;
    // Les réponses déjà données dans la ligne suivent dans la fiche complète.
    if (b.cat !== f.cat.value) { f.cat.value = b.cat; f.cat.dispatchEvent(new Event('change', { bubbles: true })); } f.note.value = b.note; f.querySelectorAll('[name=pour]').forEach(c => { c.checked = b.pour.includes(c.value); });
  }, rembourse: d => { const g = groupes().find(x => x.k === d.id); if (!g) return; if (g.l.length > 1) { E.serie = g.k; feuilleGroupe(g); toast('Choisis le virement, puis mets « Remboursement » dans Nature.'); } else feuilleOp(g.l[0].id, 'remboursement'); }, jour: d => feuilleJour(d.id, d.per), fermer: () => { if (E.vy?.fiche && $('#fop')) return revenirVoyage(); if (E.jour && $('#fop')) return feuilleJour(E.jour, E.per, E.yJour); if (E.detail) return $('#fop') && E.detail.plusieurs ? feuilleDetail() : feuillePropositions(E.detail.y); const g = $('#fop') && serie(); if (g) return feuilleGroupe(g); feuille.close(); rendre(true); }, plus: () => { E.max += 200; $('#liste').innerHTML = listeOps(); }, sansfiltre: () => { E.filtre = null; rendre(); },
  supprimer: async d => { const o = ops.find(x => x.id === d.id); annulation = { mod: [o], sup: [] }; await ecrire([{ ...o, supprime: true, maj: maintenant() }]); rendre(true); revenir(); toast('Opération supprimée', [['annuler', 'Annuler', '']]); },
  reserves: () => feuilleReserves(),
  internesok: async () => { const l = N.internesPaypal(ops), t = maintenant(); annulation = { mod: l, sup: [] }; await ecrire(l.map(o => N.modifier(o, { nature: 'transfert', cat: '', sous: '', aVerifier: false, motif: '' }, t))); E.serie = null; rendre(); toast(`${l.length} lignes corrigées`, [['annuler', 'Annuler', '']]); },
  reservesok: async () => { const y = N.retirerReservations(ops, maintenant()), i = new Set(y.map(o => o.id)), k = y.filter(o => o.supprime).length; annulation = { mod: ops.filter(o => i.has(o.id)), sup: [] }; await ecrire(y); E.serie = null; feuille.close(); rendre(); toast(`${k} lignes en trop retirées`, [['annuler', 'Annuler', '']]); },
  propositions: () => { E.tri = {}; feuillePropositions(); },
  propdet: d => { const g = N.propositions(ops, C.regles).find(g => g.k === d.id); if (!g) return; E.detail = { k: g.k, plusieurs: g.l.length > 1, y: feuille.scrollTop }; g.l.length > 1 ? feuilleDetail() : feuilleOp(g.l[0].id); },
  proppour: d => {
    const g = affichees.find(g => g.k === d.id); if (!g) return; const l = basculer(tri(g).pour, d.v); trier(g.k, { pour: l, pm: true });
    for (const b of feuille.querySelectorAll('[data-a=proppour]')) if (b.dataset.id === d.id) { const i = b.dataset.v; b.setAttribute('aria-pressed', i === 'couple' ? N.enCouple(l) : i === 'tous' ? C.membres.every(m => l.includes(m)) : l.includes(i)); }
  },
  carburant: async () => { const y = N.corrigerCarburant(ops, C.regles, maintenant()), i = new Set(y.map(o => o.id)); annulation = { mod: ops.filter(o => i.has(o.id)), sup: [] }; await ecrire(y); E.serie = null; rendre(); toast(`${y.length} dépenses corrigées`, [['annuler', 'Annuler', '']]); },
  passer: d => { E.serie = null; rang().passes.push(d.id); memoriser(); E.pq = []; rendre(); }, file: d => { E.serie = null; E.file = d.id; E.pourCat = null; E.pq = []; rendre(); }, revoir: () => { const R = rang(); R.passes = []; R.en = null; E.serie = null; E.pq = []; rendre(); }, par: d => { E.serie = null; E.par = d.id; E.pq = []; rendre(); },
  pq: d => { const g = d.id && groupes().find(x => x.k === d.id); if (g) noter(d.id, { pour: basculer(brouillon(d.id).pour || g.l[0].pour, d.v) }); else E.pq = basculer(E.pq, d.v); rendre(true); },
  cht: d => { noter(d.id, { cat: d.cat }); rendre(true); },
  valgrp: d => { const g = groupes().find(x => x.k === d.id), c = g && (brouillon(d.id).cat || propose(g.l[0])); if (c) return A.grp({ id: d.id, cat: c }); },
  details: d => {
    const g = groupes().find(x => x.k === d.id); if (!g) return; if (g.l.length > 1) return feuilleLot(g);
    const b = brouillon(d.id), o = g.l[0]; feuilleOp(o.id); const f = $('#fop');
    f.cat.value = b.cat || propose(o) || ''; f.cat.dispatchEvent(new Event('change', { bubbles: true })); if (b.pour) f.querySelectorAll('[name=pour]').forEach(c => { c.checked = b.pour.includes(c.value); }); if (b.voy != null) f.voyage.value = b.voy; if (b.voy && !o.contexte) f.contexte.value = 'Voyage';
  },
  pqok: async d => { const g = groupesPour().find(x => x.k === d.id); if (!g || !E.pq.length) return; const t = maintenant(), regles = structuredClone(C.regles), pour = [...E.pq], y = g.l.map(o => N.modifier(o, { pour }, t)); if (E.par !== 'cat') parNom(y).forEach(o => apprendre(o, C.regles)); await ecrire(y); annulation = { mod: g.l, sup: [], regles }; E.pq = []; rendre(); toast(`${nomsPour(pour)} : ${y.length} dépense${y.length > 1 ? 's' : ''}`, [['annuler', 'Annuler', '']]); },
  voirgrp: d => { E.serie = d.id; feuilleGroupe(serie()); },
  grp: async d => {
    const g = groupes().find(x => x.k === d.id); if (!g) return; const [n, cpt] = (d.n || '').split(':'), b = brouillon(d.id), t = maintenant(), regles = structuredClone(C.regles);
    const y = g.l.map(o => d.n === 'sup' ? { ...o, supprime: true, maj: t } : N.modifier(o, { ...(d.cat ? { cat: d.cat, sous: d.cat === o.cat ? o.sous : '' } : d.n !== 'ok' ? { nature: n, montant: N.signer(n, o.montant, o.montant), cat: '', sous: '', pour: [], ...(cpt ? { compte: cpt } : {}) } : {}), ...(b.pour ? { pour: [...b.pour] } : {}), ...(b.voy === '' ? { voyage: '' } : avecVoyage(o, b.voy)), ...d.plus, ...(o.motif === 'carburant' && d.cat ? { type: '' } : {}), aVerifier: false, motif: '' }, t));
    if (d.n !== 'sup') parNom(y).forEach(o => apprendre(o, C.regles)); await ecrire(y); annulation = { mod: g.l, sup: [], regles, br: b }; rendre();
    toast(d.n === 'sup' ? 'Doublon supprimé' : `${y.length > 1 ? `${y.length} opérations classées` : 'Classé'}`, [['annuler', 'Annuler', '']]);
  },
  an: d => { if (E.mois) { E.mois += +d.id; if (E.mois < 1) { E.mois = 12; E.an--; } if (E.mois > 12) { E.mois = 1; E.an++; } } else E.an += +d.id; rendre(true); },
  toutan: () => { E.mois = null; rendre(true); }, mois: d => { E.mois = E.mois === +d.id && !E.fiche ? null : +d.id; rendre(true); }, vue: d => { E.vue = d.id; E.cpt = ''; rendre(true); }, cpt: d => { E.cpt = E.cpt === d.id ? '' : d.id; rendre(true); }, pers: d => { E.pers = d.id; rendre(true); }, versPour: () => { C.mar = null; E.onglet = 'verifier'; E.file = 'pour'; E.pq = []; E.pourCat = null; rendre(); },
  sens: d => { E.sens = d.id; rendre(); },
  payeur: d => { const T = comptes().map(([i]) => i), l = E.payeurs; E.payeurs = d.id === 'tous' ? T : l.length >= T.length ? [d.id] : l.includes(d.id) ? (l.length > 1 ? l.filter(i => i !== d.id) : l) : [...l, d.id]; rendre(true); }, prevu: d => { const p = C.prevus.find(p => p.id === d.id); (p && (N.entrePrevu(p) || (p.nature === 'contribution' && p.compte === 'partenaire')) ? feuilleRevenu : feuillePrevu)(p); },
  repeter: async d => { const o = ops.find(x => x.id === d.id), p = planDe(o); if (p) await majPrevus(d.v ? changer(p.id, { freq: d.v }) : changer(p.id, { supprime: true })); else if (d.v) { const id = creerPrevu(o, d.v); await ecrire([{ ...o, prevu: id, maj: maintenant() }]); } const s = feuille.scrollTop; feuillePrecision(d.id); feuille.scrollTop = s; },
  moisav: d => { const x = document.getElementById('m-' + d.id); if (x) { x.open = true; x.scrollIntoView({ block: 'start' }); } else toast('Rien de programmé ce mois-là.'); },
  propAjout: d => { const o = ops.find(x => x.id === d.id), jour = aujourdhui(), pas = N.FREQUENCES[d.n][1]; let debut = o.date; for (let k = 1; debut < jour; k++) debut = N.ajouterMois(o.date, k * pas); feuillePrevu({ nom: o.marchand, montant: +d.v, freq: d.n, debut, nature: 'depense', cat: o.cat, pour: o.pour, compte: o.compte, moyen: o.moyen }); },
  propRev: d => { const o = ops.find(x => x.id === d.id), jour = aujourdhui(); let debut = o.date; for (let k = 1; debut < jour; k++) debut = N.ajouterMois(o.date, k); feuilleRevenu({ nom: majuscule(N.nomLisible(o.marchand).toLowerCase()), montant: o.montant, freq: 'mensuel', debut, nature: 'revenu', compte: N.releve(o) }); },
  propNon: async d => { const o = ops.find(x => x.id === d.id); C.ecartes = [...C.ecartes, N.cleMarchand(o.marchand)]; await ecrire(); rendre(true); },
  arreter: async d => { const p = C.prevus.find(x => x.id === d.id); await majPrevus(changer(d.id, { arret: p.arret ? '' : aujourdhui() })); feuille.close(); rendre(true); toast(p.arret ? 'Repris' : "Arrêté. Je te préviendrai si un paiement arrive encore."); },
  supprevu: async d => { await majPrevus(changer(d.id, { supprime: true })); feuille.close(); rendre(true); toast('Retiré de la liste'); },
  prix: async d => { await majPrevus(changer(d.id, { prixVu: d.n, ...(d.v ? { montant: +d.v } : {}) })); rendre(true); },
  saute: async d => { const p = C.prevus.find(x => x.id === d.id); await majPrevus(changer(d.id, { sautes: [...(p.sautes || []), d.v] })); rendre(true); },
  soldes: () => feuilleSoldes(), mvts: d => feuilleMvts(d.id), revenu: d => feuilleRevenu(C.prevus.find(p => p.id === d.id)),
  recharge: () => ouvrirFeuille(`${titre('Recharge de la carte')}<form id="frecharge"><p class="doux">L'argent passe de ${h(nomC('perso'))} à la carte. Ce n'est pas une dépense.</p><label>Montant (€)<input name="montant" inputmode="decimal" required></label><label>Date<input name="date" type="date" required value="${aujourdhui()}"></label><div class="pile"><button class="plein">Enregistrer</button></div></form>`),
  paye: async d => { const p = C.prevus.find(x => x.id === d.id), t = maintenant(), dep = p.nature === 'depense', ent = N.entrePrevu(p), o = { id: N.nouvelId(), date: d.v, montant: ent ? p.montant : -p.montant, nature: p.nature, compte: p.compte, moyen: p.moyen, marchand: p.nom, cat: dep ? p.cat : '', sous: p.sous || '', type: '', pour: dep ? [...p.pour] : [], contexte: '', voyage: '', note: '', aVerifier: dep && !p.cat, motif: '', prevu: p.id, empreintes: [], bruts: [], histo: [], cree: t, maj: t, ...(p.demo ? { demo: true } : {}) }; await ecrire([o]); annulation = { mod: [], sup: [o.id] }; rendre(true); toast(`${eur(p.montant)} enregistré`, [['annuler', 'Annuler', '']]); },
  couverture: () => feuilleCouverture(), doublons: () => feuilleDoublons(),
  reunir: async d => { const o = ops.find(x => x.id === d.id), b = ops.find(x => x.id === d.v); annulation = { mod: [o, b], sup: [] }; const l = ops.filter(x => x.lies?.includes(b.id)), t = maintenant(); annulation.mod.push(...l); await ecrire([N.reunir(o, b, t), ...l.map(x => ({ ...x, lies: x.lies.map(i => i === b.id ? o.id : i), maj: t }))], [b.id]); feuilleDoublons(); toast('Comptée une seule fois', [['annuler', 'Annuler', '']]); },
  ficheRetour: () => { E.fiche = null; rendre(); vue.scrollTop = E.yAna; }, versFiche: () => { E.fiche ??= E.filtre?.retour; E.onglet = 'analyse'; E.pourCat = null; rendre(); },
  ficheCompte: d => { E.fiche.compte = E.fiche.compte === d.id ? '' : d.id; rendre(true); }, ficheQui: d => { E.fiche.qui = E.fiche.qui === d.id ? '' : d.id; rendre(true); },
  ficheRep: d => { E.fiche.rep = !!d.id; if (E.fiche.qui !== 'Non précisé') E.fiche.qui = ''; rendre(true); },
  fichePour: () => { C.mar = null; E.pourCat = cat(E.fiche.cat) ? E.fiche.cat : ''; E.onglet = 'verifier'; E.file = 'pour'; E.pq = []; rendre(); }, pourTout: () => { E.pourCat = null; E.pq = []; rendre(); },
  ficheOps: () => ouvrirOps(), ficheSous: d => ouvrirOps('sous', d.id, +d.an), ficheMar: d => ouvrirOps('marchand', d.id, +d.an),
  marA: d => { E.marA = d.id; E.vue = 'marchand'; feuille.close(); rendre(true); }, bilanmar: d => { E.marA = d.id; E.vue = 'marchand'; E.axe = 'cat'; feuille.close(); rendre(); },
  autreMar: () => ouvrirFeuille(`${titre('Choisir un commerçant')}<input id="qmarA" type="search" placeholder="Ex. Vinted" aria-label="Chercher un commerçant"><div id="lmarA">${listeMarA('')}</div>`),
  tousMar: () => { E.tousMar = !E.tousMar; rendre(true); },
  toutvoir: d => { E.yAna = vue.scrollTop; const ids = new Set(opsDe(d.id).filter(o => !d.v || dansPeriode(o)).map(o => o.id)); E.filtre = { garde: o => ids.has(o.id), vue: 'tout', ana: true, titre: `${d.id} · ${d.v ? nomPeriode() : 'toutes les années'}` }; E.q = ''; E.max = 100; E.onglet = 'operations'; feuille.close(); rendre(); },
  releves: () => feuilleReleves(),
  relrien: async d => { const m = N.ajouterMois(aujourdhui().slice(0, 7) + '-01', -1).slice(0, 7), r = C.rappel?.mois === m ? C.rappel.rien : []; C.rappel = { mois: m, rien: r.includes(d.id) ? r.filter(x => x !== d.id) : [...r, d.id] }; await ecrire(); rendre(true); feuilleReleves(); },
  relplus: async () => { const x = new Date(aujourdhui() + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 3); C.rappel = { rien: [], ...C.rappel, apres: x.toISOString().slice(0, 10) }; await ecrire(); feuille.close(); rendre(true); toast('Je te le rappelle dans 3 jours.'); },
  flux: () => feuilleFlux(),
  filtrevir: d => { const { debut, fin, compte, moyen, nature } = E.filtre || {}; E.filtre = { debut, fin, compte, moyen, nature, ...(E.filtre?.vir === d.id ? {} : { vir: d.id, garde: VIRS[d.id][1] }) }; E.max = 100; rendre(true); },
  voirrev: d => { E.yAna = vue.scrollTop; const ids = new Set(actives().filter(o => estRevenuDe(o, d.id)).map(o => o.id)); E.filtre = { garde: o => ids.has(o.id), vue: 'tout', ana: true, titre: `Revenus · ${majuscule(d.id)} · ${nomPeriode()}` }; E.q = ''; E.max = 100; E.onglet = 'operations'; feuille.close(); rendre(); },
  versAna: () => { E.filtre = null; E.onglet = 'analyse'; rendre(); vue.scrollTop = E.yAna; },
  part: d => { E.part = d.id; $('#lverif').innerHTML = listePart(''); }, choisirverif: () => { E.part = E.file === 'pour' || !ops.some(o => !o.supprime && o.aVerifier) ? 'pour' : 'type'; ouvrirFeuille(`${titre('Choisir un commerçant')}<input id="qverif" type="search" placeholder="Ex. Vinted" aria-label="Chercher un commerçant"><div id="lverif">${listePart('')}</div>`); },
  allermar: async d => { await garderLigne(); C.mar = { nom: d.id, tout: false, faits: [], ouv: null, b: null }; E.onglet = 'verifier'; E.qmar = ''; E.maxMar = 100; E.serie = null; if (!lignesMar().length) C.mar.tout = true; const o = !C.mar.tout && lignesMar().find(simpleMar); if (o) ouvrirLigne(o.id); memoriser(); feuille.close(); rendre(); },
  marfin: async () => { await garderLigne(); C.mar = null; memoriser(); rendre(); }, martout: async d => { await garderLigne(); C.mar.tout = !!d.id; E.maxMar = 100; memoriser(); rendre(); }, marplus: () => { E.maxMar += 200; $('#lmar').innerHTML = listeMar(); },
  ligne: async d => { const g = await garderLigne(); ouvrirLigne(C.mar.ouv === d.id ? null : d.id); if (g) rendre(true); memoriser(); $('#lmar').innerHTML = listeMar(); document.getElementById('l-' + d.id)?.scrollIntoView({ block: 'nearest' }); },
  marpour: d => { C.mar.b.pour = basculer(C.mar.b.pour, d.v); memoriser(); const y = vue.scrollTop; $('#lmar').innerHTML = listeMar(); vue.scrollTop = y; },
  martous: async () => {
    const o = ops.find(x => x.id === C.mar.ouv), b = C.mar.b, t = maintenant(), pour = [...b.pour], l = [o, ...autresSans(o)], y = l.map(x => N.modifier(x, { pour, ...(x === o ? { note: b.note.trim(), ...(b.cat ? { cat: b.cat, sous: b.cat === o.cat ? o.sous : '', aVerifier: false, motif: '' } : {}) } : {}) }, t));
    await ecrire(y); y.forEach(x => { if (!aTraiter(x)) C.mar.faits = [...new Set([...C.mar.faits, x.id])]; }); ouvrirLigne(null); annulation = { mod: l, sup: [] }; memoriser(); rendre(true); toast(`${nomsPour(pour)} : ${y.length} lignes`, [['annuler', 'Annuler', '']]);
  },
  perdues: () => { const l = N.reponsesPerdues(ops); if (!l.length) return feuille.close(); ouvrirFeuille(`${titre('Réponses effacées')}<form id="fperdu"><p class="doux">Ces dépenses avaient un destinataire, puis il a été vidé. Décoche celles que tu as vidées exprès.</p>${l.slice(0, 300).map(({ op: o, champs: c }) => `<label class="choix-l"><input type="checkbox" name="k" value="${h(o.id)}" checked><span><b>${h(titreVerif(o))}</b><small>${h([jourFr(o.date, { day: 'numeric', month: 'short', year: '2-digit' }), nomsPour(c.pour), c.cat && nomCat(c.cat), c.note].filter(Boolean).join(' · '))}</small></span><b>${eur(o.montant)}</b></label>`).join('')}<div class="valide"><button class="plein">Remettre les réponses cochées</button></div></form>`); },
  marok: async () => {
    const M = C.mar, o = ops.find(x => x.id === M.ouv), b = M.b; if (!b.cat) return toast("Choisis d'abord un type d'achat.");
    // Chaque ligne a sa propre réponse : rien n'est appris pour ce commerçant.
    const y = N.modifier(o, { cat: b.cat, sous: b.cat === o.cat ? o.sous : '', pour: [...b.pour], note: b.note.trim(), aVerifier: false, motif: '', ...(o.motif === 'carburant' ? { type: '' } : {}) }, maintenant()), s = suivanteMar(o);
    await ecrire([y]); annulation = { mod: [o], sup: [], mar: o.id }; montrerSuivante(s);
    toast(s ? 'Enregistré' : 'Enregistré. Tout est traité ici.', [['annuler', 'Annuler', '']]);
  },
  allerverif: d => { C.mar = null; E.file = 'classer'; const R = rang(); R.passes = R.passes.filter(k => k !== d.id); if (R.br?.k !== d.id) R.br = null; R.en = d.id; E.serie = null; E.pq = []; memoriser(); feuille.close(); rendre(); },
  rapp: d => {
    if ($('#fop') && retenir()) return;
    const nom = d.id || '', g = C.groupes.find(x => x.nom === nom), vues = N.clesVues(actives()), base = new Set(nom ? vues.filter(x => N.nomDeCle(x.k) === nom).map(x => x.k) : []), q = g ? g.mot : d.rev ? d.v : N.motCle(nom);
    E.rapp = { ancien: g?.nom, vues, base, choix: new Map(), q, nom: g?.nom || majuscule(q || nom), nomMis: !!g, futur: g ? !!g.mot : true, op: d.op, de: nom, rev: !!d.rev }; feuilleRapp();
  },
  rappmot: d => { E.rapp.q = d.id; if (!E.rapp.nomMis) E.rapp.nom = majuscule(d.id); feuilleRapp(); },
  separernoms: async d => { annulation = { mod: [], sup: [], groupes: C.groupes, marA: E.marA }; if (E.marA === d.id) E.marA = null; C.groupes = C.groupes.filter(g => g.nom !== d.id); await ecrire(); feuille.close(); rendre(true); toast('Noms séparés', [['annuler', 'Annuler', '']]); },
  detail: d => { if (E.axe === 'marchand' && !d.an) return feuilleMarchand(d.id, true); if (E.axe === 'cat' && E.vue !== 'marchand' && d.id !== 'Versement au compte joint') { E.yAna = vue.scrollTop; E.fiche = { cat: d.id, compte: E.cpt, rep: E.vue === 'personne' && E.pers !== 'couple', qui: E.vue !== 'personne' ? '' : E.pers === 'couple' ? ['moi', 'conjoint'].sort().join('+') : E.pers }; return rendre(); } E.yAna = vue.scrollTop; const m = E.mois && String(E.mois).padStart(2, '0'), a = +d.an || E.an, l = actives(), Y = [...new Set(l.map(o => +o.date.slice(0, 4)))].sort().filter(y => !E.annees || E.annees.has(y)).slice(-4), jm = N.memesMois(m ? l.filter(o => o.date.slice(5, 7) === m) : l, Y, aujourdhui()), rest = E.memes && Object.keys(jm).length > 0; E.filtre = { jm: rest && Y.length > 1 ? jm : null, debut: `${a}-${m || '01'}-01`, fin: `${a}-${m || '12'}-31`, axe: E.axe, valeur: d.id, compte: E.cpt, vue: E.vue, pers: persA(), ana: true, titre: `${E.cpt ? nomC(E.cpt) + ' : ' : ''}${E.vue === 'personne' ? nomC(E.pers) + ' : ' : E.vue === 'marchand' ? majuscule(E.marA) + ' : ' : ''}${libelleAxe(E.axe, d.id)}, ${m ? MOIS[E.mois - 1].toLowerCase() + ' ' : ''}${a}` }; E.q = ''; E.max = 100; E.onglet = 'operations'; rendre(); },
  fichier: () => choisir('.xlsx,.csv,.txt,.zip,application/zip,application/x-zip-compressed,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', lireFichier),
  impcompte: d => { E.imp.compte = d.id || null; E.imp.separer.clear(); feuilleImport(); }, separer: d => { const s = E.imp.separer, i = +d.id; s.has(i) ? s.delete(i) : s.add(i); const y = feuille.scrollTop, ouverts = [...feuille.querySelectorAll('details')].map(x => x.open); feuilleImport(); feuille.querySelectorAll('details').forEach((x, k) => { x.open = !!ouverts[k]; }); feuille.scrollTop = y; },
  valider: async () => {
    const I = E.imp, id = N.nouvelId(), connusB = new Set(ops.map(o => o.id)), y = N.appliquer(I.plan, id, I.fmt, maintenant()).map(o => { const b = connusB.has(o.id) ? null : N.reconnaitre(o, C.benefs); if (b && N.peutEtreJoint(o, nomC('conjoint')) && !N.peutEtreJoint({ marchand: b.mots }, nomC('conjoint'))) return { ...o, aVerifier: true, motif: 'joint' }; return b ? N.attribuer(o, b, maintenant()) : !connusB.has(o.id) && N.aDemander(o, ops) ? { ...o, aVerifier: true, motif: N.peutEtreJoint(o, nomC('conjoint')) ? 'joint' : 'benef' } : o; }), nb = e => I.plan.filter(p => p.etat === e).length;
    y.forEach(o => { if (o.contexte && !C.contextes.includes(o.contexte) && I.fmt !== 'hist') C.contextes.push(o.contexte); });
    y.forEach(o => { if (o.cat && !cat(o.cat)) { const memeNom = C.cats.find(c => c.nom === o.cat); if (memeNom) o.cat = memeNom.id; else C.cats.push({ id: o.cat, nom: o.cat, ico: 'rond', subs: [] }); } });
    C.prevus = C.prevus.filter(p => !p.demo); C.lots.unshift({ id, nom: I.nom, date: maintenant(), nouveaux: nb('nouveau'), rapproches: nb('rapproche'), ...(I.fmt === 'hist' ? {} : { releve: I.compte, mois: [...new Set(I.plan.map(p => (p.l.compta || p.l.date).slice(0, 7)))] }) });
    await ecrire(sansErreurFrais(y), ops.filter(o => o.demo).map(o => o.id)); E.imp = null; E.an = null; E.mois = null; E.onglet = y.some(o => o.aVerifier) ? 'verifier' : 'analyse'; feuille.close(); rendre(); toast('Import terminé. Il peut être annulé dans Réglages.'); navigator.storage?.persist?.();
  },
  liste1: () => { const l = N.aClasser(ops); ouvrirFeuille(`${titre('Classer la liste')}<h2>1. Copier les noms</h2><p class="doux">${l.length} commerçants, sans date ni montant. Relis la liste et efface ce que tu ne veux pas partager, par exemple un nom de personne. Colle-la ensuite dans ta conversation avec Claude.</p><textarea id="ltexte" rows="7" aria-label="Noms à copier">${h(`Types d'achat possibles : ${C.cats.filter(c => !c.cachee).map(c => c.nom).join(' ; ')}\nRéponds une ligne par commerçant : Nom = Type d'achat (ou ? si tu ne sais pas)\n\n${l.map(x => x.nom).join('\n')}`)}</textarea><div class="pile"><button class="plein" data-a="lcopier">Copier</button></div><h2>2. Coller la réponse</h2><form id="flrep"><textarea name="t" rows="5" aria-label="Réponse à coller" placeholder="Nom = Type d'achat"></textarea><div class="pile"><button class="bord">Voir les propositions</button></div></form>`); },
  lcopier: async () => { const t = $('#ltexte'); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } toast('Liste copiée.'); },
  amzok: async () => {
    const A0 = E.amz, l = A0.plan.filter(p => !A0.non.has(p.op.id)); if (!l.length) return; const id = N.nouvelId(), y = N.appliquerAmazon(l, id, maintenant());
    C.lots.unshift({ id, nom: A0.nom, date: maintenant(), nouveaux: 0, rapproches: y.length, amazon: true }); annulation = null; await ecrire(y); E.amz = null; feuille.close(); await A.allermar({ id: nomVerif(y[0]) }); const p = lignesMar().find(o => o.amazon && simpleMar(o)); if (p) { ouvrirLigne(p.id); memoriser(); montrerSuivante(p); } toast(`${y.length} articles ajoutés. Tu peux annuler dans Réglages.`);
  },
  annulerlot: d => { const l = C.lots.find(x => x.id === d.id); confirmer('Annuler cet import ?', l.amazon ? `Les ${l.rapproches} articles Amazon ajoutés seront retirés, sauf les notes et types d'achat que tu as changés depuis. Tes dépenses restent.` : l.releve === 'paypal' && !l.nouveaux ? `Les ${l.rapproches} noms donnés par « ${h(l.nom)} » seront retirés. Tes dépenses restent.` : `Les ${l.nouveaux} opérations ajoutées par « ${h(l.nom)} » seront retirées, avec les corrections que tu y as faites. Tes saisies manuelles restent.`, 'annulerlot2', d.id, "Annuler l'import"); },
  annulerlot2: async d => { const r = C.lots.find(l => l.id === d.id)?.amazon ? { modifier: N.annulerAmazon(ops, d.id, maintenant()), supprimer: [] } : N.annulerLot(ops, d.id, maintenant()); C.lots = C.lots.filter(l => l.id !== d.id); await ecrire(r.modifier, r.supprimer); annulation = null; feuille.close(); rendre(); toast('Import annulé.'); },
  sauver: () => feuilleMdp('fsauver', 'Sauvegarder', 'Choisis un mot de passe et note-le ailleurs : sans lui, la sauvegarde ne pourra pas être relue.', 'Créer la sauvegarde', '<label>Encore une fois<input name="mdp2" type="password" required autocomplete="off"></label>'),
  restaurer: () => choisir('.json,application/json', async f => { restauration = await f.text(); feuilleMdp('frest', 'Restaurer', 'Les opérations de la sauvegarde seront ajoutées à celles de cet appareil. Si une opération existe des deux côtés, la version la plus récente est gardée.', 'Restaurer'); }),
  csv: async () => { await livrer(`depenses-${aujourdhui()}.csv`, N.versCSV(ops.map(o => ({ ...o, cat: nomCat(o.cat) })), C.libelles), 'text/csv'); toast('Fichier CSV créé dans Téléchargements.'); },
  bouger: async d => { const i = +d.id, j = i + +d.n; if (j < 0 || j >= C.cats.length) return; [C.cats[i], C.cats[j]] = [C.cats[j], C.cats[i]]; await ecrire(); rendre(true); },
  editcat: d => { const c = cat(d.id); ouvrirFeuille(`${titre(c ? "Type d'achat" : "Nouveau type d'achat")}<form id="fcat" data-id="${h(d.id)}"><label>Nom<input name="nom" required maxlength="40" value="${h(c?.nom)}"></label><label>Détails possibles, un par ligne<textarea name="subs" rows="6">${h(c?.subs.join('\n'))}</textarea></label><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="cachee" style="width:24px;min-height:24px;margin:0"${c?.cachee ? ' checked' : ''}>Masquer dans la saisie</label><div class="pile"><button class="plein">Enregistrer</button></div></form>`); },
  liste: d => ouvrirFeuille(`${titre('Contextes')}<form id="fliste" data-k="${d.id}"><p class="doux">Renommer ici met à jour les opérations. Vide un nom pour le retirer de la liste.</p>${C[d.id].map((x, i) => `<label>Nom ${i + 1}<input name="n${i}" value="${h(x)}"></label>`).join('')}<label>Ajouter<input name="nouveau"></label><div class="pile"><button class="plein">Enregistrer</button></div></form>`),
  benefs: d => { if (retenir()) return; E.benefQ = d.id || ''; if (!C.benefs.length) return A.editbenef({ id: '' }); feuilleBenefs(); },
  editbenef: d => { const b = benef(d.id) || { nom: '', pour: [], cat: 'Argent de poche', nature: 'depense', mots: '' };
    ouvrirFeuille(`${titre(d.id ? 'Bénéficiaire' : 'Nouveau bénéficiaire')}<form id="fbenef" data-id="${h(d.id)}" autocomplete="off"><label>Nom à afficher<input name="nom" required maxlength="40" placeholder="Ex. Compte de Marco" value="${h(b.nom)}"></label><fieldset><legend>Pour qui</legend>${C.membres.map(m => `<label><input type="checkbox" name="pour" value="${h(m)}"${b.pour.includes(m) ? ' checked' : ''}>${h(nomC(m))}</label>`).join('')}</fieldset>
    <label>Comment compter ces virements<select name="nature">${options([['depense', "C'est une dépense"], ['transfert', "Argent déplacé, pas une dépense"]], b.nature)}</select></label><label>Type d'achat<select name="cat">${options(C.cats.map(x => [x.id, x.nom]), b.cat, 'À classer')}</select></label>
    <label>Nom à reconnaître tout seul (facultatif)<input name="mots" maxlength="120" placeholder="Ex. Anna Rossi, ricarica postepay" value="${h(b.mots)}"></label><p class="doux">Le nom écrit par la banque ; plusieurs noms se séparent par une virgule. Deux comptes au même nom ? Ajoute un mot que tu mets toujours dans le motif, par exemple « Anna Rossi Marco ». Sans ce mot, l'application demande. Les nouveaux virements à ce nom iront ici tout seuls. Les versements au compte joint n'y vont pas.</p><label>À partir du<input name="depuis" type="date" value="${h(b.depuis ?? aujourdhui().slice(0, 8) + '01')}"></label>
    <div class="pile"><button class="plein">Enregistrer</button>${d.id ? `<button type="button" class="bord danger" data-a="supbenef" data-id="${h(d.id)}">Retirer ce bénéficiaire</button>` : ''}</div></form>`); },
  supbenef: async d => { const l = ops.filter(o => o.benef === d.id); if (!confirm(`Retirer ce bénéficiaire ? Ses ${l.length} virements restent, et reprennent leur nom d'origine.`)) return; const y = l.map(o => N.detacher(o, maintenant())), av = C.benefs; C.benefs = av.filter(b => b.id !== d.id); await ecrire(y); annulation = { mod: l, sup: [], benefs: av }; rendre(true); feuilleBenefs(); toast('Bénéficiaire retiré', [['annuler', 'Annuler', '']]); },
  voyages: () => feuilleVoyages(),
  voyage: d => { const x = d.id ? actives().filter(o => o.voyage === d.id).map(o => N.dateAchat(N.texteBanque(o), o.date)).sort() : []; E.vy = { anc: d.id || '', nom: d.id || '', de: '', a: '', q: '', pour: [], ouv: '', choix: new Map() }; const m = C.voyages[d.id]; if (x.length) { const de = m?.de || x[0], a = m?.a || x.at(-1); Object.assign(E.vy, { de, a, de0: de, a0: a }); } feuilleVoyage(); },
  voyouv: d => { E.vy.ouv = E.vy.ouv === d.id ? '' : d.id; redessinerVoyage(); },
  voyqui: d => repondreVoyage(d.id, { pour: basculer(ops.find(o => o.id === d.id).pour, d.v) }), voytous: d => { E.vy.pour = basculer(E.vy.pour, d.v); redessinerVoyage(); },
  voyop: d => { E.vy.fiche = true; E.vy.y = feuille.scrollTop; feuilleOp(d.id); },
  voyok: async () => {
    const v = E.vy, nom = v.nom.trim(), L = lignesVoyage(), t = maintenant(); if (!nom) { $('#vynom').focus(); return toast('Donne un nom à ce voyage.'); }
    const S = new Map([...L.oui, ...L.peut, ...L.hors, ...L.trouves].map(x => [x.o, voyMis(x.o, x.k)])); for (const [i, k] of v.choix) { const o = ops.find(x => x.id === i); if (o && !S.has(o)) S.set(o, k); }
    const av = [], ap = []; for (const [o, k] of S) { const ici = !!o.voyage && (o.voyage === v.anc || o.voyage === nom), x = { ...(k && o.voyage !== nom ? avecVoyage(o, nom) : !k && ici ? { voyage: '', ...(o.contexte === 'Voyage' ? { contexte: '' } : {}) } : {}), ...(k && v.pour.length && !o.pour.length ? { pour: [...v.pour] } : {}) }; if (Object.keys(x).length) { av.push(o); ap.push(N.modifier(o, x, t)); } }
    if (v.anc && v.anc !== nom) delete C.voyages[v.anc]; if (L.ok) C.voyages[nom] = { de: v.de, a: v.a };
    await ecrire(ap); if (ap.length) annulation = { mod: av, sup: [] }; rendre(true); feuilleVoyages(); toast(ap.length ? `${nom} : ${ap.length} achat${ap.length > 1 ? 's' : ''} mis à jour` : 'Rien à changer', ap.length ? [['annuler', 'Annuler', '']] : []);
  },
  tri: () => { E.rv = { q: E.benefQ || '', an: '', tous: false, moi: N.motsMoi(ops).length > 1, vus: new Set(), max: 60 }; feuilleTri(); },
  trian: d => { Object.assign(E.rv, { an: d.id, vus: new Set(), max: 60 }); feuilleTri(); }, trimoi: () => { Object.assign(E.rv, { moi: E.rv.q ? true : !E.rv.moi, q: '', vus: new Set(), max: 60 }); feuilleTri(); }, tritous: () => { E.rv.tous = !E.rv.tous; E.rv.vus = new Set(); feuilleTri(); }, triplus: () => { E.rv.max += 60; $('#ltri').innerHTML = listeTri(); },
  ranger: async d => { const o = ops.find(x => x.id === d.id), t = maintenant(); await ecrire([o.benef === d.v ? N.detacher(o, t) : N.attribuer(o, benef(d.v), t)]); E.rv.vus.add(o.id); const y = feuille.scrollTop; $('#ltri').innerHTML = listeTri(); feuille.scrollTop = y; rendre(true); },
  virs: d => { E.vir = { id: d.id, q: E.benefQ || '', choix: new Map() }; feuilleVir(); },
  virtout: () => { E.vir.tout = true; $('#lvir').innerHTML = corpsVir(); },
  virok: async () => { const b = benef(E.vir.id), t = maintenant(), av = actives().filter(o => N.estVirement(o) && virCoche(o) !== (o.benef === b.id)), n = av.length; if (n) { await ecrire(av.map(o => virCoche(o) ? N.attribuer(o, b, t) : N.detacher(o, t))); annulation = { mod: av, sup: [] }; } feuille.close(); rendre(true); toast(n ? `${n} virement${n > 1 ? 's' : ''} mis à jour : ${b.nom}` : 'Rien à changer', n ? [['annuler', 'Annuler', '']] : []); },
  benefop: async d => { if (retenir()) return; const o = ops.find(x => x.id === d.id), b = benef(d.v), y = o.benef === b.id ? N.detacher(o, maintenant()) : N.attribuer(o, b, maintenant()); await ecrire([y]); annulation = { mod: [o], sup: [] }; rendre(true); feuilleOp(o.id); toast(y.benef ? b.nom : 'Bénéficiaire retiré', [['annuler', 'Annuler', '']]); },
  benefgrp: async d => { const g = groupes().find(x => x.k === d.id), b = benef(d.v); if (!g) return; if (g.l.length > 1) { E.vir = { id: b.id, q: N.nomLisible(g.l[0].marchand), choix: new Map() }; return feuilleVir(); } await ecrire([N.attribuer(g.l[0], b, maintenant())]); annulation = { mod: g.l, sup: [] }; rendre(true); toast(b.nom, [['annuler', 'Annuler', '']]); },
  membres: () => ouvrirFeuille(`${titre('Personnes')}<form id="fnoms">${C.membres.map((m, i) => `<label>Personne ${i + 1}<input name="${h(m)}" required maxlength="20" value="${h(nomC(m))}"></label>`).join('')}<label>Ajouter une personne<input name="+" maxlength="20"></label><p class="doux">« Tous » désigne toutes les personnes de cette liste.</p><div class="pile"><button class="plein">Enregistrer</button></div></form>`),
  noms: () => ouvrirFeuille(`${titre('Comptes et moyens de paiement')}<form id="fnoms"><p class="doux">Change les noms comme tu veux, le reste ne bouge pas.</p>${[...comptes(), ...moyens()].map(([i, n]) => `<label>${h([...N.COMPTES, ...N.MOYENS].find(c => c.id === i).nom)}<input name="${i}" required maxlength="50" value="${h(n)}"></label>`).join('')}<div class="pile"><button class="plein">Enregistrer</button></div></form>`),
  demo: async () => { C.prevus = demoPrevus(aujourdhui()); await ecrire(demo(aujourdhui()).map(o => N.migrer(o, dico()))); E.an = null; rendre(); }, sansdemo: async () => { C.prevus = C.prevus.filter(p => !p.demo); await ecrire([], ops.filter(o => o.demo).map(o => o.id)); C.modifs = 0; E.an = null; rendre(); },
  toutefface: () => confirmer('Tout effacer ?', 'Toutes les opérations et tous les réglages de cet appareil seront supprimés. Seule une sauvegarde permettra de les retrouver.', 'toutefface2', '', 'Tout effacer définitivement'),
  toutefface2: async () => { await tx('readwrite', (o, d) => { o.clear(); d.clear(); }); ops = []; C = CONF(); annulation = null; E.s = vierge(); E.an = E.mois = E.annees = null; feuille.close(); rendre(); }
};
document.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || occupe) return; occupe = b.dataset.a !== 'touche'; try { await A[b.dataset.a](b.dataset); } finally { occupe = false; } });
document.addEventListener('keydown', e => { // clavier d'ordinateur sur l'écran Ajouter
  if (e.target.id === 'qajout') { if (e.key === 'Enter') e.target.blur(); return; }
  if (E.onglet !== 'ajouter' || feuille.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key === '.' ? ',' : e.key === 'Backspace' ? 'x' : e.key; if (/^[\d,x]$/.test(k) && e.key !== 'x') { e.preventDefault(); A.touche({ id: k }); }
});
let appui = null;
const dehors = e => { const r = feuille.getBoundingClientRect(); return e.target === feuille && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
const retenir = () => modifiee && (toast('Ta saisie est gardée : touche Enregistrer, ou Fermer pour abandonner.'), true);
feuille.addEventListener('pointerdown', e => { appui = dehors(e); });
feuille.addEventListener('click', e => { if (appui && dehors(e) && !retenir()) A.fermer(); });
feuille.addEventListener('input', e => { if (e.target.form) modifiee = true; });
feuille.addEventListener('keydown', e => {
  if (e.key === 'Escape' && retenir()) e.preventDefault();
  if (e.key === 'Enter' && e.target.matches('#fop input, #flot input, #fprevu input, #fprop input, #frapp input')) { if (e.target.dataset.voyn) e.target.blur(); e.preventDefault(); } // Entrée n'enregistre pas une fiche à moitié remplie
});
feuille.addEventListener('cancel', e => { if (modifiee) e.preventDefault(); else if (E.detail || (E.jour || E.vy?.fiche) && $('#fop')) { e.preventDefault(); A.fermer(); } });
feuille.addEventListener('close', () => { poserToast(); E.detail = E.jour = null; if (E.vy) E.vy.fiche = false; });
document.addEventListener('focusin', e => { if (e.target.id === 'mnote') e.target.select(); if (e.target.id === 'qajout' || (e.target.name === 'marchand' && e.target.form?.id === 'fop')) connusMaj(); });
/** Frappe dans le champ Commerçant d'« Ajouter » : un nom déjà connu apporte ses habitudes, sinon on repart à vide. */
function taperMar(v) {
  const s = E.s, k = N.cleMarchand(v), m = v.trim() && connus.find(x => x.k === k); if (m) poser(v.trim(), m);
  else { if (s.auto && s.pour === s.auto) s.auto = s.pour = s.compte === 'joint' ? [...C.membres] : []; s.marchand = v.trim(); s.cats = []; }
  $('#lajout').innerHTML = proposer(v, 'marchand'); $('#suite').innerHTML = suiteAjout();
}
document.addEventListener('input', e => { if (e.target.id === 'qajout') taperMar(e.target.value); if (e.target.id === 'qdir') $('#ldir').innerHTML = e.target.value.trim() ? listeChoix(e.target.value, 6) : ''; if (e.target.id === 'qana') $('#lana').innerHTML = e.target.value.trim() ? listeMarA(e.target.value, 6) : ''; if (e.target.name === 'marchand' && e.target.form?.id === 'fop') $('#lop').innerHTML = proposer(e.target.value, 'nomop').replace('Nouveau commerçant : je le retiendrai.', 'Aucun autre commerçant avec ce nom.'); if (e.target.name === 'v' && e.target.form?.dataset.k === 'marchand') $('#lmarch').innerHTML = listeMarchands(e.target.value); if (e.target.form?.id === 'fprevu') $('#resume').textContent = resumePrevu(lirePrevu(new FormData(e.target.form))); if (e.target.id === 'qmar') { E.qmar = e.target.value; $('#lmar').innerHTML = listeMar(); } if (e.target.id === 'mnote') { C.mar.b.note = e.target.value; clearTimeout(E.tNote); E.tNote = setTimeout(memoriser, 400); } if (e.target.id === 'qmarA') $('#lmarA').innerHTML = listeMarA(e.target.value); if (e.target.id === 'qverif') $('#lverif').innerHTML = listePart(e.target.value); if (e.target.id === 'vynom') E.vy.nom = e.target.value; if (e.target.id === 'vyq') { E.vy.q = e.target.value; $('#lvoy').innerHTML = corpsVoyage(); } if (e.target.id === 'qtri') { Object.assign(E.rv, { q: e.target.value, vus: new Set(), max: 60 }); $('#ltri').innerHTML = listeTri(); } if (e.target.id === 'qvir') { E.vir.q = e.target.value; $('#lvir').innerHTML = corpsVir(); } if (e.target.id === 'qrapp') { E.rapp.q = e.target.value; $('#lrapp').innerHTML = corpsRapp(); if (!E.rapp.nomMis) e.target.form.nom.value = majuscule(motRapp()); } if (e.target.name === 'nom' && e.target.form?.id === 'frapp') E.rapp.nomMis = true; if (e.target.id === 'qlien') { E.lien.q = e.target.value; const f = e.target.form, o = ops.find(x => x.id === E.lien.id); $('#llien').innerHTML = listeLien({ ...o, montant: N.signer(f.nature.value, N.lireMontant(f.montant.value) || o.montant, o.montant) }); } if (e.target.id === 'q') { E.q = e.target.value; E.max = 100; $('#liste').innerHTML = listeOps(); } });
document.addEventListener('change', e => {
  const c = e.target, vk = c.dataset.voy ?? c.dataset.voyn;
  if (c.dataset.voirmdp != null) return c.form.querySelectorAll('[name^=mdp]').forEach(x => { x.type = c.checked ? 'text' : 'password'; });
  if (c.name === 'k' && c.form?.id === 'fprop') return trier(c.value, { off: !c.checked });
  if (vk != null) {
    if (c.value === '+') { E.voySaisie = vk; } else {
      const v = c.value.trim(); E.voySaisie = null; if (c.dataset.voyn != null && v && !voyages().includes(v)) E.voyNeufs.unshift(v);
      if (vk.startsWith('v|')) noter(vk.slice(2), { voy: v }); else trier(vk, { voyage: v });
    }
    setTimeout(() => { vk.startsWith('v|') ? rendre(true) : feuillePropositions(feuille.scrollTop); document.querySelector('[data-voyn]')?.focus(); }); return;
  }
  const t = e.target;
  if (t.dataset.amz) { const s = E.amz.non; t.checked ? s.delete(t.dataset.amz) : s.add(t.dataset.amz); const n = E.amz.plan.length - s.size, b = $('#amzok'); b.disabled = !n; b.textContent = `Ajouter ${n} article${n > 1 ? 's' : ''}`; return; }
  if (t.id === 'mcat') { C.mar.b.cat = t.value; return memoriser(); }
  if (t.dataset.voycat) return repondreVoyage(t.dataset.voycat, { cat: t.value });
  if (t.dataset.voysous) return repondreVoyage(t.dataset.voysous, { sous: t.value });
  if (t.dataset.voyo) { E.vy.choix.set(t.dataset.voyo, t.checked); const y = feuille.scrollTop; $('#lvoy').innerHTML = corpsVoyage(); feuille.scrollTop = y; return; }
  if (t.id === 'vyde' || t.id === 'vya') { E.vy[t.id === 'vyde' ? 'de' : 'a'] = t.value; if (t.id === 'vyde' && !E.vy.a && t.value) { E.vy.a = t.value; $('#vya').value = t.value; } $('#lvoy').innerHTML = corpsVoyage(); return; }
  if (t.dataset.vir) { E.vir.choix.set(t.dataset.vir, t.checked); const y = feuille.scrollTop; $('#lvir').innerHTML = corpsVir(); feuille.scrollTop = y; return; }
  if (t.dataset.rapp) { E.rapp.choix.set(t.dataset.rapp, t.checked); const y = feuille.scrollTop; $('#lrapp').innerHTML = corpsRapp(); feuille.scrollTop = y; return; }
  if (t.id === 'memes') { E.memes = t.checked; rendre(true); }
  else if (t.id === 'fcmp') { E.fiche.cmp = t.checked; rendre(true); }
  else if (t.id === 'an-tout') { if (t.checked) E.annees = null; else E.annees = new Set([Math.max(...actives().map(o => +o.date.slice(0, 4)))]); rendre(true); }
  else if (t.dataset.annee) { const l = [...document.querySelectorAll('[data-annee]:checked')].map(x => +x.dataset.annee); if (l.length) E.annees = new Set(l); rendre(true); }
  else if (t.id === 'axe') { E.axe = t.value; rendre(true); }
  else if (t.id === 'fdebut' || t.id === 'ffin' || t.id === 'fcompte' || t.id === 'fmoyen' || t.id === 'fnature') { (E.filtre ??= {})[t.id.slice(1)] = t.value; $('#liste').innerHTML = listeOps(); }
  else if (t.id === 'm-inv') { E.imp.inverser = t.checked; feuilleImport(); }
  else if (t.dataset.m) { const m = E.imp.m, k = t.dataset.m, v = t.value === '' ? null : +t.value; E.imp.separer.clear(); if (k === 'ligne') m.ligne = Math.max(0, v - 1); else if (k === 'libelle') m.libelles = v == null ? [] : [v]; else m[k] = v; m.note = 0; feuilleImport(); }
  else if (t.name === 'nature' && t.form?.id === 'fop') $('#liens').innerHTML = blocLien(ops.find(x => x.id === t.form.dataset.id), t.value);
  else if (t.dataset.lien) {
    const f = t.form, K = E.lien, o = ops.find(x => x.id === K.id); t.checked ? K.ids.add(t.dataset.lien) : K.ids.delete(t.dataset.lien);
    const d = K.sens === 'dep' && ops.filter(x => K.ids.has(x.id)).sort((a, b) => a.montant - b.montant)[0];
    if (d) { f.cat.value = d.cat; f.sous.value = d.sous || ''; f.voyage.value = d.voyage || ''; if (d.contexte) f.contexte.value = d.contexte; f.querySelectorAll('[name=pour]').forEach(c => { c.checked = d.pour.includes(c.value); }); }
    $('#llien').innerHTML = listeLien({ ...o, montant: N.signer(f.nature.value, N.lireMontant(f.montant.value) || o.montant, o.montant) });
  }
  else if (t.id === 'rmont') { const K = E.lien, M = Math.abs(N.lireMontant(t.form.montant.value) || 0) - ops.filter(x => K.ids.has(x.id)).reduce((s, x) => s + Math.abs(x.montant), 0), r = N.lireMontant(t.value) || 0; $('#rreste').textContent = r > 0 && r <= M ? `Reste à ta charge : ${eur(M - r)}. Touche « Enregistrer » en bas.` : r > M ? `C'est plus que ce qui reste à rembourser (${eur(M)}).` : 'Puis touche « Enregistrer » en bas : le remboursement est créé tout seul.'; }
  else if (t.name === 'cat' && ['fop', 'flot'].includes(t.form?.id)) { $('#dsous').innerHTML = (cat(t.value)?.subs || []).map(s => `<option value="${h(s)}">`).join(''); if (t.form.id === 'fop' && E.lien?.sens === 'dep' && $('#llien')) { const o = ops.find(x => x.id === E.lien.id); $('#llien').innerHTML = listeLien({ ...o, montant: Math.abs(N.lireMontant(t.form.montant.value) || o.montant) }); } }
});
/** Liste des opérations derrière la fiche, avec les mêmes filtres et les mêmes années. */
function ouvrirOps(axe, valeur, an) {
  const f = { ...E.fiche }, K = cadreFiche(actives(), f), Y = [an || E.an], V = N.vueCroisee(f), X = N.croiser(actives(), f, 'compte'), ids = new Set((an ? K.de(X, an) : X.filter(dansPeriode)).filter(o => !axe || N.ventiler([o], axe, V).has(valeur)).map(o => o.id));
  E.filtre = { garde: o => ids.has(o.id), compte: f.compte, vue: V.vue, pers: V.pers, retour: f, titre: [nomFiche(f), valeur, f.qui && (f.qui === 'Non précisé' ? 'sans destinataire' : 'pour ' + libelleAxe(f.rep ? 'pour' : 'ensemble', f.qui)), (E.mois ? MOIS[E.mois - 1].toLowerCase() + ' ' : '') + Y.join(', ')].filter(Boolean).join(' · ') };
  E.q = ''; E.max = 100; E.onglet = 'operations'; rendre();
}
const lirePrevu = d => ({ ...Object.fromEntries(d), nom: d.get('nom').trim(), montant: Math.abs(N.lireMontant(d.get('montant')) || 0), pour: d.getAll('pour') });
const S = {
  fprop: async (f, d) => {
    const K = new Set(d.getAll('k')), t = maintenant(), G = N.propositions(ops, C.regles).filter(g => K.has(g.k)); if (!G.length) return toast('Aucune ligne cochée.');
    const av = G.flatMap(g => g.l), regles = structuredClone(C.regles), y = G.flatMap(g => g.l.map(o => N.modifier(o, { cat: g.cat, sous: g.sous || (g.cat === o.cat ? o.sous : ''), ...(E.tri[g.k]?.pm ? { pour: [...tri(g).pour] } : !o.pour.length && g.pour.length ? { pour: [...g.pour] } : {}), ...avecVoyage(o, tri(g).voyage), aVerifier: false, motif: '' }, t)));
    for (const g of G) if (!g.sur) apprendre(y.find(o => o.id === g.l[0].id), C.regles);
    annulation = { mod: av, sup: [], regles }; await ecrire(y); E.serie = null; E.tri = {}; feuille.close(); rendre(); toast(`${y.length} opérations classées`, [['annuler', 'Annuler', '']]);
  },
  frapp: async (f, d) => {
    const R = E.rapp, l = lignesRapp(), cles = l.filter(x => x.mis).map(x => x.k), q = motRapp(), nom = d.get('nom').trim(), mot = d.has('futur') && q.length >= 3 ? q : '';
    if (!cles.length) return toast('Coche au moins un nom.'); if (!nom) return toast('Donne un nom à ce commerçant.');
    annulation = { mod: [], sup: [], groupes: C.groupes, marnom: C.mar?.nom, marA: E.marA }; if (E.marA && (E.marA === R.ancien || cles.includes(E.marA) || E.marA === R.de)) E.marA = nom; if (C.mar && E.onglet === 'verifier') C.mar.nom = nom; C.groupes = N.rapprocherNoms(C.groupes, { ancien: R.ancien, nom, cles, mot, sauf: mot ? l.filter(x => !x.mis).map(x => x.k) : [] });
    if (E.onglet === 'verifier') { N.definirGroupes(C.groupes); const x = lesGroupes().find(x => x.l.some(o => o.id === R.op)), Q = rang(); if (x) { Q.passes = Q.passes.filter(k => k !== x.k); Q.en = x.k; } E.serie = null; }
    await ecrire(); feuille.close(); rendre(true); if (R.rev) feuilleFlux(); toast(`${nom} : ${cles.length} nom${cles.length > 1 ? 's' : ''} rapproché${cles.length > 1 ? 's' : ''}`, [['annuler', 'Annuler', '']]);
  },
  fperdu: async (f, d) => {
    const K = new Set(d.getAll('k')), t = maintenant(), l = N.reponsesPerdues(ops).filter(x => K.has(x.op.id)); if (!l.length) return toast('Aucune ligne cochée.');
    await ecrire(l.map(x => N.modifier(x.op, x.champs, t))); annulation = { mod: l.map(x => x.op), sup: [] }; feuille.close(); rendre(true); toast(`${l.length} réponses remises`, [['annuler', 'Annuler', '']]);
  },
  flrep: (f, d) => {
    const r = N.lireReponses(d.get('t'), N.aClasser(ops), C.cats); if (!r.oui.length) return toast('Aucune ligne « Nom = Type » reconnue.');
    modifiee = false; E.lrep = r.oui; const cs = [...new Set(r.oui.map(x => x.cat))];
    ouvrirFeuille(`${titre('Vérifier les propositions')}<form id="flok"><p class="doux">Décoche ce qui est faux. « Pour qui » ne change pas.${r.non.length ? ` ${r.non.length} ligne${r.non.length > 1 ? 's' : ''} non reconnue${r.non.length > 1 ? 's' : ''}.` : ''}</p>${cs.map(c => `<h2>${h(nomCat(c))}</h2>${r.oui.filter(x => x.cat === c).map(x => `<label class="choix-l"><input type="checkbox" name="k" value="${h(x.k)}" checked><span><b>${h(x.nom)}</b><small>${datesDe(x.l)}</small></span><b>${eur(x.t)}</b></label>`).join('')}`).join('')}<div class="valide"><button class="plein">Valider les lignes cochées</button></div></form>`);
  },
  flok: async (f, d) => {
    const K = new Set(d.getAll('k')), l = E.lrep.filter(x => K.has(x.k)), t = maintenant(), regles = structuredClone(C.regles); if (!l.length) return toast('Aucune ligne cochée.');
    const av = [], y = l.flatMap(x => x.l.map(i => ops.find(o => o.id === i.id)).filter(o => o && !o.supprime && o.aVerifier).map(o => { av.push(o); return N.modifier(o, { cat: x.cat, sous: x.cat === o.cat ? o.sous : '', aVerifier: false, motif: '', ...(o.motif === 'carburant' ? { type: '' } : {}) }, t); }));
    parNom(y).forEach(o => apprendre(o, C.regles)); await ecrire(y); annulation = { mod: av, sup: [], regles }; E.lrep = null; feuille.close(); rendre(); toast(`${y.length} opérations classées`, [['annuler', 'Annuler', '']]);
  },
  fchamp: (f, d) => { const v = d.get('v').trim(); if (f.dataset.k === 'date') E.s.date = v === aujourdhui() ? '' : v; else poser(v); feuille.close(); rendre(); },
  flot: async (f, d) => {
    const v = Object.fromEntries(d), k = f.dataset.id, plus = Object.fromEntries(['sous', 'contexte', 'type', 'note'].filter(c => v[c].trim()).map(c => [c, v[c].trim()])); if (!v.cat) return toast("Choisis d'abord un type d'achat.");
    noter(k, { cat: v.cat, pour: d.getAll('pour'), ...(v.voyage.trim() || brouillon(k).voy ? { voy: v.voyage.trim() } : {}) }); feuille.close(); await A.grp({ id: k, cat: v.cat, plus });
  },
  fnotif: (f, d) => { remplir(d.get('t')); feuille.close(); rendre(); },
  fop: async (f, d) => {
    const o = ops.find(x => x.id === f.dataset.id), { freq, finRep, ...v } = { ...Object.fromEntries(d), pour: d.getAll('pour') }, m = N.lireMontant(v.montant), t = maintenant(), K = E.lien?.id === o.id ? E.lien : null; if (!m) return toast('Ce montant est illisible.');
    const rm = v.nature === 'depense' && K?.sens === 'remb' && $('#rmont')?.value.trim(), rc = rm ? N.lireMontant(rm) : 0; if (rm && !(rc > 0)) return toast('Le montant reçu en espèces est illisible.');
    if (rc && rc > Math.abs(m) - ops.filter(x => K.ids.has(x.id)).reduce((s, x) => s + Math.abs(x.montant), 0)) return toast("Tu as reçu plus que ce qui reste à rembourser : vérifie le montant.");
    const y = N.modifier(o, { ...v, ...(v.nature === 'remboursement' && K?.sens === 'dep' ? { lies: [...K.ids] } : o.lies?.length ? { lies: [] } : {}), montant: N.signer(v.nature, m, o.montant), aVerifier: (v.nature === 'depense' && !v.cat), motif: '' }, maintenant()); if (y.cat !== o.cat || y.sous !== o.sous || String(y.pour) !== String(o.pour)) apprendre(y, C.regles);
    if (freq && ['depense', 'contribution'].includes(y.nature)) y.prevu = creerPrevu(y, freq, finRep);
    const av = [o], ap = [y];
    if (v.nature === 'depense' && K?.sens === 'remb') { // l'argent coché rembourse cette dépense ; décoché, il n'est plus relié
      const avant = new Set(liensDe(o.id).map(x => x.id)), tous = ops.map(x => x.id === y.id ? y : x);
      for (const i of new Set([...avant, ...K.ids])) if (avant.has(i) !== K.ids.has(i)) { const r = ops.find(x => x.id === i), l = K.ids.has(i) ? [...new Set([...(r.lies || []), y.id])] : r.lies.filter(x => x !== y.id); av.push(r); ap.push(K.ids.has(i) ? N.lier(r, tous.filter(x => l.includes(x.id)), t) : N.modifier(r, { lies: l }, t)); }
    }
    const neuf = rc ? N.rembourserEspeces(y, rc, $('#rdate').value || y.date, $('#rqui').value.trim(), N.nouvelId(), t) : null; if (neuf) ap.push(neuf);
    const mar = E.onglet === 'verifier' && C.mar && !E.jour && !y.aVerifier, suite = mar && suivanteMar(o);
    await ecrire(ap); annulation = { mod: av, sup: neuf ? [neuf.id] : [], prevu: freq ? y.prevu : undefined, ...(mar ? { mar: o.id } : {}) }; if (mar) { feuille.close(); montrerSuivante(suite); } else rendre(true); revenir(); toast(neuf ? `Remboursé : ${eur(rc)}` : freq ? 'Modifié et programmé' : ap.length > 1 || y.lies?.length ? 'Modifié et relié' : 'Modifié', [['annuler', 'Annuler', '']]);
  },
  ffreq: (f, d) => { E.s.freq = d.get('freq'); E.s.fin = E.s.freq ? d.get('finRep') : ''; feuille.close(); rendre(); },
  fsoldes: async (f, d) => {
    const t = maintenant(), r = {}, dit = [];
    for (const k of SUIVIS) { const v = String(d.get(k) || '').trim(); if (!v) continue; let m = N.lireMontant(v); if (m === null) return toast(`Le montant de ${nomC(k)} est illisible.`); if (k === 'perso' && d.get('moins') && m > 0) m = -m; const y = soldeDe(k), ecart = y ? m - y.solde : 0; r[k] = { montant: m, date: aujourdhui(), t, ecart }; if (y) dit.push(ecart ? `${nomC(k)} : écart de ${signe(ecart)}` : `${nomC(k)} : exact`); }
    if (!Object.keys(r).length) return toast('Indique au moins un solde.');
    C.soldes = { ...C.soldes, ...r }; C.modifs++; await ecrire(); feuille.close(); rendre(true); toast(dit.join(' · ') || 'Soldes enregistrés');
  },
  frecharge: async (f, d) => { const m = Math.abs(N.lireMontant(d.get('montant')) || 0), t = maintenant(); if (!m) return toast('Ce montant est illisible.'); const o = { id: N.nouvelId(), date: d.get('date'), montant: -m, nature: 'transfert', compte: 'perso', moyen: 'cb', marchand: 'Recharge de la carte', cat: '', sous: '', type: '', pour: [], contexte: '', voyage: '', note: '', aVerifier: false, motif: '', empreintes: [], bruts: [], histo: [], cree: t, maj: t }; await ecrire([o]); annulation = { mod: [], sup: [o.id] }; feuille.close(); rendre(true); toast(`Recharge de ${eur(m)} notée`, [['annuler', 'Annuler', '']]); },
  frevenu: async (f, d) => {
    const v = lirePrevu(d), lui = v.de === 'conjoint'; delete v.de; if (!v.montant) return toast('Ce montant est illisible.'); if (v.fin && v.fin < v.debut) return toast('La dernière échéance est avant la première.');
    Object.assign(v, { pour: [], cat: '', moyen: 'virement', nature: lui ? (v.compte === 'joint' ? 'contribution' : 'transfert') : 'revenu', compte: lui && v.compte === 'joint' ? 'partenaire' : v.compte });
    const p = C.prevus.find(x => x.id === f.dataset.id); await majPrevus(p ? changer(p.id, { ...v, demo: undefined }) : [...C.prevus, { id: N.nouvelId(), sous: '', arret: '', sautes: [], ...v, maj: maintenant() }]);
    const k = v.nature === 'contribution' ? 'joint' : v.compte; feuille.close(); if (E.onglet !== 'accueil') { E.onglet = 'avenir'; if (E.sens === 'dep') E.sens = 'rev'; if (!E.payeurs.includes(k)) E.payeurs = [...E.payeurs, k]; } rendre(true); toast('Programmé');
  },
  fprevu: async (f, d) => {
    const v = lirePrevu(d); if (!v.montant) return toast('Ce montant est illisible.'); if (v.fin && v.fin < v.debut) return toast('La dernière échéance est avant la première.');
    if (v.nature === 'contribution') { v.pour = []; v.cat = ''; }
    const p = C.prevus.find(x => x.id === f.dataset.id); await majPrevus(p ? changer(p.id, { ...v, demo: undefined }) : [...C.prevus, { id: N.nouvelId(), sous: '', arret: '', sautes: [], ...v, maj: maintenant() }]);
    feuille.close(); E.onglet = 'avenir'; if (E.sens === 'rev') E.sens = 'dep'; if (!E.payeurs.includes(v.compte)) E.payeurs = [...E.payeurs, v.compte]; rendre(true); toast('Programmé');
  },
  fcat: async (f, d) => { const x = { nom: d.get('nom').trim(), subs: [...new Set(d.get('subs').split('\n').map(s => s.trim()).filter(Boolean))], cachee: d.has('cachee') }, c = cat(f.dataset.id); if (!x.nom) return; if (C.cats.some(y => y !== c && N.sansAccent(y.nom) === N.sansAccent(x.nom))) return toast('Ce nom existe déjà.'); c ? Object.assign(c, x) : C.cats.push({ id: N.nouvelId(), ico: 'rond', ...x }); await ecrire(); feuille.close(); rendre(true); },
  fliste: async (f, d) => { const k = f.dataset.k, c = 'contexte', ren = {}, l = []; C[k].forEach((x, i) => { const v = d.get('n' + i).trim(); if (v) { l.push(v); if (v !== x) ren[x] = v; } }); const n = d.get('nouveau').trim(); if (n) l.push(n); C[k] = [...new Set(l)]; const t = maintenant(); await ecrire(ops.filter(o => Object.hasOwn(ren, o[c])).map(o => N.modifier(o, { [c]: ren[o[c]] }, t))); feuille.close(); rendre(true); },
  fbenef: async (f, d) => {
    const nom = d.get('nom').trim(), id = f.dataset.id || N.nouvelId(); if (!nom) return toast('Donne un nom.'); if (C.benefs.some(b => b.id !== id && N.sansAccent(b.nom) === N.sansAccent(nom))) return toast('Ce bénéficiaire existe déjà.');
    const b = { id, nom, pour: d.getAll('pour'), nature: d.get('nature'), cat: d.get('cat'), mots: d.get('mots').trim(), depuis: d.get('depuis') || '' }, v = benef(id), t = maintenant(); C.benefs = v ? C.benefs.map(x => x.id === id ? b : x) : [...C.benefs, b];
    // Nom ou façon de compter changés : les virements déjà cochés suivent.
    await ecrire(v && (v.nom !== b.nom || v.nature !== b.nature) ? ops.filter(o => o.benef === id).map(o => v.nature !== b.nature ? N.attribuer({ ...o, cat: o.cat || o.avantBenef?.cat || '' }, b, t) : { ...N.modifier(o, { marchand: nom }, t) }) : []);
    rendre(true); feuilleBenefs(); toast(v ? 'Modifié' : 'Bénéficiaire ajouté');
  },
  fnoms: async (f, d) => { for (const [k, v] of d) if (v.trim()) { if (k === '+') { const i = N.nouvelId(); C.membres.push(i); C.libelles[i] = v.trim(); } else C.libelles[k] = v.trim(); } await ecrire(); feuille.close(); rendre(true); },
  fsauver: async (f, d) => { if (d.get('mdp') !== d.get('mdp2')) return refuserMdp(f, 'Les deux mots de passe sont différents. Tape-le à nouveau deux fois.'); f.querySelector('.plein').textContent = 'Chiffrement…'; await livrer(`sauvegarde-depenses-${aujourdhui()}.json`, await N.chiffrer({ ops: ops.filter(o => !o.demo), conf: { ...C, prevus: C.prevus.filter(p => !p.demo) } }, d.get('mdp')), 'application/json'); C.sauvegarde = maintenant(); C.modifs = 0; await ecrire(); feuille.close(); rendre(true); toast('Sauvegarde créée dans Téléchargements. Copie-la hors du téléphone.'); },
  frest: async (f, d) => {
    let x; try { x = await N.dechiffrer(restauration, d.get('mdp')); } catch { return refuserMdp(f, 'Mot de passe incorrect, ou fichier abîmé. Essaie à nouveau.'); }
    const vieux = !(x.conf.v >= 5); x.conf = migrerConf(x.conf); x.ops = x.ops.map(o => N.migrer(o, dico())); if (vieux) x.ops = signalerCredits(x.ops); x.ops = sansErreurFrais(x.ops);
    const reel = ops.filter(o => !o.demo), neuf = !reel.length, y = N.fusionner(reel, x.ops), c = neuf ? x.conf : { ...C, regles: { ...x.conf.regles, ...C.regles }, cats: [...C.cats, ...x.conf.cats.filter(k => !cat(k.id))], membres: [...new Set([...C.membres, ...x.conf.membres])], libelles: { ...x.conf.libelles, ...C.libelles }, contextes: [...new Set([...C.contextes, ...x.conf.contextes])], prevus: N.fusionner(C.prevus.filter(p => !p.demo), x.conf.prevus), soldes: { ...x.conf.soldes, ...C.soldes }, ecartes: [...new Set([...C.ecartes, ...x.conf.ecartes])], voyages: { ...x.conf.voyages, ...C.voyages }, benefs: [...C.benefs, ...(x.conf.benefs || []).filter(b => !C.benefs.some(m => m.id === b.id))], groupes: [...C.groupes, ...x.conf.groupes.filter(g => !C.groupes.some(m => N.sansAccent(m.nom) === N.sansAccent(g.nom)))], lots: [...C.lots, ...x.conf.lots.filter(l => !C.lots.some(m => m.id === l.id))] };
    await ecrire(y, ops.filter(o => o.demo).map(o => o.id), c); C = c; restauration = null; annulation = null; E.an = null; feuille.close(); rendre(); toast(`${x.ops.length} opérations restaurées.`);
  }
};
document.addEventListener('submit', async e => { e.preventDefault(); if (occupe) return; occupe = true; try { await S[e.target.id]?.(e.target, new FormData(e.target)); } finally { occupe = false; } });
function remplir(t) { const r = N.lireNotification(t); if (r.montant) E.s.m = (r.montant / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''); poser(r.marchand); E.onglet = 'ajouter'; if (!r.montant) toast("Je n'ai pas trouvé de montant dans ce texte."); }

// ---------- Démarrage ----------
try {
  C = CONF(); if (ESSAI) C.prevus = demoPrevus(aujourdhui()); if (ESSAI) ops = demo(aujourdhui()).map(o => N.migrer(o, dico())); else { base = await ouvrir(); base.onversionchange = () => base.close(); ops = await tx('readonly', o => o.getAll()); }
  const conf = await tx('readonly', (o, d) => d.get('conf')); if (!ESSAI) C = migrerConf(conf); let neuves = ops.map(o => N.migrer(o, dico())); if (conf && !(conf.v >= 5)) neuves = signalerCredits(neuves); neuves = sansErreurFrais(neuves);
  const mig = neuves.filter((o, i) => o !== ops[i]); if (mig.length || (conf && !(conf.v >= 5))) { const m = C.modifs; await ecrire(mig); C.modifs = m; }
  E.s = vierge(); if (['ajouter', 'operations', 'verifier', 'avenir', 'analyse', 'reglages'].includes(location.hash.slice(1))) E.onglet = location.hash.slice(1);
  const q = new URLSearchParams(location.search); if (q.has('texte') || q.has('titre')) { remplir([q.get('titre'), q.get('texte')].filter(Boolean).join('\n')); history.replaceState(null, '', location.pathname); }
  rendre();
} catch (e) { vue.innerHTML = '<p class="vide">Le stockage de ce navigateur est bloqué. Ouvre l\'application dans Chrome, hors navigation privée.</p>'; }
if (!ESSAI) navigator.serviceWorker?.register('sw.js').catch(() => {});
// Le bouton Réglages s'efface pendant le défilement pour ne pas couvrir les montants.
document.addEventListener('scroll', e => { if (e.target.id === 'vue') document.body.classList.toggle('defile', e.target.scrollTop > 30); }, true);

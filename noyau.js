// Logique pure : aucun accès à l'écran ni au stockage. Montants en centimes entiers, signés.
// Axes indépendants : qui paie (compte), comment (moyen), pour qui (pour : liste de personnes), quel type d'achat (cat).
export const COMPTES = [{ id: 'perso', nom: 'Mon compte' }, { id: 'joint', nom: 'Compte joint' }, { id: 'partenaire', nom: 'Compte du conjoint' }];
export const MEMBRES = [{ id: 'moi', nom: 'Moi' }, { id: 'conjoint', nom: 'Conjoint' }, { id: 'enfant1', nom: 'Enfant 1' }, { id: 'enfant2', nom: 'Enfant 2' }];
export const MOYENS = [{ id: 'cb', nom: 'CB' }, { id: 'prepayee', nom: 'CB prépayée' }, { id: 'especes', nom: 'Espèces' }, { id: 'virement', nom: 'Virement / prélèvement' }, { id: 'paypal', nom: 'PayPal' }];
export const RELEVES = ['perso', 'prepayee', 'paypal', 'joint'];
/** Relevé sur lequel l'opération figure (ou figurera) : sert au dédoublonnage. */
export const releve = o => o.releve || (o.moyen === 'prepayee' || o.moyen === 'paypal' ? o.moyen : o.compte);
const VIREMENT = /bonifico|ordine permanente|\badue\b|addebito diretto|\bsdd\b|\brid\b|domiciliazion|vs\.? ?disp/;
export const moyenDe = (rel, libelle) => /paypal/i.test(libelle) || rel === 'paypal' ? 'paypal' : rel === 'prepayee' ? 'prepayee' : VIREMENT.test(sansAccent(libelle)) ? 'virement' : 'cb';
/** Convertit une opération des versions précédentes. dico : nom de personne → identifiants. */
export function migrer(o, dico = {}) {
  if (o.moyen && o.pour) return o;
  const a = o.compte, r = a === 'virement' ? 'perso' : a, imp = o.empreintes?.length, { personne, ...n } = o;
  if (!o.moyen) Object.assign(n, { compte: a === 'joint' ? 'joint' : 'perso', moyen: a === 'virement' || a === 'especes' ? a : imp || a !== 'perso' ? moyenDe(r, imp ? o.marchand : '') : 'cb' }, imp && RELEVES.includes(r) ? { releve: r } : {});
  n.pour = o.pour || [...(dico[sansAccent(personne)] || [])];
  if (n.nature === 'depense' && !n.aVerifier) preciser(n, n.pour.length ? '' : n.bruts?.[0]?.donnees?.['Personne / affectation']);
  return n;
}
const preciser = (o, personne) => {
  if (o.cat === 'Beauté / vêtements') { if (/vetement/.test(sansAccent(o.type))) o.cat = 'Vêtements'; else if (/beaute|coiff/.test(sansAccent(o.type))) o.cat = 'Beauté / soins'; else { o.aVerifier = true; o.motif = 'separer'; } }
  if (!o.motif && /enfant/.test(sansAccent(personne))) { o.aVerifier = true; o.motif = 'enfant'; }
};
export const NATURES = {
  depense: 'Dépense', remboursement: 'Remboursement', revenu: 'Revenu', transfert: 'Transfert entre comptes',
  contribution: 'Versement au compte joint', retrait: "Retrait d'espèces" };
export const CATEGORIES = [
  ['Alimentation', 'panier', ['Supermarché', 'Marché', 'Boulangerie']],
  ['Restaurants et cafés', 'couverts', ['Restaurant', 'Déjeuner de travail', 'Café / pause', 'Livraison']],
  ['Santé', 'sante', ['Pharmacie', 'Visites / soins', 'Dentiste', 'Lunettes']],
  ['Enfants / école', 'cartable', ['Frais scolaires', 'Livres / fournitures', 'Cours / soutien'], 'École / formation'],
  ['Vêtements', 'cintre', ['Vêtements', 'Chaussures']], ['Beauté / soins', 'ciseaux', ['Coiffeur', 'Produits', 'Soins']],
  ['Sorties', 'ticket', ['Cinéma / spectacle', 'Visite', 'Soirée']], ['Loisirs', 'livre', ['Livres', 'Jeux', 'Matériel']], ['Sport', 'sport', ['Abonnement', 'Équipement']],
  ['Transport / voyages', 'train', ['Transports publics', 'Carburant', 'Péage / parking', 'Train / avion', 'Hébergement']],
  ['Maison / achats', 'maison', []], ['Maison / factures', 'facture', ['Énergie / télécom', 'Aide ménagère', 'Copropriété']],
  ['Abonnements numériques', 'ecran', []], ['Argent de poche', 'billet', []], ['Cadeaux', 'cadeau', []], ['Animaux', 'patte', []],
  ['Achats en ligne / Amazon', 'colis', []], ['Dons / associations', 'coeur', []], ['Impôts', 'balance', []], ['Frais bancaires', 'carte', []]
].map(([id, ico, subs, nom = id]) => ({ id, nom, ico, subs }));
export const CONTEXTES = ['Quotidien', 'Travail', 'Voyage'];

export const sansAccent = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const nouvelId = () => Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');

/** Montant italien, français ou anglais → centimes, ou null. Un nombre (cellule Excel) est pris tel quel. */
export function lireMontant(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  let s = String(v ?? '').replace(/[€\s\u00a0\u202f']|EUR/gi, '').replace(/[−–]/g, '-');
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/^-|-$/.test(s)) neg = true;
  s = s.replace(/^[+-]|[+-]$/g, '');
  if (!/^\d*(?:[.,]\d+)*[.,]?$/.test(s) || !/\d/.test(s)) return null;
  const v1 = s.lastIndexOf(','), p1 = s.lastIndexOf('.');
  if (v1 >= 0 && p1 >= 0) s = v1 > p1 ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (v1 >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 1.234 = mille deux cent trente-quatre
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) * (neg ? -1 : 1) : null;
}
export function lireDate(v) {
  let a, m, j;
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null;
    return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (r) [, a, m, j] = r.map(Number);
  else if ((r = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/))) { [, j, m, a] = r.map(Number); if (a < 100) a += 2000; }
  else return null;
  const d = new Date(Date.UTC(a, m - 1, j));
  return d.getUTCMonth() === m - 1 && d.getUTCDate() === j ? d.toISOString().slice(0, 10) : null;
}
export const ecartJours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

const LIBELLES = [
  /\bpresso\s+(.+)$/i, /nome:\s*(.+?)(?=\s+(?:mandato|cod\.|rif\.|causale|importo)|$)/i, /mitt\.?:\s*(.+?)(?=\s+(?:cod\.|bic|iban|causale|note)|$)/i,
  /a favore di:?\s*(.+?)(?=\s+(?:causale|iban|cod\.|note)\b|$)/i, /disposto da:?\s*(.+?)(?=\s+(?:causale|iban|cod\.|note)\b|$)/i,
  /\bbon\.\s*da\s+(.+?)(?=\s+nr\.|$)/i, /sdd core:\s*\S*\d\S*\s+(.+)$/i, /cart[ae]\b.*?-\s*\d{1,2}[:.]\d{2}\s*-\s*(.+)$/i,
  /cart[ae]\s*\*+\s*\d+\s*-\s*(.+?)(?:\s*-\s*da contab.*)?$/i,
  /^(?:pagamento tramite pos\W+)?(.+?)\s*\d{2}\/\d{2}(?:\/\d{2,4})?\s*-\s*\d{1,2}[:.]\d{2}.*$/i, /^vs\.?\s*disp\..*?\bfavore\s+(.+)$/i];
/** Nom lisible tiré d'un libellé bancaire ; le texte d'origine reste dans la ligne du relevé. */
const PIED = /\s+(segue a pagina|saldo finale|estratto del conto corrente)\b.*$/i; // bas de page d'un relevé PDF collé au nom
export function nomLisible(l) {
  l = String(l ?? '').replace(/\s+/g, ' ').trim().replace(PIED, '');
  for (const r of LIBELLES) for (const x of l.split(' · ')) { const m = x.match(r), n = m && m[1].replace(/\s*-?\s*carta n\.?.*$/i, '').replace(/^[\s:·.-]+|[\s:·-]+$/g, ''); if (n && /[a-z]{2}/i.test(n)) return n.length > 60 ? n.slice(0, 60).replace(/\s+\S*$/, '') : n; }
  return l;
}
/** Date réelle de l'achat quand la banque l'écrit dans le libellé (jusqu'à 15 jours avant l'écriture), sinon la date du relevé. */
export function dateAchat(l, date) {
  const m = String(l).match(/effettuato il (\d{2})\/(\d{2})\/(\d{4})/i) || String(l).match(/(?<!\d)(\d{2})\/(\d{2})()\s*-\s*\d{1,2}[:.]\d{2}/); if (!m) return date;
  for (const a of m[3] ? [+m[3]] : [+date.slice(0, 4), +date.slice(0, 4) - 1]) { const d = lireDate(`${m[1]}/${m[2]}/${a}`); if (d && d <= date && ecartJours(d, date) <= 15) return d; }
  return date;
}
/** Clé qui regroupe les libellés d'un même commerçant. */
export function cleMarchand(l) {
  const c = sansAccent(nomLisible(l)).replace(/pagamento tramite pos|pagamento (internet|pos)|operazione (pos|carta)|acquisto (presso|pos)?/g, ' ')
    .replace(/\b(segue a pagina|saldo finale|estratto del conto|notprovide|mandato)\b.*$|\bnotprovided\b.*$/, ' ').replace(/^\s*(sumup|zettle|sum|mgp|sp)\s*_?\s*\*/, ' ')
    .replace(/\S*\d\S*/g, ' ').replace(/[^a-z&' ]/g, ' ').replace(/\b(srl|spa|snc|sas|milano|mi|it|ita|presso)\b/g, ' ').replace(/\s+/g, ' ').trim();
  // Adresse après le nom (« Salone Prova Via Roma ») et mention PayPal finale : même commerçant.
  return c.replace(/^(\S{5,}|\S+ \S.*?) (via|corso|viale|piazza|piazz|largo)( .*)?$/, '$1').replace(/^(.{4,}) paypal$/, '$1');
}
// ---------- Commerçants rapprochés par l'utilisatrice ----------
/** Un groupe : { nom, cles, mot, sauf }. Sert à l'analyse et à « À vérifier » ; les noms des opérations ne changent pas. */
let GROUPES = [], NOMS = new Map();
const aMot = (k, mot) => ` ${k} `.includes(` ${mot} `);
export const definirGroupes = g => { GROUPES = g || []; NOMS = new Map(); };
export const groupeDe = k => GROUPES.find(g => g.cles.includes(k)) || GROUPES.find(g => !g.sauf.includes(k) && ((g.mot && aMot(k, g.mot)) || (k && cleMarchand(g.nom) === k)));
/** Nom sous lequel un commerçant est compté dans l'analyse. */
/** « Amazon.it*AB12 » n'a plus de lettres une fois le code retiré : on garde au moins le nom. */
export const cleNom = l => cleMarchand(l) || (/ama?zo?n|amzn/.test(sansAccent(l)) ? 'amazon' : '');
export const nomDeCle = k => groupeDe(k)?.nom || (/ama?zo?n|amzn/.test(k) ? 'Amazon' : /^trenit(alia)?\b/.test(k) ? 'Trenitalia' : k || 'Sans nom'); // Amazon et Trenitalia écrivent leur nom de plusieurs façons
export const nomCommercant = l => { let n = NOMS.get(l); if (!n) NOMS.set(l, n = nomDeCle(cleNom(l))); return n; };
const COURANTS = new Set('paypal bonifico pagamento addebito carta conto favore ristorante trattoria osteria pizzeria caffe gelateria panificio pasticceria forno supermercato supermercati market farmacia parafarmacia libreria cartoleria cinema teatro hotel albergo boutique negozio store shop metro treno stazione centro casa italia italy europe roma torino napoli palermo firenze genova bologna venezia paris france london piazza corso viale largo stipendio versement condominio societa ltd limited gmbh sarl'.split(' '));
/** Premier mot qui distingue vraiment ce commerçant (« paypal vinted » donne « vinted »). */
export const motCle = k => k.split(' ').find(m => m.length >= 4 && !COURANTS.has(m)) || '';
/** Tous les noms vus dans les dépenses, remboursements et revenus : nombre, total net dépensé, et total reçu (r) s'il y a des revenus. */
export function clesVues(ops) {
  const r = new Map();
  for (const o of ops) if (!o.supprime && ['depense', 'remboursement', 'revenu'].includes(o.nature) && o.motif !== 'paypal') { const k = cleNom(o.marchand); if (!k) continue; const x = r.get(k) || r.set(k, { k, n: 0, t: 0 }).get(k); x.n++; if (o.nature === 'revenu') x.r = (x.r || 0) + o.montant; else x.t -= o.montant; }
  return [...r.values()].sort((a, b) => b.t - a.t);
}
/** Mots partagés par plusieurs noms pas encore rapprochés. */
export function rapprochementsPossibles(vues) {
  const g = new Map();
  for (const x of vues) if (!groupeDe(x.k)) for (const m of new Set(x.k.split(' '))) if (m.length >= 5 && !COURANTS.has(m)) (g.get(m) || g.set(m, []).get(m)).push(x);
  const dejas = new Set();
  return [...g].filter(([, l]) => l.length > 1).map(([mot, l]) => ({ mot, noms: l.length, t: l.reduce((s, x) => s + x.t, 0), sig: l.map(x => x.k).join('|') })).sort((a, b) => b.t - a.t).filter(x => !dejas.has(x.sig) && dejas.add(x.sig));
}
/** Ajoute ou remplace un groupe. Un nom n'appartient qu'à un seul groupe. */
export function rapprocherNoms(groupes, { ancien, nom, cles, mot = '', sauf = [] }) {
  const meme = g => sansAccent(g.nom) === sansAccent(nom), autre = groupes.find(g => g.nom !== ancien && meme(g)), K = [...new Set([...(autre?.cles || []), ...cles])];
  return [...groupes.filter(g => g.nom !== ancien && g !== autre).map(g => ({ ...g, cles: g.cles.filter(k => !K.includes(k)) })).filter(g => g.cles.length),
    { nom, cles: K, mot: mot || autre?.mot || '', sauf: [...new Set([...(autre?.sauf || []), ...sauf])].filter(k => !K.includes(k)) }];
}
/** Règles apprises avec une ancienne écriture des noms : on garde la plus récente pour chaque commerçant. */
export const reglesAJour = regles => { const r = {}; for (const [k, v] of Object.entries(regles || {})) { const n = cleMarchand(k); if (n) r[n] = v; } return r; };
const GENERIQUE = /amazon|amzn|^paypal|^altro$|^bonifico$|^pagamento$|^$/;
export const estGenerique = l => GENERIQUE.test(cleMarchand(l));
/** Nom à chercher sur internet : le commerçant et sa ville, sans numéro ni code. Vide si le libellé ne nomme personne. */
export function aChercher(l) {
  if (estGenerique(l)) return '';
  return nomLisible(l).replace(/^\s*(sumup|zettle|sum|mgp|sp|paypal)\s*_?\s*\*\s*/i, '').replace(/\(?\bpaypal\b\)?/gi, ' ').replace(/\bcrf\b/gi, 'Carrefour').replace(/\bexp\b/gi, 'Express').replace(/\S*\d{3,}\S*/g, ' ').replace(/\b(?=\w*\d\w*\d)(?=\w*[a-z])\w{6,}\b/gi, ' ').replace(/\b(ITA|IT|NOTPROVIDED?)\b/gi, ' ').replace(/[*_|]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter((m, i, t) => t.findIndex(x => x.toLowerCase() === m.toLowerCase()) === i).join(' ').slice(0, 60);
}

/** Lit le texte collé d'une notification bancaire. */
export function lireNotification(t) {
  const m = t.match(/(?:€|EUR(?:O)?)\s*(-?\d[\d.,]*\d|\d)/i) || t.match(/(-?\d[\d.,]*\d|\d)\s*(?:€|EUR(?:O)?)/i);
  const c = m && lireMontant(m[1]);
  const p = t.match(/(?:presso|c\/o|a favore di|chez|\bda)\s+(.+?)(?=\s+(?:il|in data|del|con|alle|le)\b|[,;\n]|\.\s|\.?$)/i);
  return { montant: c ? Math.abs(c) : null, marchand: (p ? p[1] : c ? t.split('\n').map(x => x.trim()).find(x => x && !/\d[.,]\d|€|\bEUR|pagament|paiement|carta|banca|bank|speso|addebito|autorizza|operazione|notific/i.test(x)) || '' : '').trim().slice(0, 60) };
}

export const signer = (nature, cents, ancien = -1) => {
  const n = Math.abs(cents);
  return nature === 'revenu' || nature === 'remboursement' ? n : nature === 'transfert' ? (ancien > 0 ? n : -n) : -n;
};

// ---------- Calculs ----------
/** Part du versement au compte joint qui reste à compter, mois par mois : 0 si le relevé du compte joint est importé,
 *  sinon ce que les achats communs saisis à la main n'expliquent pas encore. */
export function moisJoint(ops) {
  const m = new Map();
  for (const o of ops) if (!o.supprime) {
    const k = o.date.slice(0, 7), x = m.get(k) || m.set(k, { verse: 0, achats: 0, releve: false }).get(k);
    if (o.nature === 'contribution') x.verse -= o.montant;
    else if (o.compte === 'joint' && (o.nature === 'depense' || o.nature === 'remboursement')) { x.achats -= o.montant; if (o.nature === 'depense' && (o.empreintes?.length || o.demo)) x.releve = true; }
  }
  return new Map([...m].map(([k, x]) => [k, x.releve ? 0 : x.verse > 0 ? Math.max(0, 1 - Math.max(0, x.achats) / x.verse) : 1]));
}
/** Part d'une personne dans un montant partagé à égalité, au centime près. */
export function part(e, pour, p) {
  const i = pour.indexOf(p); if (i < 0) return 0;
  const q = Math.trunc(e / pour.length), r = e - q * pour.length;
  return q + (i < Math.abs(r) ? Math.sign(r) : 0);
}
const seul = (o, p) => o.pour.length === 1 && o.pour[0] === p;
/** Achat pour les deux conjoints, et personne d'autre. */
export const enCouple = pour => pour.length === 2 && pour.includes('moi') && pour.includes('conjoint');
/** Dépense familiale : argent commun, ou achat qui ne concerne pas seulement celui qui paie. */
export const familiale = o => o.compte === 'joint' || (o.compte === 'partenaire' ? !seul(o, 'conjoint') : o.pour.some(p => p !== 'moi'));
/** Effet d'une opération sur les dépenses nettes. v = { vue, pers, J } ; vues : tout, moi, famille, nous, personne, marchand (pers = nom du commerçant). */
export function effet(o, v) {
  if (o.supprime) return 0;
  if (o.nature === 'contribution') return v.vue === 'famille' ? (o.compte === 'perso' ? -o.montant : 0) : v.vue === 'moi' || v.vue === 'personne' || v.vue === 'marchand' ? 0 : Math.round(-o.montant * (v.J.get(o.date.slice(0, 7)) ?? 1));
  if (o.nature !== 'depense' && o.nature !== 'remboursement') return 0;
  const e = -o.montant;
  if (v.vue === 'moi') return o.compte === 'perso' && seul(o, 'moi') ? e : 0;
  if (v.vue === 'famille') return o.compte === 'perso' && familiale(o) ? e : 0;
  if (v.vue === 'nous') return familiale(o) ? e : 0;
  if (v.vue === 'marchand') return nomCommercant(o.marchand) === v.pers ? e : 0;
  if (v.vue === 'personne') return v.pers === 'couple' ? (enCouple(o.pour) ? e : 0) : part(e, o.pour, v.pers);
  return e;
}
/** Qui finance la famille : payé directement + versé au compte joint, pour chacun. */
export function etatFamille(ops) {
  const r = { moi: { direct: 0, verse: 0 }, conjoint: { direct: 0, verse: 0 }, joint: 0 };
  for (const o of ops) if (!o.supprime) {
    const q = o.compte === 'partenaire' ? r.conjoint : r.moi;
    if (o.nature === 'contribution') q.verse -= o.montant;
    else if ((o.nature === 'depense' || o.nature === 'remboursement') && familiale(o)) { if (o.compte === 'joint') r.joint -= o.montant; else q.direct -= o.montant; }
  }
  return r;
}
/** Avancement en opérations. Les réponses du jour sont lues dans l'historique de chaque opération : un import n'y compte pas. */
export function avancement(ops, jour) {
  const r = { total: 0, type: 0, pour: 0, jour: 0 }, local = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  for (const o of ops) if (!o.supprime) {
    if ((o.histo || []).some(h => ['cat', 'pour', 'note', 'nature', 'voyage'].includes(h.champ) && local(h.t) === jour)) r.jour++;
    if (o.nature !== 'depense') continue; r.total++; if (!o.aVerifier) r.type++; if (o.pour.length) r.pour++;
  }
  return r;
}
export const sansPour = o => !o.supprime && o.nature === 'depense' && !o.pour.length;
/** Argent liquide retiré et pas encore détaillé, pour un compte. */
export const poche = (ops, compte) => ops.reduce((s, o) => s + (o.supprime || o.compte !== compte ? 0 : o.nature === 'retrait' ? -o.montant : o.moyen === 'especes' && o.nature === 'depense' ? o.montant : 0), 0);
/** Mes entrées et sorties : revenus, dépenses nettes payées par moi, versements au compte joint, liquide retiré sans détail. Transferts exclus. */
export function flux(ops, conjoint = '') {
  const c = sansAccent(conjoint);
  const f = { entrees: 0, recu: 0, depenses: 0, verse: 0, especes: 0, reste: 0, aVerifier: 0, sources: new Map() }; let retire = 0, liquide = 0;
  for (const o of ops) if (!o.supprime && o.compte === 'perso') {
    if (c && o.montant > 0 && ['revenu', 'transfert'].includes(o.nature) && sansAccent(o.marchand).split(/[^a-z]+/).includes(c)) f.recu += o.montant;
    else if (o.nature === 'revenu') { if (o.motif === 'paypal') continue; f.entrees += o.montant; if (o.aVerifier) f.aVerifier++; const k = nomCommercant(o.marchand); f.sources.set(k, (f.sources.get(k) || 0) + o.montant); }
    else if (o.nature === 'depense' || o.nature === 'remboursement') { f.depenses -= o.montant; if (o.moyen === 'especes' && o.nature === 'depense') liquide -= o.montant; }
    else if (o.nature === 'contribution') f.verse -= o.montant;
    else if (o.nature === 'retrait') retire -= o.montant;
  }
  f.especes = Math.max(0, retire - liquide); f.reste = f.entrees + f.recu - f.depenses - f.verse - f.especes; return f;
}
export function bilan(ops, v) {
  const b = { brut: 0, rembourse: 0, net: 0, revenus: 0, transferts: 0, retraits: 0, aVerifier: 0, nAVerifier: 0, n: 0 };
  for (const o of ops) {
    if (o.supprime) continue;
    b.n++;
    const e = effet(o, v); b.net += e;
    if (o.nature === 'remboursement') b.rembourse -= e; else b.brut += e;
    if (o.nature === 'revenu') b.revenus += o.montant;
    if (o.nature === 'retrait') b.retraits -= o.montant;
    if (o.nature === 'transfert' && o.montant < 0) b.transferts -= o.montant;
    if (o.aVerifier && e) { b.nAVerifier++; b.aVerifier += e; }
  }
  return b;
}
export function ventiler(ops, axe, v) {
  const t = new Map(), plus = (k, e) => t.set(k, (t.get(k) || 0) + e);
  for (const o of ops) {
    const e = effet(o, v); if (!e) continue;
    if (o.nature === 'contribution' && axe !== 'compte' && axe !== 'moyen') { plus('Versement au compte joint', e); continue; }
    if (axe === 'pour' && v.vue !== 'personne') { if (o.pour.length) for (const p of o.pour) { const x = part(e, o.pour, p); if (x) plus(p, x); } else plus('Non précisé', e); continue; }
    plus(axe === 'marchand' ? nomCommercant(o.marchand) : axe === 'pour' || axe === 'ensemble' ? [...o.pour].sort().join('+') || 'Non précisé'
      : o[axe] || (axe === 'cat' ? (o.nature === 'remboursement' ? 'Remboursements non affectés' : 'À classer') : axe === 'voyage' ? 'Hors voyage' : 'Non précisé'), e);
  }
  return t;
}
/** Factures prélevées ou bulletins : même moyen de paiement qu'un virement, mais pas de l'argent envoyé à quelqu'un. */
const PRELEVEMENT = /addebito|\bsdd\b|pagamento adue|\bmandato\b|domiciliazion|bollettin|\bmav\b|\brav\b|\bf24\b|pagopa|cbill|\bcanone\b|commission|imposta di bollo/i;
const RECHARGE_AUTRE = /ricarica postepay|^\W*revolut\b/i;
/** Achats faits pendant un voyage. « oui » : à cocher d'office ; « peut » : prélèvements, achats en ligne, commerçants habituels du reste de l'année. */
const EN_LIGNE = /amazon|amzn|kindle|google|netflix|spotify|paypal|apple\.com|openai|claude|vinted|on ?line|\bwww|https?:/i;
export function achatsVoyage(ops, de, a) {
  const L = ops.filter(o => !o.supprime && (o.nature === 'depense' || o.nature === 'remboursement')).map(o => ({ o, d: dateAchat(texteBanque(o), o.date) })), ici = x => x.d >= de && x.d <= a, nb = new Map();
  for (const x of L) if (!ici(x) && !x.o.voyage) { const k = cleMarchand(x.o.marchand); nb.set(k, (nb.get(k) || 0) + 1); }
  const oui = [], peut = [];
  for (const x of L.filter(ici).sort((x, y) => x.d.localeCompare(y.d))) { const o = x.o, T = o.marchand + ' ' + texteBanque(o); (o.nature !== 'depense' || o.moyen === 'virement' || o.prevu || o.cat === 'Abonnements numériques' || PRELEVEMENT.test(T) || EN_LIGNE.test(T) || (nb.get(cleMarchand(o.marchand)) || 0) >= 3 ? peut : oui).push(x); }
  return { oui, peut };
}
/** Virement envoyé à quelqu'un (ni versement au compte joint, ni recharge) : on peut dire vers quel bénéficiaire. */
export const estVirement = o => !o.supprime && o.montant < 0 && ['depense', 'transfert'].includes(o.nature) && o.motif !== 'paypal' && (RECHARGE_AUTRE.test(o.avantBenef?.marchand || o.marchand) || !!o.benef || (o.moyen === 'virement' && !PRELEVEMENT.test(o.marchand + ' ' + texteBanque(o))) || /bonifico|virement/i.test(o.marchand + ' ' + texteBanque(o))) && (!estRecharge(o) || /a favore di/i.test(o.marchand + ' ' + texteBanque(o)) || RECHARGE_AUTRE.test(o.avantBenef?.marchand || o.marchand)); // recharger la Postepay d'un autre, c'est lui envoyer de l'argent
/** Mon propre nom, tel que la banque l'écrit : les mots qui reviennent dans mes versements au compte joint. */
export function motsMoi(ops) {
  const vide = new Set(['bonifico', 'favore', 'disposto', 'pagamento', 'spese', 'comuni', 'notprovide', 'versement', 'compte', 'joint', 'ordine', 'permanente']), nb = new Map();
  for (const o of ops) if (!o.supprime && o.nature === 'contribution' && o.compte === 'perso') for (const m of new Set(sansAccent(o.marchand).match(/[a-z]{4,}/g) || [])) if (!vide.has(m)) nb.set(m, (nb.get(m) || 0) + 1);
  const max = Math.max(0, ...nb.values()); return [...nb].filter(([, v]) => v >= max * .6).map(([m]) => m);
}
/** Virement à mon propre nom, ou recharge de la carte d'un autre : ce qui a besoin d'un bénéficiaire. */
export const aMonNom = (o, moi) => { const m = o.avantBenef?.marchand || o.marchand, T = new Set(sansAccent(m).match(/[a-z]{4,}/g) || []); return RECHARGE_AUTRE.test(m) || (moi.length > 1 && moi.filter(w => T.has(w)).length >= 2); };
/** Le bénéficiaire remplace le nom de la banque. Ce que tu avais déjà répondu est gardé ; l'état d'avant l'est aussi, pour pouvoir revenir en arrière. */
export function attribuer(o, b, maj) {
  const dep = b.nature !== 'transfert', cat = !dep ? '' : (o.aVerifier ? b.cat || o.cat : o.cat || b.cat) || '';
  const avantBenef = o.avantBenef || Object.fromEntries(['marchand', 'nature', 'cat', 'sous', 'pour', 'aVerifier', 'motif'].map(k => [k, o[k]]));
  return { ...modifier(o, { marchand: b.nom, nature: dep ? 'depense' : 'transfert', cat, sous: cat === o.cat ? o.sous || '' : '', pour: o.pour?.length ? o.pour : [...(b.pour || [])], aVerifier: dep && !cat, motif: '' }, maj), benef: b.id, avantBenef };
}
export function detacher(o, maj) { const { benef, avantBenef, ...x } = o; return avantBenef ? modifier(x, avantBenef, maj) : x; }
/** Le nom ressemble à celui de virements déjà attribués, sans dire à qui (plusieurs comptes au même nom) : à demander. */
export function aDemander(o, ops) {
  if (o.benef || !estVirement(o)) return false; const vide = new Set(['bonifico', 'favore', 'disposto', 'virement', 'istantaneo', 'pagamento']), W = x => [...new Set(sansAccent(x).match(/[a-z]{4,}/g) || [])].filter(w => !vide.has(w)), m = W(o.marchand);
  return ops.some(x => x.benef && x.avantBenef && W(x.avantBenef.marchand).filter(w => m.includes(w)).length >= 2);
}
/** Le motif ou un second titulaire fait penser au compte joint : ne jamais l'attribuer sans demander. */
export const peutEtreJoint = (o, conjoint) => { const T = sansAccent(o.marchand + ' ' + texteBanque(o)), c = sansAccent(conjoint).slice(0, 3); return /spese co|\bmutuo|\bcomun[ei]\b|\baggiunta/.test(T) || (c.length === 3 && T.split(/[^a-z]+/).some(w => w.startsWith(c))); };
/** Bénéficiaire reconnu dans le texte de la banque : tous les mots y sont, et le virement est adressé à l'un d'eux (un prénom cité dans le motif d'une facture ne suffit pas). */
export function reconnaitre(o, benefs) {
  if (o.benef || !estVirement(o)) return null; const brut = sansAccent(o.marchand + ' ' + texteBanque(o)).replace(/[^a-z0-9]+/g, ' '), T = ` ${brut} `, dest = (brut.match(/favore di (\w+)/) || brut.match(/^\s*(\w+)/) || [])[1];
const C = benefs.filter(b => !b.depuis || o.date >= b.depuis).flatMap(b => sansAccent(b.mots).split(/[,;]/).map(x => ({ b, m: x.split(/[^a-z0-9]+/).filter(Boolean) }))).filter(({ m }) => m.join('').length >= 4 && m.includes(dest) && m.every(w => T.includes(` ${w} `))).sort((x, y) => y.m.length - x.m.length);
  const top = C.filter(x => x.m.length === C[0].m.length); return C.length && top.every(x => x.b.id === top[0].b.id) ? top[0].b : null; // le plus précis gagne ; à égalité, on demande
}
/** Texte écrit par la banque, causale comprise, sans les longs numéros. Le relevé passe avant le classeur ; PayPal est ignoré. */
export function texteBanque(o) {
  const paypal = new Set((o.empreintes || []).filter(e => e.cle.startsWith('paypal|')).map(e => e.lot)), B = (o.bruts || []).filter(b => !paypal.has(b.lot) || releve(o) === 'paypal').map(b => b.donnees || {});
  const net = v => v.replace(/^\s*(?:\d{2}[./]\d{2}[./]\d{2,4}\s+)+(?:[-+]?\s*[\d.]*\d,\d{2}\s+)?/, '').replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b|\b\d{9,}\b|\bNOTPROVIDED?\b|\bCOD\. DISP\.:|\bCASH(?= )|\b\d{2}INTER\w{12,}|\bBIC\. ORD\.: ?\w+/g, ' ').replace(/\s+/g, ' ').trim();
  const banque = B.filter(d => !('ID historique' in d)).at(-1), hist = B.find(d => 'ID historique' in d);
  const l = banque ? Object.entries(banque).filter(([k, v]) => typeof v === 'string' && !/stato|valuta|divisa|^dat/i.test(k) && /[a-z]{3}/i.test(v)).map(x => net(x[1])) : hist ? [hist['Détail original'] || hist['Libellé']].map(v => net(String(v || ''))) : [];
  return l.filter((v, i) => v && !l.some((w, j) => j !== i && w.toLowerCase().includes(v.toLowerCase()) && (w.length > v.length || j < i))).join(' · ');
}
/** Réservations PayPal (« Autorizzazione ») comptées à côté du vrai paiement : [{nom,date,vrais,fausses}]. Sans vrai paiement trouvé, rien n'est proposé. */
export function reservationsPaypal(ops) {
  const debut = o => sansAccent(texteBanque(o).split(/[|·]/)[0]).trim(), J = o => Date.parse(o.date) / 864e5, auto = o => /\bautorizzazione generica\b/i.test(texteBanque(o));
  const P = ops.filter(o => releve(o) === 'paypal' && o.nature === 'depense' && !o.demo), vrais = P.filter(o => /pagamento/i.test(texteBanque(o)) && !auto(o)), G = new Map();
  for (const o of P) if (!o.supprime && auto(o)) {
    const v = vrais.filter(x => debut(x) === debut(o) && Math.abs(J(x) - J(o)) <= 10 && x.montant / o.montant > .5 && x.montant / o.montant < 1.3).sort((a, b) => Math.abs(J(a) - J(o)) - Math.abs(J(b) - J(o)))[0]; if (!v) continue;
    const k = debut(v) + '|' + v.date, g = G.get(k) || { nom: v.marchand, date: v.date, vrais: vrais.filter(x => debut(x) === debut(v) && x.date === v.date), fausses: [] }; g.fausses.push(o); G.set(k, g);
  }
  return [...G.values()].sort((a, b) => b.date.localeCompare(a.date));
}
/** Lignes PayPal « Altro » sans aucun nom : argent mis de côté ou repris à l'intérieur de PayPal, ni dépense ni revenu. */
export const internesPaypal = ops => ops.filter(o => !o.supprime && !o.demo && releve(o) === 'paypal' && ['depense', 'revenu', 'remboursement'].includes(o.nature) && !o.lies?.length && /^altro$/i.test((o.marchand || '').trim()) && /^[\s|·]*altro[\s|·]*(completata[\s|·]*)?$/i.test(texteBanque(o)));
/** Retire les réservations et garde les vrais paiements, avec ce qui avait été répondu sur les lignes retirées. */
export function retirerReservations(ops, maj) {
  const r = [], vers = new Map();
  for (const g of reservationsPaypal(ops)) {
    const d = [...g.fausses].sort((a, b) => (b.pour.length + !b.aVerifier) - (a.pour.length + !a.aVerifier))[0];
    for (const v of g.vrais) {
      const ch = {}; if (v.supprime) ch.supprime = false; if (!v.pour.length && d.pour.length) ch.pour = [...d.pour];
      for (const c of ['cat', 'sous', 'voyage', 'note', 'contexte']) if (!v[c] && d[c]) ch[c] = d[c];
      if (v.motif === 'double') Object.assign(ch, { motif: '', aVerifier: !(ch.cat || v.cat) });
      if (Object.keys(ch).length) r.push(modifier(v, ch, maj));
    }
    for (const f of g.fausses) { vers.set(f.id, g.vrais[0].id); r.push(modifier(f, { supprime: true }, maj)); }
  }
  const fait = new Set(r.map(o => o.id));
  for (const o of ops) if (!fait.has(o.id) && o.lies?.some(i => vers.has(i))) r.push(modifier(o, { lies: [...new Set(o.lies.map(i => vers.get(i) || i))] }, maj));
  return r;
}
/** Argent reçu par virement (recharges et PayPal exclus). */
export const virementRecu = o => !o.supprime && o.montant > 0 && !['prepayee', 'paypal'].includes(releve(o)) && o.motif !== 'paypal' && (o.moyen === 'virement' || /bonifico|\bbon\. ?da\b|virement/i.test(o.marchand + ' ' + texteBanque(o)));
/** Argent envoyé par virement, versements au compte joint compris. */
export const virementEnvoye = o => estVirement(o) || (!o.supprime && o.nature === 'contribution' && o.montant < 0);
export const estUnVirement = o => virementRecu(o) || virementEnvoye(o);
/** Prélèvement automatique (énergie, téléphone, impôts) : rangé par la banque avec les virements, mais demandé par le fournisseur. */
export const estPrelevement = o => !o.supprime && o.moyen === 'virement' && o.montant < 0 && !estUnVirement(o);
const MOIS_IT = { gennaio: 'janvier', febbraio: 'février', marzo: 'mars', aprile: 'avril', maggio: 'mai', giugno: 'juin', luglio: 'juillet', agosto: 'août', settembre: 'septembre', ottobre: 'octobre', novembre: 'novembre', dicembre: 'décembre' };
/** Motif d'un virement, tel que la banque l'a transmis : « Salaire mars 2026 ». Vide si le relevé n'en donne pas. */
export function motifVirement(o) {
  if (!(o.bruts || []).length) return '';
  const t = texteBanque(o), recu = t.match(/^COD\. ?DISP\. +(?:SUPP +)?(?:\S*\d\S* +)?(.+?) +Bonifico A Vostro Favore/i), envoye = t.match(/Disposto A Favore Di:? +(.+)$/i); let m = '';
  if (recu) { const p = recu[1].replace(/^R (?=\S)/, '').split(/ R (?=[A-Z])/); m = p[1] && p[1].startsWith(p[0].split(' ').slice(0, 2).join(' ')) ? p[1] : p[0]; m = m.replace(/ (PERS\b|ADMIN|DP PILOTE|CF \d).*$/i, ''); }
  else if (envoye) { const nom = nomLisible(o.avantBenef?.marchand || o.marchand).replace(/^.*favore di:? */i, ''); if (nom && sansAccent(envoye[1]).startsWith(sansAccent(nom))) m = envoye[1].slice(nom.length).replace(/ A$/, ''); }
  // Salaire écrit en italien : « competenze mese di ottobre 2026 ».
  const it = o.montant > 0 && sansAccent(t).match(/\b(?:competenze|stipendio)(?: del)?(?: mese)?(?: di)? (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) (\d{4})\b/);
  if (it) return `Salaire ${MOIS_IT[it[1]]} ${it[2]}`;
  // Autres présentations du relevé : on retire tout ce qui n'est pas le motif (formules de la banque, codes, nom de l'expéditeur).
  if (!m && o.montant > 0 && /a vostro favore/i.test(t)) {
    const paie = t.match(/\b(salaire|stipendio) +([a-zà-ÿ]+) +(\d{4})\b/i), nom = nomLisible(o.marchand).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    m = paie ? paie[0] : t.replace(/\bbenef\b.*$/i, ' ').replace(nom ? new RegExp(nom, 'gi') : /$^/, ' ').replace(/accredito beu con contabile|bonifico( istantaneo)?( a vostro favore)?|a vostro favore|disposto da:?|\bmitt\b\.?:?|\bcod\.( ?disp\.?)?:?|\bsupp\b|\bcausale:?|\b(?=\S*[a-z])(?=\S*\d)\S+|\b\d{5,}\b|·/gi, ' ').replace(/^[\s.:,-]+|[\s.:,-]+$/g, '').replace(/^R (?=\S)/, '');
  }
  m = m.replace(/\s+/g, ' ').trim(); return /[a-z]{3}/i.test(m) && !/^null$/i.test(m) && !/paypal/i.test(m) ? (m[0].toUpperCase() + m.slice(1).toLowerCase()).slice(0, 80) : '';
}
/** Recherche dans la liste. */
export function chercher(ops, texte) {
  const q = sansAccent(texte).trim(), nombre = /^[-+]?\d[\d.\s]*([.,]\d{0,2})?\s*€?$/.test(q); if (!q) return ops;
  if (nombre) {
    // Un nombre cherche d'abord un montant : « 132 » trouve 132,00 à 132,99 ; « 132,00 » seulement ce montant.
    const c = Math.abs(lireMontant(q.replace(/[€\s]/g, '')) ?? 0), exact = /,\d|\.\d{1,2}$/.test(q), l = ops.filter(o => { const m = Math.abs(o.montant); return exact ? m === c : Math.trunc(m / 100) === Math.trunc(c / 100); });
    if (l.length) return l;
  }
  return ops.filter(o => sansAccent([o.marchand, o.nomCat, o.sous, o.nomsPour, o.contexte, o.voyage, o.note, texteBanque(o)].join(' ')).includes(q));
}
/** Dépenses d'une catégorie, filtrées par payeur (compte) et destinataire (qui) ; sauf : filtre à ignorer. rep = réparti par personne. */
export function croiser(ops, f, sauf) {
  const v = { vue: 'tout', J: new Map() };
  return ops.filter(o => o.nature !== 'contribution' && ventiler([o], 'cat', v).has(f.cat) && (sauf === 'compte' || !f.compte || o.compte === f.compte) && (sauf === 'qui' || !f.qui || (f.rep && f.qui !== 'Non précisé' ? o.pour.includes(f.qui) : ventiler([o], 'ensemble', v).has(f.qui))));
}
/** Manière de compter ces dépenses : la part d'une seule personne si la répartition est demandée. */
export const vueCroisee = f => f.rep && f.qui && f.qui !== 'Non précisé' ? { vue: 'personne', pers: f.qui, J: new Map() } : { vue: 'tout', J: new Map() };
/** Année N face à N-1 sur les seuls mois présents des deux côtés ; le mois en cours est coupé au même jour. */
export function comparer(ops, annee, v, aujourdhui) {
  const mois = {}; const jourMax = {};
  for (const o of ops) if (!o.supprime) {
    const a = +o.date.slice(0, 4), m = o.date.slice(5, 7);
    if (a === annee || a === annee - 1) (mois[m] ??= new Set()).add(a);
  }
  const communs = Object.keys(mois).filter(m => mois[m].size === 2).sort();
  for (const m of communs) jourMax[m] = `${annee}-${m}` === aujourdhui.slice(0, 7) ? aujourdhui.slice(8, 10) : '31';
  const garde = a => ops.filter(o => +o.date.slice(0, 4) === a && jourMax[o.date.slice(5, 7)] >= o.date.slice(8, 10));
  const n = garde(annee), p = garde(annee - 1), s = l => l.reduce((x, o) => x + effet(o, v), 0);
  return { mois: communs, n: s(n), p: s(p), opsN: n, opsP: p };
}
/** Mois présents dans toutes les années demandées, avec le dernier jour à retenir (mois en cours coupé au même jour partout). */
export function memesMois(ops, annees, aujourdhui) {
  const vu = new Set(); for (const o of ops) if (!o.supprime) vu.add(o.date.slice(0, 7));
  const r = {};
  for (let i = 1; i <= 12; i++) { const m = String(i).padStart(2, '0'); if (annees.every(a => vu.has(`${a}-${m}`))) r[m] = annees.some(a => `${a}-${m}` === aujourdhui.slice(0, 7)) ? aujourdhui.slice(8, 10) : '31'; }
  return r;
}
export const dansMois = (o, jm) => o.date.slice(8, 10) <= (jm[o.date.slice(5, 7)] || '');
export function recurrents(ops) {
  const g = new Map();
  for (const o of ops) if (!o.supprime && o.nature === 'depense' && !estGenerique(o.marchand)) {
    const k = cleMarchand(o.marchand); (g.get(k) || g.set(k, []).get(k)).push(o);
  }
  const r = [];
  for (const l of g.values()) {
    const m = new Set(l.map(o => o.date.slice(0, 7)));
    if (m.size < 3 || l.length > m.size * 1.3) continue;
    const v = l.map(o => -o.montant).sort((a, b) => a - b), med = v[v.length >> 1];
    if (v.filter(x => Math.abs(x - med) <= med * .15).length < l.length * .75) continue;
    l.sort((a, b) => a.date < b.date ? 1 : -1);
    r.push({ nom: l[0].marchand, montant: med, mois: m.size, dernier: l[0].date, op: l[0], freq: 'mensuel' });
  }
  return r.sort((a, b) => b.montant - a.montant);
}

// ---------- Dépenses programmées ----------
export const FREQUENCES = { mensuel: ['Tous les mois', 1], bimestriel: ['Tous les 2 mois', 2], trimestriel: ['Tous les 3 mois', 3], semestriel: ['Tous les 6 mois', 6], annuel: ['Une fois par an', 12], unique: ['Une seule fois', 0] };
/** Ajoute des mois ; le 31 devient le dernier jour des mois plus courts. */
export function ajouterMois(d, n) {
  const [a, m, j] = d.split('-').map(Number), t = a * 12 + m - 1 + n, an = Math.floor(t / 12), mo = t % 12, max = new Date(Date.UTC(an, mo + 1, 0)).getUTCDate();
  return `${an}-${String(mo + 1).padStart(2, '0')}-${String(Math.min(j, max)).padStart(2, '0')}`;
}
/** Dates prévues entre deux jours inclus. Un arrêt (arret) coupe la suite. */
export function echeances(p, de, a) {
  const pas = FREQUENCES[p.freq][1], fin = [p.fin, p.arret, a].filter(Boolean).sort()[0], r = [];
  for (let k = 0; k < 1200; k++) { const d = ajouterMois(p.debut, k * pas); if (d > fin) break; if (d >= de) r.push(d); if (!pas) break; }
  return r;
}
export const memeNom = (a, b) => { const x = cleMarchand(a), y = cleMarchand(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 3 && (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)))); };
/** Prévision d'argent reçu : revenu, ou argent du conjoint (transfert). Son versement au compte joint en est un aussi, pour le compte joint. */
export const entrePrevu = p => p.nature === 'revenu' || p.nature === 'transfert';
const recoit = p => entrePrevu(p) || (p.nature === 'contribution' && p.compte === 'partenaire');
/** Rattache chaque échéance au paiement réel s'il existe : une prévision payée n'est plus à venir. */
export function suivre(prevus, ops, de, a) {
  const E = prevus.filter(p => !p.supprime).flatMap(p => echeances(p, de, a).filter(d => !p.sautes?.includes(d)).map(date => ({ p, date, montant: p.montant, op: null })));
  const O = ops.filter(o => !o.supprime && (o.nature === 'depense' || o.nature === 'contribution') && o.date >= ajouterMois(de, -1)), paires = [];
  const I = ops.filter(o => !o.supprime && o.montant > 0 && o.moyen !== 'especes' && ['revenu', 'transfert'].includes(o.nature) && o.date >= ajouterMois(de, -1)), miens = E.some(e => recoit(e.p)) ? doubles(ops) : null;
  for (const e of E) if (recoit(e.p)) for (const o of I) {
    const { p } = e, j = ecartJours(o.date, e.date), k = p.nature === 'contribution' ? 'joint' : p.compte; if (j > (FREQUENCES[p.freq][1] > 1 || p.freq === 'unique' ? 20 : 10) || releve(o) !== k || (k === 'joint' && miens.arrivees.has(o.id))) continue;
    const lie = o.prevu === p.id, nom = memeNom(o.marchand, p.nom), proche = o.montant >= p.montant / 2 && o.montant <= p.montant * 2;
    if (lie || (nom && proche) || (o.montant === p.montant && j <= 7)) paires.push({ e, o, s: j - (lie ? 100 : nom ? 30 : 0) - (o.montant === p.montant ? 5 : 0) });
  }
  for (const e of E) if (!entrePrevu(e.p)) for (const o of O) {
    const { p } = e, j = ecartJours(o.date, e.date), m = -o.montant; if (j > (FREQUENCES[p.freq][1] > 1 || p.freq === 'unique' ? 20 : 10) || o.nature !== p.nature || o.compte !== p.compte) continue;
    const lie = o.prevu === p.id, nom = memeNom(o.marchand, p.nom) || p.nature === 'contribution', proche = m >= p.montant / 2 && m <= p.montant * 2;
    if (lie || (nom && proche) || (m === p.montant && j <= 5 && (o.cat === p.cat || estGenerique(o.marchand)))) paires.push({ e, o, s: j - (lie ? 100 : nom ? 30 : 0) - (m === p.montant ? 5 : 0) });
  }
  const pris = new Set(); paires.sort((x, y) => x.s - y.s);
  for (const { e, o } of paires) if (!e.op && !pris.has(o)) { e.op = o; pris.add(o); }
  return E.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
}
/** Prix changé, ou prélèvement après l'arrêt. */
export function alertes(prevus, ops, aujourdhui) {
  const r = [], suivi = suivre(prevus, ops, ajouterMois(aujourdhui, -13), ajouterMois(aujourdhui, 1));
  for (const p of prevus) {
    if (p.supprime) continue;
    const vus = suivi.filter(e => e.p === p && e.op).map(e => e.op).sort((a, b) => a.date < b.date ? 1 : -1);
    if (!p.arret && p.freq !== 'unique' && vus[0] && Math.abs(Math.abs(vus[0].montant) - p.montant) >= Math.max(50, p.montant * .02) && vus[0].date > (p.prixVu || '')) r.push({ type: 'prix', p, op: vus[0] });
    if (p.arret) { const o = ops.find(o => !o.supprime && o.nature === p.nature && o.compte === p.compte && o.date > p.arret && ecartJours(o.date, p.arret) > 3 && o.date > (p.prixVu || '') && memeNom(o.marchand, p.nom)); if (o) r.push({ type: 'arrete', p, op: o }); }
  }
  return r;
}
/** Revenus réguliers (salaire) pas encore programmés. */
export function proposerRevenus(prevus, ops, ecartes = []) {
  const L = ops.filter(o => !o.supprime && o.nature === 'revenu' && o.montant > 0 && ['perso', 'joint'].includes(releve(o))), max = ops.reduce((m, o) => !o.supprime && o.date > m ? o.date : m, ''), g = new Map(), r = [];
  for (const o of L) { const k = groupeDe(cleMarchand(o.marchand))?.nom || cleMarchand(o.marchand); if (k) (g.get(k) || g.set(k, []).get(k)).push(o); }
  for (const l of g.values()) {
    l.sort((a, b) => a.date < b.date ? 1 : -1); const x = l.slice(0, 6), v = x.map(o => o.montant).sort((a, b) => a - b), med = v[v.length >> 1], bons = x.filter(o => Math.abs(o.montant - med) <= med * .1);
    if (new Set(bons.map(o => o.date.slice(0, 7))).size < 3 || ecartJours(bons[0].date, max) > 60) continue;
    if (!ecartes.includes(cleMarchand(bons[0].marchand)) && !prevus.some(p => !p.supprime && entrePrevu(p) && (memeNom(p.nom, bons[0].marchand) || p.montant === bons[0].montant))) r.push({ nom: bons[0].marchand, montant: bons[0].montant, dernier: bons[0].date, op: bons[0], freq: 'mensuel' });
  }
  return r;
}
// ---------- Soldes ----------
/** Une même somme peut figurer deux fois : le départ et l'arrivée d'un virement, le débit de la banque et le détail PayPal. On les associe une à une. */
export function doubles(ops) {
  const A = ops.filter(o => !o.supprime), associer = (L, D) => { const pris = new Map(), vus = new Set(); for (const o of L) { const x = D.filter(d => !vus.has(d.id) && Math.abs(d.montant) === Math.abs(o.montant) && ecartJours(d.date, o.date) <= 6).sort((a, b) => ecartJours(a.date, o.date) - ecartJours(b.date, o.date))[0]; if (x) { vus.add(x.id); pris.set(o.id, x); } } return { pris, vus }; };
  const recu = k => A.filter(o => o.montant > 0 && releve(o) === k && ['transfert', 'revenu'].includes(o.nature)), vers = A.filter(o => o.nature === 'contribution' && o.compte !== 'joint'), moi = associer(vers.filter(o => o.compte === 'perso'), recu('joint')), lui = associer(vers.filter(o => o.compte === 'partenaire'), recu('joint').filter(o => !moi.vus.has(o.id)));
  const rech = associer(A.filter(rechargeCarte), recu('prepayee')), pp = associer(A.filter(o => releve(o) === 'paypal' && o.montant < 0 && o.nature === 'depense'), A.filter(o => o.nature === 'transfert' && o.montant < 0 && o.moyen === 'paypal' && releve(o) !== 'paypal'));
  return { arrivees: moi.vus, connus: new Set([...moi.pris.keys(), ...lui.pris.keys(), ...rech.pris.keys(), ...pp.pris.keys()]) };
}
const rechargeCarte = o => !o.supprime && o.nature === 'transfert' && o.montant < 0 && releve(o) === 'perso' && estRecharge(o) && !RECHARGE_AUTRE.test(o.avantBenef?.marchand || o.marchand);
/** Ce qu'une opération change sur les comptes suivis : [[compte, montant signé]]. Les espèces ne passent par aucun compte. */
export function effetCompte(o, D) {
  const r = releve(o), seul = !D.connus.has(o.id);
  if (r === 'paypal') return o.nature === 'depense' && seul && ['perso', 'joint'].includes(o.compte) ? [[o.compte, o.montant]] : [];
  if (o.moyen === 'especes' && o.nature !== 'retrait') return [];
  const x = ['perso', 'joint', 'prepayee'].includes(r) ? [[r, o.montant]] : [];
  if (o.nature === 'contribution' && o.compte !== 'joint' && seul) x.push(['joint', -o.montant]);
  if (rechargeCarte(o) && seul) x.push(['prepayee', -o.montant]);
  return x;
}
/** Mouvements d'un compte depuis le solde indiqué, avec le solde après chacun. s = { montant, date, t }. */
export function mouvements(ops, k, s) {
  if (!s) return null;
  const D = doubles(ops), L = [];
  for (const o of ops) {
    if (o.supprime) continue;
    const d = dateAchat(texteBanque(o), o.date); if (d < s.date || (d === s.date && (o.lot || !(o.cree > s.t)))) continue; // le jour même : seulement ce qui est noté après
    const m = effetCompte(o, D).filter(x => x[0] === k).reduce((a, x) => a + x[1], 0); if (m) L.push({ o, d, m });
  }
  L.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.o.cree < b.o.cree ? -1 : 1);
  let c = s.montant; for (const x of L) x.apres = c += x.m;
  return { liste: L, solde: c };
}
const effetPrevu = (p, k) => {
  if (entrePrevu(p)) return p.compte === k ? p.montant : 0;
  if (p.nature === 'contribution') return k === 'joint' ? (p.compte === 'joint' ? 0 : p.montant) : p.compte === k ? -p.montant : 0;
  return p.moyen === 'especes' ? 0 : (p.moyen === 'prepayee' ? 'prepayee' : p.compte) === k ? -p.montant : 0;
};
/** Ce qui est programmé et pas encore passé sur un compte, jusqu'à une date. Une échéance d'avant le solde indiqué y est déjà comprise. */
export const attendus = (prevus, ops, k, s, auj, fin) => suivre(prevus, ops, ajouterMois(auj, -1), fin).filter(e => !e.op && (e.date >= auj || e.date > s.date)).map(e => ({ ...e, m: effetPrevu(e.p, k) })).filter(e => e.m);
/** Paiements qui reviennent et ne sont pas encore programmés : mensuels, puis annuels. */
export function proposer(prevus, ops, ecartes = []) {
  const actifs = ops.filter(o => !o.supprime), max = actifs.reduce((m, o) => o.date > m ? o.date : m, ''), R = recurrents(actifs).filter(r => ecartJours(r.dernier, max) <= 60);
  const g = new Map(); for (const o of actifs) if (o.nature === 'depense' && !estGenerique(o.marchand)) { const k = cleMarchand(o.marchand); (g.get(k) || g.set(k, []).get(k)).push(o); }
  for (const l of g.values()) if (l.length === 2 || l.length === 3) {
    l.sort((a, b) => a.date < b.date ? 1 : -1); const [x, y] = l;
    if (l.every((o, i) => !i || Math.abs(ecartJours(o.date, l[i - 1].date) - 365) <= 20) && Math.abs(x.montant - y.montant) <= -y.montant * .25 && ecartJours(x.date, max) <= 380) R.push({ nom: x.marchand, montant: -x.montant, dernier: x.date, op: x, freq: 'annuel' });
  }
  return R.filter(r => !ecartes.includes(cleMarchand(r.nom)) && !prevus.some(p => !p.supprime && memeNom(p.nom, r.nom)));
}

// ---------- Import ----------
export function decoder(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
export function lireCSV(t) {
  t = t.replace(/^\ufeff/, '');
  const tete = t.split('\n').slice(0, 30).join('\n');
  const sep = [';', '\t', ','].map(c => [c, tete.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const L = []; let l = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && !c) q = true;
    else if (x === sep) { l.push(c); c = ''; }
    else if (x === '\n') { l.push(c.replace(/\r$/, '')); L.push(l); l = []; c = ''; }
    else c += x;
  }
  if (c || l.length) { l.push(c); L.push(l); }
  return L;
}
const CHAMPS = {
  date: ['data operazione', 'data contabile', 'data', 'date comptable', 'date', 'data valuta'],
  montant: ['importo', 'montant signe', 'montant', 'lordo', 'netto', 'ammontare', 'amount'],
  sortie: ['dare', 'addebiti', 'addebito', 'uscite', 'uscita', 'debit'], entree: ['avere', 'accrediti', 'accredito', 'entrate', 'entrata', 'credit'],
  libelle: ['nome', 'esercente', 'descrizione', 'descrizione operazione', 'causale', 'operazione', 'dettagli', 'libelle', 'description', 'descrizione estesa', 'tipo'],
  devise: ['valuta', 'divisa', 'devise']
};
/** Repère la ligne d'en-tête et les colonnes. Le résultat reste modifiable à l'écran. */
export function reperer(L) {
  const net = c => sansAccent(c).replace(/\(.*?\)|€|\beur(o)?\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  let mieux = null;
  for (let i = 0; i < Math.min(L.length, 40); i++) {
    const h = L[i].map(net), m = { ligne: i, libelles: [] };
    for (const k of ['date', 'montant', 'sortie', 'entree', 'devise']) for (const s of CHAMPS[k]) {
      let j = h.indexOf(s); if (j < 0 && s.length > 4) j = h.findIndex(x => x.startsWith(s) && !x.startsWith('data valuta'));
      if (j >= 0) { m[k] = j; break; }
    }
    CHAMPS.libelle.forEach(s => h.forEach((x, j) => { if (x === s && !m.libelles.includes(j) && j !== m.date) m.libelles.push(j); }));
    const note = (m.date != null ? 3 : 0) + (m.montant != null || m.sortie != null ? 3 : 0) + Math.min(2, m.libelles.length);
    if (!mieux || note > mieux.note) mieux = { ...m, note };
  }
  if (mieux && mieux.note >= 6 && !mieux.libelles.length) {
    // Titre de colonne inconnu : un titre qui y ressemble, sinon la colonne qui contient le plus de texte.
    const { ligne } = mieux, h = L[ligne].map(net), pris = ['date', 'montant', 'sortie', 'entree', 'devise'].map(k => mieux[k]), libre = j => !pris.includes(j) && !/^data|saldo|importo/.test(h[j]);
    const proches = h.map((x, j) => j).filter(j => libre(j) && /causal|descri|dettagl|operazion|esercente|benefici|movimento|libell/.test(h[j]));
    const larg = Math.max(0, ...L.slice(ligne, ligne + 40).map(r => r.length)), poids = j => L.slice(ligne + 1, ligne + 40).reduce((s, r) => s + (typeof r[j] === 'string' && lireDate(r[j]) == null && lireMontant(r[j]) == null ? r[j].trim().length : 0), 0);
    const meilleur = Array.from({ length: larg }, (_, j) => j).filter(j => !pris.includes(j)).sort((a, b) => poids(b) - poids(a))[0];
    mieux.libelles = proches.some(poids) ? proches.filter(poids) : meilleur != null && poids(meilleur) ? [meilleur] : [];
  }
  return mieux && mieux.note >= 6 ? mieux : { ligne: 0, libelles: [], note: 0 };
}
export const estHistorique = L => { const h = (L[0] || []).map(sansAccent); return h.includes('id historique') && h.includes('categorie harmonisee'); };

export function devinerNature(l, montant) {
  const s = sansAccent(l);
  if (FRAIS_RECHARGE.test(s) && montant < 0) return 'depense';
  if (/commission|spese|canone|imposta di bollo/.test(s) && montant < 0) return 'depense';
  if (/prelievo|prelev\. |bancomat atm/.test(s) && montant < 0) return 'retrait';
  if (montant > 0 && RECHARGE_RECUE.test(s) || /ricarica/.test(s) && /carta|prepagat|postepay/.test(s) || /bonifico bancario sul conto paypal|versamento generico con carta|giroconto|conversione di valuta/.test(s)) return 'transfert';
  if (montant > 0) return /rimborso|storno|refund|riaccredito/.test(s) ? 'remboursement' : 'revenu';
  return 'depense';
}
const INDICES = [
  [/costo (della )?ricarica/, 'Frais bancaires'],
  [/direction generale des fin|agenzia delle entrate|\bf24\b|\btari\b/, 'Impôts'], [/senza frontiere|amnesty|unicef|emergency ong|\bairc\b/, 'Dons / associations'],
  [/feltrinelli|librer|libracc|waterstones|mondadori|\bfnac/, 'Loisirs'], [/decathlon|\bsport|palestra|\bgym\b/, 'Sport'], [/funivi|chateau|musee|museo|cinema|teatro|roman baths/, 'Sorties'],
  [/farmac|dentist|medic|medi-market|ottica|santagostino|\basst\b|ospedal|poliambul/, 'Santé'],
  [/hotel|agriturismo|villaggio|\besso|\beni\b|autostrad|telepass|autoroute|escota|\bsatap|\baspit|trenitalia|italo\b|terravision|tap ?& ?go|\batac\b|\bgtt\b|\ba\.?t\.?m\b/, 'Transport / voyages'],
  [/ristorant|\bristo\b|restaur|pizz|trattori|osteria|\bbar\b|caffe|coffee|bistro|sandwic|poke|\bpub\b|mc ?donald|raising cane|pasticc|gelat|venchi|rossopomodoro|autogrill|buffet|deliveroo|glovo|just eat/, 'Restaurants et cafés'],
  [/esselunga|carrefour|conad|coop\b|lidl|\bpam\b|supermerc|panific|\bforno\b|iper\b|eurosp|macell|tigros|sapori & d|alimentari|gelmarket|leclerc|sainsbury|tesco|iceland|budgens|butcher|\bproxi\b/, 'Alimentation'],
  [/parrucch|sephora|kiko|\blush\b|douglas|cosmetic|\bdm-fil|depilaz|bellezza|benessere/, 'Beauté / soins'], [/netflix|spotify|google|apple|openai|disney|microsoft/, 'Abonnements numériques'], [/amazon|amzn/, 'Achats en ligne / Amazon'],
  [/benetton|tezenis|adidas|zara|h&m|zalando|\bovs\b/, 'Vêtements'], [/ikea|leroy|mediaworld|bricocenter|kasanova|happy casa/, 'Maison / achats']];
/** Suggestion : règle apprise (sûre) ou indice de libellé (à confirmer). */
export function suggerer(l, regles) {
  if (!estGenerique(l)) { const r = regles[cleMarchand(l)]; if (r) return { ...r, sur: true }; }
  const s = sansAccent(nomLisible(l)), i = INDICES.find(([r]) => r.test(s));
  return i ? { cat: i[1], sur: false } : null;
}

/** Commerçants déjà vus : nom le plus récent, nombre d'achats, types d'achat du plus fréquent au moins fréquent, dernières personnes. */
export function marchands(ops) {
  const g = new Map();
  for (const o of ops) if (!o.supprime && o.nature === 'depense' && !estGenerique(o.marchand)) { const k = cleMarchand(o.marchand); (g.get(k) || g.set(k, []).get(k)).push(o); }
  // Variantes d'un même magasin (« prova settimo mila », « prova settimo milan ita ») : mêmes deux premiers mots.
  const deux = k => { const w = k.split(' '); return w[0].length >= 4 && w[1]?.length >= 4 ? w[0] + ' ' + w[1] : ''; }, v = new Map();
  for (const k of g.keys()) { const d = deux(k); if (d) (v.get(d) || v.set(d, []).get(d)).push(k); }
  const titres = new Map();
  for (const [d, ks] of v) if (ks.length > 1) { const l = ks.flatMap(k => g.get(k)); ks.forEach(k => g.delete(k)); g.set(d, l); titres.set(d, d.replace(/\b[a-z]/g, x => x.toUpperCase())); }
  return [...g].map(([k, l]) => {
    l.sort((a, b) => a.date < b.date ? 1 : -1); const c = new Map(); for (const o of l) if (o.cat) c.set(o.cat, (c.get(o.cat) || 0) + 1);
    return { k, nom: titres.get(k) || nomLisible(l[0].marchand), n: l.length, dernier: l[0].date, cats: [...c].sort((a, b) => b[1] - a[1]).map(x => x[0]), pour: l.find(o => o.pour.length)?.pour || [] };
  });
}
/** Commerçants dont un mot commence par le texte tapé (tous si rien n'est tapé) : ceux dont le nom commence ainsi d'abord, puis les plus fréquents. */
export function completerNom(l, texte) {
  const q = sansAccent(texte).trim(), p = m => sansAccent(m.nom).startsWith(q) ? 1 : 0;
  return l.filter(m => !q || (' ' + sansAccent(m.nom)).includes(' ' + q)).sort((a, b) => p(b) - p(a) || b.n - a.n || (a.dernier < b.dernier ? 1 : -1));
}
/** Habitudes tirées des opérations déjà classées : seulement les commerçants vus au moins 2 fois, toujours dans la même catégorie. */
export function habitudes(ops) {
  const g = new Map(), r = {};
  for (const o of ops) if (!o.supprime && !o.demo && o.nature === 'depense' && !estGenerique(o.marchand)) { const k = cleMarchand(o.marchand); (g.get(k) || g.set(k, []).get(k)).push(o); }
  for (const [k, l] of g) {
    const c = l.filter(o => o.cat && !o.aVerifier), pareil = f => c.every(o => f(o) === f(c[0])); if (c.length < 2 || !pareil(o => o.cat)) continue;
    r[k] = { cat: c[0].cat, sous: pareil(o => o.sous || '') ? c[0].sous || '' : '', pour: pareil(o => [...o.pour].sort().join()) ? [...c[0].pour] : [] };
  }
  return r;
}
export function lignesHistorique(L, dico = {}) {
  const H = L[0].map(sansAccent), c = n => H.indexOf(sansAccent(n));
  const k = { id: c('ID historique'), date: c('Date comptable'), source: c('Source'), l: c('Libellé'), cat: c('Catégorie harmonisée'), type: c('Type de dépense'),
    p: c('Personne / affectation'), x: c('Contexte'), v: c('Voyage / séjour'), m: c('Montant signé (€)'), inc: c('Inclure dans dépenses'), ap: c('À préciser'),
    note: c('Note de classement'), net: c('Sortie nette (€)'), rev: c('Revenu / autre entrée (€)') };
  const lignes = [], erreurs = []; let netFichier = 0;
  L.slice(1).forEach((r, i) => {
    if (!r.some(x => x != null && x !== '')) return;
    const date = lireDate(r[k.date]), montant = lireMontant(r[k.m]);
    if (!date || montant == null || !r[k.id]) { erreurs.push(i + 2); return; }
    netFichier += lireMontant(r[k.net]) || 0;
    const s = sansAccent(r[k.source]), cat0 = String(r[k.cat] ?? ''), cs = sansAccent(cat0), type = String(r[k.type] ?? '');
    const rel = /joint|giunto/.test(s) ? 'joint' : /prepa/.test(s) ? 'prepayee' : /paypal/.test(s) ? 'paypal' : 'perso', compte = rel === 'joint' ? 'joint' : 'perso';
    let nature = cs === 'transferts internes' ? 'transfert' : cs === 'revenus / autres entrees' ? 'revenu' : cs === 'especes a ventiler' ? 'retrait'
      : cs === 'remboursements' || montant > 0 ? 'remboursement' : r[k.inc] === 'Non' ? 'transfert' : 'depense';
    if (nature === 'remboursement' && lireMontant(r[k.rev]) > 0) nature = 'revenu'; // le classeur l'a compté en revenu
    const vide = x => !x || /preciser/.test(sansAccent(x)) ? '' : String(x);
    lignes.push({ ligne: i + 2, empreinte: 'hist|' + r[k.id], date, montant, nature, compte, moyen: moyenDe(rel, r[k.l]), releve: rel, marchand: String(r[k.l] ?? '').trim(),
      cat: ['transfert', 'revenu', 'retrait'].includes(nature) || cs === 'remboursements' || cs === 'a classer' ? '' : cat0,
      sous: '', type: vide(type), pour: [...(dico[sansAccent(vide(r[k.p]))] || [])], contexte: vide(r[k.x]), voyage: vide(r[k.v]), note: vide(r[k.note]),
      aVerifier: r[k.ap] === 'Oui' && nature !== 'transfert', motif: '', brut: Object.fromEntries(L[0].map((h, j) => [h, r[j]]).filter(([h, x]) => h && x != null && x !== '')) });
  });
  lignes.forEach(o => { if (o.nature === 'depense') preciser(o, o.pour.length ? '' : o.brut['Personne / affectation']); });
  controler(lignes);
  return { lignes, erreurs, netFichier, format: 'hist' };
}
const CARBURANT = /\b(esso|eni|agip|q8|ip|tamoil|shell|total\w*|repsol|api|carbur\w*|stazione di servizio|benzin\w*|petrol\w*|autogrill|distrib)\b/i;
/** Le relevé de la carte prépayée écrit seulement « Ricarica » quand la recharge arrive : mon argent, pas un revenu. */
const RECHARGE_RECUE = /^\W*ricarica\b/;
/** Frais pris par la banque à chaque recharge : une vraie dépense, contrairement à la recharge. */
const FRAIS_RECHARGE = /\bcosto (della )?ricarica/;
export const estFraisRecharge = o => o.montant < 0 && o.montant >= -500 && FRAIS_RECHARGE.test(sansAccent([o.marchand, ...(o.bruts || []).flatMap(b => Object.values(b.donnees || {}).filter(v => typeof v === 'string'))].join(' | ')));
/** Remet en dépense les frais de recharge importés comme transferts, et en transferts les recharges reçues importées comme revenus. Une nature déjà changée à la main n'est pas touchée. */
export const corrigerFrais = (ops, maj) => ops.filter(o => !o.supprime).flatMap(o => {
  const main = c => o.histo?.some(x => x.champ === c), r = {};
  if (!main('nature') && o.nature === 'transfert' && estFraisRecharge(o)) Object.assign(r, { nature: 'depense', cat: 'Frais bancaires', aVerifier: false, motif: '' });
  else if (!main('nature') && o.nature === 'revenu' && o.montant > 0 && releve(o) === 'prepayee' && RECHARGE_RECUE.test(sansAccent(o.marchand))) Object.assign(r, { nature: 'transfert', cat: '', aVerifier: false, motif: '' });
  if (o.nature === 'revenu' && o.montant > 0 && noteFausse(o) && !main('note')) r.note = '';
  return Object.keys(r).length ? [modifier(o, r, maj)] : [];
});
/** Note de l'ancien classeur sur les cartes des enfants, posée par erreur sur des revenus. */
const noteFausse = o => /^postepay des /i.test(o.note || '') && (o.bruts || []).some(b => b.donnees?.['Note de classement'] === o.note);
/** Recharge de la carte prépayée : jamais un versement au compte joint, même à montant égal. */
export const estRecharge = o => !estFraisRecharge(o) && /ricarica|recharge/i.test([o.marchand, o.type, o.bruts?.[0]?.donnees?.['Type de dépense']].join(' '));
/** Repère les classements douteux sans changer les catégories. */
export function controler(lignes) {
  const signale = (o, m) => { o.aVerifier = true; o.motif = m; };
  const credits = lignes.filter(o => o.compte === 'joint' && o.montant > 0 && o.nature === 'transfert'), pris = new Set(), montants = new Map();
  for (const o of lignes) if (o.montant < 0 && o.compte !== 'joint' && !estRecharge(o) && (o.nature === 'transfert' || !o.cat)) {
    const c = credits.find(x => !pris.has(x) && x.montant === -o.montant && ecartJours(x.date, o.date) <= 5);
    if (!c) continue;
    pris.add(c); montants.set(o.montant, (montants.get(o.montant) || 0) + 1);
    if (o.nature === 'transfert') o.nature = 'contribution'; else signale(o, 'joint');
  }
  for (const o of lignes) if (o.nature === 'transfert' && o.compte === 'perso' && !estRecharge(o) && montants.get(o.montant) >= 3) o.nature = 'contribution';
  for (const c of credits.concat(lignes.filter(o => o.compte === 'joint' && o.nature === 'revenu'))) if (!pris.has(c)) signale(c, 'credit');
  const vus = new Set();
  for (const o of lignes) {
    if (o.type === 'Carburant' && !CARBURANT.test(o.marchand)) signale(o, 'carburant');
    if (o.nature === 'revenu' && /bonifico bancario sul conto paypal/i.test(o.marchand)) signale(o, 'paypal');
    const k = [releve(o), o.date, o.montant, sansAccent(o.marchand)].join('|');
    if (vus.has(k) && o.nature !== 'transfert' && !o.motif) signale(o, 'double'); vus.add(k);
  }
}
/** Remboursements liés à chaque dépense : identifiant de la dépense → remboursements. */
export function liens(ops) {
  const m = new Map(); for (const o of ops) if (!o.supprime && o.nature === 'remboursement') for (const i of o.lies || []) (m.get(i) || m.set(i, []).get(i)).push(o);
  return m;
}
/** Dépenses qu'un remboursement peut concerner (sens 'dep'), ou rentrées d'argent qui peuvent rembourser une dépense (sens 'remb'). Même montant, puis moitié, puis nom commun, puis date proche. */
export function candidats(ops, o, sens) {
  const M = Math.abs(o.montant), jour = x => (Date.parse(x) - Date.parse(o.date)) / 864e5, mots = x => new Set(sansAccent([x.marchand, x.note, texteBanque(x)].join(' ')).match(/[a-z]{5,}/g) || []), vide = new Set(['bonifico', 'favore', 'vostro', 'disposto', 'mitt', 'benef', 'pagamento', 'carta', 'effettuato', 'mediante', 'milano', 'presso', 'paypal', 'causale', 'accredito', 'istantaneo']), W = [...mots(o)].filter(w => !vide.has(w)), L = liens(ops), r = [], nb = new Map(), lus = new Map(ops.map(x => [x, x.supprime ? new Set() : mots(x)]));
  for (const m of lus.values()) for (const w of W) if (m.has(w)) nb.set(w, (nb.get(w) || 0) + 1);
  const utiles = W.filter(w => nb.get(w) <= 12); // un mot partout (mon propre nom) n'indique rien
  for (const x of ops) {
    if (x.supprime || x.id === o.id || x.demo !== o.demo && (x.demo || o.demo)) continue;
    const j = jour(x.date), m = Math.abs(x.montant);
    if (sens === 'dep' ? x.nature !== 'depense' || x.compte === 'partenaire' || j > 5 || j < -180 : x.montant <= 0 || !['revenu', 'remboursement', 'transfert'].includes(x.nature) || x.motif === 'paypal' || estRecharge(x) || j < -5 || j > 180) continue;
    const dep = sens === 'dep' ? m : M, rem = sens === 'dep' ? M : m, egal = dep === rem, moitie = Math.abs(dep - 2 * rem) <= 1, commun = utiles.some(w => lus.get(x).has(w));
    if (!egal && !moitie && !commun && (sens === 'dep' ? dep < rem : rem > dep)) continue;
    const deja = sens === 'dep' ? L.has(x.id) : (x.lies || []).length > 0;
    r.push({ o: x, indice: egal ? 'même montant' : moitie ? (sens === 'dep' ? 'le double du remboursement' : 'la moitié') : commun ? 'un mot en commun' : '', p: (egal ? 100 : 0) + (moitie ? 70 : 0) + (commun ? 40 : 0) - Math.abs(j) / 3 - (deja ? 60 : 0) });
  }
  return r.sort((a, b) => b.p - a.p);
}
/** Dépenses du même type d'achat, pas encore reliées à un autre remboursement : une mission en compte plusieurs, souvent plus petites que la somme reçue. */
export function memeType(ops, o, cat) {
  const L = liens(ops), j = x => (Date.parse(x.date) - Date.parse(o.date)) / 864e5;
  return !cat ? [] : ops.filter(x => !x.supprime && x.id !== o.id && !!x.demo === !!o.demo && x.nature === 'depense' && x.compte !== 'partenaire' && x.cat === cat && j(x) <= 5 && j(x) >= -180 && !(L.get(x.id) || []).some(r => r.id !== o.id)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
/** Le remboursement reprend le type d'achat, les personnes et le voyage de la dépense (la plus grosse s'il y en a plusieurs). */
export function lier(r, deps, maj) {
  const d = [...deps].sort((a, b) => a.montant - b.montant)[0]; if (!d) return modifier(r, { lies: [] }, maj);
  return modifier(r, { nature: 'remboursement', montant: Math.abs(r.montant), lies: deps.map(x => x.id), cat: d.cat, sous: d.sous || '', pour: [...d.pour], voyage: d.voyage || '', contexte: d.contexte || '', aVerifier: false, motif: '' }, maj);
}
/** Remboursement reçu en liquide, créé depuis la fiche de la dépense : même compte, déjà relié. */
export const rembourserEspeces = (dep, montant, date, qui, id, maj) => ({ ...lier({ id, date, montant, nature: 'remboursement', compte: dep.compte, moyen: 'especes', marchand: qui || 'Remboursement en espèces', cat: '', sous: '', type: '', pour: [], contexte: '', voyage: '', note: '', aVerifier: false, motif: '', empreintes: [], bruts: [], histo: [], cree: maj, maj }, [dep], maj), histo: [] });
/** Opérations en attente que l'application sait déjà classer : « connu » (commerçant déjà classé par toi) ou « idée » (d'après le nom). */
export function propositions(ops, regles) {
  const H = { ...habitudes(ops), ...reglesAJour(regles) }, g = new Map();
  for (const o of ops) if (!o.supprime && o.aVerifier && o.nature === 'depense' && ['', 'suggestion', undefined].includes(o.motif)) {
    const s = suggerer(o.marchand, H), cat = s?.sur ? s.cat : (!PIED.test(o.marchand) && o.cat) || s?.cat; if (!cat) continue;
    const k = [s?.sur ? 'connu' : 'idee', estGenerique(o.marchand) ? /ama?zo?n/i.test(o.marchand) ? 'amazon' : o.id : cleMarchand(o.marchand), cat].join('|'), x = g.get(k) || g.set(k, { k, sur: !!s?.sur, cat, sous: s?.sur ? s.sous || '' : '', pour: s?.sur ? s.pour || [] : [], l: [] }).get(k); x.l.push(o);
  }
  return [...g.values()].sort((a, b) => b.sur - a.sur || b.l.length - a.l.length);
}
/** « Carburant » mis à tort dans le classeur : on retire l'étiquette. Les achats pas encore vérifiés reçoivent la catégorie que leur nom suggère, sinon « À classer ». Rien ne change pour un choix déjà fait. */
const STATION = /\b(esso|eni\b|agip|q8|ip\b|tamoil|shell|total|repsol|carbur|stazione di servizio|benzin|petrol|distrib)/i;
export function corrigerCarburant(ops, regles, maj) {
  const H = { ...habitudes(ops), ...regles };
  return ops.filter(o => !o.supprime && o.type === 'Carburant' && (o.motif === 'carburant' || !STATION.test(o.marchand))).map(o => {
    if (STATION.test(o.marchand)) return modifier(o, { sous: 'Carburant', aVerifier: false, motif: '' }, maj);
    if (o.motif !== 'carburant') return modifier(o, { type: '' }, maj);
    const s = suggerer(o.marchand, H); return modifier(o, { type: '', cat: s?.cat || '', sous: s?.sous || '', ...(!o.pour.length && s?.pour?.length ? { pour: [...s.pour] } : {}), aVerifier: !s?.sur, motif: '' }, maj);
  });
}
export const MOTIFS = { benef: 'Virement à un nom que plusieurs comptes partagent', carburant: 'Classé « Carburant » mais le nom ne ressemble pas à une station', joint: 'Sans doute un versement au compte joint',
  paypal: 'Sans doute ton propre argent versé sur PayPal, pas un revenu', double: 'Ligne identique à une autre du même jour',
  separer: 'Vêtements ou beauté ? Les deux sont maintenant séparés', enfant: 'Pour quel enfant ?', credit: 'De l\'argent arrivé sur le compte joint : de qui vient-il ?', suggestion: 'Catégorie proposée, à confirmer', doublon: 'Ressemble à une opération déjà présente' };

export function lignesBanque(L, m, rel, regles, inverser, tous = []) {
  const lignes = [], erreurs = [], occ = {}; let devises = 0;
  L.slice(m.ligne + 1).forEach((r, i) => {
    if (!r.some(x => x != null && x !== '')) return;
    const date = lireDate(r[m.date]);
    let c = m.montant != null ? lireMontant(r[m.montant]) : null;
    if (m.montant == null || c == null) {
      const s = lireMontant(r[m.sortie]), e = lireMontant(r[m.entree]);
      if (s) c = -Math.abs(s); else if (e) c = Math.abs(e);
    } else if (inverser) c = -c;
    if (!date || c == null) { erreurs.push(m.ligne + i + 2); return; }
    if (!c) return;
    const d = m.devise != null && String(r[m.devise] ?? '').trim();
    if (d && /^[A-Z]{3}$/.test(d) && d !== 'EUR') { devises++; return; }
    const lib = [...new Set(m.libelles.map(j => String(r[j] ?? '').trim()).filter(Boolean))].join(' · ') || 'Sans libellé';
    const base = [rel, date, c, sansAccent(lib)].join('|'); occ[base] = (occ[base] || 0) + 1;
    const nature = devinerNature(lib, c), nom = rel === 'paypal' ? lib.split(' · ')[0] : nomLisible(lib), s = nature === 'depense' ? suggerer(nom, regles) : null;
    lignes.push({ ligne: m.ligne + i + 2, empreinte: `${base}|${occ[base]}`, date: dateAchat(lib, date), compta: date, montant: c, nature, compte: rel === 'joint' ? 'joint' : 'perso', moyen: moyenDe(rel, lib), releve: rel, marchand: nom, cat: s?.cat || '', sous: s?.sous || '',
      type: '', pour: [...(s?.pour?.length ? s.pour : rel === 'joint' && nature === 'depense' ? tous : [])], contexte: s?.contexte || '', voyage: '', note: '', aVerifier: nature === 'depense' && !s?.sur, motif: s && !s.sur ? 'suggestion' : '',
      brut: Object.fromEntries(L[m.ligne].map((h, j) => [h || `Colonne ${j + 1}`, r[j]]).filter(([, x]) => x != null && x !== '')) });
  });
  return { lignes, erreurs, devises, format: 'banque' };
}

/** Relie les versements au compte joint à leur arrivée, entre un relevé importé et les opérations déjà connues. */
export function versements(lignes, ops) {
  const vers = ops.filter(o => !o.supprime && o.nature === 'contribution'), arrivees = ops.filter(o => !o.supprime && releve(o) === 'joint' && o.montant > 0), pris = new Set();
  const trouve = (l, t) => { const x = t.find(o => !pris.has(o) && Math.abs(o.montant) === Math.abs(l.montant) && ecartJours(o.date, l.date) <= 5); if (x) pris.add(x); return x; };
  for (const l of lignes) {
    if (l.releve === 'joint' && l.nature === 'revenu') { if (trouve(l, vers)) l.nature = 'transfert'; else { l.aVerifier = true; l.motif = 'credit'; } }
    else if (l.releve === 'perso' && l.moyen === 'virement' && l.nature === 'depense') {
      const x = trouve(l, arrivees); if (!x && !vers.some(o => o.compte === 'perso' && o.montant === l.montant)) continue;
      l.nature = 'contribution'; l.cat = ''; l.pour = []; l.aVerifier = !x; l.motif = x ? '' : 'joint';
    }
  }
}

/** Paiement pas encore comptabilisé par la banque : il reviendra au relevé suivant avec un autre libellé. */
const enAttente = cle => /da contab/.test(cle);
/** Décide pour chaque ligne : 'connu', 'conflit', 'rapproche' ou 'nouveau'. N'écrit rien. */
export function rapprocher(ops, lignes, format) {
  const parEmp = new Map(); for (const o of ops) for (const e of o.empreintes || []) parEmp.set(e.cle, [o, e]);
  const duFichier = new Set(lignes.map(l => l.empreinte)), pris = new Set(), paires = [];
  const plan = lignes.map(l => {
    const x = parEmp.get(l.empreinte);
    if (!x) return { l, etat: 'nouveau' };
    return { l, op: x[0], etat: x[1].date === (l.compta || l.date) && x[1].montant === l.montant ? 'connu' : 'conflit' };
  });
  const parMontant = new Map();
  for (const o of ops) if (!o.supprime && (o.compte !== 'partenaire' || o.empreintes?.length) && (o.moyen !== 'especes' || o.nature === 'retrait') && !(o.empreintes || []).some(e => duFichier.has(e.cle))) (parMontant.get(o.montant) || parMontant.set(o.montant, []).get(o.montant)).push(o);
  const neutre = n => n === 'transfert' || n === 'contribution' || n === 'retrait';
  plan.forEach((p, i) => {
    if (p.etat !== 'nouveau') return;
    for (const o of parMontant.get(p.l.montant) || []) {
      const j = Math.min(ecartJours(o.date, p.l.date), ecartJours(o.date, p.l.compta || p.l.date)), E = o.empreintes || [], B = E.filter(e => !e.cle.startsWith('paypal|') || releve(o) === 'paypal'), manuel = !E.length, meme = releve(o) === releve(p.l);
      if (j > 5 || (manuel && neutre(o.nature) !== neutre(p.l.nature))) continue;
      const pp = x => releve(x) === 'paypal' || /paypal/i.test(x.marchand);
      // Un nom donné par PayPal n'est pas un relevé de ce compte : il n'empêche pas de reconnaître l'opération.
      const autreFormat = B.length && meme && (!B.some(e => e.format === format) && j <= 3 || B.every(e => enAttente(e.cle)) && !enAttente(p.l.empreinte));
      const paypal = E.length && !meme && !E.some(e => e.cle.startsWith(releve(p.l) + '|')) && (releve(o) === 'paypal' || releve(p.l) === 'paypal') && pp(o) && pp(p.l) && !neutre(o.nature) && !neutre(p.l.nature);
      if (!manuel && !autreFormat && !paypal) { if (meme && j === 0 && !E.some(e => e.format === format && e.cle.split('|')[3] === p.l.empreinte.split('|')[3])) p.voisin = true; continue; }
      const a = cleMarchand(o.marchand), b = cleMarchand(p.l.marchand), nom = a && b && (a.includes(b) || b.includes(a) || a.split(' ')[0] === b.split(' ')[0]);
      paires.push({ i, o, score: j + (meme ? 0 : 2) - (nom ? 3 : 0), sur: meme || nom || !manuel });
    }
  });
  paires.sort((a, b) => a.score - b.score);
  for (const { i, o, sur } of paires) { const p = plan[i]; if (p.etat !== 'nouveau' || pris.has(o.id)) continue; pris.add(o.id); p.etat = 'rapproche'; p.op = o; p.incertain = !sur; }
  // Paiement programmé déjà confirmé à la main, mais débité d'un autre montant : à signaler.
  for (const p of plan) if (p.etat === 'nouveau' && ops.some(o => !o.supprime && o.prevu && !o.empreintes?.length && !pris.has(o.id) && o.nature === p.l.nature && o.compte === p.l.compte && ecartJours(o.date, p.l.date) <= 10 && memeNom(o.marchand, p.l.marchand))) p.voisin = true;
  return plan;
}
/** Lignes déjà présentes sous un autre compte : même montant, même commerçant, dates proches. Beaucoup = mauvais fichier ou mauvais compte. */
export function ailleurs(plan, ops) {
  const M = new Map(), pris = new Set(), r = []; for (const o of ops) if (!o.supprime && o.empreintes?.length) (M.get(o.montant) || M.set(o.montant, []).get(o.montant)).push(o);
  for (const { l, etat } of plan) if (etat === 'nouveau' && l.nature === 'depense') {
    const o = (M.get(l.montant) || []).find(o => !pris.has(o) && releve(o) !== l.releve && releve(o) !== 'paypal' && ecartJours(o.date, l.compta || l.date) <= 5 && (memeNom(o.marchand, l.marchand) || cleMarchand(o.marchand).slice(0, 8) === cleMarchand(l.marchand).slice(0, 8)) && cleMarchand(l.marchand));
    if (o) { pris.add(o); r.push({ l, o }); }
  }
  return r;
}
/** PayPal ne crée jamais de dépense : chaque achat est débité d'un compte ou d'une carte. Le relevé sert seulement à donner le vrai nom à ce débit.
 *  États : 'connu', 'rapproche', 'interne' (mouvement propre à PayPal) ou 'sans' (débit pas trouvé, rien n'est ajouté). */
export function completer(ops, lignes) {
  const parEmp = new Map(), parMontant = new Map(), pris = new Set(), paires = [];
  for (const o of ops) {
    for (const e of o.empreintes || []) parEmp.set(e.cle, o);
    if (o.supprime || !o.empreintes?.length || o.empreintes.some(e => e.cle.startsWith('paypal|'))) continue;
    if (releve(o) !== 'paypal' && !/paypal/i.test(o.marchand + JSON.stringify((o.bruts || []).map(b => b.donnees)))) continue;
    (parMontant.get(o.montant) || parMontant.set(o.montant, []).get(o.montant)).push(o);
  }
  const plan = lignes.map(l => parEmp.has(l.empreinte) ? { l, op: parEmp.get(l.empreinte), etat: 'connu' } : { l, etat: l.nature === 'transfert' || /trasferimento avviato|\bautorizzazione\b/i.test(l.empreinte) ? 'interne' : 'sans' });
  plan.forEach((p, i) => { if (p.etat === 'sans') for (const o of parMontant.get(p.l.montant) || []) { const j = (Date.parse(o.date) - Date.parse(p.l.date)) / 864e5; if (j >= -3 && j <= (releve(o) === 'paypal' ? 3 : 10)) paires.push({ i, o, s: Math.abs(j) }); } });
  paires.sort((a, b) => a.s - b.s);
  for (const { i, o } of paires) { const p = plan[i]; if (p.etat !== 'sans' || pris.has(o.id)) continue; pris.add(o.id); p.etat = 'rapproche'; p.op = o; }
  return plan;
}
const COMPLETES = ['marchand', 'cat', 'sous', 'pour', 'contexte', 'aVerifier', 'motif', 'moyen'];
/** Applique un plan et renvoie les opérations à enregistrer. */
export function appliquer(plan, lot, format, maintenant) {
  const out = [];
  for (const { l, op, etat, voisin } of plan) {
    if (etat !== 'nouveau' && etat !== 'rapproche') continue;
    const emp = { cle: l.empreinte, date: l.compta || l.date, montant: l.montant, lot, format }, brut = { lot, ligne: l.ligne, donnees: l.brut };
    if (etat === 'nouveau') {
      const { empreinte, ligne, compta, brut: _, ...reste } = l;
      out.push({ ...reste, ...(voisin && !l.motif ? { aVerifier: true, motif: 'doublon' } : {}), id: nouvelId(), lot, empreintes: [emp], bruts: [brut], histo: [], cree: maintenant, maj: maintenant });
    } else if (etat === 'rapproche') {
      const o = { ...op, empreintes: [...(op.empreintes || []), emp], bruts: [...(op.bruts || []), brut], maj: maintenant };
      if (!o.marchand || (/paypal/i.test(o.marchand) && !/paypal/i.test(l.marchand))) o.marchand = l.marchand;
      if (l.moyen === 'paypal') o.moyen = 'paypal';
      if (!op.empreintes?.length) {
        if (releve(op) !== releve(l)) for (const c of ['compte', 'moyen']) if (op[c] !== l[c]) { o[c] = l[c]; o.histo = [...(o.histo || []), { t: maintenant, champ: c, avant: op[c], apres: l[c] }]; }
        o.releve = l.releve;
      }
      if (l.releve === 'paypal' && op.empreintes?.length) {
        if (o.nature === 'depense' && l.cat && (!o.cat || o.motif === 'suggestion')) Object.assign(o, { cat: l.cat, sous: l.sous, pour: o.pour.length ? o.pour : l.pour, contexte: o.contexte || l.contexte, aVerifier: l.aVerifier, motif: l.motif });
        const f = x => Object.fromEntries(COMPLETES.map(k => [k, x[k]])); emp.avant = f(op); emp.apres = f(o);
      }
      out.push(o);
    }
  }
  return out;
}
/** Mois présents dans les relevés importés, compte par compte. Les saisies à la main ne comptent pas. */
export function couverture(ops, aujourdhui, lots = []) {
  const R = Object.fromEntries(RELEVES.map(r => [r, new Map()])); let debut = aujourdhui.slice(0, 7);
  for (const o of ops) if (!o.demo) { const vus = new Set(); for (const e of o.empreintes || []) {
    const r = RELEVES.find(r => e.cle.startsWith(r + '|')) || releve(o), m = e.date.slice(0, 7), j = +e.date.slice(8), k = r + m; if (!R[r] || vus.has(k)) continue; vus.add(k);
    const x = R[r].get(m) || R[r].set(m, { n: 0, de: 31, a: 1 }).get(m); x.n++; x.de = Math.min(x.de, j); x.a = Math.max(x.a, j); if (m < debut) debut = m;
  } }
  for (const l of lots) for (const m of l.mois || []) { if (!R[l.releve].has(m)) R[l.releve].set(m, { n: 0, de: 1, a: 31 }); if (m < debut) debut = m; }
  const mois = []; for (let d = debut + '-01'; d.slice(0, 7) <= aujourdhui.slice(0, 7); d = ajouterMois(d, 1)) mois.push(d.slice(0, 7));
  return { mois, comptes: RELEVES.map(id => {
    const x = R[id], premier = [...x.keys()].sort()[0] || null;
    return { id, premier, vus: x, manquants: premier ? mois.filter(m => m > premier && !x.has(m)) : [], douteux: id === 'perso' || id === 'joint' ? mois.filter(m => m < aujourdhui.slice(0, 7) && x.get(m)?.a <= 20) : [] };
  }) };
}
/** Relevés du mois précédent encore à charger, à partir du 7. Un relevé compte seulement s'il a été chargé une fois le mois fini. */
export function aCharger(ops, aujourdhui, lots = [], rien = []) {
  if (+aujourdhui.slice(8) < 7) return null;
  const debut = aujourdhui.slice(0, 7) + '-01', mois = ajouterMois(debut, -1).slice(0, 7);
  const liste = couverture(ops, aujourdhui, lots).comptes.filter(c => c.premier).map(c => ({ id: c.id, rien: rien.includes(c.id), fait: rien.includes(c.id) || lots.some(l => l.releve === c.id && (l.mois || []).includes(mois) && l.date.slice(0, 10) >= debut) }));
  return liste.some(c => !c.fait) ? { mois, liste } : null;
}
/** Opérations du classeur absentes du relevé de la banque alors que celui-ci couvre leur date. Chacune peut faire double emploi avec une ligne de la banque. */
export function nonConfirmees(ops) {
  const hist = e => e.cle.startsWith('hist|'), banque = (o, r) => (o.empreintes || []).filter(e => e.cle.startsWith(r + '|')), l = ops.filter(o => !o.supprime && !o.demo), pris = new Set(), res = [];
  for (const r of ['perso', 'prepayee', 'joint']) {
    const du = l.filter(o => releve(o) === r), d = du.flatMap(o => banque(o, r).map(e => e.date)).sort(); if (!d.length) continue;
    const seules = du.filter(o => banque(o, r).length && !o.empreintes.some(hist));
    for (const o of du) {
      const e = (o.empreintes || []).find(hist); if (!e || banque(o, r).length || e.date < d[0] || e.date > d.at(-1)) continue;
      const c = seules.filter(b => !pris.has(b) && b.montant === o.montant && ecartJours(b.date, o.date) <= 45).sort((a, b) => memeNom(b.marchand, o.marchand) - memeNom(a.marchand, o.marchand) || ecartJours(a.date, o.date) - ecartJours(b.date, o.date))[0];
      if (c) pris.add(c); res.push({ o, b: c || null });
    }
  }
  return res;
}
/** Réunit les deux : on garde l'opération du classeur, déjà classée, et la trace de la banque. */
export const reunir = (o, b, maj) => ({ ...o, empreintes: [...o.empreintes, ...b.empreintes], bruts: [...(o.bruts || []), ...(b.bruts || [])], maj });
/** Regroupe des mois qui se suivent : [[début, fin], …]. */
export const suites = l => l.reduce((r, m) => { const d = r.at(-1); if (d && ajouterMois(d[1] + '-01', 1).slice(0, 7) === m) d[1] = m; else r.push([m, m]); return r; }, []);
/** Annule un import : ce qu'il a créé disparaît, ce qu'il avait rapproché redevient comme avant. */
export function annulerLot(ops, lot, maintenant) {
  const supprimer = [], modifier = [];
  for (const o of ops) {
    if (!(o.empreintes || []).some(e => e.lot === lot)) continue;
    const e = o.empreintes.filter(x => x.lot !== lot);
    if (o.lot === lot && e.every(x => x.cle.startsWith('paypal|'))) supprimer.push(o.id);
    else modifier.push({ ...o, ...Object.assign({}, ...o.empreintes.filter(x => x.lot === lot && x.avant).map(x => Object.fromEntries(COMPLETES.filter(k => JSON.stringify(o[k]) === JSON.stringify(x.apres[k])).map(k => [k, x.avant[k]])))), ...(e.length ? {} : { releve: undefined }), empreintes: e, bruts: (o.bruts || []).filter(x => x.lot !== lot), maj: maintenant });
  }
  return { supprimer, modifier };
}
export function modifier(o, champs, maintenant) {
  const h = Object.keys(champs).filter(k => String(o[k] ?? '') !== String(champs[k] ?? '') && !['aVerifier', 'motif'].includes(k)).map(k => ({ t: maintenant, champ: k, avant: o[k] ?? '', apres: champs[k] ?? '' }));
  return { ...o, ...champs, histo: [...(o.histo || []), ...h], maj: maintenant };
}
/** Fusion de deux jeux : la version la plus récente de chaque opération gagne. */
export function fusionner(a, b) {
  const m = new Map(a.map(o => [o.id, o]));
  for (const o of b) if (!m.has(o.id) || m.get(o.id).maj < o.maj) m.set(o.id, o);
  return [...m.values()];
}
export function versCSV(ops, comptes) {
  const q = v => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-(?![\d,]+$)/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const T = ['Date', 'Commerçant', 'Montant', 'Nature', 'Catégorie', 'Sous-catégorie', 'Type', 'Pour qui', 'Contexte', 'Voyage', 'Compte', 'Moyen de paiement', 'Note', 'À vérifier', 'ID'];
  return '\ufeff' + [T, ...ops.filter(o => !o.supprime).sort((a, b) => a.date < b.date ? -1 : 1).map(o => [o.date.split('-').reverse().join('/'), o.marchand, (o.montant / 100).toFixed(2).replace('.', ','),
    NATURES[o.nature], o.cat, o.sous, o.type, o.pour.map(p => comptes[p] || p).join(' + '), o.contexte, o.voyage, comptes[o.compte] || o.compte, comptes[o.moyen] || o.moyen, o.note, o.aVerifier ? 'Oui' : 'Non', o.id])].map(l => l.map(q).join(';')).join('\r\n');
}

// ---------- Sauvegarde chiffrée ----------
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const deb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cle = async (mdp, sel, n) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: n },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
export async function chiffrer(objet, mdp) {
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), n = 600000;
  const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel, n), new TextEncoder().encode(JSON.stringify(objet)));
  return JSON.stringify({ application: 'mes-depenses', version: 1, iterations: n, sel: b64(sel), iv: b64(iv), donnees: b64(new Uint8Array(d)) });
}
export async function dechiffrer(texte, mdp) {
  const f = JSON.parse(texte); if (f.application !== 'mes-depenses' || !(f.iterations <= 5e6)) throw Error('format');
  const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(f.iv) }, await cle(mdp, deb64(f.sel), f.iterations), deb64(f.donnees));
  return JSON.parse(new TextDecoder().decode(d));
}


// ---------- Commandes Amazon : articles retrouvés à partir de l'export « I tuoi ordini » ----------
export const estCommandes = L => { const H = (L?.[0] || []).map(x => String(x).trim()); return ['Order ID', 'Order Date', 'Product Name'].every(x => H.includes(x)) && (H.includes('Total Amount') || H.includes('Transaction Amount')); };
const TYPES_AMAZON = [
  [/\b(gatt[oi]|cani|cane|tiragraffi|lettiera|crocchette|chats?|chien)\b/, 'Animaux', ''],
  [/scuole|per i licei|per il liceo|biennio|student'?s book|workbook|libro di testo|con espansione online/, 'Enfants / école', 'Livres / fournitures'],
  [/prime membership|abonnement prime|abbonamento|prime video|audible/, 'Abonnements numériques', ''],
  [/calz(e|ini|ino)\b|t-shirt|maglietta|pantaloncini|vestaglia|sciarpa|guanti moto|felpa|giacca/, 'Vêtements', 'Vêtements'],
  [/farmac|cerott|termometr|vitamin|melatonin|integrator|misuratore|ortopedic\w* tutore|stampell/, 'Santé', 'Pharmacie'],
  [/shampo|balsamo|unghie|crema |doccia|dermo-|smalto|ombretto|eyeshadow|mascara|maschera (piedi|viso|capelli)|capelli|detergente delicato|hair/, 'Beauté / soins', 'Produits'],
  [/racchetta zanzare|lampada|lampadin|grucce|cucina|presine|spugne|carta igienica|caricabatterie|asciugatutto|sacchetti per aspirapolvere/, 'Maison / achats', '']];
const RAYONS = [[/^(apparel|sports apparel|accessory)$/, 'Vêtements', 'Vêtements'], [/^shoes$/, 'Vêtements', 'Chaussures'], [/^health and beauty$/, 'Beauté / soins', 'Produits'], [/^grocery$/, 'Alimentation', ''],
  [/tascabile|hardcover|paperback|broche|board book|pocket book|comic|library binding|flexibound|album/, 'Loisirs', 'Livres'], [/^(toy|video game)$/, 'Loisirs', 'Jeux'], [/^sports$/, 'Sport', 'Équipement'],
  [/^(kitchen|home|housewares|lawn & patio|tools|electronics|personal computers|wireless|office product)/, 'Maison / achats', '']];
/** Type d'achat probable d'un article : le titre d'abord, puis le rayon Amazon. Toujours à confirmer. */
export function typeAmazon(titre, rayon = '') {
  const t = sansAccent(titre), r = sansAccent(rayon), livre = /tascabile|hardcover|paperback|broche/.test(r);
  if (r === 'numerique' && !TYPES_AMAZON[2][0].test(t)) return { cat: 'Loisirs', sous: '' };
  const x = (r === 'shoes' ? [] : livre ? TYPES_AMAZON.slice(1, 2) : TYPES_AMAZON).find(([e]) => e.test(t)) || RAYONS.find(([e]) => e.test(r)); return x ? { cat: x[1], sous: x[2] } : { cat: '', sous: '' };
}
/** Titre court : la première partie, sans les listes de mots-clés du vendeur. */
export function titreCourt(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim(); let c = t.split(/\s*[|\[(;)]|,\s|\s[-–:]\s|\.\s(?=[A-Z])/).reduce((s, x) => !s ? x : s.length < 18 ? s + ' ' + x : s, '').trim() || t;
  return c.length > 60 ? c.slice(0, 60).replace(/\s+\S*$/, '') + '…' : c;
}
export function lignesAmazon(L) {
  const H = L[0].map(x => String(x).trim()), k = n => H.indexOf(n), num = v => Math.round(parseFloat(String(v).replace(/['\s]/g, '')) * 100) || 0, dig = k('Total Amount') < 0, A = new Map(), out = [];
  L.slice(1).forEach((r, i) => {
    const g = n => String(r[k(n)] ?? '').trim(), date = g('Order Date').slice(0, 10), exp = /^\d{4}-/.test(g('Ship Date')) ? g('Ship Date') : ''; if (!lireDate(date) || !g('Product Name')) return;
    if (dig) { const c = g('Order ID') + '|' + g('ASIN'), m = num(g('Transaction Amount')), x = A.get(c); if (x) { x.montant += m; return; } const y = { cle: c, cmd: g('Order ID'), date, exp: date, colis: g('Order ID'), montant: m, titre: g('Product Name'), rayon: 'numerique' }; A.set(c, y); return void out.push(y); }
    if (g('Order Status') === 'Cancelled') return;
    out.push({ cle: [g('Order ID'), g('ASIN'), exp, i].join('|'), cmd: g('Order ID'), date, exp: (exp || date).slice(0, 10), colis: g('Order ID') + '|' + exp.slice(0, 16), montant: num(g('Total Amount')), titre: g('Product Name'), rayon: g('Department') });
  });
  return out.filter(x => x.montant > 0);
}
export const estAmazon = o => /ama?zo?n|amzn|prime video|kindle|audible/i.test(o.marchand + ' ' + texteBanque(o));
/** Associe chaque débit Amazon à un colis, une commande, un article ou une partie de commande, au centime près. Rien n'est ajouté ni écrit. */
export function rapprocherAmazon(ops, articles) {
  const cibles = ops.filter(o => !o.supprime && o.nature === 'depense' && !o.amazon && estAmazon(o)), pris = new Set(ops.flatMap(o => o.supprime ? [] : o.amazon?.cles || [])), libres = articles.filter(a => !pris.has(a.cle)), G = [], vus = new Set();
  const par = f => { const m = new Map(); for (const a of libres) { const c = f(a); (m.get(c) || m.set(c, []).get(c)).push(a); } return [...m.values()]; };
  const plus = (l, rang) => { const c = l.map(a => a.cle).sort().join('¦'); if (vus.has(c)) return; vus.add(c); const d = l.map(a => a.exp).sort(); G.push({ l, rang, m: l.reduce((s, a) => s + a.montant, 0), debut: l.map(a => a.date).sort()[0], exp: d[0], fin: d.at(-1) }); };
  for (const l of par(a => a.colis)) plus(l, 0);
  for (const l of par(a => a.cmd)) { plus(l, 1); for (const a of l) plus([a], 2); if (l.length > 2 && l.length <= 10) for (let b = 1; b < 1 << l.length; b++) plus(l.filter((_, i) => b >> i & 1), 3); }
  const parM = new Map(); for (const g of G) (parM.get(g.m) || parM.set(g.m, []).get(g.m)).push(g);
  const paires = [];
  for (const o of cibles) for (let e = -2; e <= 2; e++) for (const g of parM.get(-o.montant + e) || []) {
    if (e && g.l.length < 2) continue; // un écart d'arrondi n'existe que sur une somme
    const j = (Date.parse(o.date) - Date.parse(g.exp)) / 864e5, avant = (Date.parse(o.date) - Date.parse(g.debut)) / 864e5, apres = (Date.parse(o.date) - Date.parse(g.fin)) / 864e5;
    if (avant < -1 || apres > 12) continue; paires.push({ o, g, s: Math.min(Math.abs(j), Math.abs(apres)) + g.rang * 3 + Math.abs(e) * 4 });
  }
  paires.sort((a, b) => a.s - b.s || (a.o.date < b.o.date ? -1 : 1)); const faits = new Set(), art = new Set(), R = [];
  for (const p of paires) {
    if (faits.has(p.o.id) || p.g.l.some(a => art.has(a.cle))) continue; faits.add(p.o.id); p.g.l.forEach(a => art.add(a.cle));
    const T = g => [...new Set(g.l.map(a => a.titre))].sort().join('¦'), incertain = p.s > 9 || paires.some(q => q !== p && q.o === p.o && q.s - p.s < 3 && T(q.g) !== T(p.g));
    const l = [...p.g.l].sort((a, b) => b.montant - a.montant), noms = [...new Set(l.map(a => titreCourt(a.titre)))], parType = new Map();
    for (const a of l) { const t = typeAmazon(a.titre, a.rayon), x = parType.get(t.cat) || parType.set(t.cat, { ...t, m: 0 }).get(t.cat); x.m += a.montant; }
    const t = [...parType.values()].sort((a, b) => b.m - a.m)[0];
    R.push({ op: p.o, cles: l.map(a => a.cle), titres: l.map(a => a.titre), note: noms.slice(0, 3).join(' + ') + (noms.length > 3 ? ` + ${noms.length - 3} autre${noms.length > 4 ? 's' : ''}` : ''), cat: t.cat, sous: t.sous, mixte: parType.size > 1, incertain });
  }
  return { plan: R.sort((a, b) => a.op.date < b.op.date ? 1 : -1), sans: cibles.filter(o => !faits.has(o.id)), dernier: articles.reduce((d, a) => a.exp > d ? a.exp : d, '') };
}
const CH_AMAZON = ['note', 'cat', 'sous', 'aVerifier', 'motif'];
/** Écrit l'article dans la note et propose un type d'achat. Les réponses et les notes de l'utilisatrice sont gardées. */
export function appliquerAmazon(plan, lot, t) {
  return plan.map(({ op: o, note, cat, sous, cles }) => {
    const h = c => (o.histo || []).some(x => x.champ === c), auto = (o.bruts || []).some(b => b.donnees?.['Note de classement'] != null && String(b.donnees['Note de classement']).trim() === (o.note || '').trim());
    const libre = !h('cat') && (!o.cat || o.motif === 'suggestion' || o.cat === 'Achats en ligne / Amazon'), ch = {};
    if (!o.note || (auto && !h('note'))) ch.note = note; if (libre && cat && !['double', 'joint', 'credit', 'paypal'].includes(o.motif)) Object.assign(ch, { cat, sous, aVerifier: true, motif: 'suggestion' });
    const f = x => Object.fromEntries(CH_AMAZON.map(c => [c, x[c]])), y = { ...o, ...ch, maj: t }; y.amazon = { lot, cles, avant: f(o), apres: f(y) }; return y;
  });
}
export const annulerAmazon = (ops, lot, t) => ops.filter(o => o.amazon?.lot === lot).map(o => { const { amazon: a, ...y } = o; for (const c of CH_AMAZON) if (JSON.stringify(o[c]) === JSON.stringify(a.apres[c])) y[c] = a.avant[c]; return { ...y, maj: t }; });


// ---------- Classer par liste : noms copiés, réponses collées ----------
/** Commerçants sans type d'achat, du plus gros total au plus petit. Ni date ni montant dans le texte copié. */
export function aClasser(ops) {
  const g = new Map();
  for (const o of ops) if (!o.supprime && o.aVerifier && o.nature === 'depense' && !['double', 'joint', 'credit', 'paypal', 'benef'].includes(o.motif) && !estGenerique(o.marchand)) {
    const nom = nomLisible(o.marchand), k = sansAccent(nom), x = g.get(k) || g.set(k, { k, nom, l: [], t: 0 }).get(k); x.l.push(o); x.t -= o.montant;
  }
  return [...g.values()].sort((a, b) => b.t - a.t);
}
/** Lit « Nom = Type d'achat », une ligne par commerçant. Un nom ou un type inconnu est ignoré et compté. */
export function lireReponses(texte, liste, cats) {
  const cle = v => sansAccent(String(v).replace(/[*`]/g, '')), L = new Map(liste.map(x => [cle(x.k), x])), K = new Map(cats.flatMap(c => [[sansAccent(c.id), c], [sansAccent(c.nom), c]])), vus = new Set(), oui = [], non = [];
  for (const b of String(texte).split('\n')) {
    const s = b.replace(/[*`]/g, '').replace(/^\s*[-•]\s+/, '').trim(), i = s.lastIndexOf('='); if (i < 1) continue;
    const x = L.get(cle(s.slice(0, i))), c = K.get(sansAccent(s.slice(i + 1))); if (!x || !c) { if (s.slice(i + 1).trim() !== '?') non.push(s); continue; } if (vus.has(x.k)) continue; vus.add(x.k); oui.push({ ...x, cat: c.id });
  }
  return { oui, non };
}

/** Dépenses sans destinataire dont l'historique montre qu'elles en avaient un : la réponse a été remplacée par du vide. */
export function reponsesPerdues(ops) {
  const R = [], eg = (a, b) => String(a ?? '') === String(b ?? '');
  for (const o of ops) if (sansPour(o)) {
    const e = [...(o.histo || [])].reverse().find(h => h.champ === 'pour'); if (!e || !Array.isArray(e.avant) || !e.avant.length || String(e.apres ?? '')) continue;
    // Le même enregistrement a pu remplacer aussi le type d'achat et la note : ils reviennent ensemble, sauf s'ils ont changé depuis.
    R.push({ op: o, champs: Object.fromEntries(o.histo.filter(h => h.t === e.t && ['cat', 'sous', 'pour', 'note'].includes(h.champ) && eg(o[h.champ], h.apres) && (h.champ === 'pour' || String(h.avant ?? ''))).map(h => [h.champ, Array.isArray(h.avant) ? [...h.avant] : h.avant])) });
  }
  return R;
}

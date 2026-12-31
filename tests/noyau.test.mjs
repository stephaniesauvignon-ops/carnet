// Données entièrement fictives. Lancer : node --test tests/
import test from 'node:test'; import a from 'node:assert/strict'; import * as N from '../noyau.js';
const V = { vue: 'tout', J: new Map() }, T = '2026-01-01T00:00:00Z', op = o => ({ id: N.nouvelId(), date: '2026-03-10', montant: -1000, nature: 'depense', compte: 'perso', moyen: 'cb', marchand: 'Bar', cat: '', pour: [], empreintes: [], maj: T, ...o });
const banque = (csv, compte = 'perso', regles = {}) => { const L = N.lireCSV(csv); return N.lignesBanque(L, N.reperer(L), compte, regles); };
const CSV = 'Conto demo\nData operazione;Data valuta;Descrizione;Importo\n10/03/2026;11/03/2026;Bar Rossi;-2,50\n10/03/2026;11/03/2026;Bar Rossi;-2,50\n12/03/2026;12/03/2026;Esselunga;-1.234,56\n13/03/2026;13/03/2026;Ricarica carta prepagata;-100,00\n13/03/2026;13/03/2026;Commissione ricarica carta;-1,00\n';
test('montants', () => { for (const [x, y] of [['1.234,56', 123456], ['-12,5', -1250], ['12.50', 1250], ['1,234.56', 123456], ['€ 1.234', 123400], ['(3,00)', -300], ['5,00-', -500], [-19.99, -1999], ['0.125', 13], ['abc', null], ['', null], ['12,', 1200]]) a.equal(N.lireMontant(x), y, x); });
test('dates', () => { a.equal(N.lireDate('01/02/2026'), '2026-02-01'); a.equal(N.lireDate('31/02/2026'), null); a.equal(N.lireDate(46054), '2026-02-01'); a.equal(N.lireDate('1.2.26'), '2026-02-01'); });
test('notification', () => { a.deepEqual(N.lireNotification('BAR PROVA\n23,50 € con Visa ••1234'), { montant: 2350, marchand: 'BAR PROVA' }); a.deepEqual(N.lireNotification('La tua banca\nPagamento carta autorizzato\nEUR 9,00'), { montant: 900, marchand: '' }); a.deepEqual(N.lireNotification('Pagamento di € 12,50 presso BAR ROSSI il 10/03'), { montant: 1250, marchand: 'BAR ROSSI' }); a.equal(N.lireNotification('Hai speso 1.200,00 EUR').montant, 120000); a.equal(N.lireNotification('bonjour').montant, null); });
test('réimport identique : rien de nouveau, vrais achats répétés conservés', () => {
  const r = banque(CSV); a.equal(r.lignes.length, 5);
  const ops = N.appliquer(N.rapprocher([], r.lignes, 'banque'), 'l1', 'banque', T); a.equal(ops.length, 5);
  a.ok(N.rapprocher(ops, banque(CSV).lignes, 'banque').every(p => p.etat === 'connu'));
  ops[0].supprime = true; ops[2].montant = -5; a.ok(N.rapprocher(ops, banque(CSV).lignes, 'banque').every(p => p.etat === 'connu'));
  a.equal(N.bilan(ops.map(o => ({ ...o, supprime: false })), V).net, 250 + 250 + 5 + 100);
});
test('saisie manuelle rapprochée une seule fois', () => {
  const m = op({ date: '2026-03-09', montant: -250, cat: 'Restaurants et cafés', marchand: 'Bar Rossi' }), p = N.rapprocher([m], banque(CSV).lignes, 'banque');
  a.deepEqual(p.map(x => x.etat), ['rapproche', 'nouveau', 'nouveau', 'nouveau', 'nouveau']);
  const o = N.appliquer(p, 'l1', 'banque', T)[0]; a.equal(o.id, m.id); a.equal(o.cat, 'Restaurants et cafés');
  const x = N.annulerLot(N.fusionner([m], N.appliquer(p, 'l1', 'banque', 'z')), 'l1', T); a.equal(x.supprimer.length, 4); a.equal(x.modifier[0].empreintes.length, 0);
});
test('un achat en espèces ou une recharge ne sont pas confondus', () => {
  a.equal(N.rapprocher([op({ montant: -250, moyen: 'especes' })], banque(CSV).lignes, 'banque')[0].etat, 'nouveau');
  a.equal(N.rapprocher([op({ montant: -10000, date: '2026-03-13' })], banque(CSV).lignes, 'banque')[3].etat, 'nouveau');
});
test('achat PayPal et débit bancaire : une seule dépense', () => {
  const b = N.appliquer(N.rapprocher([], banque('Data;Descrizione;Importo\n12/03/2026;PayPal addebito;-30,00\n').lignes, 'banque'), 'l1', 'banque', T);
  const p = N.rapprocher(b, banque('"Data","Nome","Tipo","Valuta","Lordo"\n"10/03/2026","Boutique Demo","Pagamento","EUR","-30,00"\n"10/03/2026","X","Pagamento","USD","-9,00"\n', 'paypal').lignes, 'banque');
  a.equal(p.length, 1); a.equal(p[0].etat, 'rapproche'); a.match(N.appliquer(p, 'l2', 'banque', T)[0].marchand, /Boutique/);
});
test('compte joint : jamais les deux', () => {
  const v = op({ nature: 'contribution', montant: -80000 }), j = op({ compte: 'joint', montant: -5000, empreintes: [{}] }), m = op({ compte: 'joint', moyen: 'especes', montant: -6000 }), r = op({ compte: 'joint', nature: 'retrait', montant: -10000 });
  const v2 = (l, vue) => ({ vue, J: N.moisJoint(l) }), net = (l, p) => N.bilan(l, v2(l, p)).net;
  a.equal(net([v], 'tout'), 80000); a.equal(net([v, j], 'tout'), 5000); a.equal(net([v, j], 'famille'), 80000);
  a.equal(net([v, r, m], 'tout'), 80000); a.equal(net([v, r, m], 'famille'), 80000); a.equal(N.ventiler([v, r, m], 'moyen', v2([v, r, m], 'tout')).get('especes'), 6000);
  a.equal(net([v, j, r, m], 'tout'), 11000); a.equal(N.poche([v, j, r, m], 'joint'), 4000); a.equal(N.poche([v, j, r, m], 'perso'), 0);
});
test('remboursements, transferts, revenus et retraits séparés', () => {
  const b = N.bilan([op({}), op({ nature: 'remboursement', montant: 400 }), op({ nature: 'transfert', montant: -9 }), op({ nature: 'revenu', montant: 99 }), op({ nature: 'retrait', montant: -70 })], V);
  a.deepEqual([b.brut, b.rembourse, b.net, b.transferts, b.revenus, b.retraits], [1000, 400, 600, 9, 99, 70]);
});
test('comparaison sur mois communs, mois en cours coupé au même jour', () => {
  const o = [op({ date: '2025-01-05' }), op({ date: '2025-02-05' }), op({ date: '2025-03-05' }), op({ date: '2025-03-25' }), op({ date: '2026-01-05' }), op({ date: '2026-03-05' })];
  const c = N.comparer(o, 2026, V, '2026-03-10'); a.deepEqual(c.mois, ['01', '03']); a.equal(c.p, 2000); a.equal(c.n, 2000);
});
test('historique : signalements et identifiants', () => {
  const H = ['ID historique', 'Date comptable', 'Source', 'Libellé', 'Catégorie harmonisée', 'Type de dépense', 'Personne / affectation', 'Contexte', 'Voyage / séjour', 'Montant signé (€)', 'Inclure dans dépenses', 'Sortie nette (€)', 'À préciser', 'Note de classement'];
  const r = (id, d, s, l, c, t, m, inc = 'Oui') => [id, d, s, l, c, t, 'À préciser', 'Quotidien', null, m, inc, inc === 'Oui' && m < 0 ? -m : 0, 'Non', null];
  const x = N.lignesHistorique([H, r('A', '28/04/2025', 'Compte personnel', 'Ordine', 'À classer', 'Variable', -800), r('B', '29/04/2025', 'Compte joint', 'Da', 'Transferts internes', 'Transfert', 800, 'Non'),
    r('C', '28/05/2025', 'Compte personnel', 'Ordine', 'Transferts internes', 'Transfert', -800, 'Non'), r('D', '01/05/2025', 'Compte personnel', 'Maglie Demo', 'Transport / voyages', 'Carburant', -50), r('E', '01/05/2025', 'Compte personnel', 'ESSO', 'Transport / voyages', 'Carburant', -50)]);
  a.deepEqual(x.lignes.map(l => l.motif), ['joint', '', '', 'carburant', '']); a.equal(x.lignes[2].nature, 'transfert'); a.equal(x.netFichier, 90000); a.deepEqual(x.lignes[3].pour, []);
  const ops = N.appliquer(N.rapprocher([], x.lignes, 'hist'), 'h', 'hist', T); x.lignes[0].montant = -1; a.deepEqual(N.rapprocher(ops, x.lignes, 'hist').map(p => p.etat), ['conflit', 'connu', 'connu', 'connu', 'connu']);
});
test('sauvegarde chiffrée', async () => { const t = await N.chiffrer({ x: 'secret' }, 'mot de passe'); a.ok(!t.includes('secret')); a.deepEqual(await N.dechiffrer(t, 'mot de passe'), { x: 'secret' }); await a.rejects(N.dechiffrer(t, 'faux')); });
test('CSV protégé contre les formules', () => a.match(N.versCSV([op({ marchand: '=1+1' })], {}), /;?'=1\+1/));
test('historique : une entrée comptée en revenu le reste', () => {
  const H = ['ID historique', 'Date comptable', 'Source', 'Libellé', 'Catégorie harmonisée', 'Montant signé (€)', 'Revenu / autre entrée (€)', 'Sortie nette (€)'];
  const x = N.lignesHistorique([H, ['A', '01/05/2026', 'Compte', 'X', 'Remboursements', 10, 10, 0], ['B', '01/05/2026', 'Compte', 'Y', 'Remboursements', 10, 0, -10]]);
  a.deepEqual(x.lignes.map(l => l.nature), ['revenu', 'remboursement']);
});
test('compte et moyen déduits du relevé, dédoublonnage par relevé', () => {
  const r = banque('Data;Descrizione;Importo\n10/03/2026;Bonifico a favore di Demo;-40,00\n10/03/2026;Bar Demo;-3,00\n'); a.deepEqual(r.lignes.map(l => [l.compte, l.moyen]), [['perso', 'virement'], ['perso', 'cb']]);
  const p = N.rapprocher([op({ montant: -4000, moyen: 'virement' })], r.lignes, 'banque'); a.equal(p[0].etat, 'rapproche'); a.equal(p[0].incertain, false);
  const q = N.appliquer(N.rapprocher([op({ montant: -300, compte: 'joint' })], r.lignes, 'banque'), 'l', 'banque', T)[1]; a.deepEqual([q.compte, q.moyen, q.releve], ['perso', 'cb', 'perso']);
});
test('conversion des premières versions', () => {
  const c = (compte, x = {}) => { const { moyen, ...o } = op({ compte, ...x }), m = N.migrer(o); a.equal(N.migrer(m), m); return [m.compte, m.moyen, m.releve]; };
  a.deepEqual(c('especes'), ['perso', 'especes', undefined]); a.deepEqual(c('prepayee', { empreintes: [{}] }), ['perso', 'prepayee', 'prepayee']); a.deepEqual(c('joint', { empreintes: [{}] }), ['joint', 'cb', 'joint']); a.deepEqual(c('virement', { empreintes: [{}] }), ['perso', 'virement', 'perso']);
  a.deepEqual(N.migrer({ ...op({}), pour: undefined, personne: 'Famille' }, { famille: ['moi', 'x'] }).pour, ['moi', 'x']);
  a.equal(N.migrer({ ...op({ cat: 'Beauté / vêtements' }), pour: undefined }).motif, 'separer');
});
test('pour qui : parts égales au centime, sans perte', () => {
  for (const e of [1000, 1001, -1001, 2]) a.equal(['a', 'b', 'c'].reduce((s, p) => s + N.part(e, ['a', 'b', 'c'], p), 0), e);
  const l = [op({ montant: -6000, cat: 'Sorties', pour: ['enfant1', 'enfant2'] }), op({ montant: -2500, cat: 'Santé', pour: ['enfant2'], compte: 'partenaire' }), op({ montant: -900 })], v = { vue: 'personne', pers: 'enfant2', J: new Map() };
  a.deepEqual([...N.ventiler(l, 'cat', v)], [['Sorties', 3000], ['Santé', 2500]]); a.equal(N.bilan(l, v).net, 5500); a.equal(N.ventiler(l, 'pour', V).get('Non précisé'), 900);
});
test('vues perso, famille, conjoint / moi', () => {
  const T4 = ['moi', 'conjoint', 'enfant1', 'enfant2'], l = [op({ montant: -100, pour: ['moi'] }), op({ montant: -200, pour: T4 }), op({ montant: -400, pour: T4, compte: 'partenaire' }), op({ montant: -800, pour: ['conjoint'], compte: 'partenaire' }),
    op({ montant: -1600, pour: T4, compte: 'joint', empreintes: [{}] }), op({ montant: -3000, nature: 'contribution' }), op({ montant: -500, nature: 'contribution', compte: 'partenaire' }), op({ montant: -7 })], J = N.moisJoint(l), n = vue => N.bilan(l, { vue, J }).net;
  a.equal(n('moi'), 100); a.equal(n('famille'), 3200); a.equal(n('nous'), 2200); a.equal(n('tout'), 3107);
  a.deepEqual(N.etatFamille(l), { moi: { direct: 200, verse: 3000 }, conjoint: { direct: 400, verse: 500 }, joint: 1600 });
});
test('versements reliés entre relevés, dépense du conjoint jamais rapprochée', () => {
  const j = banque('Data;Descrizione;Importo\n11/03/2026;Bonifico a vostro favore;800,00\n12/03/2026;Bonifico a vostro favore;300,00\n', 'joint').lignes; N.versements(j, [op({ montant: -80000, nature: 'contribution' })]); a.deepEqual(j.map(l => [l.nature, l.motif]), [['transfert', ''], ['revenu', 'credit']]);
  const p = banque('Data;Descrizione;Importo\n10/03/2026;Ordine permanente di bonifico;-800,00\n').lignes; N.versements(p, [op({ compte: 'joint', nature: 'transfert', montant: 80000 })]); a.equal(p[0].nature, 'contribution');
  a.equal(N.rapprocher([op({ montant: -250, compte: 'partenaire' })], banque(CSV).lignes, 'banque')[0].etat, 'nouveau');
});
test('une recharge de même montant n\'est pas un versement au compte joint', () => {
  const o = (id, x) => ({ ...op({ moyen: 'virement', nature: 'transfert', type: '', ...x }) }), l = [];
  for (const m of ['01', '02', '03']) l.push(o(0, { date: `2026-${m}-10`, montant: -20000, marchand: 'Ordine permanente' }), o(0, { date: `2026-${m}-11`, montant: 20000, compte: 'joint' }));
  l.unshift(o(0, { date: '2026-01-09', montant: -20000, marchand: 'Ricarica carta' })); l.push(o(0, { date: '2026-04-10', montant: -20000, marchand: 'Ordine permanente' }));
  N.controler(l); a.deepEqual(l.filter(x => x.compte === 'perso').map(x => x.nature), ['transfert', 'contribution', 'contribution', 'contribution', 'contribution']);
});
test('mêmes mois entre plusieurs années', () => {
  const l = ['2025-01-05', '2025-02-05', '2025-03-20', '2026-01-05', '2026-03-05', '2027-03-02', '2027-01-09'].map(date => op({ date }));
  a.deepEqual(N.memesMois(l, [2025, 2026, 2027], '2027-03-10'), { '01': '31', '03': '10' }); a.deepEqual(l.filter(o => N.dansMois(o, N.memesMois(l, [2025, 2026, 2027], '2027-03-10'))).map(o => o.date.slice(0, 7)), ['2025-01', '2026-01', '2026-03', '2027-03', '2027-01']);
});
test('couple : seulement les achats à deux, en entier', () => {
  const l = [op({ montant: -5000, pour: ['conjoint', 'moi'] }), op({ montant: -900, pour: ['moi'] }), op({ montant: -800, pour: ['moi', 'conjoint', 'enfant1'] })], n = pers => N.bilan(l, { vue: 'personne', pers, J: new Map() }).net;
  a.equal(n('couple'), 5000); a.equal(n('conjoint'), 2500 + 267); a.equal(N.familiale(l[0]), true);
});
const pr = o => ({ id: 'p1', nom: 'Claude', montant: 2200, nature: 'depense', cat: 'A', pour: [], compte: 'perso', freq: 'mensuel', debut: '2026-01-15', ...o });
test('échéances : sans fin, période, fin de mois, unique, arrêt', () => {
  a.equal(N.echeances(pr(), '2027-01-01', '2027-12-31').length, 12); a.deepEqual(N.echeances(pr({ debut: '2027-09-16', fin: '2027-12-31' }), '2027-01-01', '2028-12-31'), ['2027-09-16', '2027-10-16', '2027-11-16', '2027-12-16']);
  a.deepEqual(N.echeances(pr({ debut: '2027-01-31' }), '2027-01-01', '2027-03-31'), ['2027-01-31', '2027-02-28', '2027-03-31']); a.equal(N.echeances(pr({ freq: 'unique' }), '2026-01-01', '2028-01-01').length, 1); a.equal(N.echeances(pr({ freq: 'annuel' }), '2026-01-01', '2028-02-01').length, 3); a.equal(N.echeances(pr({ arret: '2026-03-01' }), '2026-01-01', '2028-01-01').length, 2);
});
test('une échéance payée n\'est plus à venir, un seul paiement par échéance', () => {
  const l = [op({ marchand: 'CLAUDE AI SUBSCRIPTION', montant: -2200, date: '2026-03-16' }), op({ marchand: 'Boulangerie', montant: -2200, date: '2026-04-15', cat: 'B' }), op({ marchand: 'PayPal', montant: -2200, date: '2026-05-14' })], s = N.suivre([pr()], l, '2026-03-01', '2026-06-30');
  a.deepEqual(s.map(e => !!e.op), [true, false, true, false]);
  a.equal(N.suivre([pr(), pr({ id: 'p2' })], l.slice(0, 1), '2026-03-01', '2026-03-31').filter(e => e.op).length, 1);
});
test('alertes : prix changé, paiement après arrêt ; propositions mensuelles et annuelles', () => {
  const l = [op({ marchand: 'Claude', montant: -2500, date: '2026-03-15' })]; a.equal(N.alertes([pr()], l, '2026-03-20')[0].type, 'prix'); a.equal(N.alertes([pr({ prixVu: '2026-03-15' })], l, '2026-03-20').length, 0); a.equal(N.alertes([pr({ arret: '2026-03-01' })], l, '2026-03-20')[0].type, 'arrete');
  const o = ['01', '02', '03', '04'].map(m => op({ marchand: 'Palestra', montant: -3000, date: `2026-${m}-02` })).concat(op({ marchand: 'Assicurazione', montant: -20000, date: '2025-04-01' }), op({ marchand: 'Assicurazione', montant: -21000, date: '2026-04-03' }));
  a.deepEqual(N.proposer([], o).map(r => [r.nom, r.freq]), [['Palestra', 'mensuel'], ['Assicurazione', 'annuel']]); a.equal(N.proposer([pr({ nom: 'palestra' })], o).length, 1);
});
test('paiement programmé confirmé puis débité d\'un autre montant : signalé', () => {
  const p = N.rapprocher([op({ marchand: 'Bar Rossi', montant: -300, prevu: 'p1', date: '2026-03-10' })], banque(CSV).lignes, 'banque'); a.ok(p[0].voisin); a.ok(!p[2].voisin);
});
test('fiche catégorie : payeurs et destinataires se croisent, totaux cohérents', () => {
  const l = [op({ montant: -9000, cat: 'A', pour: ['moi', 'conjoint', 'enfant2'] }), op({ montant: -2000, cat: 'A', pour: ['enfant2'], compte: 'partenaire' }), op({ montant: 500, nature: 'remboursement', cat: 'A', pour: ['enfant2'] }), op({ montant: -700, cat: 'A', pour: [] }), op({ montant: -4000, cat: 'B', pour: ['enfant2'] }), op({ montant: -8000, nature: 'contribution', cat: '' })];
  const som = f => N.croiser(l, f).reduce((s, o) => s + N.effet(o, N.vueCroisee(f)), 0), S = m => [...m.values()].reduce((a, b) => a + b, 0), f = { cat: 'A' };
  a.equal(som(f), 11200); a.equal(som({ ...f, qui: 'enfant2' }), 1500); a.equal(som({ ...f, qui: 'enfant2', rep: true }), 4500); a.equal(som({ ...f, qui: 'enfant2', rep: true, compte: 'perso' }), 2500); a.equal(som({ ...f, qui: 'Non précisé', rep: true }), 700);
  for (const axe of ['compte', 'pour', 'ensemble', 'marchand']) a.equal(S(N.ventiler(N.croiser(l, f), axe, N.vueCroisee(f))), 11200);
  a.equal(N.croiser(l, { ...f, compte: 'perso' }, 'compte').length, 4);
});
test('libellés bancaires : nom lisible, date réelle, réimport nul', () => {
  const P = 'PAGAMENTO POS · EFFETTUATO IL 26/09/2026 ALLE ORE 17:54 MEDIANTE LA CARTA 1111 XXXX XXXX XX22 PRESSO ESSELUNGA ON LINE';
  for (const [l, n] of [[P, 'ESSELUNGA ON LINE'], ['PAGAMENTO TRAMITE POS · BAR LUNA VIA ROMA 18 30/09-14:20 - Carta n.1111 XXXX', 'BAR LUNA VIA ROMA 18'], ['BONIFICO DA VOI DISPOSTO · 123 02X9 Bonifico da Voi disposto a favore di: Rossi Mario Causale affitto', 'Rossi Mario'], ['Bonifico a Vostro favore disposto da: MITT.: DITTA BIANCHI COD. DISP.: 12', 'DITTA BIANCHI'], ['Pagamento ADUE COD. DISP.: 123 NOME: PayPal Europe S.a.r.l. MANDATO: 4', 'PayPal Europe S.a.r.l.'], ['SDD CORE: 9T9999M99 ENERGIA S P A', 'ENERGIA S P A'], ['pagamento con carta - carta*999 visa digit-12:30-esselunga centro', 'esselunga centro'], ['PAGAMENTO POS CARTA VISA*9999-10:15-LEROY MERLIN', 'LEROY MERLIN'], ['BAR LUNA VIA ROMA 18 30/09-14:20 - Carta n.1111 · PAGAMENTO TRAMITE POS', 'BAR LUNA VIA ROMA 18'], ['EFFETTUATO IL 26/09/2026 PRESSO ESSELUNGA · PAGAMENTO POS', 'ESSELUNGA'], ['Bar Rossi', 'Bar Rossi'], ['Ricarica Carta Prepagata', 'Ricarica Carta Prepagata']]) a.equal(N.nomLisible(l), n);
  a.equal(N.dateAchat(P, '2026-10-01'), '2026-09-26'); a.equal(N.dateAchat('X 30/12-14:20', '2027-01-02'), '2026-12-30'); a.equal(N.dateAchat('X 10/03-14:20', '2026-10-01'), '2026-10-01');
  const L = [['Data', 'Causale', 'Descrizione', 'Importo'], ['01/10/2026', ...P.split(' · '), -50]], lire = () => N.lignesBanque(L, N.reperer(L), 'perso', {}, false).lignes, l = lire();
  a.equal(l[0].date, '2026-09-26'); const o = N.appliquer(N.rapprocher([], l, 'banque'), 'x', 'banque', T); a.equal(o[0].compta, undefined); a.equal(N.rapprocher(o, lire(), 'banque')[0].etat, 'connu');
  a.equal(N.rapprocher([op({ montant: -5000, date: '2026-09-25', marchand: 'Esselunga' })], l, 'banque')[0].etat, 'rapproche');
});
test('habitudes : un commerçant toujours classé pareil est reconnu, pas les cas douteux', () => {
  const x = (marchand, cat, o) => op({ marchand, cat, pour: ['moi'], aVerifier: false, ...o }), r = N.habitudes([x('Bar Luna', 'R'), x('BAR LUNA', 'R'), x('Negozio', 'A'), x('Negozio', 'B'), x('Unico', 'A'), x('Dubbio', 'C', { aVerifier: true }), x('Dubbio', 'C', { aVerifier: true })]);
  a.deepEqual(r, { 'bar luna': { cat: 'R', sous: '', pour: ['moi'] } });
});
test('couverture : mois manquants et douteux par compte', () => {
  const e = (r, date, f) => ({ ...op({ date }), releve: r, empreintes: [{ cle: f || `${r}|${date}|1|x|1`, date }] }), c = N.couverture([e('perso', '2026-01-30', 'hist|1'), e('perso', '2026-02-10'), e('perso', '2026-04-30'), e('paypal', '2026-02-03'), op({ date: '2026-03-04' })], '2026-05-09'), k = i => c.comptes.find(x => x.id === i);
  a.deepEqual(c.mois, ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05']); a.deepEqual(k('perso').manquants, ['2026-03', '2026-05']); a.deepEqual(k('perso').douteux, ['2026-02']); a.deepEqual(N.suites(k('paypal').manquants), [['2026-03', '2026-05']]); a.equal(k('joint').premier, null);
});
test('colonne des descriptions trouvée même avec un titre inconnu', () => {
  const x = (h, r) => N.reperer([h, r, r]).libelles, r = ['01/10/2026', '02/10/2026', 'pagamento con carta - esselunga', '-12,00', 'EUR', 'ok'];
  a.deepEqual(x(['Data contabile', 'Data valuta', 'Causale / Descrizione', 'Importo', 'Divisa', 'Stato'], r), [2]);
  a.deepEqual(x(['Data contabile', 'Data valuta', 'Note bancarie', 'Importo', 'Divisa', 'Stato'], r), [2]);
  a.deepEqual(x(['Data contabile', 'Data valuta', '', 'Importo', 'Divisa', 'Stato'], r), [2]);
  a.equal(N.nomLisible('BON.DA ROSSI MARIO PAGAMENTO SPESE NR. BONIFICO SEPA: 12'), 'ROSSI MARIO PAGAMENTO SPESE'); a.equal(N.nomLisible('addebito diretto sdd - sdd core: ab9c energia italia srl'), 'energia italia srl');
});
test('paiement en attente : relié à son écriture définitive, jamais compté deux fois', () => {
  const lire = (...r) => N.lignesBanque([['Data', 'Data valuta', 'Causale', 'Importo'], ...r], { ligne: 0, date: 0, montant: 3, libelles: [2] }, 'joint', {}, false).lignes;
  const att = ['21/12/2026', '', 'pagamento con carta - carta **999-esselunga online it -da contab', '-171,20'], def = ['23/12/2026', '', 'pagamento con carta - carta*999 visa digit-18:44-esselunga online it', '-171,20'];
  const o = N.appliquer(N.rapprocher([], lire(att), 'banque'), 'a', 'banque', T); a.equal(o[0].marchand, 'esselunga online it'); a.equal(N.rapprocher(o, lire(att), 'banque')[0].etat, 'connu');
  const p = N.rapprocher(o, lire(def), 'banque'); a.equal(p[0].etat, 'rapproche'); const o2 = N.appliquer(p, 'b', 'banque', T); a.equal(o2[0].id, o[0].id); a.equal(N.rapprocher(o2, lire(def), 'banque')[0].etat, 'connu');
  a.equal(N.rapprocher(o2, lire(['24/12/2026', '', def[2], '-171,20']), 'banque')[0].etat, 'nouveau');
  a.equal(N.nomLisible('pagamento internet - carta*999 visa -19:11-www.prova.it - abbonamen milano'), 'www.prova.it - abbonamen milano');
});
test('PayPal : nom du commerçant seul, réuni avec la ligne de la carte', () => {
  const L = [['Data', 'Nome', 'Tipo', 'Valuta', 'Lordo'], ['04/01/2026', 'Prova Ireland Limited', 'Pagamento preautorizzato utenza', 'EUR', '-23,00'], ['05/01/2026', '', 'Bonifico bancario sul conto PayPal', 'EUR', '23,00']], l = N.lignesBanque(L, N.reperer(L), 'paypal', {}, false).lignes;
  a.deepEqual(l.map(x => [x.marchand, x.nature]), [['Prova Ireland Limited', 'depense'], ['Bonifico bancario sul conto PayPal', 'transfert']]);
  const carte = { ...op({ marchand: 'PAYPAL *PROVA', montant: -2300, date: '2026-01-05' }), releve: 'prepayee', moyen: 'prepayee', empreintes: [{ cle: 'prepayee|2026-01-05|-2300|paypal *prova|1', date: '2026-01-05', montant: -2300, format: 'banque' }] }, p = N.rapprocher([carte], l, 'banque');
  a.equal(p[0].etat, 'rapproche'); a.equal(N.appliquer(p, 'x', 'banque', T)[0].marchand, 'Prova Ireland Limited');
});
test('PayPal complète les débits sans rien ajouter, et s\'annule proprement', () => {
  const debit = (id, date, montant, marchand = 'Pagamento ADUE PayPal Europe', o) => ({ ...op({ marchand, montant, date }), id, cat: '', pour: [], aVerifier: true, releve: 'perso', moyen: 'virement', lot: 'b', bruts: [], empreintes: [{ cle: `perso|${date}|${montant}|x|${id}`, date, montant, lot: 'b', format: 'banque' }], ...o });
  const ops = [debit('a', '2026-01-12', -2099), debit('b', '2026-01-09', -5500), debit('c', '2026-01-12', -700, 'Bar Rossi'), debit('d', '2026-01-10', -1500, 'PAYPAL *PROVA', { cat: 'Z', aVerifier: false, motif: '' })];
  const L = [['Data', 'Nome', 'Tipo', 'Valuta', 'Lordo'], ['04/01/2026', 'Musica AB', 'Pagamento', 'EUR', '-20,99'], ['04/01/2026', '', 'Bonifico bancario sul conto PayPal', 'EUR', '20,99'], ['08/01/2026', 'Salute spa', 'Pagamento', 'EUR', '-55,00'], ['10/01/2026', 'Altro negozio', 'Pagamento', 'EUR', '-7,00'], ['09/01/2026', 'Prova srl', 'Pagamento', 'EUR', '-15,00']];
  const lire = () => N.lignesBanque(L, N.reperer(L), 'paypal', { 'musica ab': { cat: 'A', sous: '', pour: ['moi'] } }, false).lignes, p = N.completer(ops, lire());
  a.deepEqual(p.map(x => x.etat), ['rapproche', 'interne', 'rapproche', 'sans', 'rapproche']);
  const y = N.appliquer(p, 'pp', 'banque', T), M = new Map(y.map(o => [o.id, o])), apres = ops.map(o => M.get(o.id) || o); a.equal(y.length, 3);
  a.deepEqual([M.get('a').marchand, M.get('a').cat, M.get('a').pour, M.get('a').aVerifier], ['Musica AB', 'A', ['moi'], false]); a.equal(M.get('d').cat, 'Z');
  const s = l => l.reduce((t, o) => t + o.montant, 0); a.equal(s(apres), s(ops));
  a.deepEqual(N.completer(apres, lire()).map(x => x.etat), ['connu', 'interne', 'connu', 'sans', 'connu']);
  M.get('b').cat = 'Corrigé'; const r = N.annulerLot(apres, 'pp', T); a.equal(r.supprimer.length, 0); const R = new Map(r.modifier.map(o => [o.id, o]));
  a.deepEqual([R.get('a').marchand, R.get('a').cat, R.get('a').aVerifier, R.get('a').empreintes.length], ['Pagamento ADUE PayPal Europe', '', true, 1]); a.equal(R.get('b').cat, 'Corrigé');
});
test('PayPal : virements vers la banque et autorisations ignorés, pas les paiements préautorisés', () => {
  const L = [['Data', 'Nome', 'Tipo', 'Valuta', 'Lordo'], ['04/01/2026', '', "Trasferimento avviato dall'utente", 'EUR', '-122,00'], ['04/01/2026', 'Prova spa', 'Autorizzazione generale', 'EUR', '-9,00'], ['04/01/2026', 'Prova spa', 'Pagamento preautorizzato utenza', 'EUR', '-9,00']];
  a.deepEqual(N.completer([], N.lignesBanque(L, N.reperer(L), 'paypal', {}, false).lignes).map(x => x.etat), ['interne', 'interne', 'sans']);
});
test('recherche : un nombre cherche un montant, un texte cherche partout', () => {
  const l = [op({ montant: -13200, marchand: 'Salute' }), op({ montant: -15000, marchand: 'RIF 41321726' }), op({ montant: -13250, marchand: 'Altro' })], r = q => N.chercher(l, q).map(o => o.montant);
  a.deepEqual(r('132'), [-13200, -13250]); a.deepEqual(r('132,00'), [-13200]); a.deepEqual(r('132.50'), [-13250]); a.deepEqual(r('-132,5 €'), [-13250]); a.deepEqual(r('41321726'), [-15000]); a.deepEqual(r('salu'), [-13200]); a.equal(r('').length, 3);
  a.equal(N.nomLisible('PAGAMENTO TRAMITE POS · LA CICLO PROVA VIA PE16/10-13:20 - Carta n.1'), 'LA CICLO PROVA VIA PE'); a.equal(N.dateAchat('X VIA PE16/10-13:20', '2026-10-19'), '2026-10-16'); a.equal(N.nomLisible('VS.DISP. RIF. MBAT123/456 FAVORE ROSSI MARIO'), 'ROSSI MARIO');
});
test('mauvaise carte : lignes déjà présentes ailleurs signalées, annulation complète même après PayPal', () => {
  const lire = (rel, l) => N.lignesBanque([['Data', 'Descrizione', 'Importo'], ...l], { ligne: 0, date: 0, montant: 2, libelles: [1] }, rel, {}, false).lignes, imp = (ops, rel, l, lot) => N.appliquer(N.rapprocher(ops, lire(rel, l), 'banque'), lot, 'banque', T);
  const A = [['01/10/2026', 'Bar Luna Via Roma', -12], ['02/10/2026', 'PAYPAL *PROVA', -9]], B = [['03/10/2026', 'BAR LUNA', -12], ['04/10/2026', 'PAYPAL *PROVA', -9], ['04/10/2026', 'Unico', -5]];
  const perso = imp([], 'perso', A, 'a'), plan = N.rapprocher(perso, lire('prepayee', B), 'banque'); a.ok(plan.every(p => p.etat === 'nouveau')); a.equal(N.ailleurs(plan, perso).length, 2);
  let tous = [...perso, ...N.appliquer(plan, 'b', 'banque', T)]; const y = N.appliquer(N.completer(tous, lire('paypal', [['04/10/2026', 'Prova srl', -9]])), 'pp', 'banque', T); a.equal(y.length, 1); a.equal(y[0].lot, 'b'); tous = tous.map(o => y.find(x => x.id === o.id) || o);
  const r = N.annulerLot(tous, 'b', T); a.equal(r.supprimer.length, 3); a.equal(r.modifier.length, 0);
});
test('une opération déjà nommée par PayPal reste reconnue dans le relevé de la carte', () => {
  const h = { ...op({ marchand: 'PAYPAL *PROVA', montant: -2300, date: '2026-01-05' }), releve: 'prepayee', moyen: 'prepayee', empreintes: [{ cle: 'hist|1', date: '2026-01-05', montant: -2300, format: 'hist' }] }, lire = (rel, m) => N.lignesBanque([['Data', 'Descrizione', 'Importo'], ['05/01/2026', m, -23]], { ligne: 0, date: 0, montant: 2, libelles: [1] }, rel, {}, false).lignes;
  const [x] = N.appliquer(N.completer([h], lire('paypal', 'Prova Ireland')), 'pp', 'banque', T), p = N.rapprocher([x], lire('prepayee', 'PAYPAL *PROVA'), 'banque'); a.equal(p[0].etat, 'rapproche');
  const [z] = N.appliquer(p, 'c', 'banque', T); a.equal(z.marchand, 'Prova Ireland'); a.equal(N.rapprocher([z], lire('prepayee', 'PAYPAL *PROVA'), 'banque')[0].etat, 'connu');
});
test('contrôle des doublons : classeur non confirmé par la banque, puis réunion', () => {
  const e = (cle, date, lot) => ({ cle, date, montant: -4000, format: cle.split('|')[0] === 'hist' ? 'hist' : 'banque', lot }), H = (id, date, m, ...x) => ({ ...op({ marchand: 'Negozio', montant: m, date }), id, compte: 'perso', moyen: 'cb', releve: 'perso', empreintes: x });
  const l = [H('h1', '2026-02-01', -4000, e('hist|1', '2026-02-01', 'h')), H('b1', '2026-02-20', -4000, e('perso|1', '2026-02-20', 'b')), H('h2', '2026-03-01', -777, e('hist|2', '2026-03-01', 'h')), H('ok', '2026-01-01', -500, e('hist|3', '2026-01-01', 'h'), e('perso|3', '2026-01-01', 'b')), H('b2', '2026-06-01', -900, e('perso|4', '2026-06-01', 'b')), H('h3', '2025-05-01', -900, e('hist|5', '2025-05-01', 'h'))];
  const r = N.nonConfirmees(l); a.deepEqual(r.map(x => [x.o.id, x.b?.id || null]), [['h1', 'b1'], ['h2', null]]);
  const u = N.reunir(l[0], l[1], T), n = [u, ...l.slice(2)]; a.deepEqual(N.nonConfirmees(n).map(x => x.o.id), ['h2']);
  const z = N.annulerLot(n, 'b', T); a.ok(z.modifier.some(o => o.id === 'h1' && o.empreintes.length === 1)); a.ok(!z.supprimer.includes('h1'));
});
test('texte de la banque : causale lisible, relevé avant classeur, PayPal ignoré', () => {
  const H = { 'ID historique': 'x', 'Libellé': 'Bonifico', 'Détail original': '06.01.25 05.01.25  1.092,93  Bonifico a favore di: PROVA NOTPROVIDED 123456789012 lezioni' };
  a.equal(N.texteBanque({ bruts: [{ donnees: H }] }), 'Bonifico a favore di: PROVA lezioni');
  const o = { ...op({ marchand: 'Prova' }), empreintes: [{ cle: 'perso|1', lot: 'b' }, { cle: 'paypal|1', lot: 'p' }], bruts: [{ lot: 'h', donnees: H }, { lot: 'b', donnees: { Data: 46378, Descrizione: 'Bonifico', Importo: -80, 'Descrizione estesa': 'Bonifico a: PROVA causale seduta psi', Valuta: 'Euro' } }, { lot: 'p', donnees: { Nome: 'Altro nome' } }] };
  a.equal(N.texteBanque(o), 'Bonifico a: PROVA causale seduta psi'); a.equal(N.chercher([o], 'seduta').length, 1); a.equal(N.texteBanque(op({})), '');
});
test('texte de la banque : codes techniques retirés, causale gardée', () => {
  a.equal(N.texteBanque({ bruts: [{ donnees: { D: 'COD. DISP.: 0123456789012345 CASH 02INTER20251203ABCD1234567890 per la cena Bonifico disposto da: MITT.: PROVA BENEF.: Io BIC. ORD.: ABCDITMM' } }] }), 'per la cena Bonifico disposto da: MITT.: PROVA BENEF.: Io');
});
test('carburant à tort : étiquette retirée, catégorie proposée, choix déjà faits gardés', () => {
  const T1 = 'Transport / voyages', m = (marchand, x = {}) => ({ ...op({ marchand }), id: marchand, type: 'Carburant', cat: T1, sous: '', pour: [], aVerifier: true, motif: 'carburant', ...x });
  const y = N.corrigerCarburant([m('PIZZERIA PROVA'), m('NEGOZIO PROVA'), m('ESSO123ROC'), m('LIBRERIA FATTA', { cat: 'Cadeaux', aVerifier: false, motif: '' }), m('REGOLA PROVA'), m('ENI STAZIONE', { motif: '', aVerifier: false })], { [N.cleMarchand('REGOLA PROVA')]: { cat: 'Sport', sous: '', pour: ['moi'] } }, T);
  a.deepEqual(y.map(o => [o.id, o.type, o.cat, o.aVerifier]), [['PIZZERIA PROVA', '', 'Restaurants et cafés', true], ['NEGOZIO PROVA', '', '', true], ['ESSO123ROC', 'Carburant', T1, false], ['LIBRERIA FATTA', '', 'Cadeaux', false], ['REGOLA PROVA', '', 'Sport', false]]);
  a.deepEqual(y[4].pour, ['moi']); a.ok(y.every(o => o.motif === ''));
});
test('même commerçant écrit autrement, et opérations en attente reconnues', () => {
  const k = N.cleMarchand('SALONE PROVA MILANO'); for (const x of ['Salone Prova Milano Via Roma 12', 'SumUp *Salone Prova Milano', 'SALONE PROVA SEGUE A PAGINA SUCCESSIVA ESTRATTO DEL CONTO', 'Salone Prova (PayPal)', k]) a.equal(N.cleMarchand(x), k, x);
  a.equal(N.cleMarchand('LA VIA DEL TE'), 'la via del te'); a.notEqual(N.cleMarchand('Salone Altro'), k); a.deepEqual(N.reglesAJour({ 'salone prova via roma': { cat: 'X' } }), { [k]: { cat: 'X' } });
  const p = (marchand, x = {}) => ({ ...op({ marchand }), id: marchand, pour: [], cat: '', aVerifier: true, motif: '', ...x });
  const r = N.propositions([p('Salone Prova Via Pe'), p('PIZZERIA NUOVA'), p('BOH'), p('Salone Prova', { motif: 'double' }), p('SALONE PROVA', { aVerifier: false })], { [k]: { cat: 'Beauté / soins', sous: '', pour: ['moi'] } });
  a.deepEqual(r.map(g => [g.sur, g.cat, g.l.map(o => o.id)]), [[true, 'Beauté / soins', ['Salone Prova Via Pe']], [false, 'Restaurants et cafés', ['PIZZERIA NUOVA']]]);
});
test('remboursement relié : candidats classés, catégorie reprise, dépense nette juste', () => {
  const d = (id, date, montant, marchand, x = {}) => ({ ...op({ date, montant, marchand }), id, pour: [], cat: '', nature: 'depense', ...x });
  const l = [d('a', '2026-03-01', -10000, 'Dott Prova', { cat: 'Santé', pour: ['enfant1'], voyage: 'V' }), d('b', '2026-03-02', -5000, 'Negozio'), d('c', '2026-03-03', -900, 'Bar'), d('r', '2026-03-10', 5000, 'Conjoint', { nature: 'revenu' }), d('s', '2026-03-12', 290000, 'Salaire', { nature: 'revenu' }), d('p', '2026-03-01', -5000, 'X', { compte: 'partenaire' })];
  a.deepEqual(N.candidats(l, l[3], 'dep').map(c => [c.o.id, c.indice]), [['b', 'même montant'], ['a', 'le double du remboursement']]);
  a.deepEqual(N.candidats(l, l[0], 'remb').map(c => c.o.id), ['r']);
  const r = N.lier(l[3], [l[0]], T); a.deepEqual([r.nature, r.montant, r.cat, r.pour, r.voyage, r.lies], ['remboursement', 5000, 'Santé', ['enfant1'], 'V', ['a']]);
  a.deepEqual(N.liens([r]).get('a').map(x => x.id), ['r']); a.equal(N.ventiler([l[0], r], 'cat', { vue: 'tout', J: new Map() }).get('Santé'), 5000);
});
test('compléter un commerçant : début de mot, plus fréquents, types précédents', () => {
  const d = (date, marchand, cat, pour = []) => ({ ...op({ date, montant: -100, marchand }), nature: 'depense', cat, pour });
  const m = N.marchands([d('2026-01-01', 'FRUTTA PROVA', 'Alimentation', ['moi']), d('2026-02-01', 'FRUTTA PROVA', 'Alimentation'), d('2026-03-01', 'FRUTTA PROVA', 'Cadeaux'), d('2026-03-01', 'LA FRUTTERIA', 'Alimentation'), d('2026-03-01', 'BAR', '')]);
  a.deepEqual(N.completerNom(m, 'frù').map(x => [x.nom, x.n, x.cats, x.pour]), [['FRUTTA PROVA', 3, ['Alimentation', 'Cadeaux'], ['moi']], ['LA FRUTTERIA', 1, ['Alimentation'], []]]);
  a.equal(N.completerNom(m, 'rutta').length, 0);
  a.deepEqual(N.marchands([d('2026-01-01', 'MERCATO SETTIMO MILA', 'Alimentation'), d('2026-01-02', 'MERCATO SETTIMO MILAN ITA', 'Alimentation')]).map(x => [x.nom, x.n]), [['Mercato Settimo', 2]]); a.equal(N.completerNom(m, '')[0].nom, 'FRUTTA PROVA');
});
test('nom à chercher sur internet : sans code ni numéro', () => {
  a.deepEqual(['SumUp *Bar Prova Milano ITA', 'CRF EXP MIL5048', 'PROVA MILANO MILANO IT 0012345'].map(N.aChercher), ['Bar Prova Milano', 'Carrefour Express', 'PROVA MILANO']);
});
test('commerçants rapprochés', () => {
  const o = [op({ marchand: 'Vinted' }), op({ marchand: 'PayPal *Vinted', montant: -500 }), op({ marchand: 'Vinted UAB Vilnius', montant: 200, nature: 'remboursement' }), op({ marchand: 'Farmacia Sole' }), op({ marchand: 'Farmacia Luna' })], v = N.clesVues(o);
  N.definirGroupes([]); a.deepEqual(N.rapprochementsPossibles(v).map(x => [x.mot, x.noms]), [['vinted', 3]]);
  const avant = N.ventiler(o, 'marchand', V), tot = m => [...m.values()].reduce((s, x) => s + x, 0);
  let g = N.rapprocherNoms([], { nom: 'Vinted', cles: ['vinted', 'paypal vinted'], mot: 'vinted', sauf: ['vinted uab vilnius'] }); N.definirGroupes(g);
  let m = N.ventiler(o, 'marchand', V); a.equal(m.get('Vinted'), 1500); a.equal(m.get('vinted uab vilnius'), -200); a.equal(tot(m), tot(avant));
  a.equal(N.nomCommercant('Vinted Go'), 'Vinted'); a.equal(N.nomCommercant('Farmacia Sole'), 'farmacia sole');
  g = N.rapprocherNoms(g, { nom: 'vinted', cles: ['vinted uab vilnius'] }); a.equal(g.length, 1); a.equal(g[0].cles.length, 3); a.deepEqual(g[0].sauf, []);
  g = N.rapprocherNoms(g, { nom: 'Autre', cles: ['vinted'] }); a.equal(g.filter(x => x.cles.includes('vinted')).length, 1); N.definirGroupes([]);
});
test('vue par commerçant', () => {
  const o = [op({ marchand: 'Amazon.it*AB12' }), op({ marchand: 'AMZN Mktp IT', montant: -500 }), op({ marchand: 'Amazon', montant: 300, nature: 'remboursement' }), op({ marchand: 'Bar' }), op({ marchand: 'Amazon', nature: 'contribution' })], v = { vue: 'marchand', pers: 'Amazon', J: new Map() };
  a.equal(N.bilan(o, v).net, 1200); a.equal(N.ventiler(o, 'marchand', V).get('Amazon'), 1200);
});
test('commandes Amazon', () => {
  const H = 'ASIN,Department,Order Date,Order ID,Order Status,Product Name,Ship Date,Total Amount', c = (a, d, o, n, s, m) => `${a},${d},${s}T08:00:00Z,${o},Closed,"${n}",${s}T20:00:00Z,${m}`;
  const L = N.lignesAmazon(N.lireCSV([H, c('A', 'Shoes', '1', 'Sandali demo, Donna', '2026-03-01', '29.90'), c('B', 'Kitchen', '2', 'Padella demo', '2026-03-05', '10'), c('C', 'Kitchen', '2', 'Tazza demo', '2026-03-05', '5.50'), c('D', 'Toy', '3', 'Gioco uno', '2026-04-01', '9.99'), c('E', 'Shoes', '4', 'Scarpa due', '2026-04-01', '9.99')].join('\n')));
  const am = o => op({ marchand: 'Amazon.it*AB1', aVerifier: true, ...o }), o = [am({ date: '2026-03-02', montant: -2990 }), am({ date: '2026-03-06', montant: -1550, note: 'à moi', cat: 'Cadeaux', aVerifier: false }), am({ date: '2026-04-02', montant: -999 }), am({ date: '2026-12-01', montant: -2990 }), op({ marchand: 'Bar', date: '2026-03-02', montant: -2990 })];
  const r = N.rapprocherAmazon(o, L); a.equal(r.plan.length, 3); a.equal(r.sans.length, 1); a.deepEqual(r.plan.map(p => p.incertain), [true, false, false]);
  const y = N.appliquerAmazon(r.plan, 'lot', T), s = y.find(x => x.montant === -2990), k = y.find(x => x.montant === -1550);
  a.equal(s.note, 'Sandali demo Donna'); a.equal(s.cat, 'Vêtements'); a.equal(s.aVerifier, true); a.equal(k.note, 'à moi'); a.equal(k.cat, 'Cadeaux'); a.equal(k.aVerifier, false);
  a.equal(N.rapprocherAmazon(y, L).plan.length, 0); const z = N.annulerAmazon(y, 'lot', T).find(x => x.id === s.id); a.equal(z.note, o[0].note); a.equal(z.cat, ''); a.equal(z.amazon, undefined);
  a.equal(N.typeAmazon('Matematica demo. Per le Scuole superiori', 'Edizione tascabile').cat, 'Enfants / école'); a.equal(N.typeAmazon('Un gatto in giallo', 'Edizione tascabile').cat, 'Loisirs');
});
test('avancement et liste à classer', () => {
  const o = [op({ marchand: '1bar Demo', aVerifier: true }), op({ marchand: 'Negozio = Due', aVerifier: true, montant: -5000 }), op({ marchand: 'Bar', cat: 'Loisirs', pour: ['moi'], histo: [{ t: '2026-03-10T12:00:00', champ: 'pour' }] }), op({ nature: 'revenu', montant: 100, aVerifier: true })];
  a.deepEqual(N.avancement(o, '2026-03-10'), { total: 3, type: 1, pour: 1, jour: 1 }); const l = N.aClasser(o); a.deepEqual(l.map(x => x.nom), ['Negozio = Due', '1bar Demo']);
  const r = N.lireReponses('Voici :\n- 1BAR demo = restaurants et cafes\nNegozio = Due = Loisirs\nInconnu = Loisirs\nBar = ?', l, N.CATEGORIES); a.deepEqual(r.oui.map(x => x.cat), ['Restaurants et cafés', 'Loisirs']); a.equal(r.non.length, 1);
});
test('réponses perdues', () => {
  const x = op({ marchand: 'Studio Demo', cat: 'Santé' }), y = N.modifier(x, { pour: ['moi'], cat: 'Sport', note: 'n' }, 'T1'), z = N.modifier(y, { pour: [], cat: 'Santé', note: '' }, 'T2');
  a.equal(N.reponsesPerdues([x, y]).length, 0); const r = N.reponsesPerdues([z]); a.deepEqual(r[0].champs, { pour: ['moi'], cat: 'Sport', note: 'n' }); a.equal(N.reponsesPerdues([N.modifier(z, r[0].champs, 'T3')]).length, 0);
});
test('frais de recharge : une dépense, la recharge reste un transfert', () => {
  a.equal(N.devinerNature('Costo Ricarica Carta Prepagata', -100), 'depense'); a.equal(N.devinerNature('Ricarica Carta Prepagata', -5000), 'transfert');
  const t = (id, marchand, montant, x = {}) => ({ ...op({ date: '2026-01-01', montant, marchand }), id, nature: 'transfert', cat: '', histo: [], ...x });
  const y = N.corrigerFrais([t('a', 'Costo ricarica carta prepagata', -100), t('b', 'Ricarica Carta Prepagata', -5000), t('c', 'Costo ricarica carta prepagata', -100, { histo: [{ champ: 'nature' }] })], T);
  a.deepEqual(y.map(o => [o.id, o.nature, o.cat, o.montant]), [['a', 'depense', 'Frais bancaires', -100]]); a.equal(N.corrigerFrais(y, T).length, 0);
});

test('bénéficiaires : attribuer, revenir en arrière, reconnaître un nom', () => {
  const o = { ...op({ date: '2026-01-01', montant: -5000, marchand: 'Bonifico a favore di Anna Prova' }), id: 'v', moyen: 'virement', nature: 'transfert', cat: '', sous: '', pour: [], bruts: [], empreintes: [], histo: [], aVerifier: false, motif: '' };
  const b = { id: 'b', nom: 'Compte de Marco', pour: ['enfant1'], cat: 'Argent de poche', nature: 'depense', mots: '' }, y = N.attribuer(o, b, T);
  a.deepEqual([y.marchand, y.nature, y.cat, y.pour, y.benef, y.montant], ['Compte de Marco', 'depense', 'Argent de poche', ['enfant1'], 'b', -5000]);
  const z = N.detacher(N.attribuer(y, { ...b, id: 'c', nom: 'Autre' }, T), T); a.deepEqual([z.marchand, z.nature, z.cat, z.pour, z.benef], [o.marchand, 'transfert', '', [], undefined]);
  a.equal(N.attribuer({ ...o, nature: 'depense', cat: 'Cadeaux' }, b, T).cat, 'Cadeaux'); a.equal(N.reconnaitre(o, [b]), null); a.equal(N.reconnaitre(o, [{ ...b, mots: 'Prova Anna' }]).id, 'b');
  a.equal(N.reconnaitre({ ...o, nature: 'contribution' }, [{ ...b, mots: 'Prova Anna' }]), null); a.equal(N.reconnaitre(o, [{ ...b, mots: 'anna' }, { ...b, id: 'd', mots: 'anna prova' }]).id, 'd'); a.equal(N.reconnaitre(o, [{ ...b, mots: 'anna', depuis: '2026-02-01' }]), null); a.equal(N.peutEtreJoint({ ...o, marchand: 'Anna Prova Pagamento Spese Comuni' }, 'Bruno'), true); a.equal(N.peutEtreJoint({ ...o, marchand: 'ANNA PROVA, ROSSI BRU' }, 'Bruno'), true); a.equal(N.peutEtreJoint(o, 'Bruno'), false);
});

test('bénéficiaires : un nouveau virement au même nom est demandé', () => {
  const o = (id, marchand, x = {}) => ({ ...op({ date: '2026-01-01', montant: -5000, marchand }), id, moyen: 'virement', nature: 'transfert', bruts: [], ...x }), v = o('a', 'Compte de Marco', { benef: 'b', avantBenef: { marchand: 'Anna Prova ottobre' } });
  a.equal(N.aDemander(o('c', 'Bonifico a favore di Prova Anna'), [v]), true); a.equal(N.aDemander(o('d', 'Bonifico a favore di Luca Prova'), [v]), false); a.equal(N.aDemander(o('e', 'Anna Prova', { nature: 'contribution' }), [v]), false); a.equal(N.aDemander(o('f', 'Anna Prova'), []), false);
});

test('bénéficiaires : reconnus par le nom et le motif, pas par un prénom cité ailleurs', () => {
  const o = m => ({ ...op({ date: '2026-01-01', montant: -5000, marchand: m }), id: 'x', moyen: 'virement', nature: 'depense', bruts: [] }), B = [{ id: 'm', mots: 'anna prova marco' }, { id: 'l', mots: 'Luca Prova' }], r = m => N.reconnaitre(o(m), B)?.id;
  a.equal(r('Bonifico Da Voi Disposto A Favore Di PROVA ANNA Marco paghetta'), 'm'); a.equal(r('Bonifico a favore di Anna Prova'), undefined);
  a.equal(r('Bonifico a favore di Luca Prova'), 'l'); a.equal(r('Bonifico a favore di Fondazione Scuola retta Luca Prova'), undefined);
});

test('bénéficiaires : recharge d\'une Postepay et plusieurs noms', () => {
  const o = (m, x = {}) => ({ ...op({ date: '2026-01-01', montant: -5200, marchand: m }), id: 'x', nature: 'transfert', bruts: [], ...x }), B = [{ id: 'm', nom: 'Marco', mots: 'anna prova, ricarica postepay', nature: 'depense', cat: 'Argent de poche' }];
  a.equal(N.reconnaitre(o('RICARICA POSTEPAY DA APP'), B)?.id, 'm'); a.equal(N.reconnaitre(o('Bonifico a favore di Prova Anna'), B)?.id, 'm'); a.equal(N.reconnaitre(o('Ricarica Carta Prepagata'), B), null); a.equal(N.estVirement(o('Ricarica Carta Prepagata')), false);
  a.equal(N.estVirement(N.attribuer(o('RICARICA POSTEPAY'), B[0], T)), true);
});

test('bénéficiaires : deux comptes au même nom, départagés par le motif', () => {
  const o = (m, x = {}) => ({ ...op({ date: '2026-01-01', montant: -5000, marchand: m }), id: 'x', moyen: 'virement', nature: 'depense', bruts: [], ...x }), B = [{ id: 'm', mots: 'anna prova marco, ricarica postepay' }, { id: 'r', mots: 'anna prova revolut, revolut' }], r = (m, x) => N.reconnaitre(o(m, x), B)?.id;
  a.equal(r('Bonifico a favore di Anna Prova Marco'), 'm'); a.equal(r('Bonifico a favore di PROVA ANNA ricarica Revolut'), 'r'); a.equal(r('Bonifico a favore di Anna Prova'), undefined);
  a.equal(r('Revolut**1234* Dublin', { moyen: 'cb' }), 'r'); a.equal(r('Bonifico a favore di Luca Prova Revolut'), undefined);
  a.equal(N.aDemander(o('Bonifico a favore di Anna Prova'), [{ ...o('Marco'), benef: 'm', avantBenef: { marchand: 'Anna Prova' } }]), true);
});

test('bénéficiaires : les prélèvements ne sont pas des virements, et mon nom est reconnu', () => {
  const o = (m, x = {}) => ({ ...op({ date: '2026-01-01', montant: -5000, marchand: m }), id: 'x', moyen: 'virement', nature: 'depense', bruts: [], ...x }), v = m => N.estVirement(o(m));
  for (const m of ['PAGAMENTO ADUE · NOME: TELEFONO SPA MANDATO: 1', 'addebito diretto sdd - sdd core: 3t2 energia s.p.a.', 'Pagamento F24', 'Bollettino postale']) a.equal(v(m), false, m);
  for (const m of ['Bonifico Da Voi Disposto A Favore Di Anna Prova', 'Anna Prova', 'CONTRATTO RATA NR 12 Bonifico a favore di Anna Prova']) a.equal(v(m), true, m);
  const moi = N.motsMoi([o('ANNA PROVA, ROSSI BRU', { nature: 'contribution' }), o('PROVA ANNA', { nature: 'contribution' })]); a.deepEqual(moi.sort(), ['anna', 'prova']);
  a.equal(N.aMonNom(o('Prova Anna paghetta'), moi), true); a.equal(N.aMonNom(o('Scuola Prova'), moi), false); a.equal(N.aMonNom(o('RICARICA POSTEPAY'), moi), true);
});

test('voyages : achats du séjour, sans les prélèvements ni les habitudes', () => {
  const o = (id, date, marchand, x = {}) => ({ ...op({ date, montant: -500, marchand }), id, moyen: 'cb', nature: 'depense', cat: '', voyage: '', bruts: [], empreintes: [], ...x });
  const l = [o('a', '2026-04-10', 'Bar du Port'), o('b', '2026-04-14', 'Musée', { bruts: [{ donnees: { Descrizione: 'POS effettuato il 11/04/2026 alle ore 10:00 presso Musée' } }] }), o('c', '2026-04-11', 'Amazon'), o('d', '2026-04-11', 'Loyer', { moyen: 'virement' }), o('e', '2026-04-12', 'Epicerie Bleue'), ...[1, 2, 3].map(i => o('h' + i, '2026-02-0' + i, 'Epicerie Bleue')), o('z', '2026-04-13', 'Trop tard')];
  const r = N.achatsVoyage(l, '2026-04-10', '2026-04-12'); a.deepEqual(r.oui.map(x => x.o.id), ['a', 'b']); a.deepEqual(r.peut.map(x => x.o.id).sort(), ['c', 'd', 'e']);
});

test('réponses collées : un nom avec une étoile est reconnu', () => {
  const l = [{ k: 'sumup *trop bon', nom: 'SumUp *TROP BON', l: [], t: 1 }], c = [{ id: 'Alimentation', nom: 'Alimentation' }];
  a.equal(N.lireReponses('SumUp *TROP BON = Alimentation', l, c).oui.length, 1); a.equal(N.lireReponses('**SumUp TROP BON** = Alimentation', l, c).oui.length, 1);
});

test('réservations PayPal : retirées, le vrai paiement garde les réponses', () => {
  const o = (id, date, m, txt, x = {}) => ({ ...op({ date, montant: m, marchand: 'Bottega' }), id, moyen: 'paypal', releve: 'paypal', nature: 'depense', cat: '', pour: [], aVerifier: true, motif: '', empreintes: [], bruts: [{ donnees: { 'ID historique': id, 'Détail original': 'Bottega | ' + txt } }], ...x });
  const A = 'Autorizzazione generica | In sospeso |', V = 'Pagamento preautorizzato utenza | Completata |';
  const l = [o('a', '2025-03-01', -15000, A, { cat: 'Alimentation', pour: ['moi'], aVerifier: false }), o('b', '2025-03-04', -15000, A.replace('In sospeso', 'Completata')), o('v', '2025-03-04', -12000, V, { motif: 'double' }), o('seule', '2025-06-01', -5000, A),
    o('t1', '2025-09-01', -1000, V, { supprime: true, cat: 'Loisirs' }), o('t2', '2025-09-01', -1000, V, { cat: 'Loisirs' }), o('t3', '2025-09-01', -1000, A, { cat: 'Loisirs' }), { ...o('r', '2025-03-10', 3000, 'x'), nature: 'remboursement', lies: ['a'] }];
  const m = new Map(l.map(x => [x.id, x])); for (const x of N.retirerReservations(l, '2026')) m.set(x.id, x);
  a.deepEqual([...m.values()].filter(x => !x.supprime).map(x => x.id).sort(), ['r', 'seule', 't1', 't2', 'v']);
  a.equal(m.get('v').cat, 'Alimentation'); a.deepEqual(m.get('v').pour, ['moi']); a.equal(m.get('v').aVerifier, false); a.deepEqual(m.get('r').lies, ['v']); a.equal(N.reservationsPaypal([...m.values()]).length, 0);
});

test('PayPal « Altro » sans nom : argent interne, sauf si un nom est connu', () => {
  const o = (id, m, txt, x = {}) => ({ ...op({ date: '2025-02-01', montant: m, marchand: 'Altro' }), id, releve: 'paypal', moyen: 'paypal', nature: m < 0 ? 'depense' : 'revenu', empreintes: [], bruts: [{ donnees: { 'ID historique': id, 'Libellé': txt } }], ...x });
  a.deepEqual(N.internesPaypal([o('a', -10, '| Altro | Completata |'), o('b', 10, '| Altro | Completata |'), o('c', -10, 'Bottega | Altro | Completata |'), o('d', -10, '| Altro | Completata |', { nature: 'transfert' }), o('e', -10, '| Altro | Completata |', { releve: 'perso' }), o('f', -10, '| Altro | Completata |', { marchand: 'Libreria' })]).map(x => x.id), ['a', 'b']);
});

test('entrées et sorties : revenus, dépenses nettes, versements et espèces de mon compte', () => {
  const o = (nature, montant, x = {}) => ({ ...op({ date: '2026-03-02', montant, marchand: 'Prova' }), nature, compte: 'perso', moyen: 'cb', motif: '', ...x });
  const f = N.flux([o('revenu', 200000), o('revenu', 5000, { motif: 'paypal' }), o('revenu', 9000, { compte: 'joint' }), o('depense', -50000), o('remboursement', 10000), o('depense', -3000, { moyen: 'especes' }), o('retrait', -8000), o('contribution', -80000), o('transfert', -7000), o('depense', -9900, { supprime: true })]);
  a.deepEqual([f.entrees, f.depenses, f.verse, f.especes, f.reste], [200000, 43000, 80000, 5000, 72000]);
  const g = N.flux([o('transfert', 6000, { marchand: 'Bonifico MITT.: ROSSI MARIO' }), o('transfert', 500, { marchand: 'Mariotti' }), o('revenu', 1000)], 'Mario'); a.deepEqual([g.entrees, g.recu, g.reste], [1000, 6000, 7000]);
});

test('recharge reçue sur la carte prépayée : argent déplacé, pas un revenu', () => {
  a.equal(N.devinerNature('RICARICA', 20000), 'transfert'); a.equal(N.devinerNature('Stipendio', 20000), 'revenu');
  const o = (id, x = {}) => ({ ...op({ date: '2026-11-28', montant: 20000, marchand: 'RICARICA' }), id, nature: 'revenu', compte: 'perso', moyen: 'prepayee', releve: 'prepayee', bruts: [], histo: [], ...x });
  const y = N.corrigerFrais([o('a'), o('b', { histo: [{ champ: 'nature' }] }), o('c', { marchand: 'Vinted' }), o('d', { releve: 'perso' })], 'T'); a.deepEqual(y.map(x => [x.id, x.nature]), [['a', 'transfert']]);
});

test('noms vus : un revenu a son total à part et peut être rapproché', () => {
  const v = N.clesVues([op({ marchand: 'Institut Prova Roma', montant: 9000, nature: 'revenu' }), op({ marchand: 'Institut Prova Roma', montant: 500, nature: 'remboursement' }), op({ marchand: 'Bonifico', montant: 700, nature: 'revenu', motif: 'paypal' })]);
  a.equal(v.length, 1); a.deepEqual([v[0].n, v[0].t, v[0].r], [2, -500, 9000]);
});

test('motif des virements : reçu, envoyé, absent', () => {
  const o = (m, montant, d) => ({ ...op({ date: '2026-03-02', montant, marchand: m }), moyen: 'virement', releve: 'perso', compte: 'perso', motif: '', empreintes: [], bruts: [{ donnees: { 'ID historique': 'x', 'Détail original': d } }] });
  const f = " Bonifico A Vostro Favore Disposto Da MITT. ISTITUTO PROVA BENEF. X";
  a.equal(N.motifVirement(o('ISTITUTO PROVA', 9000, 'COD.DISP. 1D9300000 R SALAIRE MAI 2026 PERS R SALAIRE MAI 2026 PERS. ADMIN DP CF 2026/1 R SALAIRE MAI 2026 PERS. ADMIN' + f)), 'Salaire mai 2026');
  a.equal(N.motifVirement(o('ISTITUTO PROVA', 9000, 'COD.DISP. SUPP Distinta260 RIMBORSO SINISTRO' + f)), 'Rimborso sinistro');
  a.equal(N.motifVirement(o('Rossi Mario', -3000, 'Bonifico Da Voi Disposto A Favore Di Rossi Mario Noleggio bici A')), 'Noleggio bici'); a.equal(N.motifVirement(o('Rossi Mario', -3000, 'Bonifico Da Voi Disposto A Favore Di Rossi Mario')), '');
  a.equal(N.virementRecu(o('ISTITUTO PROVA', 9000, 'x')), true); a.equal(N.virementRecu(o('Rossi', -9000, 'x')), false);
});

test('virements et prélèvements séparés', () => {
  const o = (m, montant, x = {}) => ({ ...op({ date: '2026-03-02', montant, marchand: m }), moyen: 'virement', releve: 'joint', compte: 'joint', motif: '', empreintes: [], bruts: [], ...x });
  const p = o('SDD CORE: ABC FOURNISSEUR PROVA', -3000), v = o('VS.DISP. FAVORE ROSSI MARIO', -4000), r = o('BON.DA ROSSI MARIO', 5000, { nature: 'transfert', moyen: 'cb' }), c = o('Rossi', -8000, { nature: 'contribution', compte: 'perso' });
  a.deepEqual([p, v, r, c].map(N.estUnVirement), [false, true, true, true]); a.deepEqual([p, v, r, c].map(N.estPrelevement), [true, false, false, false]);
});

test('remboursement en espèces créé depuis la dépense', () => {
  const d = { ...op({ montant: -5000 }), id: 'd', nature: 'depense', compte: 'perso', moyen: 'virement', cat: 'Loisirs', pour: ['enfant1'], bruts: [], empreintes: [] }, r = N.rembourserEspeces(d, 2000, '2026-03-04', 'Prova', 'r', 'T');
  a.deepEqual([r.id, r.montant, r.nature, r.moyen, r.cat, r.pour, r.lies, r.marchand, r.aVerifier], ['r', 2000, 'remboursement', 'especes', 'Loisirs', ['enfant1'], ['d'], 'Prova', false]);
  const f = N.flux([d, r]); a.deepEqual([f.depenses, f.especes], [3000, 0]);
});

test('remboursement : dépenses du même type, pas encore remboursées', () => {
  const d = (id, date, x = {}) => ({ ...op({ date, montant: -1000 }), id, nature: 'depense', compte: 'perso', cat: 'IF', supprime: false, ...x }), r = d('r', '2025-06-20', { montant: 21550, nature: 'remboursement' });
  const O = [r, d('a', '2025-05-30'), d('b', '2025-06-03'), d('c', '2025-06-01', { cat: 'Autre' }), d('e', '2025-02-20'), d('f', '2025-07-01'), d('g', '2024-01-01'), { ...d('s', '2025-03-19', { montant: 5000, nature: 'remboursement' }), lies: ['e'] }];
  a.deepEqual(N.memeType(O, r, 'IF').map(x => x.id), ['b', 'a']); a.deepEqual(N.memeType(O, r, ''), []);
});

test('Trenit et Trenitalia : un seul commerçant', () => {
  a.deepEqual(['TRENIT S086510B ROMA', 'TRENITALIA - PT WL', 'Trenitalia Pt Wl Roma', 'TRENORD MILANO'].map(N.nomCommercant).map(x => x === 'Trenitalia'), [true, true, true, false]);
});

test('rappel des relevés du mois précédent, à partir du 7', () => {
  const e = (r, date) => ({ ...op({ date }), releve: r, empreintes: [{ cle: `${r}|${date}|1|x|1`, date }] }), O = [e('perso', '2026-11-30'), e('perso', '2026-12-10'), e('joint', '2026-11-30')], L = (releve, date) => ({ releve, mois: ['2026-12'], date });
  const f = (j, l, r) => { const x = N.aCharger(O, j, l, r); return x && [x.mois, ...x.liste.filter(c => !c.fait).map(c => c.id)]; };
  a.equal(f('2027-01-06', []), null); a.deepEqual(f('2027-01-07', [L('perso', '2026-12-15T10:00:00Z')]), ['2026-12', 'perso', 'joint']);
  a.deepEqual(f('2027-01-08', [L('perso', '2027-01-08T10:00:00Z')]), ['2026-12', 'joint']); a.equal(f('2027-01-08', [L('perso', '2027-01-08T10:00:00Z')], ['joint']), null);
});

test('note du classeur posée par erreur sur un revenu : retirée, jamais sur une dépense', () => {
  const N0 = 'Postepay des enfants', o = (id, x = {}) => ({ ...op({ montant: 9000 }), id, nature: 'revenu', compte: 'perso', releve: 'perso', moyen: 'virement', note: N0, bruts: [{ donnees: { 'ID historique': 'x', 'Note de classement': N0 } }], histo: [], ...x });
  a.deepEqual(N.corrigerFrais([o('a'), o('b', { nature: 'depense', montant: -500 }), o('c', { note: 'ma note' }), o('d', { bruts: [] })], 'T').map(x => [x.id, x.note, x.nature]), [['a', '', 'revenu']]);
});
test('motif de salaire, autre présentation du relevé', () => {
  const o = d => ({ ...op({ date: '2026-10-26', montant: 9000, marchand: 'ISTITUTO PROVA' }), moyen: 'virement', releve: 'perso', motif: '', empreintes: [], bruts: [{ donnees: { Operazione: 'BONIFICO A VOSTRO FAVORE', Dettagli: d } }] }), m = d => N.motifVirement(o(d));
  a.equal(m('COD. DISP.: 0126102512345678 CASH 1D9300000 R SALAIRE OCTOBRE 2026 ADMIN Bonifico a Vostro favore disposto da: MITT.: ISTITUTO PROVA BENEF.: X'), 'Salaire octobre 2026');
  a.equal(m('Bonifico a Vostro favore disposto da: MITT.: ISTITUTO PROVA COD. DISP.: 0126102512345678 Rimborso libri BENEF.: X'), 'Rimborso libri'); a.equal(m('Bonifico a Vostro favore disposto da: MITT.: ISTITUTO PROVA BENEF.: X'), '');
});

test('salaire écrit en italien sur le relevé', () => {
  const m = d => N.motifVirement({ ...op({ date: '2026-10-26', montant: 9000, marchand: 'Istituto Prova' }), moyen: 'virement', releve: 'perso', motif: '', empreintes: [], bruts: [{ donnees: { Causale: 'ACCREDITO BEU CON CONTABILE', Descrizione: d } }] }), f = ' Bonifico a Vostro favore disposto da: MITT.: Istituto Prova BENEF.: X';
  a.equal(m('ACCREDITO COMPETENZE MESE DI OTTOBRE 2026' + f), 'Salaire octobre 2026'); a.equal(m('ACCREDITO COMPETENZE DICEMBRE 2026' + f), 'Salaire décembre 2026');
  a.equal(m('ACCREDITO TREDICESIMA 2026' + f), 'Accredito tredicesima 2026'); a.equal(m(f.trim()), '');
});

test('soldes : rien ne compte deux fois', () => {
  let i = 0; const o = x => ({ ...op({ date: '2026-11-10' }), id: 'o' + ++i, nature: 'depense', compte: 'perso', moyen: 'cb', releve: '', marchand: 'X', empreintes: [], bruts: [], histo: [], cree: 'T5', ...x });
  const s = { montant: 100000, date: '2026-11-05', t: 'T1' }, f = (l, k) => N.mouvements(l, k, s).solde - s.montant;
  a.equal(f([o({ montant: -1200 }), o({ montant: -500, moyen: 'especes' }), o({ montant: -5000, nature: 'retrait', moyen: 'especes' }), o({ montant: -900, date: '2026-11-04' }), o({ montant: -700, compte: 'partenaire' }), o({ montant: -100, supprime: true })], 'perso'), -6200);
  a.equal(f([o({ montant: -300, date: '2026-11-05' }), o({ montant: -400, date: '2026-11-05', cree: 'T0' }), o({ montant: -600, date: '2026-11-05', lot: 'L' })], 'perso'), -300);
  const v = o({ montant: -80000, nature: 'contribution' }), r = o({ montant: 80000, nature: 'transfert', compte: 'joint', date: '2026-11-12' }), c = o({ montant: -50000, nature: 'contribution', compte: 'partenaire' });
  a.deepEqual([f([v], 'perso'), f([v], 'joint'), f([v, r], 'joint'), f([v, r, c], 'joint')], [-80000, 80000, 80000, 130000]);
  const g = o({ montant: -10000, nature: 'transfert', marchand: 'Ricarica carta prepagata' }), g2 = o({ montant: 10000, nature: 'transfert', moyen: 'prepayee', marchand: 'RICARICA' }), po = o({ montant: -3000, nature: 'transfert', marchand: 'Ricarica Postepay' });
  a.deepEqual([f([g], 'perso'), f([g], 'prepayee'), f([g, g2], 'prepayee'), f([po], 'prepayee')], [-10000, 10000, 10000, 0]);
  const d = o({ montant: -2500, moyen: 'paypal' }), b = o({ montant: -2500, nature: 'transfert', moyen: 'paypal', releve: 'prepayee' });
  a.deepEqual([f([d], 'perso'), f([d, b], 'perso'), f([d, b], 'prepayee')], [-2500, 0, -2500]);
});
test('revenus prévus et fin de mois', () => {
  const p = (id, x) => ({ id, nom: id, montant: 1000, nature: 'depense', cat: '', compte: 'perso', moyen: 'cb', freq: 'mensuel', debut: '2026-11-25', fin: '', arret: '', sautes: [], ...x });
  const P = [p('Salaire', { nature: 'revenu', montant: 290000 }), p('Versement', { nature: 'contribution', montant: 80000 }), p('Conjoint', { nature: 'contribution', compte: 'partenaire', montant: 50000 }), p('Avant', { debut: '2026-11-03' }), p('Oubli', { debut: '2026-11-08' })], s = { montant: 0, date: '2026-11-05', t: 'T' };
  const f = (k, ops = []) => N.attendus(P, ops, k, s, '2026-11-10', '2026-11-30').map(e => [e.p.id, e.m]);
  a.deepEqual(f('perso'), [['Oubli', -1000], ['Salaire', 290000], ['Versement', -80000]]); a.deepEqual(f('joint'), [['Versement', 80000], ['Conjoint', 50000]]);
  const o = x => ({ ...op({ date: '2026-11-24' }), id: 'z', compte: 'perso', moyen: 'virement', releve: '', nature: 'revenu', empreintes: [], bruts: [], histo: [], ...x });
  a.deepEqual(f('perso', [o({ montant: 291000, marchand: 'SALAIRE NOVEMBRE' })]).map(x => x[0]), ['Oubli', 'Versement']);
  a.deepEqual(f('joint', [o({ montant: 50000, compte: 'joint', nature: 'transfert', marchand: 'AUTRE NOM' })]).map(x => x[0]), ['Versement']);
  const S = ['2026-08-25', '2026-09-25', '2026-10-26'].map((date, i) => o({ id: 's' + i, date, montant: 296872, marchand: 'ISTITUTO PROVA' })); a.equal(N.proposerRevenus([], S)[0].montant, 296872); a.equal(N.proposerRevenus([p('ISTITUTO PROVA', { nature: 'revenu' })], S).length, 0);
});

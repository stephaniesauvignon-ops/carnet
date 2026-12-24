// Données fictives, reproductibles.
import { nouvelId } from './noyau.js';
export function demo(jour) {
  let g = 7; const h = () => (g = g * 16807 % 2147483647) / 2147483647, an = +jour.slice(0, 4), out = [];
  const T = ['moi', 'conjoint', 'enfant1', 'enfant2'], M = [['Supermercato Aurora', 'Alimentation', 'Supermarché', 25, 95, 6, 'joint'], ['Forno Centrale', 'Alimentation', 'Boulangerie', 3, 12, 4, 'prepayee'], ['Trattoria Lucia', 'Restaurants et cafés', 'Restaurant', 38, 90, 1.5, 'perso'],
    ['Bistrot Verdi', 'Restaurants et cafés', 'Déjeuner de travail', 12, 19, 4, 'prepayee'], ['Caffè Duomo', 'Restaurants et cafés', 'Café / pause', 1.5, 5, 5, 'prepayee'], ['Farmacia Sole', 'Santé', 'Pharmacie', 8, 42, 1.4, 'perso'], ['Metro Città', 'Transport / voyages', 'Transports publics', 2.2, 22, 3, 'prepayee'],
    ['Libreria Porta', 'Loisirs', '', 12, 35, .8, 'perso'], ['Cartoleria Blu', 'Enfants / école', 'Livres / fournitures', 9, 60, .8, 'perso'], ['Cinema Stella', 'Sorties', 'Cinéma / spectacle', 9, 34, 2, 'perso'], ['Marketplace', '', '', 12, 80, 1.5, 'paypal'], ['Vinted', '', '', 6, 35, 1, 'perso'], ['Vinted UAB Vilnius', '', '', 5, 30, .7, 'prepayee'], ['Amazon.it*AB12', '', '', 8, 70, 1.2, 'perso'], ['AMZN Mktp IT', '', '', 6, 45, .8, 'perso'], ['PayPal *Vinted', '', '', 5, 25, .6, 'perso'], ['Boutique Lina', 'Vêtements', 'Vêtements', 25, 110, 1.6, 'perso']];
  const add = (date, montant, o) => { if (date <= jour) out.push({ id: nouvelId(), date, montant: -Math.round(montant * 100), nature: 'depense', compte: 'perso', marchand: '', cat: '', sous: '', type: '', contexte: 'Quotidien', voyage: '', note: '', aVerifier: false, motif: '', empreintes: [], bruts: [], histo: [], cree: '', maj: '', demo: true, pour: [], ...o }); };
  for (let k = 0; k < 24; k++) {
    const d = `${an - 1 + Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}-`, j = () => d + String(1 + Math.floor(h() * 28)).padStart(2, '0');
    for (const [marchand, cat, sous, a, b, n, compte] of M) for (let i = Math.floor(n + h()); i-- > 0;) add(j(), a + h() * (b - a), { marchand, cat, sous, compte, aVerifier: !cat, contexte: sous.startsWith('Déj') ? 'Travail' : 'Quotidien', pour: compte === 'joint' ? T : cat.startsWith('Enf') ? [h() < .5 ? 'enfant1' : 'enfant2'] : ['Vêtements', 'Sorties', 'Santé'].includes(cat) ? [['moi'], ['enfant1'], ['enfant2'], ['moi', 'conjoint'], ['enfant1', 'enfant2']][Math.floor(h() * 5)] : marchand.startsWith('Tratt') ? T : cat ? ['moi'] : [] });
    add(d + '05', 11.99, { marchand: 'Musica Plus', cat: 'Abonnements numériques', type: 'Abonnement mensuel', pour: ['enfant1'] }); add(d + '12', 64 + h() * 12, { marchand: 'Energia Casa', cat: 'Maison / factures', compte: 'joint', pour: T });
    add(d + '08', 185, { marchand: 'Condominio Verdi', cat: 'Maison / factures', sous: 'Copropriété', compte: 'partenaire', moyen: 'virement', pour: T }); add(j(), 40 + h() * 60, { marchand: 'Ristorante Porto', cat: 'Restaurants et cafés', compte: 'partenaire', moyen: 'cb', pour: T });
    add(d + '27', -2400, { marchand: 'Stipendio', nature: 'revenu' }); add(d + '28', 500, { marchand: 'Versement mensuel', nature: 'contribution' });
    if (k % 12 === 7) for (const [m, x, s] of [['Hotel Mare', 310, 'Hébergement'], ['Treno Sud', 124, 'Train / avion']]) add(d + '14', x, { marchand: m, cat: 'Transport / voyages', sous: s, contexte: 'Voyage', pour: T, voyage: 'Été en Sicile' });
  }
  return out;
}
export function demoPrevus(jour) {
  const an = +jour.slice(0, 4), T = ['moi', 'conjoint', 'enfant1', 'enfant2'], p = o => ({ id: nouvelId(), nature: 'depense', cat: '', sous: '', pour: [], compte: 'perso', moyen: 'cb', freq: 'mensuel', fin: '', arret: '', sautes: [], maj: '', demo: true, ...o });
  return [p({ nom: 'Musica Plus', montant: 1199, cat: 'Abonnements numériques', pour: ['enfant1'], debut: `${an}-01-05` }), p({ nom: 'Assistant IA', montant: 2200, cat: 'Abonnements numériques', pour: ['moi'], debut: `${an}-12-24` }),
    p({ nom: 'Impôts', montant: 30000, cat: 'Impôts', pour: ['moi'], moyen: 'virement', debut: `${an + 1}-09-16`, fin: `${an + 1}-12-31` }), p({ nom: 'Assurance habitation', montant: 24000, cat: 'Maison / factures', pour: T, freq: 'annuel', debut: `${an + 1}-03-10` }),
    p({ nom: 'Condominio Verdi', montant: 18500, cat: 'Maison / factures', pour: T, compte: 'partenaire', moyen: 'virement', debut: `${an}-01-08` }), p({ nom: 'Versement mensuel', montant: 50000, nature: 'contribution', moyen: 'virement', debut: `${an}-01-28` })];
}

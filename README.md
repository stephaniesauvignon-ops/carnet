# Mes dépenses

Application web installable (PWA) pour Android, sans serveur, sans compte et sans bibliothèque externe.
Ce dossier ne contient **aucune donnée personnelle**. Ne jamais y déposer de relevé ni de sauvegarde.

## Fonctionnement
- `noyau.js` : calculs, import, dédoublonnage, chiffrement (testés). `xlsx.js` : lecture des classeurs. `app.js` : écrans et stockage.
- Les opérations sont dans le stockage du navigateur (IndexedDB), sur le téléphone uniquement et non chiffrées : c'est le verrouillage du téléphone qui les protège. Les sauvegardes, elles, sont chiffrées (AES-256).
- `connect-src 'none'` interdit à la page d'envoyer des données par le réseau. `sw.js` permet l'usage hors connexion.
- Les liens « Qui est-ce ? » ouvrent Google dans le navigateur : seul le nom du commerçant affiché y est transmis, et seulement quand on touche le lien.

## Règles de calcul
- Dépenses nettes = dépenses − remboursements. Revenus, transferts et retraits d'espèces sont à part.
- Quatre axes indépendants : qui paie (compte), comment (moyen), pour qui (une ou plusieurs personnes), type d'achat. Un achat pour plusieurs personnes est divisé à parts égales.
- Vues : « Moi, perso » (mon compte, rien que pour moi) ; « Famille, payé par moi » (mon compte pour d'autres + versements au compte joint) ; « Conjoint / moi » (toutes les dépenses familiales et qui les finance) ; « Par personne » ; « Par commerçant » ; « Tout ».
- Le versement au compte joint n'est jamais ajouté aux achats du compte joint : sans relevé, il compte pour la part que les achats saisis n'expliquent pas.
- Dépenses programmées (« À venir ») : ce sont des prévisions, jamais comptées comme dépenses. Dès que le paiement réel est vu, l'échéance disparaît de la prévision.
- PayPal ne crée jamais de dépense : son relevé donne seulement le nom du commerçant au débit déjà présent sur le compte ou la carte (jusqu'à 10 jours après).
- Un achat en espèces garde le compte d'où venait le liquide ; le retrait n'est pas une dépense.
- Commerçants rapprochés : un groupe réunit plusieurs noms dans l'analyse et dans « À vérifier ». Une réponse y vaut pour tous les noms du groupe. L'import n'en dépend pas.
- Commandes Amazon : l'export (.zip) complète la note et propose un type d'achat pour les débits déjà présents. Il ne crée jamais de dépense et ne remplace pas une réponse déjà donnée.
- Une ligne importée est reconnue par son identifiant historique, ou par relevé + date + montant + libellé + rang dans la journée.
- Une saisie manuelle est rapprochée d'un relevé si le montant est égal et l'écart de 5 jours au plus. Tout est montré avant validation.

## Mise en ligne
Déposer le contenu du dossier sur un hébergement statique en HTTPS (GitHub Pages, par exemple), ouvrir l'adresse dans Chrome sur Android, puis menu ⋮ > « Ajouter à l'écran d'accueil » > « Installer ».
Les données sont liées à l'adresse : avant d'en changer, faire une sauvegarde puis la restaurer. À chaque mise à jour, changer `VERSION` dans `sw.js`.

## Version pour ordinateur
`node version-pc.mjs Mes-depenses-PC.html` crée un fichier unique à ouvrir dans Chrome ou Edge.

## Tests
`npm test` (Node 22, données fictives).

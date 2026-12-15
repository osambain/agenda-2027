# Agenda 2027 — planning et facturation

Site statique (HTML/CSS/JavaScript, sans framework) hébergé sur **GitHub Pages** :
https://osambain.github.io/agenda-2027/

Une page unique présente l'année 2027 mois par mois (plus nov./déc. 2026 en option),
avec saisie des OP (ordres de prestation), suivi de la facturation, des achats et des
charges. Les données sont partagées entre tous les appareils via `assets/data.js`.

## Pages

| Page | Rôle |
|---|---|
| `index.html` | Planning annuel (création par clic + glisser, événements, jours fériés et vacances scolaires, déconnexion auto après inactivité) |
| `op.html` | Fiches OP : numérotation automatique, prestations, frais, statut (envoi / paiement / frais), gel des OP payées |
| `tableau-de-bord.html` | KPI (CA, salaire, paiements en attente…), graphiques, export Excel |
| `achats.html` | Suivi des achats pro |
| `charges.html` | Charges (URSSAF, assurance…) |
| `prestations.html` | Catalogue des prestations et fiches clients |
| `back-office.html` | MDP : codes d'accès (responsable et visiteurs), historique TVA / salaires |

## Accès

- **Visiteurs** : code d'accès nominatif (lecture seule).
- **Responsable** : code « Sambain » (administration complète, publication).
- Les codes ne sont jamais publiés en clair : seul leur **hash SHA-256** (avec sel,
  voir `assets/securite.js`) est stocké dans `assets/data.js`.

## Données et publication

- Toutes les données vivent dans `assets/data.js` (`window.AGENDA`).
- Chaque page enregistre une copie locale (localStorage) puis **publie automatiquement
  sur GitHub ~20 s après la dernière modification** (`assets/auto-publie.js`, jeton
  d'accès personnel stocké uniquement sur l'appareil).
- Avant chaque publication, une **garde anti-écrasement** compare avec la version en
  ligne : une page périmée (qui aurait perdu l'empreinte du code) est refusée, et les
  éléments présents en ligne mais absents de la copie locale sont récupérés au lieu
  d'être écrasés.

## Développement

Aucun build : modifier les fichiers et pousser, GitHub Pages se recharge tout seul.
Les fichiers JS/CSS sont versionnés par paramètre d'URL (`?v=N`) pour contourner le
cache du navigateur à chaque mise à jour.

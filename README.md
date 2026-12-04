# Agenda annuel 2027

Site statique : **une seule page** présentant l'année 2027 mois par mois, consultable par tout le monde, plus une page d'administration pour mettre les informations à jour.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page unique : les 12 mois de 2027 avec tous les événements |
| `admin.html` | Éditeur : ajouter / modifier / supprimer des événements |
| `assets/data.js` | **Les données de l'agenda** (année, catégories, événements) |
| `assets/app.js` | Affichage de la page agenda |
| `assets/admin.js` | Logique de l'éditeur |
| `assets/styles.css` | Style du site |

## Mettre l'agenda à jour

1. Ouvrez `admin.html` (localement dans le navigateur, ou en ligne une fois publié).
2. Ajoutez un événement (date, heure, lieu, catégorie, description) ou modifiez/supprimez ceux existants.
3. Cliquez sur **⬇ Télécharger data.js**.
4. Remplacez le fichier `assets/data.js` du site par le fichier téléchargé.
5. Republiez le site : tous les visiteurs voient la nouvelle version.

L'éditeur permet aussi d'**importer** un `data.js` existant pour le reprendre là où vous l'avez laissé.

## Publier pour que des personnes extérieures consultent

Le site est 100 % statique : il suffit d'un hébergement de fichiers statiques, par exemple :

- **GitHub Pages** : pousser ce dossier dans un dépôt, puis activer Settings → Pages (branche `main`, dossier racine). L'agenda sera accessible à l'adresse `https://<votre-compte>.github.io/<nom-du-depot>/`.
- Netlify / Vercel : glisser-déposer le dossier.

Aucun serveur ni base de données n'est nécessaire.

## Modifier l'année ou les catégories

Éditez `assets/data.js` : changez `annee`, ajoutez/renommez des catégories (chaque catégorie a un libellé et une couleur), ou ajustez le titre affiché.

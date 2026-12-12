# La Voie 1ère · espace enseignant

Tableau de bord web de l'application La Voie 1ère (Histoire-Géographie, Première, Burkina Faso).
Réservé à l'administrateur : la connexion passe par Supabase et seul un compte inscrit
dans la table `admins` peut lire les statistiques.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page (connexion puis tableau de bord) |
| `style.css` | Mise en forme, aux couleurs de l'application |
| `app.js` | Connexion, filtres, appels aux fonctions `stats_*` de Supabase |
| `config.js` | Adresse Supabase et clé **publique** (aucun secret) |
| `embleme.png` | Logo |

## Mettre à jour le site

Modifier le fichier, puis le déposer dans le dépôt GitHub (« Add file » → « Upload files »).
GitHub Pages republie le site en une à deux minutes.

Ne jamais mettre dans ces fichiers la clé `service_role` ni un mot de passe.

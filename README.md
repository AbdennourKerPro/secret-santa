# Secret Santa

Organise un Secret Santa et retrouve tes événements, ton cadeau et tes conversations après connexion.

Stack : Next.js (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle, Resend, déployé sur Vercel.

## Retrouver un accès organisateur

Sur `/mes-secret-santa`, ouvrir « Accès organisateur par lien » et saisir l’adresse organisateur. Les liens de récupération expirent après une heure. La confirmation renouvelle l’accès organisateur historique.

## Invitations et limites

Ajouter un participant lui envoie une invitation au nom de l’organisateur. Son lien dure 7 jours. Ensuite, « Créer un compte » avec la même adresse donne le même résultat : un compte retrouve tous les événements où son adresse est inscrite. Les e-mails du tirage partent en un seul envoi groupé.

Pour que personne n’utilise le site pour envoyer des e-mails en masse, chaque compte peut créer 5 événements et envoyer 60 invitations par jour. Une adresse reçoit au plus 5 invitations par jour et un participant 3 rappels. Les valeurs sont dans `src/lib/account/rate-limit.ts`. Les noms ne peuvent pas contenir d’adresse de site. Le quota d’envoi de Resend s’applique en plus, tous événements confondus.

## Données personnelles

`/confidentialite` explique ce que le site garde et qui peut le lire. Mettre à jour cette page quand une nouvelle donnée est enregistrée ou qu’un service change. L’adresse de contact vient de `CONTACT_EMAIL`. Elle est lue au moment du build : redéployer après un changement.

« Supprimer mon compte », dans « Mon compte » (menu en haut à droite), demande le mot de passe et efface tout immédiatement. Un événement sans tirage disparaît avec son organisateur. Après le tirage, il reste pour les autres : la personne partie devient « Compte supprimé », avec une adresse vide, sans liste, message, photo ni réaction. Un événement que tout le monde a quitté est effacé. Une personne sans compte doit passer par l’adresse de contact.

« Supprimer l’événement », en bas de la page d’organisation, efface un seul événement pour tout le monde. Après le tirage, une case de confirmation est obligatoire. Si l’échange n’a pas eu lieu, l’organisateur choisit de prévenir ou non les participants, par notification ou à défaut par mail.

## Appli et notifications

Le site s’installe sur l’écran d’accueil. Une fois connecté, on active les notifications depuis « Mes Secret Santa ». Sur iPhone (iOS 16.4 ou plus), il faut d’abord installer l’appli depuis Safari.

Une notification part à chaque message et au moment du tirage. Elle ne contient ni nom ni message. L’e-mail du tirage part toujours. Celui d’un message ne part que si aucune notification n’a pu être envoyée, au plus une fois par jour dans chaque sens. La première réaction à un message reçu envoie aussi une notification à son auteur, jamais d’e-mail. L’abonnement est lié à la session : la déconnexion arrête les notifications sur l’appareil.

La clé de signature est créée à la première visite et conservée dans `push_key`. Supprimer cette ligne oblige tout le monde à réactiver les notifications.

## Développement

```bash
npm ci
npm run dev
npm test
```

Utiliser Node.js 22 ou 24 et une branche Neon de développement dans `DATABASE_URL`. Les transactions interactives passent par le WebSocket de Neon. En développement, définir les variables applicatives dans `.env.local` et exporter aussi `DATABASE_URL` dans le terminal qui lance Drizzle. Utiliser `npm run db:migrate` pour appliquer les migrations versionnées. Réserver `npm run db:generate` aux changements du schéma.

Pour tester les comptes sans envoi externe, utiliser `SANTA_ACCOUNTS=on`, `APP_URL=http://localhost:3000` et `ACCOUNT_MAIL_CAPTURE_DIR` avec un dossier privé hors dépôt. Laisser `RESEND_API_KEY` vide. Ouvrir le fichier HTML du dernier e-mail capturé et cliquer sur son bouton. Chaque capture contient un lien privé. Les e-mails du parcours historique gardent leur transport de développement.

## Mise en production (Vercel)

1. Valider sur une branche Neon isolée, puis vérifier qu’une sauvegarde de la production est restaurable. Appliquer `npm run db:migrate` avec la bonne `DATABASE_URL` avant de déployer le code qui lit les nouvelles colonnes.
2. Configurer `APP_URL=https://santa.abdennour.tech`, `RESEND_API_KEY` et l’expéditeur vérifié `MAIL_FROM`. Configurer aussi `ACCOUNT_INVITATION_SECRET` (générer avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`). Utiliser la même valeur pour la commande d’invitation et le déploiement, et la conserver pendant les reprises d’envoi.
3. Déployer avec `SANTA_ACCOUNTS=pilot`. L’accueil historique affiche une entrée vers `/connexion`. Les comptes et les anciens liens fonctionnent en parallèle.
4. Sélectionner l’UUID du Secret Santa à reprendre. Lancer la prévisualisation avec les variables de cette production. Le rapport contient les adresses. Faire confirmer les adresses partagées ou ambiguës avant de sélectionner les destinataires.

```bash
npm run accounts -- preview UUID_EVENEMENT
npm run accounts -- approve UUID_EVENEMENT pilote@example.com
```

`approve` utilise uniquement `DATABASE_URL`. Après approbation, la personne choisit « Créer un compte » sur le site et demande son lien avec l’adresse inscrite à l’événement. Le site envoie le mail via Resend. Si un compte existe déjà pour cette adresse, il est rattaché immédiatement.

Pour envoyer les invitations directement depuis le terminal, configurer les variables de production mentionnées ci-dessus et utiliser `invite`.

```bash
npm run accounts -- invite UUID_EVENEMENT pilote@example.com
npm run accounts -- invite UUID_EVENEMENT personne1@example.com personne2@example.com
```

Le pilote se connecte sur un second appareil et vérifie tous ses rôles. La commande `invite` approuve les rôles pour les seules adresses listées. Une nouvelle exécution reprend une tentative échouée encore valable. Ajouter `--resend` pour renouveler un envoi expiré ou renvoyer après succès. La prévisualisation distingue l’acceptation par le transport et le rattachement effectif. Utiliser le tableau de bord Resend pour contrôler la livraison. Le rattachement réutilise les UUID du tirage et ne modifie ni les lettres, ni les conversations, ni l’ouverture des cadeaux.

Passer à `SANTA_ACCOUNTS=on` et redéployer pour afficher la connexion et « Créer un compte » à la racine. Une personne déjà connectée accède directement à « Mes Secret Santa ». En cas d’incident, revenir à `pilot` pour restaurer l’accueil historique ou retirer la variable et redéployer pour couper les comptes. Les anciens liens restent utilisables. Les événements créés par compte peuvent aussi être retrouvés via la récupération organisateur historique si nécessaire. Pour purger les sessions, liens et compteurs expirés, lancer `npm run accounts -- cleanup` avec la base cible.

Le secret des liens de compte est dans le fragment de l’URL. Le navigateur le transmet lors de la vérification, puis le formulaire le consomme à la confirmation. Garder désactivés la capture des corps de requête de compte et le suivi de clic pour ces messages.

### Base historique avec un journal Drizzle vide

Si les tables historiques existent et que `drizzle.__drizzle_migrations` ne contient aucune ligne, générer le SQL avec `node scripts/prepare-legacy-migration.mjs`, puis l’exécuter d’abord dans le SQL Editor de la branche Neon de recette. Le script compare le schéma à `0000`–`0002`, applique `0003_comptes` et enregistre les quatre migrations dans une même transaction. En cas d’écart, la transaction s’annule et indique les éléments à vérifier. Valider le parcours de compte sur la recette avant de faire la même opération sur la production si son journal est également vide.

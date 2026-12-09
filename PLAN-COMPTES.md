# Comptes et reprise du Secret Santa en cours

Document de passation pour la prochaine session. Objectif de recette : depuis un navigateur vierge, une personne déjà inscrite ouvre santa.abdennour.tech, se connecte et retrouve son interface, son tirage et ses échanges. Seule la première configuration du mot de passe, ou sa réinitialisation, nécessite sa boîte mail.

## 1. Point de départ

- Le dépôt utilise Next.js 16.4.5 App Router, des Server Actions, Drizzle avec Neon HTTP, Resend et Vitest. Avant de coder, suivre AGENTS.md et lire les guides locaux dans `node_modules/next/dist/docs/` sur l’authentification, les cookies, les formulaires, le cache et les routes dynamiques.
- Dans `src/db/schema.ts`, chaque événement porte une adresse et un secret organisateur. Chaque participation porte sa propre adresse et son propre secret. L’organisateur qui joue a aussi une ligne participant. Les affectations et les lettres dépendent des UUID participants, les conversations de l’UUID du donneur. Ces UUID sont les points d’ancrage à conserver.
- Aujourd’hui, `/nouveau` crée l’événement puis ouvre `/orga/[token]`. Le tirage envoie les liens `/cadeau/[token]`. Le rappel remplace le secret participant. La récupération dans `/mes-secret-santa` puis `/recuperer/[id]/[proof]` permet de renouveler un accès organisateur. La liste gardée par `src/lib/mySantas.ts` est locale au navigateur et concerne les organisateurs.
- Les données de production restent à inventorier. Le dépôt seul ne permet pas de désigner l’événement actif, de compter ses participants ou de garantir que toutes les adresses sont individuelles.

## 2. Parcours cible et choix d’identité

1. Sur `/`, afficher « Adresse e-mail », « Mot de passe », « Se connecter », « Activer mon compte » et « Mot de passe oublié ». Proposer le choix d’une identité via l’autocomplétion du navigateur et son gestionnaire de mots de passe. Ne publier aucun annuaire de joueurs. Sur un appareil partagé, « Changer de compte » ferme la session puis ramène à la connexion.
2. Une invitation nominative arrive à l’adresse déjà inscrite. Son lien ouvre un formulaire « Définir mon mot de passe » avec l’adresse destinataire en lecture seule. La validation connecte la personne et la conduit à `/mes-secret-santa`. En cas de lien expiré ou consommé, proposer un nouvel envoi. Le formulaire de demande répond de manière identique pour toute adresse.
3. Après connexion, présenter pour chaque événement ses accès « Mon cadeau » et/ou « Organiser ». Montrer un état d’attente avant le tirage. Réserver la révélation au geste existant du participant. Sur une visite suivante de `/` avec session valide, ouvrir directement ce tableau de bord.
4. Conserver un chemin « Créer un Secret Santa » pour un nouvel organisateur. Prévoir une inscription vérifiée depuis ce chemin, puis reprendre `/nouveau`. Pour une session existante, préremplir l’organisateur et imposer côté serveur l’adresse vérifiée du compte. L’inscription générale seule ne confère aucun rôle sur un événement existant.

## 3. Migration additive des données

Générer avec Drizzle une migration après `0002_notification_quotidienne`, avec snapshot et journal. Prévoir ces structures :

| Structure | Champs et contraintes à prévoir | Usage |
|---|---|---|
| account | UUID, email normalisé unique et obligatoire, hash de mot de passe, date de vérification, date de création | Créer le compte actif à la confirmation du mail. Appliquer partout la même normalisation que dans validation.ts (trim et minuscules). |
| account_link | UUID, email normalisé, usage activation ou reset, compte cible pour le reset, empreinte unique du secret, expiration, consommation | Une demande peut précéder la création du compte. Indexer adresse, usage et expiration. |
| account_session | empreinte unique, FK compte, création et expiration | Révocation serveur et suppression des sessions expirées. |
| santa.organizer_account_id | FK compte nullable et indexée | Propriétaire de l’interface organisateur. |
| participant.account_id | FK compte nullable et indexée | Propriétaire d’une participation. |

Conserver toutes les lignes historiques, les adresses d’événement et les champs de jeton pendant la transition. Ne pas imposer une unicité sur l’adresse des participants tous événements confondus. La suppression d’une session ou d’un compte ne doit jamais supprimer un événement ou une participation.

## 4. Ordre d’implémentation

### A. Construire l’authentification indépendamment du tirage

- Isoler normalisation, hachage du mot de passe (Argon2id avec bibliothèque compatible avec le runtime Node déployé), validation des liens et gestion des sessions dans des modules serveur. Accepter les phrases de passe longues, définir et tester les limites en octets avant le calcul du hash. Prévoir limitation persistante des essais par adresse et par origine pour la connexion et les envois.
- Générer des secrets aléatoires de 32 octets. Persister uniquement leur empreinte. Proposition de durées : activation 24 h, reset 30 min, session 30 jours. Construire les URL avec `APP_URL=https://santa.abdennour.tech`. Exclure secrets et URL de validation des journaux, outils analytiques et en-têtes Referer. Vérifier aussi le transport de développement dans `src/lib/mail.ts`.
- Un GET affiche seulement le formulaire, y compris si un scanner mail visite le lien. Au POST, vérifier usage, empreinte, expiration et disponibilité. Consommer sous condition et créer le compte ou modifier son mot de passe dans la même transaction. Une activation arrivée après la création du compte doit conduire à la connexion. Un reset réussi invalide les autres liens de reset et toutes les sessions antérieures.
- Tenir compte de `drizzle-orm/neon-http` dans `src/db/index.ts`. Pour les opérations conditionnelles dépendantes, utiliser une instruction SQL atomique avec CTE et RETURNING, ou un pilote transactionnel compatible après validation en intégration. Un résultat conditionnel vide doit empêcher toutes les écritures suivantes. Tester deux POST simultanés.
- Émettre après succès un cookie opaque HttpOnly, Secure en production, SameSite=Lax, Path=/, sans Domain. Renouveler à la connexion, révoquer à la déconnexion. Contrôler l’origine des mutations, renvoyer une erreur de connexion générique, empêcher la mise en cache partagée de toute réponse personnalisée.

### B. Rattacher les identités historiques

- Préparer une commande de prévisualisation en lecture seule, filtrable par UUID d’événement. Grouper adresses organisateur et participant normalisées. Rapporter nombres de comptes connus, rôles à lier, adresses invalides, participations multiples dans un même événement et conflits avec un compte déjà lié. Limiter l’accès au rapport nominatif. Un organiseur également joueur est un double rôle attendu.
- Faire confirmer par l’organisateur les boîtes partagées et les erreurs avant invitation. Deux personnes utilisant la même boîte ont besoin de deux adresses vérifiables pour disposer d’accès privés. Suspendre les rattachements ambigus jusqu’à résolution. Ne jamais arbitrer sur le seul prénom, un lien historique ou le contenu du navigateur.
- Pour l’événement sélectionné, envoyer une invitation par adresse distincte autorisée. Enregistrer événement, destinataire, état d’envoi et identifiant de tentative dans un registre de migration à accès restreint. Prévoir reprise après erreur Resend avec clé d’idempotence stable par tentative et renvoi explicite des invitations expirées.
- Après preuve de possession, lier dans la transaction les seuls rôles éligibles du périmètre approuvé, par adresse normalisée et FK encore nulle. Si le compte vérifié existe déjà, effectuer le même rattachement idempotent et envoyer un simple lien de connexion. Un conflit de propriétaire interrompt le rattachement concerné. Aucun tirage, envoi de rappel, marquage d’ouverture ou renouvellement de lien historique pendant cette opération.
- Pour les futurs événements, lier directement le créateur connecté. Lors de l’ajout d’un joueur, réutiliser le compte déjà vérifié correspondant ou préparer une invitation à cette adresse. Pour un participant supprimé avant tirage, l’invitation encore ouverte ne doit plus pouvoir attribuer l’ancien rôle.

### C. Faire fonctionner toutes les interfaces avec la session

- Ajouter des routes stables par UUID, par exemple `/evenements/[id]/organisation` et `/evenements/[id]/cadeau`, avec les sous-pages `pere-noel` et `tire-au-sort`. Introduire deux résolveurs serveur qui exigent respectivement la FK organisateur et une participation rattachée au compte dans cet événement. Un UUID fourni par le client sert seulement à désigner une ressource.
- Extraire les opérations métier actuellement dans `src/app/orga/[token]/actions.ts` et `src/app/cadeau/[token]/actions.ts`. Les adaptateurs historiques valident encore leur jeton. Les nouveaux adaptateurs valident la session et le rôle à chaque lecture et mutation, y compris pour les accès directs aux Server Actions. Transmettre ensuite au métier le contexte autorisé. Éviter la duplication du tirage et de la messagerie.
- Adapter aussi `data.ts`, le layout cadeau, la navigation, la révélation, les lettres, les deux fils, les formulaires organisateur, les redirections et les revalidations qui utilisent le jeton. Dériver côté serveur le donneur et le destinataire à partir de la participation autorisée. Pour chaque rappel ou suppression, vérifier l’appartenance de la cible à l’événement. Conserver l’anonymat du Père Noël.
- Remplacer la liste locale de `/mes-secret-santa` par une requête serveur sur les deux FK. Maintenir temporairement une entrée de récupération historique pour les personnes en transition. Adapter les mails de création, tirage, rappel et notification dans `src/lib/mail.ts` selon l’état du rattachement. Pour un compte activé, pointer vers la route stable avec retour après connexion limité aux chemins internes autorisés.

## 5. Mise en service et retour arrière

1. Sur une copie isolée, tester la migration et l’activation avec un transport mail de test. Vérifier avant et après les couples donneur/destinataire, lettres, fils, dates de tirage et d’ouverture. Comparer les résultats sans imprimer les affectations.
2. En production, vérifier sauvegarde restaurable, domaine HTTPS, APP_URL et expéditeur Resend. Appliquer la migration additive, puis déployer les deux modes d’accès derrière une bascule. Conserver l’ancien accueil tant que le parcours complet n’est pas validé.
3. Sélectionner explicitement l’UUID du Secret Santa en cours. Examiner la prévisualisation, puis inviter un pilote, idéalement organisateur et joueur. Valider ses deux accès sur un second appareil avant de poursuivre par lots puis de basculer l’accueil. Suivre invitations délivrées, activations, rôles encore orphelins et erreurs, sans exposer de secrets.
4. En cas d’incident, suspendre les invitations, rétablir l’ancien accueil et les parcours historiques par configuration. Garder les nouvelles données. Après adoption vérifiée, décider séparément de la date de retrait des liens permanents : désactiver alors les routes et actions historiques, la récupération par rotation et le stockage local des liens. Tant qu’ils sont acceptés, les anciens liens restent des accès directs même après changement de mot de passe.

## 6. Recette de fin de session

- Tester avec Vitest les expirations aux bornes, le rejeu, la confusion activation/reset, le renvoi, le reset et la révocation. Sur Neon de test, vérifier unicité et atomicité pour deux activations concurrentes, puis relancer deux fois le rattachement du même événement.
- Couvrir joueur seul, organisateur seul, double rôle, compte multiévénement, homonymes, boîte partagée signalée, événement avant/après tirage, échec mail suivi d’une reprise. Vérifier qu’un acteur ne peut lire ni modifier le cadeau, la lettre, le fil ou l’administration d’un tiers en changeant les identifiants.
- Tester de bout en bout depuis le mail puis depuis la racine en navigation privée. Vérifier changement d’identité, déconnexion, mot de passe oublié, retour vers le bon événement et fonctionnement d’un ancien lien pendant la transition. Contrôler que les notifications de message conduisent au bon espace sans révéler l’expéditeur anonyme.
- Exécuter `npm test`, `npm run lint` et `npm run build`. Documenter dans le README les commandes de migration, de prévisualisation et de reprise effectivement implémentées. Distinguer dans le bilan la validation sur copie, le déploiement et les invitations réellement envoyées.

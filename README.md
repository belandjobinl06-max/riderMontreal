# RIDER MONTRÉAL

Application mobile communautaire pour les riders de Montréal — **React Native + Expo**, **Supabase** (PostgreSQL, Auth, Storage, Realtime).
Interface en français québécois, identité visuelle noir profond et rouge vif.

Aucune donnée de démonstration : tout passe par Supabase (authentification réelle, base de données réelle, fichiers réels).

---

## 1. Fonctionnalités

| Module | Détail |
| --- | --- |
| Comptes | Inscription courriel/mot de passe, connexion, déconnexion, mot de passe oublié, nouveau mot de passe |
| Profils | Photo, nom d'utilisateur unique, nom affiché, bio, ville, date d'inscription, édition, abonnements |
| Fil d'actualité | Publications texte/photo/vidéo, mentions J'aime, commentaires, partage, suppression de ses publications, fil « Abonnements » |
| Messagerie | Conversations privées, messages temps réel (Supabase Realtime), photos, compteur de non-lus, notifications |
| Garage | Véhicules (trottinette, moto, vélo électrique, autre) avec marque, modèle, année, puissance, vitesse max, autonomie, photos, description |
| Carte GPS | Carte de Montréal, riders partageant leur position, partage activable/désactivable, partage temporaire (15/30/60/120 min), points de rencontre des sorties |
| Groupes | Création, adhésion, discussion temps réel, liste des membres, invitations, sorties du groupe |
| Sorties | Création (date, heure, point de rencontre, coordonnées, groupe), participants, adhésion/retrait |
| Notifications | Messages, commentaires, abonnés, invitations, nouvelles sorties, modération |
| Administration | Statistiques, gestion des membres (rôle, suspension, suppression), signalements, modération des publications, suppression de groupes |

Confidentialité GPS : la position n'est publiée qu'après action explicite de l'utilisateur, avec expiration automatique et arrêt du partage à la déconnexion de l'écran carte.

---

## 2. Architecture

```
app/                     Écrans Expo Router (routes par fichiers)
  (auth)/                Connexion, inscription, mot de passe oublié
  (tabs)/                Accueil, Carte, Communauté, Messages, Profil
  publication/[id]       Détail d'une publication + commentaires
  profil/[username]      Profil public
  messages/[id]          Conversation privée temps réel
  garage/                Liste et ajout de véhicules
  vehicule/[id]          Fiche véhicule (édition, photos)
  groupes/               Création et page groupe (discussion, membres, sorties)
  sorties/               Création et détail d'une sortie
  notifications.tsx      Centre de notifications
  admin.tsx              Tableau de bord administrateur
  parametres.tsx         Paramètres du compte et confidentialité
src/
  components/            Design system (ui.tsx), Logo, PostCard, MediaView, LiveMap, VehicleForm
  lib/
    supabase.ts          Client Supabase (clé publique seulement)
    auth.tsx             Contexte d'authentification (session, profil, rôles)
    api/*.ts             Accès données : posts, messages, groups, rides, vehicles,
                         profiles, locations, notifications, admin
    storage.ts           Upload photo/vidéo vers Supabase Storage
    theme.ts             Couleurs, typographie, espacements
    types.ts             Types partagés
supabase/migrations/     Schéma SQL (tables, fonctions, RLS, storage, realtime)
server.js                Serveur web de production (export Expo + repli SPA)
```

Le client n'utilise que `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
La sécurité réelle est assurée par les politiques RLS, pas par le client : aucune clé `service_role` n'est présente dans l'application.

---

## 3. Installation

```bash
npm install
```

Créez un fichier `.env` (ou renseignez les variables dans les réglages d'hébergement) :

```
EXPO_PUBLIC_SUPABASE_URL=https://<projet>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<clé anon publique>
```

Sans ces variables, l'application affiche un écran de configuration explicite au lieu de simuler des données.

---

## 4. Base de données Supabase

Dans le **SQL Editor** de votre projet Supabase, exécutez les migrations dans l'ordre :

1. `supabase/migrations/0001_tables.sql` — tables, index, contraintes
2. `supabase/migrations/0002_functions.sql` — triggers (profils, compteurs, notifications, conversations)
3. `supabase/migrations/0003_rls.sql` — politiques RLS et fonctions d'autorisation
4. `supabase/migrations/0004_storage_realtime.sql` — buckets Storage, politiques fichiers, publication Realtime

Puis, dans **Authentication → Providers**, activez Email. Pour tester rapidement, désactivez « Confirm email » ; en production, laissez la confirmation activée et configurez l'URL de redirection `ridermontreal://nouveau-mot-de-passe` (et l'URL web équivalente) dans **Authentication → URL Configuration**.

Promouvoir un administrateur (à exécuter une seule fois, après inscription) :

```sql
update public.profiles set role = 'admin' where username = 'votre_nom_utilisateur';
```

Rôles disponibles : `rider`, `moderateur`, `admin`.

---

## 5. Lancer l'application

```bash
npm run dev        # serveur de développement Expo (QR code iOS/Android)
npm run ios        # simulateur iOS
npm run android    # émulateur Android
npm run web        # version navigateur
```

Vérifications :

```bash
npm run typecheck  # TypeScript strict
npm run build      # export web (dist/)
npm start          # serveur de production sur PORT (défaut 3000)
```

---

## 6. Build pour de vrais téléphones (iOS / Android)

Le code est prêt pour EAS Build ; la compilation native se fait hors de cet environnement :

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform ios       # nécessite un compte Apple Developer
eas build --platform android   # génère un .aab / .apk
```

`app.json` contient déjà l'identifiant de bundle iOS, le package Android, le schéma `ridermontreal://` et les permissions caméra/galerie/localisation avec leurs textes en français.

---

## 7. Déploiement web

Le serveur `server.js` sert `dist/` (généré par `npm run build`) avec repli SPA, sur `0.0.0.0:$PORT`. Le `Dockerfile` fourni construit puis sert l'application avec un utilisateur non-root.

---

## 8. Notes de sécurité

- Toutes les tables sont protégées par RLS ; les écritures vérifient l'auteur (`auth.uid()`).
- Les fichiers sont rangés par dossier utilisateur dans Storage, avec politiques d'accès correspondantes.
- Les rôles `moderateur`/`admin` sont vérifiés côté base via des fonctions `security definer`, pas côté client.
- Les secrets (`service_role`, mot de passe base) ne sont jamais exposés dans l'application.
- Le partage de position est opt-in, horodaté et expirant.

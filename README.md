# Mauvais Joueurs

Web app française pour jouer entre amis : suivi des scores de jeux de société, et un loup-garou jouable
sur téléphone. Chaque joueur appartient à des groupes et gagne des points de progression ; le compte est facultatif.

**Stack** : Next.js 16 (App Router) · TypeScript · Tailwind · Neon (Postgres + Neon Auth) · Drizzle · Vitest · Vercel

## Accès

- **Accueil** : deux boutons, « Lancer une partie » (`/jouer` : nouveau groupe ou groupe existant, puis choix du jeu)
  et « Rejoindre une partie » (`/rejoindre` : le code du groupe). Le bouton en haut sert à se connecter.
- La première fois qu'une page demande un joueur, `/bienvenue` propose **de se connecter** (ou de créer un compte),
  **ou de jouer sans compte** sous le nom de son choix. Le lien d'invitation `/rejoindre/<code>` propose le même choix.
- **Joueur sans compte** : un cookie httpOnly (`mj_invite`) garde un jeton aléatoire, la base n'en garde que
  l'empreinte (`players.guest_token_hash`, voir `src/lib/guest.ts`). Il joue à tout, loup-garou et dés compris.
  S'il crée un compte (ou se connecte à un compte encore jamais utilisé) depuis le même navigateur, son joueur
  devient celui du compte avec ses groupes et ses parties. Sans cookie, il est perdu.
- **Joueur sans téléphone** : ajouté à la main dans un groupe, il n'apparaît que dans les feuilles de score.

## Ce que fait l'app

| Jeu | Mode | Détail |
|---|---|---|
| Tarot | suivi des points | 3 à 5 joueurs, règles FFT, graphique d'évolution |
| Skull King | suivi des points | 2 à 8 joueurs, 10 manches, paris / plis / bonus |
| Loup-garou | jeu | 6 à 18 joueurs, chacun sur son téléphone, narration à voix haute par le meneur |
| Dés menteurs | jeu | 2 à 8 joueurs, chacun sur son téléphone (dés secrets), annonces et « Menteur ! » ; classement par ordre d'élimination |

- **Groupes** : on les crée, on y invite avec un code, on peut y ajouter à la main des joueurs sans téléphone (suivi des points uniquement).
  La page du groupe se relit toute seule toutes les 5 s pour voir arriver les amis et les parties lancées.
- **Classement du groupe** et **profil** : points de progression par jeu.
- **Saisons** : un trimestre civil en heure de Paris (T1 janv.–mars … T4 oct.–déc.). Le classement du groupe repart à zéro à chaque
  saison, avec un palmarès des champions (il faut finir en tête avec au moins 3 parties). Aucune gestion manuelle : la saison d'une
  partie est celle de sa date de fin (`src/lib/seasons.ts`, la même règle en SQL et en code).
- **Badges** : calculés à la volée à partir de l'historique des parties terminées, sans table dédiée
  (`src/lib/badges.ts`) ; changer une règle recalcule tout seul. Ils sont affichés sur le profil, avec la progression des badges à venir.
- **Points de progression** : `poids du jeu × max(10, 100 × (n − rang) / (n − 1))`. Poids : tarot 3, Skull King 2, loup-garou 2, dés menteurs 2.
  Au loup-garou, les vainqueurs sont au rang 1 et les autres derniers (points de participation).
- **Installable** sur téléphone (manifeste + icône) ; l'écran reste allumé pendant une partie de loup-garou.

### Loup-garou

Rôles : loup-garou, villageois, voyante, sorcière, chasseur, Cupidon (spéciaux au choix, ~1 loup sur 4).
Le créateur de la partie est le **meneur** : il ne joue pas forcément, son téléphone lit l'histoire et peut
débloquer une étape. L'état complet reste côté serveur ; chaque joueur ne reçoit que sa vue
(`viewFor`), et l'écran se met à jour par sondage léger toutes les 2,5 s (pas de temps réel).
Limites : chaque joueur sur son téléphone (avec un compte ou sans), pas de minuterie.

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis remplis les trois variables
npm run db:migrate           # crée les tables
npm run db:seed              # remplit le catalogue de jeux
npm run dev
```

Variables (voir `.env.example`) :

- `DATABASE_URL` : chaîne de connexion Neon (pooled).
- `NEON_AUTH_BASE_URL` : URL de Neon Auth de la branche.
- `NEON_AUTH_COOKIE_SECRET` : secret des cookies de session (`openssl rand -base64 32`).

**Deux branches Neon** : `production` (utilisée par Vercel) et `dev` (utilisée en local via `.env.local`).
Ne teste jamais de migration directement sur `production`.

## Scripts

| Script | Rôle |
|---|---|
| `npm run dev` | serveur de dev |
| `npm run build` / `npm start` | build et serveur de production |
| `npm test` | tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run db:generate` | génère une migration après modification de `src/db/schema.ts` |
| `npm run db:migrate` | applique les migrations sur la base visée par `DATABASE_URL` |
| `npm run db:studio` | explorateur de la base |
| `npm run db:seed` | insère/met à jour le catalogue de jeux |

## Déploiement

Hébergé sur Vercel, déployé à la main pour l'instant :

```bash
vercel deploy --prod --yes
```

- Les migrations se lancent à part : `DATABASE_URL=<production> npm run db:migrate`.
- **Neon Auth refuse les connexions depuis une adresse inconnue** (« Invalid origin »). Chaque adresse publique de l'app doit
  figurer dans les domaines de confiance de la branche (`neon api /projects/<projet>/branches/<branche>/auth/domains`).
  Aujourd'hui : l'adresse principale `mauvais-joueurs.vercel.app` et l'alias d'équipe de Vercel.
- Les alias et adresses de déploiement de Vercel sont protégés (connexion Vercel requise) : donner aux joueurs l'adresse principale.

## Organisation

```
src/
├─ app/                 pages Next.js (groupes, parties, profil, auth, API de sondage)
├─ db/                  schéma Drizzle, client Neon, seed
├─ games/
│  ├─ catalog.ts        liste des jeux, poids, nombre de joueurs
│  ├─ tarot/            points (règles FFT), formulaire, libellés
│  ├─ skull-king/       points, formulaire
│  ├─ loup-garou/       moteur (machine à états) + vues filtrées par joueur
│  └─ des-menteurs/     moteur des dés menteurs (même principe)
├─ lib/                 accès aux données (groupes, parties, loup-garou), classement, progression, saisons, badges
└─ proxy.ts             demande un joueur (compte ou cookie invité) partout sauf l'accueil, /bienvenue, /auth et /rejoindre
drizzle/                migrations SQL générées
```

Chaque jeu vit dans `src/games/<slug>/` sous forme de fonctions pures testées. Les fonctions de `src/lib/` reçoivent le
joueur qui agit et revérifient son appartenance au groupe : aucune page ne fait confiance au navigateur.

## Particularités de Next.js 16 ici

`cacheComponents` est activé : pas de `export const dynamic`, et tout ce qui lit la session, les cookies, `params` ou
`searchParams` doit être dans un `<Suspense>`. Lance `npx next typegen` si `tsc` ne trouve pas les types `PageProps`.
Voir aussi `AGENTS.md`.

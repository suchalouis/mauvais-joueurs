# Mauvais Joueurs

Web app pour jouer et suivre les scores de jeux de société entre amis.

**Stack** : Next.js (App Router) · TypeScript · Tailwind · Neon Postgres + Drizzle · Vitest · Vercel

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis colle ta DATABASE_URL Neon
npm run db:migrate           # crée les tables
npm run db:seed              # remplit le catalogue de jeux
npm run dev
```

## Scripts

| Script | Rôle |
|---|---|
| `npm run dev` | serveur de dev |
| `npm test` | tests (Vitest) |
| `npm run db:generate` | génère une migration après modification de `src/db/schema.ts` |
| `npm run db:migrate` | applique les migrations sur Neon |
| `npm run db:studio` | explorateur de la base |
| `npm run db:seed` | insère/met à jour le catalogue de jeux |

## Organisation

```
src/
├─ app/            pages Next.js
├─ db/             schéma Drizzle, client Neon, seed
└─ games/
   ├─ catalog.ts   liste des jeux + pondération
   └─ tarot/       calcul des points (règles FFT) + tests
drizzle/           migrations SQL générées
```

Chaque jeu vit dans `src/games/<slug>/` sous forme de fonctions pures testées
(calcul des points, et plus tard moteur de jeu).

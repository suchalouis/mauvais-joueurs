import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { db } = await import("./index");
  const { games } = await import("./schema");
  const { GAMES } = await import("../games/catalog");

  for (const g of GAMES) {
    await db.insert(games).values(g).onConflictDoUpdate({ target: games.slug, set: g });
  }
  console.log(`${GAMES.length} jeux insérés/mis à jour.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

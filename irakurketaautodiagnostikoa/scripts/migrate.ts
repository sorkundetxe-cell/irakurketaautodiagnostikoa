// Migrazio ez-suntsitzaileak aplikatzen ditu (drizzle/ karpetako SQL fitxategiak).
// Deploy bakoitzean exekutatu: npm run db:migrate
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
  console.log("Migrazioak aplikatuta.");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

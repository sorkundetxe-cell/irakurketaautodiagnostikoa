// Migrazio ez-suntsitzaileak aplikatzen ditu (drizzle/ karpetako SQL fitxategiak).
// Deploy bakoitzean automatikoki exekutatzen da ("npm run build:deploy").
//
// Lehen administratzailea: ADMIN_EMAIL eta ADMIN_PASSWORD ingurune-aldagaiak jarrita badaude
// eta oraindik administratzailerik ez badago, sortu egiten da. Sortu ondoren, kendu ADMIN_PASSWORD
// hosting-eko aldagaietatik.
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { BUNDLED_TESTS } from "../src/data/probak";
import { testImportSchema } from "../src/lib/testImport";
import { insertTest } from "../src/lib/testStore";
import { pool as appPool } from "../src/db";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL falta da.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrazioak aplikatuta.");

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const existing = await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.role, "ADMIN") });
    if (existing) {
      console.log("Administratzailea badago jada. Kendu ADMIN_PASSWORD aldagaia hosting-etik.");
    } else if (password.length < 10) {
      throw new Error("ADMIN_PASSWORD gutxienez 10 karakterekoa izan behar da.");
    } else {
      await db.insert(schema.staffUsers).values({
        email,
        name: process.env.ADMIN_NAME?.trim() || "Administratzailea",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(password, 12),
      });
      console.log(`Administratzailea sortuta: ${email}. Orain kendu ADMIN_PASSWORD hosting-eko aldagaietatik.`);
    }
  }

  // Biltegian prest dauden probak (src/data/probak): oraindik ez badaude, automatikoki inportatu
  const titles = new Set((await db.query.tests.findMany({ columns: { title: true } })).map((t) => t.title));
  let added = 0;
  for (const b of BUNDLED_TESTS) {
    const p = testImportSchema.safeParse(b.data);
    if (!p.success) {
      console.warn(`Proba baliogabea (${b.file}): ${p.error.errors[0]?.message}`);
      continue;
    }
    if (titles.has(p.data.title)) continue;
    await db.transaction((tx) => insertTest(p.data, null, tx as never));
    added++;
  }
  if (added) console.log(`${added} proba berri inportatuta biltegitik.`);

  await pool.end();
  await appPool.end().catch(() => undefined);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

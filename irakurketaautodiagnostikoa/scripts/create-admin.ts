// Plataformako administratzailea sortzen du (ikastetxeen altak onartzeko eta probak inportatzeko).
// Erabilera: npm run admin:create -- izena@domeinua.eus "Izen Abizena"
// Pasahitza terminalean eskatzen da (ez da historian gordetzen).
import bcrypt from "bcryptjs";
import { createInterface } from "readline";
import { db, pool, schema } from "../src/db";
import { passwordSchema } from "../src/lib/validation";

async function ask(q: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((r) => rl.question(q, (a) => { rl.close(); r(a); }));
}

async function main() {
  const [email, name] = process.argv.slice(2);
  if (!email || !name) throw new Error('Erabilera: npm run admin:create -- email@domeinua.eus "Izena"');
  const password = process.env.ADMIN_PASSWORD ?? (await ask("Pasahitza (gutxienez 10 karaktere): "));
  passwordSchema.parse(password);
  await db.insert(schema.staffUsers).values({
    email: email.toLowerCase(),
    name,
    role: "ADMIN",
    passwordHash: await bcrypt.hash(password, 12),
  });
  console.log(`Administratzailea sortuta: ${email}`);
  await pool.end();
}
main().catch(async (e) => { console.error(e.message ?? e); await pool.end(); process.exit(1); });

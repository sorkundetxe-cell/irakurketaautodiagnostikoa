# Produkzioan argitaratzea

Aplikazioak bi pieza behar ditu: **Node.js zerbitzari bat** (Next.js) eta **PostgreSQL datu-base bat**.

## 1. Hornitzailea aukeratzean egiaztatu beharrekoak
Adingabeen datuak direnez (DBEO/RGPD):
- [ ] Datu-basea eta zerbitzaria **Europar Batasuneko eskualdean** daude.
- [ ] Hornitzaileak **datu-tratamenduaren kontratua (DPA)** sinatzen du.
- [ ] **Babeskopia automatikoak** eta leheneratzeko aukera (gutxienez 7-30 egun; *point-in-time recovery* hobe).
- [ ] TLS/HTTPS derrigorrezkoa, datu-basera konexioa `sslmode=require`.
- [ ] Ikastetxeen edo Hezkuntza Sailaren datuen babeserako ordezkariak (DPO) onartu du.

Aukera ohikoak: PostgreSQL kudeatua (adib. Neon, Supabase, Scaleway, OVHcloud…) + Node aplikazioa (adib. Vercel, Render, Railway, Scaleway, edo Docker onartzen duen edozein). Hezkuntza Sailaren edo ikastetxearen azpiegitura ere erabil daiteke `Dockerfile`-arekin. **Egiaztatu hornitzaile bakoitzaren eskualdea eta baldintzak kontratatu aurretik.**

## 2. Ingurune-aldagaiak
| Aldagaia | Adibidea |
|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `APP_URL` | `https://irakurketa.zure-domeinua.eus` (gonbidapen-estekak sortzeko) |
| `NODE_ENV` | `production` |

## 3. Hosting doakoetan (terminalik gabe)
Hosting-aren konfigurazioan:
- **Root Directory**: `irakurketaautodiagnostikoa` (kodea azpikarpetan badago)
- **Build Command**: `npm run build:deploy` → migrazioak aplikatu eta gero eraiki
- Ingurune-aldagaiak: `DATABASE_URL`, `APP_URL`, eta **lehen aldiz bakarrik** `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥10 karaktere), `ADMIN_NAME`.

- `PIN_KEY` (aukerakoa, gomendatua): 32 karaktereko ausazko testua. Ikasleen PINak zifratuta gordetzen ditu, zuzendaritzak ikusi ahal izateko. **Ez aldatu behin jarrita**: aldatuz gero, gordetako PINak ezin izango dira irakurri (ikasleek PIN zaharrarekin sartzen jarraituko dute, baina zuzendaritzak berriak sortu beharko ditu ikusteko).

Lehen argitalpenaren ondoren administratzailea sortuta egongo da: **kendu `ADMIN_PASSWORD`** aldagaietatik eta sartu aplikazioan.

## 3b. Lehen aldiz (terminala baduzu)
```bash
npm ci
npm run db:migrate
npm run build
npm run admin:create -- zure.helbidea@domeinua.eus "Zure Izena"   # pasahitza eskatuko du
npm start
```
Ondoren: sartu administratzaile gisa → ikastetxeek `/erregistratu` orritik alta eskatzen dute → zuk onartzen dituzu → zuzendaritzak irakasleak gonbidatzen ditu → **Probak** atalean inportatu probak (`examples/` ereduak).

## 4. Deploy bakoitzean
```bash
npm ci && npm run db:migrate && npm run build && npm start
```
**Inoiz ez** exekutatu produkzioan: `db:seed:demo`, `drizzle-kit push`, `DROP`, `TRUNCATE`. CI-k (`.github/workflows/ci.yml`) migrazio suntsitzaileak blokeatzen ditu.

## 5. Babeskopiak
Hornitzailearen babeskopia automatikoez gain, gomendatua da kanpoko kopia bat:
```bash
DATABASE_URL=... BACKUP_DIR=/bide/seguru bash scripts/backup.sh   # egunero (cron)
pg_restore --clean --if-exists -d "$DATABASE_URL" fitxategia.dump # leheneratzeko
```
Babeskopiak **zifratuta** eta EBn gorde. Hilean behin, probatu leheneratzea datu-base huts batean.

## 6. Docker
```bash
docker build -t irakurketa .
docker run -p 3000:3000 -e DATABASE_URL=... -e APP_URL=... irakurketa
```
Edukiontziak abiaraztean migrazioak aplikatzen ditu.

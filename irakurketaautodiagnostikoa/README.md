# Irakurketa Autodiagnostikoa

Euskal Herriko ikastetxeentzako tresna: ikasleen **irakurketa-ulermena** ebaluatzeko, errefortzu-beharrak identifikatzeko eta **ikasturtez ikasturteko bilakaera** (LH1 → DBH4) jarraitzeko.

## Zer egiten du

| Rola | Zer egin dezake |
|---|---|
| **Ikaslea** | Kode + PIN bidez sartu, irakasleak irekitako proba egin (erantzunak automatikoki gordetzen dira), bere emaitzak ikusi. Saioa bidaltzean ixten da (gailu partekatuak). |
| **Irakaslea** | Esleituta dituen taldeak: proba-saioak ireki/itxi, galdera irekiak errubrikarekin zuzendu, gelaren argazkia, ikasleen fitxa eta ibilbidea, esku-hartzeak erregistratu, txostenak (inprimatu/PDF) eta CSV. |
| **Zuzendaritza** | Irakaslearen guztia ikastetxe osorako + ikasturteak, taldeak, irakasleen gonbidapenak eta esleipenak, mailaz igotzea (LH6 → DBH1 barne), jarduera-erregistroa. |
| **Administratzailea** | Ikastetxeen alta-eskaerak onartu/eten, probak inportatu (JSON). |

### Diseinu-printzipioak
- **Ikasle-kode iraunkorrak**: `010185-7K3QM`. Ez dute mailarik ez izenik; ikasle berak kode bera du LH1etik DBH4ra. Maila eta taldea ikasturte bakoitzeko *matrikulan* gordetzen dira.
- **Ez da izen-abizenik gordetzen.** Kodearen eta ikaslearen arteko lotura ikastetxeak gordetzen du, plataformatik kanpo.
- **Ikasturteak automatikoak**: uneko ikasturtea irailaren 1ean aldatzen da. Aurrekoak irakurtzeko daude; zuzendaritzak aurreko edo hurrengo ikasturteak sor ditzake.
- **A/B bertsio baliokideak**: hasierako proban A, esku-hartzearen ondorengoan B (galderak gogoratzeagatiko “hobekuntza” saihesteko).
- **Eskala komuna**: Hasierakoa (<40) · Garatzen (40-59) · Lortua (60-79) · Aurreratua (≥80); errefortzua <50%.
- **Ortografia bereizita**: idatzizko erantzunetan ez du ulermen-notan eraginik (“idazmen-oharra” aparte).
- **Datuak ez dira galtzen**: ezabatze bigunak, migrazio ez-suntsitzaileak (CI-k egiaztatzen du), babeskopia-scripta.
- **Baimenak zerbitzarian**: `schoolId` ez da inoiz eskaeratik hartzen. Ikus [docs/segurtasuna.md](docs/segurtasuna.md).

## Teknologia
Next.js 14 (App Router) · TypeScript · PostgreSQL · Drizzle ORM · Tailwind CSS. Interfazea euskaraz.

## Garapena (ordenagailu lokalean)
```bash
npm install
cp .env.example .env          # DATABASE_URL zure PostgreSQL lokalera
npm run db:migrate            # taulak sortu
npm run db:seed:demo          # demo-datuak (fiktizioak) — GARAPENEAN BAKARRIK
npm run dev                   # http://localhost:3000
```
Demo-kontuak: `zuzendaritza@demo.eus`, `irakaslea@demo.eus`, `admin@demo.eus` (pasahitza seed-ak inprimatzen du). Ikasleen kodeak eta PINak ere bai.

## Produkzioan argitaratzea
Ikus **[docs/hosting.md](docs/hosting.md)** — urratsez urrats.

## Probak
- Formatua: [docs/proba-formatua.md](docs/proba-formatua.md) · Adibideak: `examples/`
- Adibideetako testuak eta galderak **adibideak dira**; ikastetxeek edo arloko adituek baliozkotutako probekin ordezkatu behar dira.

## Komandoak
| Komandoa | Zertarako |
|---|---|
| `npm run db:generate` | Eskema aldatu ondoren migrazio berria sortu (`drizzle/`) |
| `npm run db:migrate` | Migrazioak aplikatu (deploy bakoitzean) |
| `npm run admin:create -- email "Izena"` | Plataformako administratzailea sortu |
| `npm run db:backup` | Babeskopia (`pg_dump`) |
| `npm test` · `npm run typecheck` | Probak eta tipoen egiaztapena |

## Lizentzia eta datuak
Biltegi honetan **kodea** bakarrik dago. Ez igo inoiz `.env` fitxategirik, datu-base dumprik edo ikasleen daturik.

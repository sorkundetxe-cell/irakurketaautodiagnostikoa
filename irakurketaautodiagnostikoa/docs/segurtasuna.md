# Segurtasuna eta baimenak

## Arau nagusiak
1. Baimen guztiak **zerbitzarian** egiaztatzen dira (`src/lib/access.ts`, `src/lib/auth.ts`). Interfazeak ezkutatzeak ez du babesten.
2. `schoolId` **ez da inoiz** URLtik edo formulariotik hartzen: saioko erabiltzailearena erabiltzen da.
3. Saioak datu-basean gordetzen dira (token-aren hash-a). Erabiltzailea desaktibatzean edo PINa berrezartzean, saioak ezabatzen dira.
4. Ikasleari ez zaio inoiz bidaltzen erantzun zuzena, errubrika edo eredu-erantzunik.

## Baimen-taula
| Bidea | Ikaslea | Irakaslea | Zuzendaritza | Admin | Saiorik gabe |
|---|---|---|---|---|---|
| `/ikaslea`, `/ikaslea/proba/[id]` | ✅ bere taldeko saio irekiak | ↪ | ↪ | ↪ | ↪ login |
| `/irakasle/*` (taldeak, saioak, fitxak, txostenak) | ↪ | ✅ esleitutako taldeak | ✅ ikastetxe osoa | ↪ | ↪ login |
| `/irakasle/ikastetxea/*` | ↪ | ↪ | ✅ | ↪ | ↪ login |
| `/admin/*` | ↪ | ↪ | ↪ | ✅ | ↪ login |
| `GET /api/esportatu` | 403 | ✅ esleitutako taldeak | ✅ ikastetxea | 403 | 401 |
| Server actions (`src/app/**/actions.ts`) | bakoitzak rola + sarbidea egiaztatzen du | | | | |

Beste talde/ikastetxe bateko baliabide bat eskatzean **404** itzultzen da (ez da existitzen den ala ez erakusten).

## Saioak eta pasahitzak
- Langileak: 8 orduko saioa. Pasahitza ≥ 10 karaktere, bcrypt (12).
- Ikasleak: **2 orduko** saioa, eta proba bidaltzean automatikoki ixten da. PINa 6 digitu, ausazkoa, ahulak baztertuta (123456, 111111…).
- Saiakera-muga: 5 huts 15 minututan kontu bakoitzeko, 30 IP bakoitzeko → blokeoa 15 minutuz.
- Cookie-ak: `httpOnly`, `secure` (produkzioan), `sameSite=lax`.

## Alta-fluxua
- Ikastetxeek alta **eskatzen** dute → `PENDING` → administratzaileak egiaztatu eta onartzen du.
- Irakasleak **gonbidapen-esteka** bakarrez eta iraungikorrez (7 egun) bakarrik sartzen dira. Ez dago kode publikorik.

## Auditoria
`audit_logs` taulan: saio-hasierak, fitxa/txosten ikustaldiak, CSV deskargak, zuzenketak, aldaketak. Zuzendaritzak *Ikastetxea* orrian ikusten ditu.

## Goiburuak
`X-Frame-Options: DENY`, `nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`. CSV esportazioak formula-injekzioa saihesten du.

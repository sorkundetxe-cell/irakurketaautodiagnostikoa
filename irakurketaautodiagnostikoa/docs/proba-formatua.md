# Proben formatua (JSON)

Proba bakoitzak `A` bertsioa du (hasierako proba) eta, aukeran, `B` bertsio baliokide bat (esku-hartzearen ondorengoa: zailtasun bera, testu eta galdera desberdinak). `B` ez badago, ondorengo proban `A` erabiltzen da.

```json
{
  "title": "Irakurketa-ulermena DBH2",
  "description": "aukerakoa",
  "stage": "DBH",            // "LH" edo "DBH"
  "grade": 2,                // maila zehatza, edo null etapa osorako
  "language": "eu",          // "eu", "es" edo "en"
  "skill": "IRAKURMENA",     // "IRAKURMENA" (lehenetsia) edo "ENTZUMENA"
  "forms": {
    "A": {
      "passages": [ { "title": "…", "body": "…" } ],
      "questions": [
        {
          "type": "SINGLE_CHOICE",
          "dimension": "LITERALA",
          "passage": 0,       // aukerakoa: zein testuri dagokion (indizea)
          "prompt": "…",
          "options": [ { "id": "a", "text": "…" }, { "id": "b", "text": "…" } ],
          "correctOptionId": "b"
        },
        {
          "type": "OPEN",
          "dimension": "INFERENTZIALA",
          "prompt": "… Azaldu zure hitzekin eta esan testuko zein zatitan oinarritzen zaren.",
          "rubric":       { "3": "…", "2": "…", "1": "…", "0": "…" },
          "modelAnswers": { "3": "…", "2": "…", "1": "…", "0": "…" }
        }
      ]
    },
    "B": { "passages": [ … ], "questions": [ … ] }
  }
}
```

**Dimentsioak:** `LITERALA`, `GLOBALA`, `INFERENTZIALA`, `KRITIKOA` (ulermena) eta `FONETIKA`, `FONOLOGIA`, `IZENDAPENA`, `JARIOA` (LHko irakurketa-prozesua).

## Errubrika orokorra (0-3)
| | |
|---|---|
| **3 · Osoa** | Zuzena, osoa eta testuko ebidentziaz arrazoitua, bere hitzekin. |
| **2 · Partziala** | Zuzena baina osatugabea edo justifikaziorik gabe. |
| **1 · Minimoa** | Azalekoa, kopiatua edo galdera ez du benetan erantzuten. |
| **0 · Okerra** | Okerra, testutik kanpokoa edo hutsik (hutsik dagoena automatikoki 0). |

## Galdera onak idazteko
- Ez egin testutik hitz bat kopiatuz erantzun daitekeen galderarik (literalak izan ezik).
- Inferentzialak eta kritikoak: eskatu beti **arrazoia** eta **testuko ebidentzia**.
- Ortografia ez da ebaluatzen ulermenean.
- A eta B bertsioek egitura bera izan behar dute (galdera kopurua eta dimentsio bakoitzeko galderak).

## Benetako probak
`probak/` karpetan: *Azken partida* (eu), *El cuaderno de la taquilla 27* (es), *The Lost Dog at the Beach* (en). Administratzaile gisa → **Probak** → itsatsi fitxategiaren edukia → **Inportatu**.

## Entzumen-probak

`"skill": "ENTZUMENA"` duten probetan, irakasleak entzungaia gelan jartzen du. `passages` aukerakoa da: jarriz gero,
entzungaiaren **transkripzioa** da, eta irakasleak bakarrik ikusten du zuzentzean; ikasleari ez zaio inoiz bidaltzen.
Ikus `examples/entzumena-adibidea-eu.json`.

Talde-orrian eta gelako txostenean, irakurmena eta entzumena aparte ikusten dira (hizkuntza bakoitzean), eta bien
arteko alderaketa bat dago: entzunda ulertu baina irakurrita ez → irakurketa bera landu; bietan baxua → ulermena.

## Paperean egindako probak

Saioa irekitzean **Paperetik pasatzeko** aukera markatuz gero, ikasleek ez dute testua pantailan ikusten: galderak
bakarrik, paperean jarritako erantzunak kopiatzeko.

## Testu bat baino gehiago

Proba batek testu bat baino gehiago izan ditzake (`passages` zerrendan); galdera bakoitzak `"passage": 0`, `1`…
adierazten du zein testuri dagokion. Emaitza proba osoarena da.

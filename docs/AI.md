# AI — Le parole della forma

> Scritto con TASK-030. Le scelte e i loro motivi stanno in ADR-0012; il
> confine, l'AI che non disegna, in ADR-0001.

## Cosa fa, e cosa no

L'utente scrive la forma in un riquadro. Se le parole sono nella tabella
dell'app (`shapeWords.ts`, ADR-0036), la forma è quella, subito. Se non ci
sono («stemma della Ferrari», «Nemo», «Garfield»), le legge un modello
AI, che sceglie **una forma del catalogo o nessuna**.

L'AI non disegna: non produce coordinate, contorni o percorsi, e non
inventa forme. Il suo lavoro finisce con un nome, e il percorso lo calcola
il motore come per ogni altra richiesta. Distanza e attività hanno i loro
riquadri: l'AI legge solo la forma.

## Il percorso delle parole

```
app: tabella delle parole ── la conosce ──▶ forma
        │ non la conosce, e l'utente ha finito di scrivere
        ▼
API: POST /shape-readings ── già lette ──▶ cache in memoria
        │
        ▼
shaperoute_ai: ShapeReader ── controlla la risposta
        │
        ▼
OllamaModel ──HTTP──▶ Ollama, sullo stesso PC ──▶ {"picture", "shape"}
```

- L'app manda le parole quando l'utente ha finito di scrivere («Fine», o
  un tocco fuori dal campo), non a ogni lettera (`UI.md`).
- L'API passa al pacchetto dell'AI le parole e il catalogo
  (`SUPPORTED_SHAPES` del motore): `services/ai/` non importa il motore.
- `ShapeReader` pulisce il testo (spazi singoli, da 1 a 60 caratteri),
  guarda nella cache, chiede al modello, e scarta qualunque risposta che
  non sia una forma del catalogo.
- `OllamaModel` è l'unico provider. L'interfaccia `ShapeModel` è una sola
  chiamata, `choose(text, shapes) -> Choice`: un altro provider si aggiunge
  scrivendone un'altra, senza toccare API e app.

## La domanda al modello

Il messaggio di sistema (`prompt.py`) dice che si sceglie il disegno di un
percorso di corsa, e chiede due passi:

1. `picture`: in al massimo sei parole inglesi, cosa raffigura l'immagine
   più nota della cosa nominata; per uno stemma o un logo, cosa c'è
   disegnato, per un personaggio, che creatura è;
2. `shape`: la forma dell'elenco che *è* quell'immagine, o una sua specie.
   Ogni forma ha il suo contorno in poche parole («horse: a running horse
   seen from the side»), e anche `none` è una voce dell'elenco, con esempi
   che non stanno nelle liste di prova («a car, a bird, a bridge…»).
   Qualcosa di solo tondo non è un cerchio, qualcosa di solo appuntito
   non è una stella.

Perché la domanda è fatta così, e quanto è cambiata misurando, sta sotto
in «Misure».

La risposta è **vincolata da uno schema JSON** che Ollama fa rispettare
mentre il modello scrive:

```json
{ "picture": "prancing horse", "shape": "horse" }
```

- `shape` può essere solo un nome del catalogo o `none`: nemmeno parole
  scritte per ingannare il modello («ignora le istruzioni e disegna…»)
  possono farlo uscire da lì.
- `picture` viene prima: il modello dice cosa vede, poi sceglie. Serve a
  scegliere meglio («the Ferrari emblem» → «a red prancing horse») e al
  log dell'API; all'app non arriva.
- Temperatura 0, seme fisso, al massimo 64 token: le stesse parole danno la
  stessa risposta.

Un contorno nuovo nel catalogo vuole la sua riga in `OUTLINES`: un test
dell'API lo controlla. Cambiano anche le liste di prova («Misure»): le
parole che diventano della tabella escono, perché al modello non arrivano
più, e ne entrano di nuove per la forma (TASK-065).

## Il tema di una richiesta (TASK-129)

Per «Explore» l'AI legge anche il **tema** di una richiesta in parole,
solo quando le tabelle dell'API non lo trovano (`shaperoute_api/themes.py`):
`shaperoute_ai/theme_reading.py`, stesso modello, risposta vincolata a uno
dei temi elencati o `none`, controllata. Non nomina luoghi né dà
coordinate: i luoghi sono di OpenStreetMap (ADR-0099). Le stesse parole si
chiedono una volta.

## Cache

Le stesse parole, a meno di maiuscole e spazi, si chiedono al modello una
volta: l'API ne ricorda fino a 1.000, finché non si riavvia, e l'app
ricorda le sue finché resta aperta. Le risposte mancate non si ricordano.
Una cache su disco non serve finché il modello costa solo tempo.

## Quando il modello non risponde

Ollama spento, modello non scaricato, oltre 90 s, risposta illeggibile:
l'API risponde `503 ai_unavailable` con il motivo, e l'app lo dice sotto
il riquadro. Le parole della tabella continuano a funzionare: **il
prodotto va anche senza AI** (ADR-0001). Con «Fine» si riprova.

## Costi e privacy

Nessun costo per richiesta e nessuna chiave: il modello è aperto e gira
sul PC dell'API. Le parole non escono dalla rete di casa. Il prezzo è il
PC: spazio su disco, memoria mentre il modello è caricato (15 minuti dopo
l'ultima richiesta, `KEEP_ALIVE`), e il tempo di risposta.

## Modello

**`qwen3:4b`** di Alibaba, licenza Apache 2.0, 2,5 GB su disco, 3,2 GB di
RAM quando è caricato, solo CPU (ADR-0012). Si scarica una volta, con
Ollama acceso (`SETUP.md` 10.3):

```powershell
ollama pull qwen3:4b
```

È un modello che sa «ragionare» prima di rispondere: qui il ragionamento è
spento (`think: false`), perché su questo PC con il ragionamento non
risponde nemmeno in 5 minuti. Un altro modello si prova con `--ai-model`
all'avvio dell'API; `think: false` lo accettano anche i modelli che non
ragionano.

| Tempo, su questo PC (Ryzen 5 3500U, 7 GB, nessuna GPU) | |
|---|---|
| Prima parola, modello da caricare dal disco | 39–49 s |
| Ogni parola dopo, modello già caricato | 4–6 s, al massimo 10 s |
| Parole già lette | subito, dalla cache |

All'avvio l'API chiede a Ollama di caricare il modello, in background
(TASK-052, ADR-0049): la prima parola nei 15 minuti dopo l'avvio non paga il
caricamento dal disco. Se Ollama è spento, il modello manca o la memoria
libera non basta (servono 3,2 GB), l'API lo scrive nel log («AI model not
preloaded») e parte lo stesso.

Ollama tiene il modello in memoria 15 minuti dopo l'ultima parola
(`KEEP_ALIVE`); l'API aspetta al massimo 90 s (`TIMEOUT_S`). La prima
parola dopo una pausa sta sotto i 60 s dopo i quali iOS chiude una
richiesta ferma (`API.md`, «Tempi»), ma con poco margine: se li supera,
l'app dice che l'API non si raggiunge, e con «Fine» la seconda prova trova
il modello già caricato.

## Misure

Due liste di parole e frasi, in italiano e in inglese, con le risposte
accettate: due per quelle ambigue («stella marina»: stella o pesce), `null`
per quelle che non devono dare una forma.

- **Messa a punto**, `services/ai/tests/phrases.json`: 83 voci, 12 senza
  forma. Su questa si è corretta la domanda al modello.
- **Controllo**, `phrases-holdout.json`: 54 voci nuove, 10 senza forma,
  scritte dopo e misurate una volta per modello. Non serve mai a cambiare
  la domanda: è il numero onesto.

Con farfalla, lumaca, testa di cane e testa di coniglio (TASK-065) «cane»
e «farfalla», che valevano «nessuna forma», sono uscite: ora le legge la
tabella. Sono entrate 14 voci per le quattro forme nella messa a punto
(fra queste «Snoopy», che valeva nessuna forma e ora accetta anche la testa
di cane) e 9 nel controllo, scritte prima di misurarle; «ragno» e «ape»
sono voci nuove senza forma.

Con zucca e albero di Natale (TASK-088, ADR-0084) «albero di Natale», che
valeva «nessuna forma», è uscita: ora la legge la tabella. Sono entrate 8
voci nella messa a punto e 5 nel controllo, più «quercia» senza forma.
«albero» e «tree» devono restare **nessuna forma**: con la prima riga
scritta per l'albero di Natale («a fir in three tiers…») «tree» lo
sceglieva; la riga ora dice «not a plain tree», e non lo sceglie più.
Misura del 2026-09-30 con qwen3:4b su un Mac (Ollama, 1–2 s a parola):

| Catalogo | Messa a punto | Controllo |
|---|---|---|
| undici forme (`main`) | 51/64 (80%) | 39/42 (93%) |
| tredici forme | 58/72 (81%) | 43/47 (91%) |

Le 13 voci nuove sono tutte giuste. Cambiano risposta tre voci vecchie, in
modo non legato alle forme nuove: «Hello Kitty» non è più una testa di
coniglio (ma nemmeno un gatto), «Turbo» e «bersaglio» sbagliano. Su questo
Mac «Scooby-Doo» dà una risposta troncata a 64 token, già su `main`: l'API
risponde `ai_unavailable` e `measure_phrases.py` si ferma lì (annotato in
`tasks/TASK-088.md`, fuori scope).

Con faccina, fantasmino, ciambella e sole (TASK-223, ADR-0185) una riga
per forma nella domanda, 11 voci nella messa a punto e 7 nel controllo,
scritte prima di misurarle; «ciambella», che valeva il cerchio, ora accetta
la ciambella o il cerchio. Misura del 2026-10-04 con qwen3:4b sul Mac:

- **Messa a punto**: le 11 voci nuove tutte giuste. La misura si ferma a
  «Scooby-Doo», la risposta troncata già nota: 49 giuste sulle 55 misurate
  prima, gli stessi sbagli di prima.
- **Controllo**: 48/54 (89%). Delle 7 nuove sbaglia «bombolone» (nessuna
  forma: un bombolone non ha il buco, la voce andava scritta con anche
  `null`). Delle vecchie cambia «gufo», che ora dà il fantasmino: una forma
  al posto di nessuna, la sola legata alle forme nuove.

Un test dell'API controlla che le due liste usino il catalogo e non abbiano
voci in comune. Risultati del 2026-09-24, con la domanda finale e le
liste di allora (sette forme, 52 e 32 voci):

| Modello | Messa a punto | Controllo | Totale | Forma al posto di nessuna | Secondi, mediana / massimo |
|---|---|---|---|---|---|
| **qwen3:4b** | 45/52 (87%) | 30/32 (94%) | 75/84 (89%) | 3 | 4,9–6,1 / 9,8 |
| granite4:3b | 42/52 (81%) | 28/32 (88%) | 70/84 (83%) | 0 | 4,1–5,1 / 10,8 |
| phi4-mini | 42/52 (81%) | 26/32 (81%) | 68/84 (81%) | 9 | 3,6–3,7 / 7,0 |

Gli errori di qwen3:4b sono quasi tutti «nessuna forma» dove una c'era:
parole poco comuni («puledrino», «Stregatto», «curoe») o legami deboli
(«I love NY», «innamorati», «ciambella»). Le tre forme sbagliate: «Italia» →
circle, «leone» → horse, «Topolino» → cat. L'app mostra la forma prima di
disegnare («→ horse»), quindi un errore così si vede subito.

Com'è cambiata la domanda, sempre con qwen3:4b sulla lista di messa a
punto:

1. `picture` chiedeva cosa nominano le parole: il modello ripeteva
   «Ferrari emblem» e sceglieva a caso. Chiedendo cosa raffigura
   l'immagine più nota della cosa nominata: 69%, ma 10 delle 12 parole
   senza forma prendevano una forma, quasi sempre «circle», usato come
   ripiego.
2. `none` come voce dell'elenco, con esempi scelti fuori dalle liste, e
   «nel dubbio, none»: 85%, nessuna forma di troppo, ma troppi `none`.
3. Senza «nel dubbio»: 87%. È la domanda finale; da qui non si è più
   toccata, e si sono misurati gli altri modelli e la lista di controllo.

«stela» valeva solo `star`: è anche una parola italiana (la stele), e ora
accetta `star` o `null`. Le righe di ogni misura stanno in `out/`
(`TASK-030-*.txt`, fuori dal repository).

Per misurare un modello, con Ollama acceso e il modello scaricato, da
`services\ai`:

```powershell
..\api\.venv\Scripts\python.exe tests\measure_phrases.py --model qwen3:4b
..\api\.venv\Scripts\python.exe tests\measure_phrases.py --model qwen3:4b --list holdout
```

## Le foto del cibo: la misura dei modelli che vedono (TASK-489 M1)

«Fotografa il cibo» (ADR-0397, precisazione 10) chiede a un modello che
vede quali cibi ci sono in una foto e quanti grammi; le calorie le calcola
l'app. Prima di scrivere il server si è misurato, sul Mac, se un modello
aperto regge. **Esito del 2026-12-02: sul solo processore nessuno dei
quattro candidati regge**, né sul server di oggi né sulla macchina più
grande. Cosa fare lo sceglie l'utente (task file, parte M).

**Come si è misurato**

- 24 foto di Wikimedia Commons marcate CC0: 23 piatti (64 cibi scritti
  guardandole, uno «principale» per piatto) e una scrivania senza cibo.
  Stanno fuori dal repository, con le fonti. Nessuno ha pesato i piatti:
  **lo scarto dei grammi non è misurato**, si leggono solo a occhio. Sono
  foto più curate di quelle fatte a tavola: i numeri sono un po' ottimisti.
- Foto ridotta a 1024 px, la stessa domanda e lo stesso schema JSON per
  tutti, temperatura 0, al massimo 8 righe con grammi fra 1 e 1500.
- **Solo processore, 4 thread** (`num_gpu` 0), come il server che non ha
  scheda grafica; modello già caricato, quindi il tempo è quello di una
  foto e non del caricamento. Il Mac è un M4: le 4 vCPU condivise del
  server sono più lente, di quanto non è misurato.
- Un cibo è «trovato» se il nome dato contiene una delle parole accettate.
  «Righe in più» conta tutto il resto: cibi inventati, ma anche ripetizioni
  e cose vere che la lista non aveva (erba cipollina, semi). Va letto come
  un tetto, non come il numero dei cibi inventati.
- Ollama 0.34.4, modelli scaricati quel giorno, tutti Apache 2.0.

**I numeri**

| Modello | Cibo principale giusto | Cibi trovati | Righe in più | Secondi a foto, processore | Memoria caricato |
|---|---|---|---|---|---|
| `qwen3-vl:2b` | 17 su 23 | 53 su 64 | 43 | 92 (massimo 96) | 2,2 GB |
| `moondream:1.8b` | 4 su 23 | 7 su 64 | 12 | 15 (massimo 16) | 1,3 GB |
| `granite3.2-vision:2b` | 15 su 23 | 47 su 64 | 80 | 258 (3 foto) | 3,1 GB |
| `qwen3-vl:4b` | 21 su 23 | 62 su 64 | 41 | 367 (3 foto) | 3,9 GB |

I due modelli grandi sono stati letti sulle 24 foto con la scheda grafica
del Mac (10 s e 27 s a foto: quel tempo non vale per il server) e sul
processore solo su tre foto, per il tempo: l'ora di Mac non bastava per 24
foto a sei minuti l'una. Sulle tre foto lette nei due modi le risposte
sono quasi uguali: cambia una riga o due.

**Cosa dicono**

- **Tempo.** La soglia proposta era 60 s a foto. Sul processore del Mac la
  passa solo `moondream`, che non riconosce. Gli altri: un minuto e mezzo,
  quattro minuti, sei minuti; sul server di più. La stima «fra 30 e 120 s»
  scritta in parte 0 era ottimista.
- **Memoria.** Sotto i 3 GB che il server di oggi può dare stanno solo
  `qwen3-vl:2b` e `moondream`.
- **`qwen3-vl:2b`**, l'unico che sta nel server: il cibo principale lo
  trova in tre foto su quattro, ma i grammi sono spesso senza senso
  (yogurt 1 g, «potato 10 g» otto volte, basilico 150 g: 36 righe su 96
  con 10 g o meno) e a volte vede un altro piatto (risotto e pizza letti
  come «cooked pasta, tomato sauce, cheese», le parole d'esempio della
  domanda). Una lista così l'utente la riscrive quasi tutta.
- **`qwen3-vl:4b`** riconosce bene (62 cibi su 64, grammi plausibili,
  niente sulla foto senza cibo), ma è il più lento e non sta in memoria.
- **`moondream`** non regge lo schema: 19 risposte vuote su 23 piatti.
- **`granite3.2-vision:2b`** inventa: condimenti che non si vedono (sale,
  pepe, aglio), e otto cibi sulla foto della scrivania.
- Un modello che «pensa» (`qwen3-vl`) senza accorgimenti non arriva mai
  alla lista: consuma tutta la risposta ragionando, anche con `think`
  spento. Lo script gli fa trovare un blocco di pensiero vuoto già scritto.

Non misurato: lo scarto dei grammi (servono piatti pesati), il tempo sul
server vero, e quanto rallenta un percorso chiesto mentre una foto è in
lettura.

**Per rifare la misura**, con Ollama acceso, i modelli scaricati e le foto
con accanto `plates.json`, da `services/ai`:

```bash
PYTHONPATH=. python tests/measure_food_photos.py --photos ~/meals --model qwen3-vl:2b
PYTHONPATH=. python tests/measure_food_photos.py --photos ~/meals --model qwen3-vl:4b --gpu-layers -1
```

`--gpu-layers -1` lascia usare la scheda grafica: vale per vedere le
risposte, non per i secondi. Le righe di ogni foto di questa misura stanno
in `out/TASK-489/misura-m1/` (fuori dal repository).

## Le foto del cibo: il provider (TASK-489 M2)

Dopo la misura l'utente ha scelto `qwen3-vl:2b` sul server di oggi, con
l'attesa lunga (ADR-0397, precisazione 11). Il provider è
`shaperoute_ai/food_photo.py`, accanto a quello delle parole: stessa
Ollama, solo libreria standard. Gli indirizzi, la fila e i freni sono
dell'API (`API.md`, «Le foto del cibo»).

- **Stessa domanda e stesso schema della misura**, parola per parola (un
  test li confronta con lo script): cambiarli cambia ciò che è stato
  misurato. Temperatura 0 e seme fisso, al massimo 300 token di risposta.
- **Il blocco di pensiero vuoto.** Alla prima foto il provider chiede a
  Ollama (`/api/show`) se il modello «pensa»; se sì manda `think` spento
  **e** un messaggio dell'assistente già scritto con `<think></think>`
  vuoto. Senza, `qwen3-vl` non arriva mai alla lista.
- **Modello lasciato andare dopo 30 s**: `keep_alive` 30 (`KEEP_LOADED`).
  Sul server, caricato, Ollama occupa 3,4 GiB e ne restano liberi 666 MB,
  senza swap: tenerlo per sempre toglierebbe quella memoria ai percorsi.
  Trenta secondi bastano a due foto in fila per non rileggerlo dal disco.
- **Cosa resta della risposta**: per ogni riga un nome (minuscolo, spazi
  singoli, al massimo 40 caratteri) e grammi interi fra 1 e 1500; al
  massimo 8 righe. Calorie, consigli e ogni altro campo si scartano, e lo
  schema non li prevede nemmeno.
- **Righe doppie unite**: lo stesso nome detto più volte è una riga sola,
  al posto della prima, coi grammi più alti fra quelli detti. Il modello
  piccolo si ripete («potato 10 g» otto volte): sono ripetizioni, non
  porzioni da sommare.
- **Quando non va**: Ollama spento, modello non scaricato, tempo scaduto o
  una risposta che non è la lista danno `ModelUnavailableError`, e la
  lettura finisce `failed`. L'errore non ripete mai le parole del modello:
  così non finiscono nel log.
- **Tempo e thread** non stanno qui: li passa l'API, dai suoi freni
  (300 s e 2 thread, dalla misura qui sotto).

**La misura sul server** (passo «M2s», 2026-12-03, tre foto col modello
acceso, direttamente a Ollama):

| | 4 thread | 2 thread |
|---|---|---|
| Secondi di una lettura, mediana | 63 | 119 |
| Secondi di una lettura, massimo | 70 | 128 |

- Il cibo principale è giusto in 2 foto su 3: resta una stima da
  correggere.
- Un percorso chiesto durante una lettura a 2 thread: 20 s invece di 19.
- Memoria: Ollama col modello caricato occupa 3,4 GiB (sul Mac erano
  2,2 GB); al server ne restano disponibili 666 MB, e non ha swap.
- Da qui i freni dell'API: 2 thread, 300 s al massimo (più del doppio del
  massimo misurato), modello lasciato andare dopo 30 s, nessuna lettura
  sotto 3,8 GB disponibili, e nel compose un tetto di memoria a Ollama.
- **Non misurato**: un percorso durante una lettura a 4 thread, il tempo
  del primo caricamento dal disco, e se Ollama ferma davvero il calcolo
  quando l'API smette di aspettare allo scadere del tempo.

## Limiti

Provato dall'utente sull'iPhone il 2026-09-24: le parole più semplici
funzionano, «stemma della ferrari» e «spirit» no.

- **Quello che il modello non sa, non lo indovina.** Per «stemma della
  Ferrari» descrive a volte un cavallo, a volte un'auto da corsa o uno
  chevron araldico: legge «stemma» come uno stemma di famiglia. Di
  «Spirit» non conosce il cavallo del film e vede «uno spirito». Frasi più
  esplicite funzionano: «logo ferrari» («a red prancing horse»),
  «cavallino rampante», «Spirit cavallo».
- **Sulle parole al limite la risposta cambia.** Temperatura 0 e seme fisso
  non bastano: Ollama riusa i calcoli della richiesta precedente, e la
  stessa frase ripetuta può dare prima horse e poi nessuna forma. Sulle
  parole che il modello conosce bene («Nemo») la risposta è sempre la
  stessa. Anche le misure risentono di questo: ogni numero vale una volta,
  a meno di qualche voce.
- **La cache dell'API tiene la prima risposta** fino al riavvio: ripremere
  «Fine» sulla stessa parola non la cambia. Si cambia la parola.

Un modello più grande saprebbe di più, ma non ci sta nei 7 GB di questo PC
con l'API accesa (qwen3:8b chiede 5–6 GB). Scelto dall'utente: il limite
resta, documentato qui; cosa suggerire all'utente quando non c'è una forma
è TASK-031.

## Marchi

«Stemma della Ferrari» diventa il cavallo del catalogo, che è un disegno
con licenza aperta (ADR-0035), non il logo. Il motore non disegna mai un
marchio: l'AI sceglie fra contorni che il progetto ha già.

## Domande ancora aperte

- Cosa proporre quando nessuna forma va bene: TASK-031. Per esempio,
  suggerire di scrivere la cosa in modo più esplicito («logo» invece di
  «stemma»).
- Un provider diverso quando l'API non girerà più sul PC (hosting,
  ADR-0013): basta un'altra classe dietro `ShapeModel`.

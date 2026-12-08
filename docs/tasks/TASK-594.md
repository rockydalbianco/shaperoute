# TASK-594 — MuW nel browser: la stessa app su web e desktop

**Stato**: In corso — parte 0 (solo documenti) scritta l'8 dicembre 2026;
nessun codice finché il Coordinatore non dà l'ordine delle fette
**Fase**: prodotto · **Branch**: `docs/TASK-594-part-0` (parte 0), poi un
branch per fetta · **ADR**: ADR-0460

## Obiettivo

Chi ha un account MuW apre un indirizzo dal computer, entra e trova la
stessa app del telefono: tutti gli sport, il profilo, il Feed, il disegno
dei percorsi. Oggi l'app esiste solo su iOS e Android, e `site/` è una
vetrina senza accesso.

## Le parole dell'utente (8 dicembre 2026)

- La richiesta: «Fammi anche il sito web che funziona come l'applicazione
  che puoi usare tutti gli sport ti fai il profilo la funzione dell'app da
  web da desktop dobbiamo replicarlo deve essere uguale identica e poi
  mettiamo le pubblicità anche sull'App del desktop così magari la gente la
  usa anche da computer».
- **«Sì, parti così»** alla proposta: stesso codice dell'app compilato
  anche per il browser (**due dipendenze nuove, `react-native-web` e
  `react-dom`: approvate con queste parole**), indirizzo separato (ad
  esempio `app.getmuw.app`), a fette, parti solo-telefono nascoste,
  pubblicità predisposta ma spenta.
- **«Sì, in questi pubblicità inseriamo quando facciamo una società»**:
  vale la scelta del 9 ottobre 2026 (`docs/PUBBLICITA.md`, TASK-153 fermo).
  Nessun annuncio sul web finché non c'è la società.

## Previsioni dell'agente, da confermare dall'utente

Chieste o da chiedere una alla volta; finché non c'è la risposta valgono
come previsione e non si costruisce niente che le renda difficili da
cambiare.

1. **Aspetto sul computer** (chiesta l'8 dicembre, senza risposta): le
   stesse schermate in una colonna centrata larga come un telefono; il
   ridisegno a tutto schermo è un task a parte, dopo.
2. **Indirizzo**: `app.getmuw.app`; la vetrina resta su `getmuw.app`.
3. **Accesso nella prima fetta**: solo email e password. «Continue with
   Apple» e «Continue with Google» sul web chiedono configurazioni nuove
   negli account dell'utente (Services ID di Apple, client web di Google):
   passi suoi, in una fetta dopo.
4. **Cosa non c'è sul computer**: l'elenco «Nascosto nel browser» qui sotto.
5. **Lingue**: le cinque dell'app, con le stesse parole; nessun testo nuovo
   tranne quelli elencati in «Testi nuovi».

## Contesto da leggere

- ADR-0460 (`docs/DECISIONS.md`): le scelte tecniche di questo task.
- `out/web-version-2026-12-08/MISURA.md` nel checkout principale: i numeri
  della misura (non è nel repository).
- ADR-0177 e `apps/mobile/src/engine/page.ts`: il motore dentro una pagina.
- ADR-0115 e `apps/mobile/src/account/sessionStore.ts`: la sessione.
- ADR-0237 e `apps/mobile/react-native.config.js`: gli annunci fuori dalla
  build di produzione.
- `docs/SITO.md`: la vetrina, che questo task non tocca fino alla parte E.
- `docs/DEPLOY.md`: i passi sul server sono del Coordinatore.

## La misura (su `main`, 7 dicembre 2026, solo lettura)

1.622 file sorgente non di test in `apps/mobile/src`. 716 importano
`react-native`, che `react-native-web` copre. I nodi sono cinque.

| Nodo | Quanto | Cosa serve nel browser |
|---|---|---|
| Salvataggi su file | 74 file importano `expo-file-system` (API sincrona `File`/`Paths`), in 30 cartelle | un sostituto web del modulo, uno solo |
| Sessione | `sessionStore.ts` su `expo-secure-store` (portachiavi) | un posto per il token nel browser |
| API | CORS solo in `live_shares.py` e `post_links.py`, per l'origine del sito | CORS per l'indirizzo nuovo; la chiave `X-API-Key` diventa leggibile |
| Mappe e motore | 15 file usano `react-native-webview` | un sostituto web fatto con `<iframe>` |
| Moduli solo-telefono | Salute, orologio, Live Activity, push, GPS in background, rubrica, annunci | nascosti o sostituiti da «niente» |

54 file leggono `Platform.OS` o `Platform.select` e oggi conoscono solo
`ios` e `android`: si rileggono uno a uno nella fetta che li incontra.

**Non misurato**: quali schermate si aprono davvero (serve la prova di
compilazione della parte A), il peso del pacchetto JavaScript, i tempi di
apertura, tastiera e mouse, il tasto «indietro» del browser.

## Cosa decide l'ordine

### a. Le dipendenze e l'impronta nativa

`react-native-web` e `react-dom` cambiano `apps/mobile/package.json` e
`package-lock.json`. Con ogni probabilità spostano l'impronta nativa di iOS
e di Android, cioè il runtime degli aggiornamenti OTA: un'impronta che si
muove lascia fuori dagli OTA chi ha la build di oggi.

Quindi la PR delle dipendenze entra in `main` **solo in uno di questi due
casi**:

- a un **taglio nativo**, insieme alle altre bozze che lo aspettano; oppure
- dopo la prova, su una copia pulita, che le due impronte **non cambiano**.
  Le calcola il Coordinatore (oggi iOS `8abaeb92…`, Android `3e94d1b9…`).
  Nessun `npm install` o `npm ci` sul Mac senza chiederglielo.

Finché la PR delle dipendenze non è in `main`, la parte A resta una bozza e
le fette B–D non partono. È il vincolo che fissa il calendario.

Da provare nella parte A se le due dipendenze possono stare **fuori** da
`apps/mobile/package.json` (un pacchetto `apps/web` dello stesso workspace
che compila i sorgenti di `apps/mobile/src`): se l'impronta legge solo il
`package.json` dell'app e non il lock della radice, la web app non
aspetterebbe il taglio nativo. È una prova, non una promessa.

### b. Dove gira il motore dei percorsi

Il principio non cambia: **l'AI interpreta, il motore decide il percorso**.
Nel browser nessuna geometria viene da altro che dal motore.

- **Prima fetta con «Draw» (parte C): solo il motore del server**, cioè
  `requestRoute` com'è oggi. `onPhone.ts` ha già il server come ripiego:
  nel browser «il telefono» risponde sempre «niente» e si passa al server.
- Il motore nella pagina (Pyodide con `engine.zip`, ADR-0177) nel browser
  girerebbe quasi com'è, ma chiede di scaricare `pyodide.zip`, `engine.zip`
  e le zone: decine di megabyte. Resta **fuori da questo task**; se il
  carico sul server lo chiede, è un task suo.
- Conseguenza da dire al Coordinatore: più percorsi chiesti al server. I
  limiti di richiesta di TASK-565 valgono anche per il browser.

### c. Come entra l'utente

- **Email e password**: `POST /session` e `POST /accounts` come oggi.
- **Il token**: nel browser non c'è il portachiavi. Due strade, scelta in
  ADR-0460 punto 4: `localStorage` (nessuna modifica al server, ma un
  JavaScript ostile nella pagina lo leggerebbe) oppure un cookie `httpOnly`
  messo dal server (più protetto, ma è una modifica all'API e al CORS con
  credenziali). **Previsione dell'agente**: `localStorage` per la prova su
  `localhost` della parte A; il cookie `httpOnly` prima della pubblicazione
  (parte E), come passo del Coordinatore. Da confermare con lui.
- **CORS**: l'API risponde all'origine nuova, e solo a quella. Modifica a
  `services/api` più passo server.
- **La chiave `X-API-Key`** finisce nel JavaScript pubblico. Oggi è già
  dentro l'app, ma nel browser si legge con un clic. Da decidere col
  Coordinatore: una chiave diversa per il web, con limiti suoi.
- **Apple e Google sul web**: fetta dopo, passi dell'utente nei suoi
  account.

### d. File condivisi che il task toccherà

Sono file a turno: la lista va al Coordinatore prima di ogni fetta.

- `apps/mobile/package.json`, `package-lock.json` (vedi «a»).
- `apps/mobile/app.config.ts`: la sezione `web`. Entra nell'impronta: da
  verificare che non la muova.
- `apps/mobile/metro.config.js`: la scelta dei file `.web.ts`. L'impronta
  iOS non lo legge (TASK-500).
- `apps/mobile/App.tsx` e `index.ts`: solo se il punto d'ingresso web non
  può essere un file nuovo. Si prova prima il file nuovo.
- `apps/mobile/src/i18n/**`: solo per i testi nuovi, se approvati.
- Privacy e Termini (`src/about/content/**`, `site/privacy`): parte E.
- `services/api`: CORS e, se scelto, il cookie.
- `.github/workflows/ci.yml`: il job del pacchetto web (vedi «f»).

### e. Nascosto nel browser

Previsione dell'agente, da confermare dall'utente.

- Registrare un'attività dal vivo: corsa, bici, volo, sci, nuoto, partite,
  con GPS, voce, schermo acceso, Live Activity.
- Apple Watch e Wear OS.
- Apple Salute e Health Connect: passi, battito, sonno, calorie lette dal
  telefono.
- Notifiche push e promemoria (stretching, allenamento).
- Rubrica del telefono per trovare gli amici.
- Mappe salvate sul telefono e motore sul telefono («Offline maps»).
- Vibrazione, luminosità, schermo sempre acceso.
- Aggiornamenti OTA: il browser carica sempre l'ultima versione.
- Annunci: spenti (vedi «g»).

Restano: accesso, profilo, Feed, post con foto, messaggi, gruppi, Esplora,
«Draw» col motore del server, GPX, «My activities», piani di allenamento,
alimentazione, attrezzatura, importare un file di attività, impostazioni.

I dati che oggi stanno **solo sul telefono** (TASK-566) nel browser stanno
solo in quel browser: non passano dal telefono al computer finché non
passano dal server. Va detto all'utente in una riga dell'app web; il testo
è tra quelli da approvare.

### f. CI

Un job nuovo, `web`, in `ci.yml`: compila il pacchetto web
(`expo export --platform web`) e fa girare i test dei sostituti. Parte solo
quando cambiano `apps/mobile/**` o i sostituti (filtro per area, ADR-0437).
Tempo: **non misurato**; previsione 3–6 minuti, da leggere alla prima
corsa. I test di oggi (`jest-expo`) non cambiano.

### g. Annunci

Un interruttore, `WEB_ADS_ON`, falso. Finché è falso **nessun SDK
pubblicitario viene caricato**: nessuno script di terzi nella pagina,
nessuna richiesta a una rete pubblicitaria, nessun banner dei cookie per la
pubblicità. Lo spazio degli annunci nel Feed (ogni 5 post, ADR-0198) nel
browser resta vuoto come nella build di produzione di oggi. Accenderlo è un
task a parte, dopo la società: account AdSense, testi di privacy e Termini
(oggi «MuW non mostra pubblicità»), scheda dei cookie.

## Le fette

Ogni fetta è una PR con la sua lista di file, mandata prima al Coordinatore.

- **0 — documenti** (questa): task file, ADR-0460.
- **A — fondamenta**: compilazione web; sostituto di `expo-file-system`;
  sostituto di `react-native-webview`; sessione; i moduli solo-telefono che
  rispondono «niente»; job `web` in CI. Fatta quando la schermata d'accesso
  si apre su `localhost` e si entra con un account di prova contro l'API
  locale. Bozza finché vale il vincolo «a».
- **B — accesso, profilo, Feed.**
- **C — Esplora, «Draw» col motore del server, GPX.**
- **D — allenamento, alimentazione, gruppi, messaggi, attrezzatura.**
- **E — pubblicazione**: sottodominio, Caddy, CORS in produzione, cookie,
  privacy («This website» e l'app web), pagina di accesso linkata dalla
  vetrina. Passi del Coordinatore, ognuno col sì dell'utente a lui.
- **Dopo, task a parte**: aspetto a tutto schermo, Apple e Google sul web,
  motore nella pagina, annunci.

## Testi nuovi

Da mostrare all'utente prima di ogni «pronta». Previsti, non ancora scritti:

- la riga «questo dato sta solo in questo browser»;
- cosa dice una schermata che nel browser non c'è («Open MuW on your
  phone to record»);
- privacy e Termini per l'app web (parte E).

## Criteri di accettazione

Parte 0:

- [x] Task file e ADR-0460 scritti, con le parole dell'utente e la data.
- [x] Dipendenze nuove dichiarate, con il vincolo dell'impronta.
- [x] Motore, accesso, file condivisi, elenco del nascosto, CI e annunci
      detti chiaro.
- [ ] Branch e commit mandati al Coordinatore per il lotto dei documenti.

Parte A (da confermare quando parte):

- [ ] `expo export --platform web` compila in CI, job `web` verde.
- [ ] La schermata d'accesso si apre su `localhost`; si entra e si esce.
- [ ] I test dei due sostituti sono deterministici e verdi.
- [ ] Le impronte iOS e Android sono le stesse di prima, oppure la PR resta
      bozza fino al taglio nativo.
- [ ] Il pacchetto iOS/Android non contiene i file `.web.*`.

## File toccati

Parte 0:

```
docs/tasks/TASK-594.md
docs/DECISIONS.md   (ADR-0460: riga d'indice e voce nuova)
docs/STATUS.md      (la voce di questo task)
```

Parte A, previsione (la lista vera va al Coordinatore prima di partire):

```
apps/mobile/package.json            (condiviso, vincolo «a»)
package-lock.json                   (condiviso, vincolo «a»)
apps/mobile/app.config.ts           (condiviso)
apps/mobile/metro.config.js         (condiviso)
apps/mobile/src/web/**              (nuovi: i sostituti e i loro test)
apps/mobile/index.web.ts            (nuovo)
.github/workflows/ci.yml            (condiviso: job web)
```

## Fuori scope

- Ridisegnare le schermate per lo schermo grande.
- Annunci veri, AdSense, banner dei cookie.
- Il motore dei percorsi nella pagina del browser.
- Registrare attività dal computer.
- Un'app da installare (Electron, Mac App Store, Microsoft Store): «desktop»
  qui vuol dire il browser del computer.
- Toccare `site/`: la vetrina è di TASK-588 e TASK-589.
- Qualunque geometria prodotta fuori dal motore.

## Esito

*(parte 0)* Misura fatta, scelte dell'utente registrate, ADR-0460 scritto.
Aspetta: la risposta dell'utente sull'aspetto (previsione 1) e l'ordine del
Coordinatore per la parte A.

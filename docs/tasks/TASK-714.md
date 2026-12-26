# TASK-714 — Mappe scaricate e «My cycle» fuori dal backup del telefono

**Stato**: codice scritto, PR in bozza fino al turno del Coordinatore nel
taglio nativo 1.3.0, subito dopo #2378
**Fase**: correzione, nativa · **Branch**: `feat/TASK-714-backup-exclusion` ·
numero dal Coordinatore (fork 7), 2026-12-26 · comprende l'esclusione dal
backup di TASK-673 A5 · nessun server, nessun testo nuovo · decisione:
ADR-0491, precisazione A5

## Obiettivo

Due cartelle dell'app non entrano nel backup del telefono: le mappe scaricate
(`engine/zones`) e quello che deve restare solo su questo telefono
(`phone-only`, «My cycle»). Tutto il resto resta nel backup come prima.

## Da dove viene

- Voce 31 della revisione del 2026-12-25: fino a 2 GB di mappe nel backup di
  iCloud, che gratis è di 5 GB. L'utente, 2026-12-26: «Sì, passale».
- Scelta 10 di TASK-673 (ADR-0491): «Sì, fuori dal backup». La pagina di «My
  cycle» lo dice già: deve essere vero prima che si accenda per tutti.

## Cosa cambia (deciso dall'agente su delega dell'utente)

1. **iPhone**: un modulo nostro, `modules/backup-exclusion`, segna la cartella
   (`isExcludedFromBackup`). Il segno copre anche i file che arrivano dopo o ne
   sostituiscono altri. Sparisce con la cartella: chi la crea la segna ogni
   volta (`makeZonesDirectory`, `phoneOnlyFile`), e ogni avvio dell'app segna
   quelle già presenti (`PhoneEngineView`).
2. **Se l'iPhone rifiuta il segno**: le mappe si tengono lo stesso; «My cycle»
   non salva e mostra il testo già approvato («This could not be kept on the
   phone. Try again.»), perché la pagina promette che non è nel backup.
3. **Android**: un plugin, `plugins/withBackupRules.js`, scrive le regole della
   build. Solo `<exclude>`: il resto si copia come oggi. Fino ad Android 11 il
   file è uno; dal 12 la copia su Google lascia fuori tutte e due le cartelle,
   il passaggio diretto a un telefono nuovo solo `phone-only`: le mappe passano
   come oggi, e non c'è niente da riscaricare.
4. **Il plugin è il primo della lista** in `app.json`: così vede le regole di
   ogni altro plugin e ferma la build. Android legge un file solo.
5. **Una lista sola** in `src/storage/outOfBackup.ts`; un test la tiene uguale
   a quella del plugin. Il plugin conta solo nell'impronta Android
   (`fingerprint.config.js`): chi lo ritocca non taglia gli OTA agli iPhone.
   Una cartella in più arriva su iPhone con un'OTA, su Android con una build.
6. **Senza il modulo** (Expo Go, app di prova, build 1.2.2) non cambia niente.

Scartati: segnare i singoli file (una mappa sostituita perde il segno); tutta
`engine/` (ci sono i posti scelti dalla persona); le mappe in `Caches` (iOS le
cancella quando manca spazio, anche i posti tenuti per l'uso senza rete); le
regole di `expo-secure-store` (tengono nel backup solo le preferenze: le
pesate ne uscirebbero).

## È vero «not in your phone's backup»?

- **Android: sì.** Nel codice di Android una cartella esclusa si salta intera, e
  verso un iPhone un'app non passa nulla se non lo chiede. Non verificati: gli
  strumenti di trasferimento dei singoli produttori.
- **iPhone: è quello che chiediamo, Apple non lo garantisce.** La pagina
  «Optimizing Your App's Data for iCloud Backup» chiama il segno un'indicazione
  al sistema. Se la prova qui sotto andasse male c'è un'altra strada: cifrare i
  file con una chiave che resta su quel telefono. Il passaggio diretto da
  iPhone a iPhone non è descritto da Apple.
- **Prima di accendere «My cycle» per tutti** serve la prova qui sotto
  (Coordinatore, 2026-12-27). Fino ad allora la frase sta solo nell'app di
  prova.

## La prova col backup vero (TASK-673 A6)

Con una build di prova che ha il modulo: in quella di oggi non c'è. Solo dati
inventati, e solo nomi di file, mai il contenuto.

1. Nell'app di prova: accendere «My cycle» e segnare un giorno; poi aprire la
   mappa con la rete, così ne scarica una.
2. iPhone al Mac col cavo. Finder → iPhone → «Generali» → backup di tutti i
   dati su questo Mac, con «Codifica backup locale» **spento**: in un backup
   cifrato i nomi dei file non si leggono. Se era acceso, decide l'utente se
   spegnerlo; la password non la dà a nessuno.
3. Finder → «Vai» → «Vai alla cartella» →
   `~/Library/Application Support/MobileSync/Backup/`. Nella cartella più
   recente, copiare il solo file `Manifest.db` sulla Scrivania.
4. Nel Terminale, i nomi dei file di MuW e di nessun'altra app:

   ```bash
   sqlite3 -readonly ~/Desktop/Manifest.db "SELECT relativePath FROM Files WHERE domain = 'AppDomain-com.lppl1316.sgrava' AND relativePath LIKE 'Documents/%' ORDER BY 1"
   ```

5. È riuscita se compare `Documents/engine/zones.json` (il backup contiene
   MuW) e non compare nessun nome sotto `Documents/phone-only/` e
   `Documents/engine/zones/`.
6. Cancellare `Manifest.db` dalla Scrivania, che elenca i file di tutte le app.
   Anche il backup di prova, se non lo si vuole tenere: Finder → iPhone →
   «Gestisci backup» → tasto destro → «Elimina».

Il backup di iCloud non si può aprire: il segno è lo stesso. Su Android la
prova è con la build Android del taglio, su un emulatore col trasporto di
backup locale.

## Dopo un ripristino

Provato in `zonesBackup.test.ts`, con l'indice e i posti presenti e le mappe
no: nessuna mappa mancante conta come salvata, e si richiede intera. Alla prima
apertura con la rete e la posizione tornano quella intorno al telefono e quelle
dei posti tenuti; quelle delle città vicine entro un giorno. Le altre quando si
torna là. Senza il permesso della posizione, i posti tenuti tornano aprendo
«Offline maps».

## Da sapere

- **Il backup di Android può restare fermo lo stesso.** Google non copia nulla
  di un'app sopra i 25 MB, e nella stessa cartella `expo-updates` tiene gli
  aggiornamenti scaricati (`.expo-internal/`) e una cache fino a 50 MB
  (`okhttp/`). Quanto pesano non è misurato. Toglierli tocca l'avvio dell'app
  dopo un ripristino: è TASK-725, con la build Android dopo la 1.3.0.
- `expo-secure-store` chiede di escludere anche le sue preferenze. Non è
  cambiato: dopo un ripristino non le sa leggere, le cancella e si rientra
  nell'account.

## Criteri di accettazione

- [ ] iPhone, app che gira nel simulatore: le due cartelle sono segnate dopo
      un download, dopo una mappa sostituita, dopo «Delete» e un download
      nuovo, e all'avvio sopra i dati di una build senza modulo; gli altri
      file no.
- [x] Android: le regole sono nel progetto generato e nominano solo quelle due
      cartelle; con e senza il plugin cambia solo quello.
- [x] I test passano anche col modulo assente.
- [x] Dopo un ripristino senza le mappe, l'app le riscarica.
- [ ] CI verde.

## File toccati

```
apps/mobile/modules/backup-exclusion/          (nuova)
apps/mobile/plugins/withBackupRules.js         (nuovo, col suo test)
apps/mobile/src/storage/outOfBackup.ts         (nuovo, col suo test)
apps/mobile/src/storage/backupDisk.testing.ts  (nuovo)
apps/mobile/src/engine/zonesBackup.test.ts     (nuovo)
apps/mobile/src/engine/PhoneEngineViewBackup.test.tsx (nuovo)
apps/mobile/src/cycle/phoneOnlyBackup.test.ts  (nuovo)
apps/mobile/app.json
apps/mobile/fingerprint.config.js
apps/mobile/__tests__/androidFingerprint.test.ts
apps/mobile/__tests__/iosOnlyFingerprint.test.ts
apps/mobile/src/engine/zones.ts
apps/mobile/src/engine/PhoneEngineView.tsx
apps/mobile/src/cycle/phoneOnlyFile.ts
docs/tasks/TASK-714.md
```

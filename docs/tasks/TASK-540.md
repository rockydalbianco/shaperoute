# TASK-540 — Coerenza dell'interfaccia (gruppo G della scansione del 2026-12-03)

**Stato**: In corso · parte 0: doppioni tolti e scelte 1–5 fatte
dall'utente il 2026-12-04; manca il via di fork 3 sulla lista dei file
**Fase**: 5 · **Filone**: piccola corsia, «con TASK-523»
**Branch**: parte 0 `docs/TASK-540-part-0` (senza PR, la raccoglie fork 3);
poi una PR per parte
**ADR**: nessuna per ora (si appoggia ad ADR-0417 e ADR-0293); se serve, il
numero lo dà il Coordinatore (prossima libera ADR-0436)
**Dipende da**: TASK-523 (restyle, ADR-0417: il kit di `apps/mobile/src/ui/`,
`font.title`, `SectionHeader`), TASK-339 (gli stili del testo, ADR-0293),
TASK-510 (le icone a linea)
**Si incrocia con**: TASK-523 C2 (#1916, Impostazioni), TASK-549 E
(`skimode/`, `ski/`, i18n), TASK-489 e TASK-511 (pagine della palestra),
TASK-535 (stretching e palestra, gruppo B), TASK-541 (accessibilità),
TASK-543 (gruppi lato server)

## Obiettivo

Dalla scansione del 2026-12-03 (`out/prova-app-2026-12-03/PROPOSTE.md`,
sezioni E e U): O21, O22, O23, O26, U7, U11. L'app torna indietro, chiude,
titola e nomina i gruppi in un modo solo, con i pezzi del kit di TASK-523.
Solo app (OTA), salvo l'icona del gruppo per sport (vedi «Fuori»).

## Controllo contro TASK-523 (2026-12-04, su `main` 37dab73c)

| Punto | Stato in `main` | Esito |
|---|---|---|
| O21 stretching sotto la barra di stato | `CategoryPage.tsx:322` e `ExercisePage.tsx:233` hanno ancora `paddingTop: space.xxl * 1.5` fisso | **resta** |
| O22 tre modi di tornare indietro | nessun `BackButton`/`CloseButton`; «‹» in 13 file, «✕» in 20, la parola «Back» visibile in `GearPage` e altri; ❚❚/▶ come testo in `stretch/ExercisePage.tsx:161` | **resta** (scelta di stile) |
| O23 titoli in quattro misure | `font.title` (30, regolare) c'è già; `gym/` ha ancora 28, 26, 24, 22 a mano (`GymPlanWizard`, `GymPlans`, `SportsDoor`, `TargetSteps`, `RunnerStep`, `RunDayEditor`, `GymIntroSheet`); `air/` ha 25 `fontSize` numerici | **resta**, solo l'adozione |
| O26 piccole incoerenze | tutte ancora lì (dettaglio sotto) | **resta**, tranne l'icona del gruppo |
| U7 intestazioni di sezione | `SectionHeader` esiste (523 A2): il `SectionLabel` proposto è un doppione. Le Impostazioni (ACCOUNT azzurro / SPORT grigio) le chiude 523 C2 #1916 | **tolti**: il componente nuovo e le Impostazioni. **Resta**: stretching e palestra, l'icona del cibo nel selettore, l'aereo di carta senza cerchio |
| U11 piccole cose | tutte ancora lì | **resta** |

Le pagine sopra un'altra del restyle (giorno sci, stazione) hanno «‹ Back»:
sono in `skimode/` e `ski/`, occupati da 549 E il 2026-12-04; si
allineano alla scelta di O22 quando si liberano.

## Quello che resta, punto per punto

- **O21** — `stretch/CategoryPage.tsx`, `stretch/ExercisePage.tsx`: la
  safe area (`useSafeAreaInsets`, come `MorningStretchSetting.tsx`) al
  posto dei 48 punti fissi. Da guardare su un telefono vero con Dynamic
  Island prima di chiudere (sul 17e del simulatore non si vede).
- **O22** — `ui/BackButton.tsx` e `ui/CloseButton.tsx` da 44 punti con
  icone a linea nuove (indietro, chiudi; play e pausa per lo stretching),
  etichetta VoiceOver `t("Back")` / `t("Close")` (testi già presenti);
  adozione file per file, a gruppi, saltando i file occupati.
- **O23** — `font.title` per i titoli di pagina in `gym/` e `stretch/`;
  un test che vieta nuovi `fontSize: <numero>` fuori da `theme/` (i file
  di oggi elencati e destinati a scendere, come per i colori).
- **O26** — tastiera che segue il tono (35 `keyboardAppearance="dark"` in
  30 file); una forma oltre al colore nelle colonne della settimana del
  Diario (`nutrition/WeekStrip.tsx`); segnaposto dell'attrezzatura per
  tipo (`gear/GearEditor.tsx:411,420`); plurali dello stretching
  (`stretch/StretchWeek.tsx`, «0 séances»); la sessione di stretching che
  scorre col testo grande (`StretchScreen.tsx`); le caselle delle emoji del
  poster visibili sul pannello (`share/editor/EmojiPanel.tsx`).
- **U7** — `SectionHeader` per le intestazioni di gruppo dello stretching
  e della palestra; un'icona a linea per «Alimentazione» nel selettore
  degli sport; il pulsante dei messaggi cerchiato come gli altri
  nell'intestazione della modalità Palestra.
- **U11** — una sola attribuzione della mappa durante il calcolo del
  disegno; «85%» delle varianti A/B/C che dice cos'è; un segno di spunta
  nella scelta «Perché sei qui?» dell'Alimentazione.

## Fuori

- **Icona del gruppo per sport** (O26, `GroupChat.tsx:569,587`,
  `GroupChatRow.tsx`): oggi l'app passa `sports: []` perché la chat non
  riceve gli sport del gruppo (`api/group_chat.py` non li manda). Serve il
  campo dal server: da dare a TASK-543 (S1, gruppi lato server) o a una
  parte server di questo task — **decide fork 3**.
- Le pagine della palestra che hanno un task proprio (489, 511, 535): i
  loro file si toccano solo se fork 3 li dà liberi.

## Scelte dell'utente (parte 0)

Una per volta, ognuna con la proposta (2026-12-04).

1. **O22 — tornare indietro e chiudere** (scelta di stile). Proposta: «‹»
   a linea senza parola per le pagine che si aprono sopra un'altra, «✕»
   tonda per i fogli che salgono dal basso; tutti da 44 punti; ❚❚/▶
   diventano icone. → **«Sì, la proposta»**
2. **O23 — titoli**. Proposta: `font.title` per ogni titolo di pagina
   (anche palestra e stretching), `font.heading` solo sopra una foto o un
   riquadro; il test che blocca i nuovi `fontSize` numerici. → **«Sì, la proposta»**
3. **U7 — nomi dei gruppi**. Proposta: `SectionHeader` (maiuscolo, il
   grigio quieto o il colore della sezione) anche in stretching e palestra.
   → **«Sì, la proposta»**
4. **O26 — settimana del Diario**. Proposta: i colori restano (scelta
   dell'utente); la colonna di quello che si è mangiato piena, quella
   consumata a righe/vuota col bordo, più una legenda di due parole sotto.
   → **«Sì, la proposta»**
5. **U11 — «85%» delle varianti**. Proposta: «Somiglianza 85%» (testo
   nuovo nelle 5 lingue). → **«Sì, la proposta»**

Le altre correzioni (O21, la tastiera, i plurali, lo scorrere, le emoji,
l'attribuzione, la spunta, i segnaposto) non sono scelte: seguono le regole
già scritte (safe area, tono, accessibilità non solo col colore).

## Parti (proposta, da approvare con la lista dei file)

- **A** — O21 e il kit: `ui/BackButton.tsx`, `ui/CloseButton.tsx`, le
  icone a linea nuove, lo stretching (safe area, ❚❚/▶).
- **B** — O22 adozione, a gruppi di file, saltando quelli occupati.
- **C** — O23 titoli e il test dei `fontSize`.
- **D** — U7.
- **E** — O26 e U11 (testi nuovi solo col sì dell'utente nelle 5 lingue).

Nessun codice prima che fork 3 approvi la lista dei file.

## Stato

- 2026-12-04 — parte 0 aperta: doppioni con TASK-523 tolti (il
  `SectionLabel` nuovo, le Impostazioni di U7); scelte 1–5 da fare
  all'utente una per volta.
- 2026-12-04 — l'utente ha scelto la proposta in tutte e cinque le scelte
  (‹ per le pagine e ✕ per i fogli; `font.title` ovunque col test;
  `SectionHeader` in stretching e palestra; forma + legenda nel Diario;
  «Somiglianza 85%»). Prossimo passo: la lista dei file a fork 3, con le
  sue risposte sull'icona del gruppo (server) e sui file di `gym/`.

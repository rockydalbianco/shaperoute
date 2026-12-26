# TASK-698 — Foto dell'app su un Mac di GitHub

**Stato:** Done (2026-12-27) — 65 foto su 65 nei due casi veri (676 C e 699).
Lo strumento vive sul ramo `chore/github-mac-simulator-trial`, che **non si
cancella**. Niente PR: un passaggio in `main` cambia la CI e chiede il sì di
Luca.

## Perché

Il simulatore sul Mac di Luca lo blocca. I runner macOS standard di GitHub sono
gratuiti per i repository pubblici, e il nostro lo è (Luca, 2026-12-25: niente
spese, «Sì, prova gratis»).

## Come si usa

Funziona da un ramo usa e getta, senza passare da `main`: GitHub legge il
workflow dal ramo che riceve il push.

1. Un worktree nuovo, dal commit da fotografare:

       git worktree add --no-track -b photos/TASK-NNN-cosa <cartella> <commit>

2. Nel worktree, lo strumento:

       git fetch origin chore/github-mac-simulator-trial
       git checkout origin/chore/github-mac-simulator-trial -- .github/workflows/simulator-photos.yml tools/simulator_photos.sh tools/simulator_photos.mjs tools/simulator_photos_png.mjs apps/mobile/photos

3. `apps/mobile/photos/scenes.tsx`: esporta `scenes`, un nome per foto e la
   funzione che disegna la pagina intera, già nello stato giusto (nessuno tocca
   lo schermo). Se una scena aspetta qualcosa, come una mappa, esporta anche
   `settleMs`, i millisecondi per nome (al massimo 80.000; senza, 700).
4. `apps/mobile/photos/looks.json`: gli aspetti. Parole unibili con `+`:
   `dark`, `light`, `large` (testo grande), `en`, `it`, `de`, `es`, `fr`.
   `{ "look": "it+large", "scenes": ["nome"] }` per alcune scene soltanto.
5. Commit e push del ramo: il giro parte da solo.
6. Alla fine `gh run download <run> -D <cartella>`: vale la cartella dell'ultimo
   job (`photos-one`, `-two` o `-three`), che contiene anche le foto dei
   precedenti. `times.txt` dice com'è andata: cercare «every photo is right».
7. Finito, si cancellano ramo e worktree.

## Regole

- I rami `photos/` **non diventano mai una PR**.
- Le foto le può scaricare chiunque abbia un account GitHub: solo dati
  inventati, nessun segreto, nessun nome vero. Durano un giorno.
- Solo per foto di controllo con molte scene (Coordinatore, 2026-12-27).
- Un giro alla volta (il workflow mette gli altri in coda), mai con più di 40
  run in coda nella CI e mai mentre la coda serve a un'uscita.

## Come funziona

- L'app si esporta prima (`expo export --no-bytecode`) e si apre in Expo Go da
  un piccolo server locale, senza Metro.
- `entry.tsx` sostituisce `index.ts` solo sul runner. Chiede al server quale
  scena disegnare: l'app si apre una volta per aspetto, non una per foto.
- Una striscia in fondo allo schermo porta il numero della richiesta. Se nella
  foto manca o è un altro, o c'è il pulsante blu di Expo Go, la foto si rifà,
  fino a 3 volte; poi il giro è rosso. La striscia si toglie dalla foto.
- Un Mac che non risponde più lascia le foto mancanti al successivo: tre al
  massimo.

## Misure (2026-12-26)

| Giro | Foto giuste | Durata, coda fra i Mac compresa |
|---|---|---|
| 676 C, 24 figure × 2 toni, un Mac solo | 21 su 48 | 47 min, poi fermo |
| 676 C, con la ripresa | 48 su 48 | 89 min, due Mac |
| 699, 8 pagine × 2 toni + 1 | 17 su 17 | 59 min, due Mac |

- Un Mac è pronto 9–11 minuti dopo l'avvio; poi 3 secondi circa per foto semplice
  quando il Mac risponde.
- In tutti e tre i giri il primo Mac si è bloccato. La memoria libera resta fra
  70 e 330 MB su 7 GB e lo swap compare intorno ai blocchi: la memoria è il
  sospetto, non una prova.

## Limiti

- Un Mac bloccato può tenere occupato il giro fino a 50 minuti, e il suo job
  resta rosso o annullato anche se il successivo finisce le foto.
- Non provati: pagine con API o database, moduli nativi assenti da Expo Go,
  tocchi e animazioni.
- Il controllo non vede un avviso di iOS sopra l'app: le foto si guardano.

Se si riprende il blocco del primo Mac: provare prima un solo simulatore con un
modello più piccolo (`DEVICE` in `simulator_photos.sh`) e guardare la memoria in
`times.txt`.

## Decisione (ADR-0507, da riportare in `DECISIONS.md`)

Foto dell'app su runner macOS gratuiti, da rami usa e getta, con Expo Go e
senza Metro. Deciso dall'agente su delega dell'utente. Scartati: Expo
Simulators e un Mac in affitto, a pagamento.

## File toccati

`.github/workflows/simulator-photos.yml`, `tools/simulator_photos.sh`,
`tools/simulator_photos.mjs`, `tools/simulator_photos_png.mjs`,
`tools/simulator_photos_png.test.mjs`, `apps/mobile/photos/*`, questo file.

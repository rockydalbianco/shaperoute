# TASK-720 — Su Android le domande con più di tre voci perdevano le ultime

**Stato**: codice nella PR #2592 (`fix/TASK-720-android-choices`, SHA
`ed9321ec`), letta dal Coordinatore; `Done` quando è in `main`.
**Non provata su un Android vero né sull'emulatore**: va nella prova
Android dell'utente.
**Numero**: dato dal Coordinatore il 2026-12-26. **Nativo**: no, via OTA.

## Il difetto

Su Android l'avviso di sistema mostra al massimo tre pulsanti: React
Native tiene i primi tre e scarta gli altri senza dirlo (`Alert.js`,
`buttons.slice(0, 3)`). Trovato leggendo il codice durante TASK-667 B2,
confermato dal Coordinatore. Era già pubblico (Google Play dal 2026-12-16).
Tre domande dell'app avevano più di tre voci:

| Domanda | File | Cosa mancava su Android |
|---|---|---|
| «Sharing live» (5 voci) | `liveShare/LiveShareButton.tsx` | «Stop sharing», «Keep sharing» |
| «Why are you reporting this?» (5 motivi + «Cancel») | `social/commentChoices.ts` | due motivi e «Cancel» |
| «Report or block» sotto un proprio disegno (fino a 4) | `social/DrawingComments.tsx` | «Cancel» |

## Cosa è stato fatto

- `ui/askChoices.ts` (nuovo): un aiuto unico con la stessa firma
  dell'avviso. Su iPhone, e su Android fino a tre voci, è l'avviso di
  sistema **identico a prima**. Su Android con più di tre voci chiede la
  finestra dell'app.
- `ui/ChoicesHost.tsx` (nuovo), montato una volta in `App.tsx`: un `Modal`
  con titolo, messaggio e tutte le voci; quelle distruttive nel colore
  dell'errore, «Cancel» per ultima; tasto indietro e tocco fuori =
  «Cancel». Essendo un `Modal` è una finestra sua su Android, quindi sta
  sopra un foglio già aperto (i commenti). Colori dai token, nessun testo
  nuovo.
- Le tre domande lo usano (una parola ciascuna).
- `ui/noLongAlert.test.ts` (guardia nuova): legge il codice dell'app e
  rifiuta un `Alert.alert` con più di tre pulsanti, o coi pulsanti
  costruiti strada facendo (`...`, `map`, un nome). Un'eccezione nota e
  nominata lì: `groups/GroupOutings.tsx` (due o tre pulsanti), non toccato.

**Regola che resta**: chi aggiunge voci a una domanda oltre le tre passa
da `askChoices`.

## File toccati

Nuovi: `apps/mobile/src/ui/askChoices.ts`, `ui/ChoicesHost.tsx`,
`ui/askChoices.test.tsx`, `ui/noLongAlert.test.ts`,
`liveShare/sharingMenuOnAndroid.test.tsx`. Modificati:
`liveShare/LiveShareButton.tsx`, `social/commentChoices.ts`,
`social/DrawingComments.tsx`, `social/DrawingComments.test.tsx`,
`apps/mobile/App.tsx` (import e una riga).

## Prove

Su un Android finto (jest, `Platform.OS = "android"`): «Stop sharing» c'è,
chiede conferma e manda il DELETE; ogni motivo parte col suo motivo;
«Cancel» non manda niente; le quattro voci sotto un proprio disegno ci
sono e «Delete» cancella. Su iPhone e fino a tre voci: l'avviso di
sistema, con quello che gli è stato dato.

## Cosa non è stato verificato

- **Niente su un telefono Android vero né sull'emulatore**: l'aspetto
  della finestra, che stia davvero sopra il foglio dei commenti, il tasto
  indietro di sistema.
- Con «Add a video» di TASK-667 B2 il menu «Sharing live» avrà sei voci:
  passa dallo stesso aiuto.

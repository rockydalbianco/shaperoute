# TASK-446 — Calcolo anticipato in Crea

**Stato**: Done (2026-12-02) — parte 0 (#1805), parte A (#1809, #1844) in
`main`; restano l'OTA e la prova sull'iPhone, vedi «Esito»
**Fase**: 5 · **Branch**: `docs/TASK-446-part-0` (#1805),
`feat/TASK-446-a-early-route` (#1809), `feat/TASK-446-a2-wire-early-route`
(#1844), `docs/TASK-446-closing`
**ADR**: ADR-0367 (riservato dal Coordinatore) · assegnata dal Coordinatore
(fork 3), 2026-12-02

## Obiettivo

In Crea, con forma, distanza e partenza già scelte, il percorso si calcola
prima del tocco di «Draw»: al tocco è subito pronto, o l'attesa è più corta.

## Da dove viene

La prova nel simulatore dell'11-11, **P5** («Calcolo anticipato», solo
app), approvata dall'utente con le altre idee. Testo in
`out/prova-app-2026-11-11/PROPOSTE.md` del checkout principale. Rispetta la
scelta dell'11-10 (TASK-435, ADR-0361): il primo percorso subito, le
alternative dopo, «Il primo resta A».

## Contesto da leggere

- ADR-0361 (TASK-435, primo percorso subito), ADR-0032 (una richiesta alla
  volta, l'API lascia quella annullata), ADR-0248 (la coda dell'app,
  TASK-287), ADR-0242 (processi del server, TASK-276).
- `apps/mobile/src/route/useRouteRequest.ts`, `engine/onPhone.ts`,
  `api/routeQueue.ts`, `App.tsx` (`onDraw`, `useRouteRequest`).

## Verificato su `main` (2026-12-02)

- `useRouteRequest` (in `App.tsx`) ha una richiesta alla volta: una nuova
  annulla la precedente e lo dice all'API. `onDraw` chiama `draw(request)`
  solo se lo stesso percorso non è già pronto.
- `requestRouteOnPhoneFirst`: se la richiesta si può fare sul telefono e la
  zona c'è, la calcola il telefono (Pyodide), **senza carico sul server**;
  altrimenti il server; senza rete, il telefono.
- `sameRequest(a, b)` dice già se due richieste sono la stessa: serve per
  usare al tocco di «Draw» il risultato calcolato prima.
- La coda dell'app conta le richieste dell'utente nei 30 POST al minuto
  dell'API (ADR-0076): il calcolo anticipato passa da lì come richiesta
  dell'utente.
- Il server risponde subito alla stessa richiesta entro 100 m (cache,
  ADR-0136/0256).

## Carico del server (letto dal Coordinatore, 2026-12-02, sola lettura)

- Eventi «route» dall'11-11: 4–229 al giorno (ultimi 7 giorni 40–229);
  calcolati davvero 0–59 al giorno, mediana per giorno 2,3–11 s, massimi
  fino a 436 s; molti annullati (103–116 al giorno dal 27-11 al 1-12).
- `drawn_routes`: 7–65 al giorno negli ultimi 21 giorni.
- Una parte è traffico di prova (simulatore, video, misure): le punte
  coincidono con quei giorni.
- Tetto del server (TASK-276): ~8–9 percorsi al minuto con 2 processi.
- Stima: il calcolo anticipato porta da 2 a 4 volte i calcoli di oggi, molti
  annullati a metà; molto sotto il tetto. Il rischio è un calcolo anticipato
  che occupa il server mentre un altro utente tocca «Draw».

## Scelte dell'utente (2026-12-02, tutte «Sì, come proponi»)

1. **Quando parte e cosa si vede**: in Crea, quando forma, distanza e
   partenza sono scelte e non cambia niente per 1,5 s. Prima di «Draw» non
   si vede niente. Al tocco: pronto → subito; non finito → l'attesa
   continua da dove era arrivato il calcolo, senza ripartire. Sul telefono
   se la zona c'è, altrimenti sul server.
2. **Cambi**: una modifica annulla il calcolo in corso (e lo dice al
   server); il nuovo parte dopo 1,5 s senza modifiche. Finché si resta in
   Crea restano in memoria gli ultimi 3 percorsi calcolati: tornare a una
   scelta di prima li rende subito pronti. Uscendo da Crea, o con l'app in
   background, il calcolo si ferma.
3. **Carico**: limiti solo nell'app, il server non si tocca: un calcolo
   anticipato alla volta per telefono, al massimo 5 per visita a Crea (poi
   si aspetta «Draw» come oggi), sul telefono quando la zona c'è. Se i
   numeri crescono, un controllo sul server in un task a parte.
4. **Solo dopo un cambio** («Sì, solo dopo un cambio», 2026-12-02, chiesta
   durante la parte A): Crea si apre con forma, distanza e partenza già
   scelte, quindi senza questa regola il calcolo partirebbe a ogni apertura
   dell'app. Parte solo dopo che l'utente ha cambiato forma, distanza o
   partenza in quella visita a Crea; una richiesta che diventa intera da
   sola (la posizione trovata) non conta come cambio.

## Parte A — il codice (dopo il via del Coordinatore)

- `useRouteRequest` impara a **preparare** una richiesta senza mostrarla:
  il risultato (o il calcolo in corso) resta da parte; `draw` di una
  richiesta uguale (`sameRequest`) lo usa invece di chiederla di nuovo.
  Gli ultimi 3 risultati restano finché si è in Crea.
- Un hook nuovo (`useEarlyRoute`) guarda la richiesta di Crea: 1,5 s senza
  modifiche → prepara; modifica → annulla e aspetta di nuovo; uscita da Crea
  o app in background → ferma e dimentica; al massimo 5 per visita.
- In `App.tsx` una riga: l'hook con la richiesta di Crea e se Crea è sullo
  schermo.
- Test deterministici con API finta e timer finti: parte dopo 1,5 s, si
  annulla a un cambio, al tocco usa il risultato o il calcolo in corso, il
  limite di 5, gli ultimi 3, l'app in background.

## File toccati

Lista da mandare al Coordinatore prima del codice: `route/useRouteRequest.ts`
(+ test), `route/useEarlyRoute.ts` (+ test, nuovi), `App.tsx` (una riga, a
turno). `route/RoutePanel.tsx` non dovrebbe servire.

## Criteri di accettazione

- [x] Parte 0: tre scelte dell'utente e numeri del server scritti qui.
- [x] Con forma, distanza e partenza ferme per 1,5 s, «Draw» mostra il
      percorso già calcolato senza una nuova richiesta.
- [x] Un cambio annulla il calcolo in corso; tornare a una delle ultime 3
      scelte è subito pronto.
- [x] Al massimo un calcolo anticipato alla volta e 5 per visita a Crea.
- [x] Il primo percorso subito, le alternative dopo (TASK-435) restano.
- [x] Test deterministici dei file toccati verdi, `tsc` pulito.
- [x] Misura nel simulatore: tempo dal tocco di «Draw» al percorso, prima e
      dopo (2026-12-02).

## Prova nel simulatore (2026-12-02, sul codice della #1844)

Copia staccata a `b6cd93d1`, Expo Go `--no-dev --minify`, iPhone 17e
simulato, API locale sulla 8000, partenza Trento (46.0679, 11.1211), carico
7–19. Un automatismo della copia (mai committato) cambia la distanza 8 s
dopo l'apertura e tocca «Draw» dopo un tempo dato; ogni apertura ha una
distanza diversa, così la cache del server non risponde al posto del
motore. La copia legge e scrive file suoi per la corsa e lo sport: quelli
del simulatore non si toccano.

| «Draw» dopo il cambio | Calcolo anticipato | Dal tocco al percorso |
|---|---|---|
| 0,5 s (come prima) | non partito | 6,7 s · 4,4 s |
| 5 s | partito a 1,65 s, ancora in corso | 1,2 s (l'attesa continua) |
| 5 s · 9 s | finito prima del tocco | 0,13 s · 0,20 s |

Una sola richiesta per percorso: al tocco di «Draw» non ne parte una
seconda. Sul telefono vero i tempi assoluti cambiano (server di
produzione, rete); il guadagno è il tempo del calcolo già fatto.

## Test locali

I 60 file di test che montano tutta l'app e quelli di `useRouteRequest`
sono verdi. `__tests__/AppFavorites.test.tsx` fallisce anche su `main`
senza queste modifiche: dipende dalla data («Kept 1 Oct 2026»); se fa
arrossare la CI si sistema a parte, come PlanTable (#1761).

## Esito

Fatto. In Crea, dopo un cambio dell'utente e 1,5 s senza modifiche, il
percorso si calcola prima di «Draw» (sul telefono se c'è la zona,
altrimenti sul server) e al tocco è pronto; ADR-0367. **Resta**: l'OTA
(col sì dell'utente al Coordinatore) e la prova sull'iPhone vero (cambiare
la distanza, aspettare un attimo, toccare «Draw»: il percorso subito).

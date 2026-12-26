# TASK-597 A6: nessun contatto rimasto, e i ritocchi al server

**Stato**: in pausa dal 2026-12-27. Ramo `feat/TASK-597-a6-nobody-left`, da
main dopo A5 (#2539), nessuna PR. Migrazione `0144` (numero del Coordinatore).
Tutto resta spento (`SWITCHED_ON = False`).

## Fatto (commit `28f62b70`)

- **La notifica `safety_no_contacts`** (scelta dell'utente del 2026-12-25, testo
  approvato in cinque lingue): chi è fuori sa, una volta sola, che non resta
  nessuno da avvisare. Stesse regole dell'avviso vero (`_somebody_to_warn`),
  riga nel campanello insieme al segno, si ripete se qualcuno torna e se ne va
  di nuovo (al più 10 volte), mai per i contatti tolti da chi è uscito, mai chi
  né perché.
- Una sola risposta per gli inviti rifiutati (P4) e un limite all'ora; nuove
  live non bloccate a interruttore spento (P6); contatti oltre un blocco fuori
  dal conto dei 10 e dalla copia dei dati (P8); righe dei documenti corrette.

## Cosa manca

1. **Nessuna prova è mai girata:** pytest, compresa la migrazione, è da fare
   per intero in CI. Qui passano solo ruff, black, gli import, il testo della
   push e le prove di `packages/shared-types`.
2. **Unire main** (il ramo è di prima di C1 e C2) e controllare che `0144` sia
   ancora il numero giusto.
3. Aprire la PR in bozza, poi la rilettura del Coordinatore. Entra dopo C2;
   il passo sul server vuole il sì dell'utente.
4. Nell'app: toccare la notifica apre MuW e basta. La riga arancio e «Add a
   contact» a controllo acceso ci sono già (C2).

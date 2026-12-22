# TASK-676 — Pilates

**Stato**: parte 0 aperta (2026-12-23), nessun codice
**Filone**: Allenamento
**Branch**: `docs/TASK-676-part-0` (solo documenti, senza PR); poi una PR
per parte
**ADR**: ADR-0492 (riservato, da scrivere alla fine della parte 0) ·
numeri dal Coordinatore il 2026-12-23
**Dipende da**: TASK-531 (yoga, ADR-0426), TASK-475 (stretching come
sport, ADR-0386), TASK-376 (registro degli sport, ADR-0320)
**In coda dopo**: TASK-552 N, taglio nativo 1.3.0, passo server 54

## Obiettivo

Il pilates come sport completo di MuW: si avvia, si segue e si registra
nell'app, con uno schermo **su misura per il pilates** e non quello della
corsa.

## Le scelte dell'utente

1. **Sport completo** (2026-12-23, «No, sport completo»), non la sola
   importazione da Apple Salute. TASK-672 non cambia: lì il pilates resta
   in grigio.
2. **Voce a sé, tappetino e attrezzi** (2026-12-23, «Anche con
   attrezzi»): voce a sé nel menu sport accanto a Yoga e Stretching; non
   solo a corpo libero.
3. **Animazioni più elaborate** (2026-12-23, «animazioni piu elaborate»)
   della figura semplice di yoga e stretching. Si parte dallo stile
   «pieno» di Prevenzione (TASK-634 B, `stretch/figureBody.tsx`): corpo con volume, movimento più curato, attrezzi
   compresi.
4. **Gli attrezzi** (2026-12-23, «Sì, tutti e quattro»): anello, palla
   piccola, elastico e reformer. Chi usa l'app dice quali ha e vede solo
   gli esercizi che può fare. Si costruisce prima il tappetino, poi i tre
   attrezzi piccoli, poi il reformer; lo sport si accende quando ci sono
   tutti.
5. **Lo stile è quello del primo schizzo** (2026-12-23, «meglio quello di
   prima»): `out/TASK-676/schizzo-pilates.html` nel checkout principale.
   Tinte piatte, corpo con volume, schiena che si arrotola, giallo dove
   lavora, scia del movimento, cerchio del respiro, sfondo pulito. La
   versione con luci, stanza e muscoli disegnati
   (`schizzo-pilates-ricco.html`) è scartata.
   Sul reformer niente davanti al collo («sembra che sia legata al
   collo», 2026-12-23): poggiaspalle basso e dietro il corpo, nessuna
   corda vicino al collo.
   Testa e spalla sempre ben staccate («la spalla sembra assieme alla
   testa», 2026-12-23): collo lungo e visibile, manica corta che separa la
   spalla dal collo. Vale per ogni figura.
6. **Lo stesso stile anche altrove** (2026-12-23, «fai quello stile anche
   per steching palestra...»): stretching e palestra; l'agente legge i
   puntini come «e così via», quindi anche lo yoga. È un lavoro a parte,
   fuori da questo task: **TASK-677, ADR-0493** (sotto, «Ordine»). Qui resta
   l'obbligo di fare un disegno che gli altri possano riusare.
7. **Stile unico anche per Prevenzione** (2026-12-23, «Sì, stile unico»):
   lo stile della scelta 5 prende il posto di quello «pieno» di TASK-634 B.
   Lo yoga è compreso: detto all'utente nella stessa domanda, nessuna
   obiezione.
8. **I 27 esercizi** (2026-12-23, «Sì, approvo»): l'elenco qui sotto, 12
   sul tappetino e 15 con gli attrezzi.
9. **Lo schermo** (2026-12-23, «Sì, va bene»):
   `out/TASK-676/schizzo-schermo.html`. Prepararsi (attrezzo, posizione,
   quante; si parte con un tocco), durante (figura, ripetizioni grandi,
   respiro, prossimo esercizio), alla fine (tempo, esercizi, ripetizioni,
   battito medio se c'è). Le ripetizioni seguono il ritmo della figura:
   l'app non vede i movimenti, detto all'utente. I testi inglesi si
   approvano a parte.
10. **Le dieci sessioni** (2026-12-23, «Sì, approvo»): la tabella qui
    sotto, mostrate secondo gli attrezzi che si hanno. Fuori dalla prima
    versione: corsi a giorni e sessioni composte da sé.
11. **Testi, blocco 1** (2026-12-23, «Sì, approvo»): i 26 qui sotto,
    nelle cinque lingue.

## Domande aperte (una per volta, con la proposta)

- [ ] **Testi, blocco 2**: i nomi dei 27 esercizi — chiesto il
  2026-12-23, in attesa. Nome grande tradotto; sotto, in piccolo, il nome
  inglese classico (come il sanscrito nello yoga), mai tradotto.
- [ ] **Testi, blocco 3**: due righe per esercizio, una mentre si inspira e
  una mentre si espira. Nessuna promessa su dolore, postura o cura.

## Ordine e vincoli (Coordinatore, 2026-12-23)

1. **Prova tecnica** (676): la schiena curva con le sole viste (ADR-0147),
   fluida anche su un Android lento.
   Base: ramo locale `keep/TASK-634-full-look` (97a77fab), da leggere con
   `git show` e copiare, mai da modificare: `stretch/figureBody.tsx` e
   test, corpo con volume in sole viste, bordo, sagoma d'arrivo, «Riduci
   movimento», parte che lavora ricavata da un movimento di 14° o più.
   Manca la schiena in più tratti: si prova per prima, anche su Android.
   È anche su origin, `feat/TASK-634-figure-full`, senza PR. Parte da un
   `main` vecchio (87cab203) e non è mai stata vista su un dispositivo: si
   copiano i pezzi, il ramo non si unisce.
2. **Un disegno comune** in un pezzo solo, usato dal pilates.
3. **TASK-677**, in una sessione sua, quando la prova è riuscita e
   l'utente ha visto due o tre figure vere animate: stretching, yoga,
   palestra, una PR per volta, spente dietro un interruttore solo, con foto
   prima e dopo.

Vincoli: nessuna dipendenza nativa nuova (la 1.3.0 è chiusa); il giallo
leggibile anche con la grafica nero e giallo (ADR-0485) e in scuro;
movimento corretto prima che bello; figure disegnate da noi, nessuna
copiata; stessa misura del riquadro e stesso modo di passare la figura,
così lo zoom di TASK-636 funziona da solo. Nessun codice prima della lista
approvata.

## Verificato sul codice di `main` (1c00064f, 2026-12-23)

- **Server**: nessuna tabella e nessun endpoint nuovi. `stretch_sessions.py`
  accetta `activity` «stretching» o «yoga»: basta un valore in più, con
  `sports/pilates.py`, `activities.py` e `reads.py`. **Una migrazione
  serve**: `runs_activity_check` e `runs_track_check` elencano le attività
  (modello: `0096_yoga.sql`). Il numero si chiede con la lista dei file.
- **Ordine**: un server senza il passo rifiuta l'attività nuova, quindi il
  pilates si accende solo dopo il passo sul server.
- **App già installate**: non ricevono le sessioni di pilates. Il server le
  manda solo a chi dichiara l'attività e `trackless` in `X-MuW-Reads`.
- **Motore**: `Exercise` ha già `kind: "move"` con `tempoMs`, il movimento
  avanti e indietro a ritmo; lo usano 18 esercizi di
  `stretch/exercisesMore.ts`. Va a tempo: ripetizioni contate non ce ne
  sono.
- **Figura**: di profilo o di fronte, senza attrezzi: il reformer
  chiederebbe di disegnarli. Con la scelta 2 è lavoro da fare: anello,
  palla ed elastico sono un segno vicino a mani o piedi; il reformer ha un
  carrello che si muove col corpo.
- **Apple Salute e Health Connect**: per lo yoga è bastato il numero del
  tipo nel profilo dello sport, senza codice nativo. Per il pilates i
  numeri e i MET vanno verificati sulle fonti prima del codice.
- **Orologio**: yoga e stretching sono fuori (`NOT_ON_WATCH`). Il pilates
  parte uguale; `sports.json` e i testi dell'orologio li rigenerano gli
  script.

Da verificare ancora: voce, ricordi, calendario e la scheda «Oggi».

## Gli esercizi (approvati il 2026-12-23)

27 in tutto, nomi in inglese; ognuno va disegnato nello stile scelto.

- **Tappetino (12)**: Hundred · Roll-up · Single leg circles · Rolling like
  a ball · Single leg stretch · Double leg stretch · Spine stretch forward ·
  Shoulder bridge · Side kick · Swimming · Teaser · Side plank
- **Anello (3)**: Bridge with ring · Hundred with ring · Side-lying ring
  press
- **Palla piccola (3)**: Supported curl · Bridge with ball · Leg lowers on
  the ball
- **Elastico (3)**: Roll-down with band · Seated row · Leg press with band
- **Reformer (6)**: Footwork · Leg circles in straps · Elephant · Knee
  stretch · Long stretch · Running

Da far guardare a un insegnante di pilates prima dell'accensione
(proposta dell'agente).

## Le sessioni (approvate il 2026-12-23)

I minuti sono un obiettivo: si arriva con le ripetizioni e i giri, da
calcolare nel codice. Ogni esercizio sta in almeno una sessione.

| Sessione | Cosa serve | Livello | Minuti | Esercizi |
|---|---|---|---|---|
| First steps | Mat | Gentle | 10 | Shoulder bridge · Single leg circles · Spine stretch forward · Single leg stretch · Side kick · Swimming |
| Core | Mat | Moderate | 10 | Hundred · Roll-up · Single leg stretch · Double leg stretch · Rolling like a ball · Spine stretch forward |
| Strong core | Mat | Intense | 15 | Hundred · Roll-up · Double leg stretch · Teaser · Side plank · Swimming · Rolling like a ball |
| Legs and glutes | Mat | Moderate | 10 | Shoulder bridge · Single leg circles · Side kick · Swimming · Spine stretch forward |
| Full body | Mat | Moderate | 20 | Hundred · Roll-up · Single leg circles · Rolling like a ball · Single leg stretch · Double leg stretch · Spine stretch forward · Shoulder bridge · Side kick · Swimming · Side plank |
| Ring | Ring | Moderate | 15 | Hundred with ring · Roll-up · Bridge with ring · Side-lying ring press · Swimming · Spine stretch forward |
| Ball | Ball | Gentle | 15 | Supported curl · Bridge with ball · Leg lowers on the ball · Side kick · Swimming · Spine stretch forward |
| Band | Band | Gentle | 15 | Roll-down with band · Seated row · Leg press with band · Single leg circles · Shoulder bridge · Spine stretch forward |
| Reformer basics | Reformer | Gentle | 15 | Footwork · Leg circles in straps · Elephant · Running |
| Reformer full | Reformer | Moderate | 20 | Footwork · Leg circles in straps · Elephant · Knee stretch · Long stretch · Running |

## Testi, blocco 1 (approvato il 2026-12-23)

| EN | IT | DE | FR | ES |
|---|---|---|---|---|
| Pilates | Pilates | Pilates | Pilates | Pilates |
| Mat | Tappetino | Matte | Tapis | Esterilla |
| Ring | Anello | Ring | Anneau | Aro |
| Small ball | Palla piccola | Kleiner Ball | Petit ballon | Pelota pequeña |
| Band | Elastico | Band | Élastique | Banda elástica |
| Reformer | Reformer | Reformer | Reformer | Reformer |
| You need | Ti serve | Du brauchst | Il te faut | Necesitas |
| How many | Quante | Wie viele | Combien | Cuántas |
| {count} slow reps | {count} ripetizioni lente | {count} langsame Wiederholungen | {count} répétitions lentes | {count} repeticiones lentas |
| Start when ready | Inizia quando vuoi | Starte, wenn du bereit bist | Commence quand tu veux | Empieza cuando quieras |
| Skip this exercise | Salta questo esercizio | Diese Übung überspringen | Passer cet exercice | Omitir este ejercicio |
| Previous | Precedente | Vorherige | Précédent | Anterior |
| Session done | Sessione finita | Einheit geschafft | Séance terminée | Sesión terminada |
| Reps follow the figure. Pause if you need more time. | Le ripetizioni seguono la figura. Metti in pausa se ti serve più tempo. | Die Wiederholungen folgen der Figur. Mach Pause, wenn du mehr Zeit brauchst. | Les répétitions suivent la figure. Mets en pause s'il te faut plus de temps. | Las repeticiones siguen a la figura. Pausa si necesitas más tiempo. |
| First steps | Primi passi | Erste Schritte | Premiers pas | Primeros pasos |
| Core | Core | Rumpf | Abdos | Core |
| Strong core | Core intenso | Starker Rumpf | Abdos intenses | Core intenso |
| Legs and glutes | Gambe e glutei | Beine und Gesäß | Jambes et fessiers | Piernas y glúteos |
| Reformer basics | Reformer, le basi | Reformer: Grundlagen | Reformer : les bases | Reformer: lo básico |
| Full reformer | Reformer completo | Reformer komplett | Reformer complet | Reformer completo |
| On your back | Sulla schiena | In Rückenlage | Sur le dos | Boca arriba |
| On your side | Sul fianco | In Seitenlage | Sur le côté | De lado |
| On your front | A pancia in giù | In Bauchlage | Sur le ventre | Boca abajo |
| Sitting | Da seduti | Im Sitzen | En position assise | En posición sentada |
| Kneeling | In ginocchio | Im Knien | À genoux | De rodillas |
| In a plank | In plank | Im Stütz | En planche | En plancha |

Nelle sessioni, «Ball» usa il testo «Small ball» e «Reformer full» diventa
«Full reformer». Riusati, già tradotti nell'app: Breathe in, Breathe out (al
posto di Inhale ed Exhale dello schizzo, col cerchio di
`stretch/BreathCircle.tsx`), Next, Pause, Resume, Close, Position, Standing,
Level, Gentle, Moderate, Intense, Legs, Glutes, Full body, Exercises, Reps,
Time, Avg heart rate, Save, Discard, What do you have?, {done} of {total},
{minutes} min, How to.

## Testi, blocco 2: i nomi (non approvato)

| EN | IT | DE | FR | ES |
|---|---|---|---|---|
| Hundred | Cento | Hundert | Les cent | Cien |
| Roll-up | Arrotolamento | Aufrollen | Enroulement | Enrollamiento |
| Single leg circles | Cerchi con una gamba | Beinkreise | Cercles d'une jambe | Círculos con una pierna |
| Rolling like a ball | Rotolare come una palla | Rollen wie ein Ball | Rouler comme une balle | Rodar como una pelota |
| Single leg stretch | Allungamento di una gamba | Beinstreckung einzeln | Étirement d'une jambe | Estiramiento de una pierna |
| Double leg stretch | Allungamento di due gambe | Beinstreckung beidseitig | Étirement des deux jambes | Estiramiento de dos piernas |
| Spine stretch forward | Allungamento della schiena in avanti | Rückenstreckung nach vorn | Étirement du dos vers l'avant | Estiramiento de espalda adelante |
| Shoulder bridge | Ponte sulle spalle | Schulterbrücke | Pont sur les épaules | Puente sobre hombros |
| Side kick | Calcio laterale | Seitlicher Beinschwung | Battement latéral | Patada lateral |
| Swimmer | Nuotatore | Schwimmer | Le nageur | Nadador |
| Teaser | Teaser | Teaser | Teaser | Teaser |
| Side plank | Plank laterale | Seitliches Brett | Planche latérale | Plancha lateral |
| Bridge with ring | Ponte con anello | Brücke mit Ring | Pont avec anneau | Puente con aro |
| Hundred with ring | Cento con anello | Hundert mit Ring | Les cent avec anneau | Cien con aro |
| Side-lying ring press | Pressa dell'anello sul fianco | Ringpresse in Seitenlage | Presse de l'anneau sur le côté | Presión del aro de lado |
| Supported curl | Mezzo sollevamento sulla palla | Gestütztes Aufrollen | Enroulement soutenu | Elevación con apoyo |
| Bridge with ball | Ponte con palla | Brücke mit Ball | Pont avec ballon | Puente con pelota |
| Leg lowers on the ball | Discesa delle gambe sulla palla | Beinsenken auf dem Ball | Descente des jambes sur le ballon | Bajada de piernas sobre la pelota |
| Roll-down with band | Discesa con elastico | Abrollen mit Band | Déroulement avec élastique | Descenso con banda |
| Seated row | Rematore da seduti | Rudern im Sitzen | Tirage assis | Remo sentado |
| Leg press with band | Pressa gambe con elastico | Beinpresse mit Band | Presse jambes avec élastique | Prensa de piernas con banda |
| Footwork | Lavoro dei piedi | Fußarbeit | Travail des pieds | Trabajo de pies |
| Leg circles in straps | Cerchi delle gambe nelle cinghie | Beinkreise in Schlaufen | Cercles des jambes en sangles | Círculos con correas |
| Elephant | Elefante | Elefant | Éléphant | Elefante |
| Knee stretch | Spinta in ginocchio | Kniestreckung | Poussée à genoux | Empuje de rodillas |
| Long stretch | Plank sul carrello | Stütz auf dem Schlitten | Planche sur le chariot | Plancha en el carro |
| Running in place | Corsa sul posto | Laufen auf der Stelle | Course sur place | Correr en el sitio |

«Elephant» e «Side plank» ci sono già, con queste traduzioni. «Swimming» e
«Running» nell'app sono gli sport («Nuoto», «Corsa»): qui i testi sono
«Swimmer» e «Running in place», e la riga piccola porta il nome classico.

## File toccati

Parte 0: `docs/tasks/TASK-676.md`; alla fine `docs/DECISIONS.md`
(ADR-0492) e `docs/INDEX.md`. Le liste delle parti di codice vanno al
Coordinatore prima di scriverlo.

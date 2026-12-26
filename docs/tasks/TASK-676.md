# TASK-676 — Pilates

**Stato**: Fermo in MuW dal 2026-12-27. Le parti P, A, B, C e D sono in
`main`, spente; la parte E non si fa: golf e pilates non si accendono in MuW,
deciso il 2026-12-27
**Filone**: Allenamento
**Branch**: `docs/TASK-676-part-0` (solo documenti, senza PR); poi una PR
per parte
**ADR**: ADR-0492 ·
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
12. **Testi, blocco 2** (2026-12-23, «Sì, approvo»): i nomi dei 27
    esercizi, tradotti, col nome inglese classico in piccolo sotto.

13. **Testi, blocco 3** (2026-12-23, «Sì, approvo»): le righe di guida, una
    mentre si inspira e una mentre si espira. Movimenti, respiro e
    traduzioni sono dell'agente, detto all'utente.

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

## Testi, blocco 2: i nomi (approvato il 2026-12-23)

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

## Testi, blocco 3: le righe di guida (approvato il 2026-12-23)

| Esercizio | Respiro | EN | IT | DE | FR | ES |
|---|---|---|---|---|---|---|
| Hundred | Breathe in | Pump your arms, five small beats | Muovi le braccia, cinque piccoli colpi | Pumpe mit den Armen, fünf kleine Schläge | Agite les bras, cinq petits battements | Mueve los brazos, cinco golpes cortos |
| Hundred | Breathe out | Five more beats, belly in | Altri cinque colpi, pancia in dentro | Noch fünf Schläge, Bauch nach innen | Encore cinq battements, ventre rentré | Otros cinco golpes, abdomen adentro |
| Roll-up | Breathe in | Reach long through your arms | Allunga bene le braccia | Mach die Arme lang | Allonge bien les bras | Alarga bien los brazos |
| Roll-up | Breathe out | Roll slowly, one vertebra at a time | Arrotola piano, una vertebra alla volta | Rolle langsam, Wirbel für Wirbel | Enroule lentement, vertèbre par vertèbre | Rueda despacio, vértebra a vértebra |
| Single leg circles | Breathe in | Start the circle across your body | Inizia il cerchio verso l'altra gamba | Beginne den Kreis über die Körpermitte | Commence le cercle vers l'autre jambe | Empieza el círculo hacia la otra pierna |
| Single leg circles | Breathe out | Close the circle, hips still | Chiudi il cerchio, bacino fermo | Schließe den Kreis, Becken ruhig | Ferme le cercle, bassin immobile | Cierra el círculo, cadera quieta |
| Rolling like a ball | Breathe in | Roll back to your shoulders | Rotola indietro fino alle spalle | Rolle zurück bis zu den Schultern | Roule en arrière jusqu'aux épaules | Rueda atrás hasta los hombros |
| Rolling like a ball | Breathe out | Roll up and balance | Torna su e resta in equilibrio | Rolle hoch und halte die Balance | Remonte et garde l'équilibre | Sube y mantén el equilibrio |
| Single leg stretch | Breathe in | Switch legs | Cambia gamba | Wechsle das Bein | Change de jambe | Cambia de pierna |
| Single leg stretch | Breathe out | Switch again, shoulders lifted | Cambia ancora, spalle sollevate | Wechsle wieder, Schultern angehoben | Change encore, épaules décollées | Cambia otra vez, hombros elevados |
| Double leg stretch | Breathe in | Reach arms and legs away | Allunga braccia e gambe | Strecke Arme und Beine weg | Allonge bras et jambes | Estira brazos y piernas |
| Double leg stretch | Breathe out | Circle your arms, hug your knees | Apri le braccia in cerchio, abbraccia le ginocchia | Führe die Arme im Kreis, umarme die Knie | Fais un cercle des bras, serre les genoux | Haz un círculo con los brazos, abraza las rodillas |
| Spine stretch forward | Breathe in | Sit tall | Siediti con la schiena lunga | Sitz aufrecht | Grandis-toi | Siéntate con la espalda larga |
| Spine stretch forward | Breathe out | Round forward, one vertebra at a time | Curva la schiena in avanti, una vertebra alla volta | Runde dich nach vorn, Wirbel für Wirbel | Arrondis le dos vers l'avant, vertèbre par vertèbre | Curva la espalda adelante, vértebra a vértebra |
| Shoulder bridge | Breathe in | Stay where you are | Resta dove sei | Bleib, wo du bist | Reste où tu es | Quédate donde estás |
| Shoulder bridge | Breathe out | Lift, then lower, one vertebra at a time | Sali, poi scendi, una vertebra alla volta | Hebe, dann senke, Wirbel für Wirbel | Monte, puis descends, vertèbre par vertèbre | Sube y luego baja, vértebra a vértebra |
| Side kick | Breathe in | Swing the leg forward | Porta la gamba in avanti | Schwinge das Bein nach vorn | Balance la jambe vers l'avant | Lleva la pierna adelante |
| Side kick | Breathe out | Swing it back, trunk still | Portala indietro, busto fermo | Schwinge es zurück, Rumpf ruhig | Ramène-la en arrière, buste immobile | Llévala atrás, tronco quieto |
| Swimmer | Breathe in | Small kicks, arms and legs | Piccoli colpi, braccia e gambe | Kleine Schläge, Arme und Beine | Petits battements, bras et jambes | Golpes cortos, brazos y piernas |
| Swimmer | Breathe out | Keep kicking, eyes on the mat | Continua, sguardo sul tappetino | Mach weiter, Blick auf die Matte | Continue, regard vers le tapis | Sigue, mirada en la esterilla |
| Teaser | Breathe in | Reach long through your arms | Allunga bene le braccia | Mach die Arme lang | Allonge bien les bras | Alarga bien los brazos |
| Teaser | Breathe out | Roll up into a V, then down slowly | Sali fino a formare una V, poi scendi piano | Rolle hoch in ein V, dann langsam ab | Monte en V, puis redescends lentement | Sube hasta formar una V y baja despacio |
| Side plank | Breathe in | Breathe wide into your ribs | Allarga le costole con il respiro | Atme weit in die Rippen | Ouvre les côtes en respirant | Abre las costillas al respirar |
| Side plank | Breathe out | Press the mat away, hips high | Spingi il tappetino, bacino alto | Drück die Matte weg, Becken hoch | Repousse le tapis, bassin haut | Empuja la esterilla, cadera alta |
| Bridge with ring | Breathe in | Hips high, let the ring open | Bacino alto, lascia aprire l'anello | Becken hoch, lass den Ring aufgehen | Bassin haut, laisse l'anneau s'ouvrir | Cadera alta, deja que el aro se abra |
| Bridge with ring | Breathe out | Squeeze the ring with your knees | Stringi l'anello con le ginocchia | Drück den Ring mit den Knien | Serre l'anneau avec les genoux | Aprieta el aro con las rodillas |
| Hundred with ring | Breathe in | Pump your arms, five small beats | Muovi le braccia, cinque piccoli colpi | Pumpe mit den Armen, fünf kleine Schläge | Agite les bras, cinq petits battements | Mueve los brazos, cinco golpes cortos |
| Hundred with ring | Breathe out | Five more beats, squeeze the ring | Altri cinque colpi, stringi l'anello | Noch fünf Schläge, drück den Ring | Encore cinq battements, serre l'anneau | Otros cinco golpes, aprieta el aro |
| Side-lying ring press | Breathe in | Release the ring slowly | Lascia andare l'anello piano | Gib den Ring langsam frei | Relâche l'anneau lentement | Suelta el aro despacio |
| Side-lying ring press | Breathe out | Press down with the top leg | Spingi giù con la gamba di sopra | Drück mit dem oberen Bein nach unten | Appuie avec la jambe du dessus | Empuja hacia abajo con la pierna de arriba |
| Supported curl | Breathe in | Lean back over the ball | Appoggiati indietro sulla palla | Lehn dich über den Ball zurück | Penche-toi en arrière sur le ballon | Inclínate atrás sobre la pelota |
| Supported curl | Breathe out | Curl up, ribs down | Sali, costole basse | Roll dich hoch, Rippen tief | Remonte, côtes basses | Sube, costillas abajo |
| Bridge with ball | Breathe in | Hips high, let the ball open | Bacino alto, lascia respirare la palla | Becken hoch, lass den Ball locker | Bassin haut, relâche le ballon | Cadera alta, afloja la pelota |
| Bridge with ball | Breathe out | Squeeze the ball with your knees | Stringi la palla con le ginocchia | Drück den Ball mit den Knien | Serre le ballon avec les genoux | Aprieta la pelota con las rodillas |
| Leg lowers on the ball | Breathe in | Lower your legs, back still | Abbassa le gambe, schiena ferma | Senke die Beine, Rücken ruhig | Descends les jambes, dos immobile | Baja las piernas, espalda quieta |
| Leg lowers on the ball | Breathe out | Bring your legs back up | Riporta su le gambe | Hol die Beine wieder hoch | Remonte les jambes | Vuelve a subir las piernas |
| Roll-down with band | Breathe in | Sit tall, keep the band firm | Schiena lunga, elastico teso | Sitz aufrecht, Band gespannt | Grandis-toi, élastique tendu | Espalda larga, banda tensa |
| Roll-down with band | Breathe out | Roll down, then up, with the band's help | Scendi, poi risali, aiutandoti con l'elastico | Rolle ab, dann hoch, mit Hilfe des Bands | Descends, puis remonte, avec l'aide de l'élastique | Baja y luego sube con la ayuda de la banda |
| Seated row | Breathe in | Let your arms go forward | Lascia andare le braccia in avanti | Lass die Arme nach vorn gehen | Laisse les bras partir vers l'avant | Deja ir los brazos adelante |
| Seated row | Breathe out | Pull your elbows back | Tira indietro i gomiti | Zieh die Ellbogen zurück | Tire les coudes en arrière | Lleva los codos atrás |
| Leg press with band | Breathe in | Bend your knees | Piega le ginocchia | Beuge die Knie | Plie les genoux | Dobla las rodillas |
| Leg press with band | Breathe out | Press your feet away | Spingi lontano i piedi | Drück die Füße weg | Pousse les pieds loin de toi | Empuja los pies lejos |
| Footwork | Breathe in | Come back with control | Torna indietro con controllo | Komm kontrolliert zurück | Reviens en contrôlant | Vuelve con control |
| Footwork | Breathe out | Push the carriage away | Spingi via il carrello | Drück den Schlitten weg | Repousse le chariot | Empuja el carro |
| Leg circles in straps | Breathe in | Open your legs, start the circle | Apri le gambe, inizia il cerchio | Öffne die Beine, beginne den Kreis | Ouvre les jambes, commence le cercle | Abre las piernas, empieza el círculo |
| Leg circles in straps | Breathe out | Close the circle, hips still | Chiudi il cerchio, bacino fermo | Schließe den Kreis, Becken ruhig | Ferme le cercle, bassin immobile | Cierra el círculo, cadera quieta |
| Elephant | Breathe in | Push the carriage back with your legs | Spingi indietro il carrello con le gambe | Schieb den Schlitten mit den Beinen zurück | Pousse le chariot en arrière avec les jambes | Empuja el carro atrás con las piernas |
| Elephant | Breathe out | Pull it in, belly working | Riportalo sotto con la pancia | Zieh ihn mit dem Bauch heran | Ramène-le avec le ventre | Tráelo con el abdomen |
| Knee stretch | Breathe in | Push your knees back | Spingi indietro le ginocchia | Schieb die Knie zurück | Pousse les genoux en arrière | Empuja las rodillas atrás |
| Knee stretch | Breathe out | Pull your knees in, back still | Riporta sotto le ginocchia, schiena ferma | Zieh die Knie heran, Rücken ruhig | Ramène les genoux, dos immobile | Trae las rodillas, espalda quieta |
| Long stretch | Breathe in | Let the carriage slide back | Lascia scorrere indietro il carrello | Lass den Schlitten zurückgleiten | Laisse le chariot glisser en arrière | Deja que el carro se deslice atrás |
| Long stretch | Breathe out | Come forward, body in one line | Torna avanti, corpo in linea | Komm nach vorn, Körper in einer Linie | Reviens vers l'avant, corps aligné | Vuelve adelante, cuerpo en línea |
| Running in place | Breathe in | Press one heel down | Abbassa un tallone | Senke eine Ferse | Abaisse un talon | Baja un talón |
| Running in place | Breathe out | Switch heels, hips still | Cambia tallone, bacino fermo | Wechsle die Ferse, Becken ruhig | Change de talon, bassin immobile | Cambia de talón, cadera quieta |

## Le parti

Una PR per parte, tutto spento (`PILATES_ON = false`) fino alla E. Le liste
sono una **proposta**: le approva il Coordinatore prima del codice, parte
per parte, coi turni sui file condivisi.

- **P — la prova del disegno**: la schiena in più tratti con le sole viste,
  Roll-up, Single leg stretch e Footwork. File nuovi in
  `apps/mobile/src/figure/` (corpo, schiena, attrezzi, posa e movimento,
  coi test). Nessuna schermata dell'app li apre. Riesce se è fluida su un
  iPhone e su un Android lento e se l'utente approva le figure vere. Se le
  viste non bastano ci si ferma e si torna dal Coordinatore.
- **A — il server**: `services/api/migrations/NNNN_pilates.sql` (numero da
  chiedere), `sports/pilates.py`, `tests/test_pilates_api.py` (nuovi);
  `sports/__init__.py`, `activities.py`, `reads.py`, `sport_words.py`,
  `stretch_sessions.py` e i test che tengono le liste degli sport. Se
  l'impronta lo chiede, `engine.zip` per ultimo. Passo sul server col sì
  dell'utente.
- **B — contratto e registro dell'app**: `packages/shared-types`
  (`src/sports/pilates.ts`, `src/sports/index.ts`, `src/stretchSession.ts`,
  fixture e test); `apps/mobile/src/sports/pilates.ts` e `index.ts`,
  `settings/sport.ts`, `settings/sportFamilies.ts`, `sportSigns/`,
  `watch/watchSports.ts` con `sports.json` e i testi dell'orologio (dagli
  script), `groupRuns/recordDoor.ts`, `readiness/` (`intensity.ts`,
  `sessionRules.ts`); i18n.
- **C — esercizi, sessioni e testi**: file nuovi in
  `apps/mobile/src/pilates/` (esercizi, sessioni, attrezzi che si hanno,
  testi, coi test); `account/phoneOwners.ts` per il file degli attrezzi;
  i18n. Le altre 24 figure.
- **D — lo schermo e la modalità**: `pilates/` (oggi, sessioni, schermo
  dell'allenamento), `trainingmode/trainingMode.ts`, `App.tsx`,
  `stretchSport/` (`stretchOutbox.ts`, `useStretchOutbox.ts`: l'attività
  della sessione).
- **E — l'accensione**: l'interruttore e `settings/sport.ts`, dopo il passo
  sul server, le foto e il sì dell'utente.

### Esito della parte P e condizioni per le parti dopo

**L'utente ha approvato il disegno delle tre figure il 2026-12-25** («Sì,
mi piacciono»). Il sì vale solo per il disegno di Roll-up, Side kick e
Footwork: non per l'accensione, il server o altre pubblicazioni.

La PR è #2493: tre figure (Roll-up, Side kick, Footwork),
nessuna schermata le apre. Prove del 2026-12-23:

- **iPhone 17 simulato**: nessun fotogramma perso, in chiaro e in scuro
  (registrando lo schermo: 1 nel Roll-up, 6 con tutte e tre insieme).
- **Android simulato** (muw35, un core, grafica disegnata dal processore):
  aspetto uguale all'iPhone, anche col testo al 200%. Fotogrammi persi col
  testo normale: una figura alla volta fra 0,6% e 7%, tutte e tre insieme
  16–24%, la figura di yoga di oggi 0,2–12%. Nell'ultimo giro, col testo al
  200%: 21–31% una alla volta contro 6,5% dello yoga. I giri peggioravano
  uno dopo l'altro anche a schermo vuoto; la causa non è stata cercata.

Condizioni del Coordinatore (2026-12-23), per le parti C, D ed E:

1. **Una sola figura in movimento per schermata**; le altre ferme.
2. Con «Riduci movimento» la figura è ferma.
3. Prima dell'accensione, misura su un **Android vero** con la figura di
   yoga come confronto. Se quella nuova perde molto più dello yoga, si
   semplifica il disegno su Android.

Ordine: P per prima; A e B possono andare intanto; C dopo P; D dopo B e C.

### Esito della parte C (2026-12-25)

- Quattro PR, tutte spente (`PILATES_ON = false` in
  `src/pilates/pilatesOn.ts`): C1 #2516 dati, sessioni, attrezzi e testi; C2
  #2519 dieci figure a terra; C3 #2558 nove con anello, palla ed elastico;
  C4 #2561 cinque sul reformer.
- L'utente ha approvato le 24 figure nuove il 2026-12-25 («Sì, approvo», un
  gruppo per volta), su video in chiaro e in scuro del componente vero,
  girati nel browser del Mac: `out/TASK-676/c/*.mp4`.
- Roll-up, Side kick e Footwork, approvati prima, sono disegnati identici:
  48 istanti ciascuno, in chiaro e in scuro (`out/TASK-676/c/prove/cfr/`), e
  `motions.test.ts` ne tiene i numeri.
- **Android non provato per le 24 figure nuove** (deciso dal Coordinatore il
  2026-12-25: l'emulatore pesa troppo sul Mac). Si guardano con la build
  Android nuova: aspetto e fotogrammi persi, una figura per volta, ferma con
  «Riduci movimento», con la figura di yoga come confronto. Da guardare per
  prime quelle con più pezzi: Leg circles in straps, Leg press with band,
  Hundred with ring.
- **Foto su iPhone simulato (2026-12-26)**: 48, le 24 figure in chiaro e in
  scuro, ferme in quattro momenti, scattate sui Mac di GitHub in Expo Go
  (TASK-698): `out/gh-mac-sim/run-51882256977/photos-two/`. Guardate una per
  una: intere, testa, collo e spalla separati, niente davanti al collo,
  appoggi giusti sul reformer. I bordi inclinati sono un po' scalettati e
  in scuro resta qualche filo sottile attorno al giallo (Seated row, Side
  plank, Supported curl): da giudicare a grandezza vera sul telefono. In
  Hundred, Hundred with ring e Swimming i quattro momenti sono quasi uguali:
  il battito si vede solo nei video.
- **Resta da guardare sul telefono** per le 24 figure: fluidità, «Riduci
  movimento» e i bordi.

Da far guardare all'insegnante di pilates (movimenti, respiro, ritmo e
ripetizioni sono scelte dell'agente):

- Hundred: gambe a circa 45°, tese. Va mostrata la versione facile
  (ginocchia piegate)?
- Single leg circles: il cerchio parte verso l'altra gamba e fa sempre lo
  stesso verso; di solito si inverte.
- Rolling like a ball: mani sugli stinchi, testa vicina alle ginocchia; si
  ferma sulle spalle, mai sul collo.
- Double leg stretch: le braccia salgono in alto davanti al viso, non
  accanto alle orecchie (la figura non deve coprire il collo).
- Spine stretch forward: si scende espirando e si risale inspirando.
- Shoulder bridge: due respiri per ripetizione (sale espirando, resta
  inspirando, scende espirando).
- Swimming: braccia un po' sotto la linea del viso, stesso motivo del collo;
  sei colpi in sei secondi.
- Teaser: le gambe restano alzate per tutta la ripetizione; partenza con le
  braccia oltre la testa.
- Side plank: su mano e piedi, gambe tese, bacino che sale espirando. Serve
  la versione sul ginocchio?
- Bridge with ring / with ball: bacino sempre alto, si stringe espirando.
- Hundred with ring: anello fra le caviglie, stretto solo nei secondi cinque
  colpi.
- Side-lying ring press: anello in piedi fra le caviglie, preme la gamba di
  sopra.
- Supported curl: palla sotto le costole, bacino sul tappetino; quanto si
  può andare indietro?
- Leg lowers on the ball: palla sotto il bacino, gambe da 88° a 44°. È
  troppo basso per chi inizia?
- Roll-down with band: ginocchia morbide, si scende a circa due terzi.
- Leg press with band: schiena piatta, gomiti a terra, gambe a circa 45°.
- Leg circles in straps: le gambe si aprono scendendo e si chiudono in
  basso.
- Elephant: schiena tonda, talloni giù, si spinge inspirando e si torna
  espirando.
- Knee stretch: schiena tonda, tronco fermo; il bacino si abbassa un poco
  quando le ginocchia vanno indietro.
- Long stretch: la sbarra è alta, quindi il corpo è inclinato di circa 38°.
- Running: un ciclo = tutti e due i talloni.
- Ripetizioni e giri: da 4 a 25 per esercizio, sessioni in 1 o 2 giri coi
  minuti approvati.

### Esito delle parti A, B e D (2026-12-27)

**Golf e pilates non si accendono in MuW**, deciso il 2026-12-27. Il codice
resta in `main`, spento.

- **A, il server** (#2520): `pilates` fra le attività senza traccia, salvata
  come le sessioni di stretching. La migrazione 0137 allarga
  `runs_activity_check` e `runs_track_check` con vincoli `NOT VALID`, senza
  rileggere `runs`; regge prima o dopo la 0135. **Non ancora sul server al
  2026-12-27**: ci va col passo 55, col sì dell'utente; a sport spento non
  cambia niente.
- **B, contratto e registri** (#2537): Apple Salute 66, Health Connect 48,
  2,8 MET (Compendium 2024, 02105), segno a V sul tappetino ed emoji 🤸
  scelti dall'utente. Fuori dall'orologio. La pagina dei post del sito
  conosce «Pilates»; la home no, con un'eccezione dichiarata (`NOT_ON_YET`
  in `site/tests/guide.test.mjs`).
- **D1, lo schermo** (#2550): prepararsi, esercizio, fine, come nello
  schizzo approvato. Le ripetizioni seguono la figura; uscendo dall'app va in
  pausa; una sessione senza un esercizio finito non si salva.
- **D2, la modalità** (#2567): Feed · Today · Sessions · Explore · Profile,
  dietro `PILATES_ON = false`. «Sessions» (Sessioni, Einheiten, Séances,
  Sesiones) approvata dall'utente il 2026-12-25.
- **Diverso dallo schizzo**: alla fine niente battito medio (il contratto lo
  accetta solo per le sessioni di un'altra app); le ripetizioni si vedono ma
  non si salvano.
- **Cosa vede oggi una persona**: nelle build degli store niente; in Expo Go
  e nell'app di prova la voce «Pilates · Soon», che non si può scegliere.

**Accensione nella sola app di prova: scritta e NON pubblicata.** Ramo
locale `feat/TASK-676-e1-try-out-switch` (fcded12a, cinque file, jest 174 su
174), con una copia in `out/TASK-676/d/` (file `.patch`). Non si spinge senza
una nuova scelta dell'utente.

**Non provato**: nessuno ha ancora guardato lo schermo e la modalità su un
telefono; restano da fare la fluidità su un Android vero e il controllo
dell'insegnante. Guida per la prova: `out/TASK-676/d/PROVA-LUCA-PILATES.md`.

## Criteri di accettazione

- [ ] La schiena si piega in modo continuo, senza scatti, su un iPhone e
  su un Android lento; con «Riduci movimento» la figura sta ferma.
- [ ] Testa, collo e spalla sempre separati; sul reformer niente davanti al
  collo; il giallo sul lato giusto del corpo (un test per esercizio).
- [ ] 27 esercizi, 10 sessioni e tutti i testi come approvati, in cinque
  lingue (test parola per parola).
- [ ] Si vedono solo le sessioni degli attrezzi scelti; quelle sul
  tappetino sempre.
- [ ] Le ripetizioni seguono la figura; pausa, avanti e indietro tengono il
  conto; l'app spiega che non vede i movimenti.
- [ ] Una sessione si salva, anche senza rete, e nel Feed è «Pilates»; le
  app già installate non la ricevono.
- [ ] Con l'interruttore spento l'app è identica a oggi.
- [ ] Prima dell'accensione: un insegnante di pilates ha visto movimenti,
  respiro e testi.
- [ ] In ogni schermata si muove una sola figura.
- [ ] Prima dell'accensione: fluidità misurata su un Android vero, con la
  figura di yoga come confronto.
- [ ] Con la build Android nuova: viste le 24 figure della parte C.

## Da decidere prima dell'accensione

- **Chi è l'insegnante** che controlla: lo trova l'utente.
- I numeri del tipo «pilates» in Apple Salute e Health Connect e i MET:
  da verificare sulle fonti nella parte B.
- Voce, ricordi, calendario e scheda «Oggi»: cosa si riusa dallo
  stretching si verifica all'inizio della parte D.

## Dove si riparte

Niente da fare finché la scelta resta questa. Il codice è in
`apps/mobile/src/pilates/` (dati, testi, schermo, modalità) e `src/figure/`
(le figure); prima di un'accensione, i criteri di accettazione ancora aperti
qui sopra.

## File toccati

Parte 0: `docs/tasks/TASK-676.md`, `docs/DECISIONS.md` (ADR-0492),
`docs/INDEX.md`. Le parti di codice: «Le parti», dopo l'approvazione.

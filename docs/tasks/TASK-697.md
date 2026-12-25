# TASK-697 — Caccia: il diario privato dell'uscita

**Stato**: Parte 0 chiusa il 2026-12-25 (scelte, bozzetto, testi e nomi
degli animali approvati); A aspetta il via del Coordinatore
**Fase**: 0 documenti · A sport, appostamenti e avvistamenti (spento) ·
B foto, cane, capi e «I miei posti» · C foto delle schermate, sì
dell'utente, accensione
**Branch**: documenti su `docs/TASK-697-part-0` · ADR-0506 · il codice
parte quando lo dice il Coordinatore, dopo TASK-693 (che viene dopo
TASK-687 e la build 1.3.0)

## Obiettivo

Chi va a caccia registra l'uscita, segna con un tocco appostamenti e
avvistamenti, annota il lavoro del cane e ritrova tutto la volta dopo,
senza che nessun altro lo veda.

## Da dove viene

Richiesta dell'utente (2026-12-23): la pesca sportiva, «poi anche caccia».
Proposta di base portata in chat il 2026-12-25, dopo il controllo delle
regole degli store: «Sì, va bene».

## Deciso dall'utente (non si richiede)

| # | Scelta |
|---|---|
| D1 | Sport «Hunting», registrato senza forma: tempo e percorso |
| D2 | Appostamenti: si segnano sulla mappa e si ritrovano nelle uscite dopo |
| D3 | Avvistamenti: un tocco salva posto e ora; specie, numero e note anche dopo |
| D4 | Cane: nome e note sul suo lavoro; niente collare GPS |
| D5 | Posti e avvistamenti li vede solo chi li ha segnati. Niente prede nel Feed, niente posizione in diretta |
| D6 | L'app non sostituisce il tesserino venatorio e non dà consigli su periodi, specie o leggi |

## Le domande e le risposte dell'utente

Tutte del 2026-12-25.

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | I capi abbattuti nel diario | Sì, solo a testo e privati: specie, numero, nota. L'app non offre foto; il dato non esce mai (Feed, messaggi, classifiche, badge); accanto la frase sul tesserino | **«Sì, solo testo»** |
| Q2 | Dove resta la traccia | Solo sul telefono, come tutto il diario. In cambio: niente GPX, Strava, link dal vivo né check-in di sicurezza, e senza una copia si perde tutto | **«Sì, solo telefono»** |
| Q3 | Un'uscita può diventare un post? | No, nella prima versione | **«Sì, niente post»** |
| Q4 | Le foto | Fino a 3 per avvistamento e per appostamento, solo sul telefono, ridotte, mai proposte per un post; nessuna sul capo | **«Sì, 3 foto»** |
| Q5 | Le specie | Quindici più «altro» a mano (tabella sotto); le ultime usate in cima; niente riconoscimento dalla foto. Orso, lupo e stambecco fuori apposta: la lista vale anche per i capi | **«Sì, va bene»** |
| Q6 | I limiti | 200 appostamenti e 1000 avvistamenti, contati a parte; al limite l'app lo dice e non toglie niente da sola | **«Sì, vanno bene»** |
| Q7 | Il bozzetto | Sei schermate: https://claude.ai/artifact/LNBEc84rndNsJ1dcM4Jaak (sorgenti in `out/TASK-697/canvas/` del checkout principale) | **«Sì, mi piace»** |
| Q8 | I testi nelle cinque lingue, poi i nomi degli animali | In chiaro in chat | **«Sì, approvo»** due volte |

## Le regole degli store (testo ufficiale letto il 2026-12-25)

**Apple**, [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
Nessuna voce nomina la caccia. Contano:
- **1.1.2**, la più importante: vietate le rappresentazioni realistiche di
  animali uccisi, mutilati, torturati o maltrattati;
- **1.1.3**: vietato incoraggiare un uso illegale o imprudente delle armi, o
  facilitare l'acquisto di armi e munizioni;
- **1.2**: coi contenuti degli utenti servono filtro, segnalazione, blocco e
  contatto;
- **1.4.5**: niente sfide che spingono a rischi fisici.

**Google Play**:
- [Violence](https://support.google.com/googleplay/android-developer/answer/9878810?hl=en):
  la caccia è nominata solo per i giochi. Vietate immagini o descrizioni
  crude di violenza realistica su persone o animali;
- «Dangerous Products», stessa pagina: vietato facilitare la vendita di
  armi, munizioni e certi accessori, o spiegare come costruirle;
- [Content Ratings](https://support.google.com/googleplay/android-developer/answer/9898843?hl=en):
  il questionario si rifà se un contenuto nuovo cambia le risposte.

**Lettura dell'agente** (decide chi revisiona, non è una garanzia): un
diario privato senza prede in vista è a basso rischio. Da evitare foto di
prede nel Feed, classifiche o badge sui capi, consigli o vendita di armi.

**Età**: per [Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)
«Guns or Other Weapons» vale anche per i soli riferimenti: rari 9+,
frequenti 13+. MuW risultava 16+ il 2026-11-27 (TASK-520). Google Play va
ricontrollato: un'app simile, HunTracker, lì è «Mature 17+».

**Limite noto**: un utente può sempre pubblicare una foto di caccia con un
normale post di foto; valgono segnalazione e blocco, come oggi.

## Cosa si riusa

| Da | Cosa |
|---|---|
| TASK-687, `watermarks/` | Il segno di base (id, sport, punto, precisione, istante), la lista per account, il livello sulla mappa, il bottone. Lo sport, il testo, l'icona e il limite li passa chi lo usa |
| TASK-693, `fishing/` | Il modo di fare, non il codice: dati propri legati all'id del segno, foto, avviso della prima volta, uscita solo sul telefono, tutte le uscite dei dati chiuse. Se una parte serve uguale ai due sport, si sposta in un modulo comune quando si scrive A |
| Già nell'app | `social/pickDrawingPhoto.ts` (1080 px, senza EXIF), `storage/keptList.ts`, `account/phoneOwners.ts` |

Da concordare quando si scrive A: la caccia ha **due tipi di segno**
(appostamento e avvistamento) con due limiti, mentre `watermarks/` prevede
un limite per sport. Il conto per tipo può farlo `hunting/`. Ogni sport vede
solo i suoi segni.

## Server e migrazione

**Attesi: nessuno.** Niente traccia, niente post, quindi il server non
riceve nulla.

Attenzione alla ricetta: in `sports/COME-AGGIUNGERE.md` uno sport messo nei
registri del contratto (`RECORDED_SPORTS`) vuole anche il modulo nell'API e
una migrazione per il CHECK di `runs`, perché i test vogliono TypeScript e
Python uguali. Per la caccia la via proposta è quindi **tenere lo sport solo
nell'app, fuori da quei registri**. Se all'inizio di A la registrazione non
lo permette, ci si ferma e si chiede al Coordinatore; il numero della
migrazione si chiede solo allora. Vale la risposta trovata in TASK-693 A.

## Account e telefono

| Caso | Cosa succede |
|---|---|
| Esci dall'account | Il diario resta sul telefono, nascosto; torna rientrando con lo stesso account |
| Entra un altro account | Non vede niente del primo |
| Cancelli l'account | Si cancella tutto, foto comprese (`forgetPhoneDataOf`: una riga per file, più le foto) |
| Cambi telefono con una copia (iCloud o Google) | Torna ciò che la copia contiene: da provare in B |
| Cambi telefono senza copia, o elimini l'app | Si perde: l'app lo dice prima della prima uscita (H10) |
| Copia dei dati (`/me/data-copy`) | La fa il server: del diario non contiene niente |

## Scelte dell'agente su delega

- **Ogni uscita dei dati è chiusa**, con un test per riga: post, replay,
  video e immagine; «Photos of my activities»; mappa Live, link dal vivo e
  tifo; GPX e Strava; messaggi; classifiche, record e badge.
- **Niente Apple Salute né Health Connect** nella prima versione: lì
  finirebbe anche l'uscita, fuori dal diario. Niente registrazione
  dall'orologio.
- **Icone senza armi**: occhio, altana, zampa.
- Un avvistamento senza posizione si salva senza punto (H30); un
  appostamento no, perché senza punto non serve (H31).
- Tutti i campi sono facoltativi. Un capo appartiene a un'uscita.
- Prima dell'accensione si rileggono i questionari d'età dei due store.

## Testi (approvati dall'utente il 2026-12-25: «Sì, approvo»)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| H1 | Hunting | Caccia | Jagd | Chasse | Caza |
| H2 | Start hunting | Inizia la caccia | Jagd starten | Commencer la chasse | Empezar la caza |
| H3 | Hunting outing | Uscita di caccia | Jagdausflug | Sortie de chasse | Salida de caza |
| H4 | Sighting | Avvistamento | Sichtung | Observation | Avistamiento |
| H5 | Sightings | Avvistamenti | Sichtungen | Observations | Avistamientos |
| H6 | Stand | Appostamento | Ansitz | Poste d'affût | Puesto |
| H7 | Stands | Appostamenti | Ansitze | Postes d'affût | Puestos |
| H8 | Before your first outing | Prima della prima uscita | Vor deinem ersten Ausflug | Avant ta première sortie | Antes de tu primera salida |
| H9 | MuW is your hunting diary. It does not replace your official hunting record, and it does not tell you what, where or when you may hunt: check that yourself. | MuW è il tuo diario di caccia. Non sostituisce il tesserino venatorio e non dice cosa, dove o quando si può cacciare: controllalo tu. | MuW ist dein Jagdtagebuch. Es ersetzt keine amtlichen Jagdnachweise und sagt nicht, was, wo oder wann gejagt werden darf: Prüfe das selbst. | MuW est ton carnet de chasse personnel. Il ne remplace pas le carnet de prélèvement officiel et ne dit pas ce qu'on peut chasser, ni où ni quand : vérifie-le toi-même. | MuW es tu diario de caza. No sustituye los registros oficiales de caza ni dice qué, dónde o cuándo se puede cazar: compruébalo tú. |
| H10 | Your spots, sightings, notes and photos stay on this phone. If you delete the app or change phone without a backup, you lose them. | Posti, avvistamenti, note e foto restano su questo telefono. Se elimini l'app o cambi telefono senza una copia, li perdi. | Deine Plätze, Sichtungen, Notizen und Fotos bleiben auf diesem Handy. Wenn du die App löschst oder das Handy ohne Backup wechselst, sind sie weg. | Tes coins, tes observations, tes notes et tes photos restent sur ce téléphone. Si tu supprimes l'app ou changes de téléphone sans sauvegarde, tu les perds. | Tus sitios, avistamientos, notas y fotos se quedan en este teléfono. Si eliminas la app o cambias de teléfono sin una copia, los pierdes. |
| H11 | Nobody can follow you live while you hunt: tell someone where you are going. | A caccia nessuno può seguirti dal vivo: di' a qualcuno dove vai. | Bei der Jagd kann dir niemand live folgen: Sag jemandem, wohin du gehst. | À la chasse, personne ne peut te suivre en direct : dis à quelqu'un où tu vas. | Durante la caza nadie puede seguirte en directo: dile a alguien adónde vas. |
| H12 | Sighting saved | Avvistamento segnato | Sichtung gespeichert | Observation enregistrée | Avistamiento guardado |
| H13 | Stand saved | Appostamento segnato | Ansitz gespeichert | Poste d'affût enregistré | Puesto guardado |
| H14 | Fill it in now or at home | Completa adesso o a casa | Jetzt oder zu Hause ergänzen | Complète maintenant ou à la maison | Complétalo ahora o en casa |
| H15 | Which animal is it? | Che animale è? | Welches Tier ist es? | Quel animal est-ce ? | ¿Qué animal es? |
| H16 | All animals | Tutti gli animali | Alle Tiere | Tous les animaux | Todos los animales |
| H17 | Another animal | Altro animale | Anderes Tier | Autre animal | Otro animal |
| H18 | How many | Quanti | Wie viele | Combien | Cuántos |
| H19 | Name of the place | Nome del posto | Name des Platzes | Nom de l'endroit | Nombre del sitio |
| H20 | My hunting spots | I miei posti | Meine Jagdplätze | Mes coins de chasse | Mis sitios de caza |
| H21 | Dog | Cane | Hund | Chien | Perro |
| H22 | Dog's name | Nome del cane | Name des Hundes | Nom du chien | Nombre del perro |
| H23 | How did the dog work? | Come ha lavorato il cane? | Wie hat der Hund gearbeitet? | Comment le chien a-t-il travaillé ? | ¿Cómo ha trabajado el perro? |
| H24 | Game taken | Capi | Erlegtes Wild | Gibier prélevé | Piezas |
| H25 | Add game taken | Aggiungi un capo | Erlegtes Wild hinzufügen | Ajouter un gibier prélevé | Añadir una pieza |
| H26 | No game recorded | Nessun capo segnato | Kein Wild eingetragen | Aucun gibier noté | Ninguna pieza anotada |
| H27 | Text only, only for you. It does not replace your official hunting record. | Solo testo, solo per te. Non sostituisce il tesserino venatorio. | Nur Text, nur für dich. Ersetzt keine amtlichen Jagdnachweise. | Du texte seulement, rien que pour toi. Ne remplace pas le carnet de prélèvement officiel. | Solo texto, solo para ti. No sustituye los registros oficiales de caza. |
| H28 | This diary stays on your phone and never goes to the Feed. | Questo diario resta sul telefono e non va nel Feed. | Dieses Tagebuch bleibt auf deinem Handy und erscheint nie im Feed. | Ce carnet reste sur ton téléphone et ne va jamais dans le Feed. | Este diario se queda en tu teléfono y nunca va al Feed. |
| H29 | Works offline too | Funziona anche senza rete | Funktioniert auch ohne Netz | Fonctionne aussi sans réseau | Funciona también sin conexión |
| H30 | No position yet: the sighting is saved without a spot. | Posizione non ancora trovata: l'avvistamento è salvato senza il posto. | Noch keine Position: Die Sichtung ist ohne Ort gespeichert. | Pas encore de position : l'observation est enregistrée sans l'endroit. | Aún no hay posición: el avistamiento se ha guardado sin el sitio. |
| H31 | No position yet: try again in a moment to save the stand. | Posizione non ancora trovata: riprova tra poco a segnare l'appostamento. | Noch keine Position: Versuche gleich noch einmal, den Ansitz zu speichern. | Pas encore de position : réessaie dans un instant pour enregistrer le poste. | Aún no hay posición: inténtalo de nuevo en un momento para guardar el puesto. |
| H32 | You already have 1000 sightings: delete one to add this. | Hai già 1000 avvistamenti: eliminane uno per aggiungere questo. | Du hast schon 1000 Sichtungen: Lösche eine, um diese hinzuzufügen. | Tu as déjà 1000 observations : supprimes-en une pour ajouter celle-ci. | Ya tienes 1000 avistamientos: elimina uno para añadir este. |
| H33 | You already have 200 stands: delete one to add this. | Hai già 200 appostamenti: eliminane uno per aggiungere questo. | Du hast schon 200 Ansitze: Lösche einen, um diesen hinzuzufügen. | Tu as déjà 200 postes : supprimes-en un pour ajouter celui-ci. | Ya tienes 200 puestos: elimina uno para añadir este. |
| H34 | Delete this sighting and its photos? | Eliminare questo avvistamento e le sue foto? | Diese Sichtung und ihre Fotos löschen? | Supprimer cette observation et ses photos ? | ¿Eliminar este avistamiento y sus fotos? |
| H35 | Delete this stand and its photos? | Eliminare questo appostamento e le sue foto? | Diesen Ansitz und seine Fotos löschen? | Supprimer ce poste et ses photos ? | ¿Eliminar este puesto y sus fotos? |

Già nell'app, riusati: «Undo», «Done», «Delete», «Save», «Got it»,
«Pause», «Pocket», «Time», «Distance», «Notes», «Diary», «All», «Only you
see this». «Add a photo» arriva con TASK-693 (F13).

### I nomi degli animali (approvati dall'utente il 2026-12-25)

| Specie | en | it | de | fr | es |
|---|---|---|---|---|---|
| Capreolus capreolus | Roe deer | Capriolo | Reh | Chevreuil | Corzo |
| Cervus elaphus | Red deer | Cervo | Rothirsch | Cerf élaphe | Ciervo |
| Rupicapra rupicapra | Chamois | Camoscio | Gämse | Chamois | Rebeco |
| Sus scrofa | Wild boar | Cinghiale | Wildschwein | Sanglier | Jabalí |
| Ovis (muflone) | Mouflon | Muflone | Mufflon | Mouflon | Muflón |
| Dama dama | Fallow deer | Daino | Damhirsch | Daim | Gamo |
| Lepus europaeus | Brown hare | Lepre comune | Feldhase | Lièvre d'Europe | Liebre europea |
| Lepus timidus | Mountain hare | Lepre variabile | Schneehase | Lièvre variable | Liebre variable |
| Vulpes vulpes | Red fox | Volpe | Rotfuchs | Renard roux | Zorro |
| Phasianus colchicus | Pheasant | Fagiano | Fasan | Faisan | Faisán |
| Lyrurus tetrix | Black grouse | Gallo forcello | Birkhuhn | Tétras lyre | Gallo lira |
| Alectoris graeca | Rock partridge | Coturnice | Steinhuhn | Perdrix bartavelle | Perdiz griega |
| Scolopax rusticola | Woodcock | Beccaccia | Waldschnepfe | Bécasse des bois | Chocha perdiz |
| Anas platyrhynchos | Mallard | Germano reale | Stockente | Canard colvert | Ánade azulón |
| Columba palumbus | Wood pigeon | Colombaccio | Ringeltaube | Pigeon ramier | Paloma torcaz |

Cercati sul web i nomi spagnoli dubbi: riscontro in elenchi di specie
(EUNIS, Wikispecies, NABU, Wikipedia) per lepre variabile, gallo forcello,
coturnice, beccaccia, germano reale e colombaccio. Senza una fonte trovata:
«Rebeco» (nei Pirenei anche «sarrio»). Gli altri non sono stati controllati
uno per uno.

## Cosa fare

- **A**: lo sport solo nell'app, spento; `hunting/` con funzioni pure e
  file per account; «Sighting» e «Stand»; l'avviso della prima volta; le
  uscite dei dati chiuse, coi loro test.
- **B**: foto, cane, capi, diario dell'uscita, «My hunting spots» in mappa e
  in lista.
- **C**: foto nel simulatore al turno del Coordinatore → questionari d'età
  riletti → sì dell'utente → accensione.

## Criteri di accettazione

- [ ] Un tocco su «Sighting» o «Stand» salva il segno alla posizione attuale.
- [ ] In modalità aereo si salva, si completa, si elimina e si rilegge.
- [ ] Chiusa e riaperta l'app, uscita, segni, note e foto ci sono ancora.
- [ ] I segni compaiono nelle uscite dopo, solo per lo stesso account.
- [ ] Nessuna richiesta al server contiene l'uscita o una sua parte.
- [ ] Nessun bottone per pubblicare, esportare, mandare a Strava o seguire
      dal vivo; niente in Apple Salute o Health Connect.
- [ ] Al massimo 3 foto per segno, 200 appostamenti e 1000 avvistamenti; al
      limite niente sparisce da solo.
- [ ] Un capo si segna solo a testo, senza offrire una foto, con H27 accanto.
- [ ] H9, H10 e H11 si vedono prima della prima uscita.
- [ ] Cancellato l'account, sul telefono non resta niente del diario.
- [ ] Con l'interruttore spento l'app è come prima.

## File toccati

Parte 0: `docs/tasks/TASK-697.md` e le voci in `STATUS.md`, `INDEX.md`,
`DECISIONS.md`. Per il codice, previsti e da ricontrollare su `main` prima
di partire; la lista definitiva va al Coordinatore.

```
apps/mobile/src/hunting/               (nuova, coi suoi test)
apps/mobile/assets/ui/sports/          (icona nuova)
apps/mobile/src/account/phoneOwners.ts (una riga per file)
apps/mobile/src/i18n/{de,es,fr,it}.ts
```

Da verificare in A quali punti di scelta e registrazione dello sport si
toccano, tenendolo fuori dai registri del contratto.

## Fuori scope

- Un post di caccia nel Feed, in qualunque forma: scelta nuova dell'utente.
- Collare GPS del cane, munizioni, armi, calendario venatorio, confini delle
  riserve, posti di altri cacciatori.
- Check-in di sicurezza senza link dal vivo: sarebbe utile anche alla pesca,
  ma è un task a parte, non proposto né scelto.

## Esito

*(a fine task)*

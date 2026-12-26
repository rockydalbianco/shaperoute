# TASK-597 C2b: il controllo di sicurezza senza false sicurezze

**Stato**: in pausa dal 2026-12-27, a metà. Ramo
`feat/TASK-597-c2b-no-false-safety`, nessuna PR. Tutto resta spento
(`SAFETY_CHECKIN_ON = false`, `SWITCHED_ON = False`). Va in main **prima** di
accendere il controllo, anche solo nell'app di prova.

Nasce dalla rilettura di #2569 (parte C2, in main): in alcuni casi chi è fuori
crede di essere seguito e non lo è.

**Regola guida:** se il telefono non è sicuro che il controllo sia attivo, lo
dice. Una cosa si dice «chiusa» solo dopo il sì del server.

## Fatto (commit `564e9d09`)

I punti del capitolo 4 qui sotto, senza testi nuovi: risposte perse cercate sul
server, «+30 min» mai sommato due volte, 401 mai preso per «fatto», «Add a
contact» con la live spenta, chiude solo la fine della registrazione che ha
fatto la live, «Back by» dentro la live, foglio fermo mentre aspetta, contatti
chiusi prima del foglio (iOS), la riga anche a partita in corso, tasti sempre
visibili in «Share live», «Tell your contacts you're OK?» chiesto di nuovo al
ritorno nell'app. Una prova per ogni punto dello store.

## Cosa manca

1. **Controlli mai finiti su questo ramo:** jest vero, eslint e tsc. Le prove
   leggere di store, riga e foglio passano;
   `checkinLiveEnds.test.tsx` (un caso nuovo) lì non gira: vuole jest vero.
2. **Le risposte dell'utente** alle scelte del capitolo 1 e il sì ai testi del
   capitolo 2. Senza, non si scrive: la domanda «Tutto ok?» con suono,
   vibrazione e uscita dalla tasca; le righe a parole (nessuno rimasto,
   domanda in corso, non ancora chiuso, accensione incerta, posizione ferma);
   la live che riprende; il controllo nuovo dopo un avviso e a «Keep running»;
   la notifica del telefono; le domande prima di uscire o spegnere le
   notifiche; il testo per i sei sport.
3. **«Tell your contacts you're OK?» dopo che l'app è stata chiusa:** oggi si
   ricorda solo finché l'app resta aperta.
4. **Unire main**, e la PR di TASK-592 sulla live che finisce con la palestra.
   L'incrocio con #2501 è descritto nelle note di TASK-592.
5. **Simulatore e telefono vero**, capitolo 5.
6. Dopo C2b restano la parte A6 (ramo `feat/TASK-597-a6-nobody-left`), la frase
   della privacy sui 15 minuti e l'accensione, ognuna col sì dell'utente.

## 1. Le scelte dell'utente, ancora da chiedere (con la proposta)

1. **«Tutto ok?» con l'app davanti o in tasca.** Oggi è muta. Proposta:
   suono, vibrazione e domanda sullo schermo, uscendo dalla modalità tasca;
   si ripete ogni minuto finché non si risponde (al più 5 volte: poi parte
   l'avviso). Se la voce della corsa è accesa, la dice anche a voce.
   Usa l'audio della voce della corsa: abbassa la musica invece di coprirla.
   Durante una telefonata niente suono, solo vibrazione e schermo.
2. **App chiusa e registrazione ripresa col controllo acceso.** Oggi la
   posizione resta ferma, e dopo 20 minuti arriva «Tutto ok?» anche a chi
   cammina. Proposta: finché il controllo è acceso, la live riprende da sola
   a mandare la posizione, alle stesse persone di prima. Senza controllo resta
   tutto com'è. (Tocca la stessa scelta di TASK-592.)
3. **Dopo un avviso e «Sto bene», l'uscita continua ma nessuno guarda più.**
   Proposta: l'app lo dice e chiede se accenderne uno nuovo, con gli stessi
   contatti e la stessa ora, con un tocco. Parte una live nuova, quindi il
   link condiviso prima smette di funzionare.
4. **«Keep running» dopo uno stop per sbaglio.** Oggi il controllo è già
   chiuso e nessuno lo dice. Proposta: chiedere se riaccenderlo, solo lì; a
   fine attività normale resta il silenzio.
5. **Attività finita senza rete.** Il controllo resta aperto e i contatti
   possono essere avvisati per niente. Proposta: una riga che lo dice, più una
   notifica del telefono dopo 10 minuti se non si è ancora chiuso.
6. **Uscire dall'account, o spegnere le notifiche, col controllo acceso.**
   Proposta: prima l'app chiede se si sta bene; col sì chiude il controllo e
   poi esce o spegne. Senza il sì non esce e non spegne.
7. **Batteria sotto il 10% col controllo acceso** (rimandata alla build dopo la 1.3.0).
   Proposta: dirlo una volta, col testo 16. **Serve una libreria nativa nuova**
   (`expo-battery`): oggi l'app non può leggere la batteria. Quindi chiede il
   sì dell'utente alla libreria e una build nuova: non arriva con un OTA. Il resto
   di C2b non l'aspetta.

## 2. I testi nuovi

| # | Inglese | Italiano | Tedesco | Francese | Spagnolo |
|---|---|---|---|---|---|
| 1 nessuno rimasto (riga) | Nobody is left to warn. Add a contact. | Non resta nessuno da avvisare. Aggiungi un contatto. | Niemand ist mehr da, den wir warnen können. Füge einen Kontakt hinzu. | Il ne reste personne à prévenir. Ajoute un contact. | No queda nadie a quien avisar. Añade un contacto. |
| 2 sei sport (foglio) | If you're not back in time, we'll warn your contacts. | Se non torni in tempo, avvisiamo i tuoi contatti. | Wenn du nicht rechtzeitig zurück bist, warnen wir deine Kontakte. | Si tu n'es pas de retour à temps, nous prévenons tes contacts. | Si no vuelves a tiempo, avisaremos a tus contactos. |
| 3 accensione incerta (riga) | We don't know yet if the check-in is on. We keep checking. | Non sappiamo ancora se il controllo è acceso. Continuiamo a verificare. | Wir wissen noch nicht, ob der Check-in an ist. Wir prüfen weiter. | Nous ne savons pas encore si le contrôle est activé. Nous continuons à vérifier. | Aún no sabemos si el control está activado. Seguimos comprobándolo. |
| 4 modifica non riuscita | Couldn't change the check-in. The one before is still on. | Il controllo non è cambiato. Quello di prima è ancora acceso. | Der Check-in wurde nicht geändert. Der bisherige ist noch an. | Le contrôle n'a pas changé. Le précédent est toujours activé. | El control no ha cambiado. El anterior sigue activado. |
| 5 non ancora chiuso (riga) | Check-in not closed yet: no network. Your contacts may still be warned. | Controllo non ancora chiuso: manca la rete. I tuoi contatti potrebbero essere avvisati. | Check-in noch nicht geschlossen: kein Netz. Deine Kontakte könnten noch gewarnt werden. | Contrôle pas encore fermé : pas de réseau. Tes contacts pourraient être prévenus. | Control aún sin cerrar: no hay red. Es posible que avisemos a tus contactos. |
| 6 notifica dopo 10 min | Your safety check-in is still open. Open MuW where there is network to close it. | Il tuo controllo di sicurezza è ancora aperto. Apri MuW dove c'è rete per chiuderlo. | Dein Sicherheits-Check-in ist noch offen. Öffne MuW bei Netzempfang, um ihn zu schließen. | Ton contrôle de sécurité est encore ouvert. Ouvre MuW avec du réseau pour le fermer. | Tu control de seguridad sigue abierto. Abre MuW donde haya red para cerrarlo. |
| 7 app riaperta, niente da riprendere | Your safety check-in is still on. Is your outing over? | Il tuo controllo di sicurezza è ancora acceso. L'uscita è finita? | Dein Sicherheits-Check-in ist noch an. Ist deine Tour zu Ende? | Ton contrôle de sécurité est encore activé. Ta sortie est-elle terminée ? | Tu control de seguridad sigue activado. ¿Ha terminado tu salida? |
| 8 pulsante | Keep it on | Lascialo acceso | Anlassen | Le laisser activé | Dejarlo activado |
| 9 dopo avviso e «Sto bene» | Your contacts know you're OK. The check-in is now off. Turn on a new one? The live link you shared will stop working. | I tuoi contatti sanno che stai bene. Ora il controllo è spento. Ne accendi uno nuovo? Il link dal vivo già condiviso smetterà di funzionare. | Deine Kontakte wissen, dass es dir gut geht. Der Check-in ist jetzt aus. Einen neuen einschalten? Der geteilte Live-Link funktioniert dann nicht mehr. | Tes contacts savent que tu vas bien. Le contrôle est maintenant désactivé. En activer un nouveau ? Le lien en direct déjà partagé ne fonctionnera plus. | Tus contactos saben que estás bien. El control ya está desactivado. ¿Activar uno nuevo? El enlace en directo que compartiste dejará de funcionar. |
| 10 a «Keep running» | The safety check-in ended with the activity. Turn it on again? | Il controllo di sicurezza si è chiuso con l'attività. Lo riaccendi? | Der Sicherheits-Check-in endete mit der Aktivität. Wieder einschalten? | Le contrôle de sécurité s'est fermé avec l'activité. Le réactiver ? | El control de seguridad se cerró con la actividad. ¿Volver a activarlo? |
| 11 pulsante | Turn it on | Accendilo | Einschalten | Activer | Activarlo |
| 12 uscita dall'account | A safety check-in is on. If you're OK, we close it and log you out. | C'è un controllo di sicurezza acceso. Se stai bene, lo chiudiamo e usciamo dall'account. | Ein Sicherheits-Check-in ist an. Wenn es dir gut geht, schließen wir ihn und melden dich ab. | Un contrôle de sécurité est activé. Si tu vas bien, nous le fermons et te déconnectons. | Hay un control de seguridad activado. Si estás bien, lo cerramos y cerramos tu sesión. |
| 13 notifiche spente | A safety check-in is on, and it needs notifications. If you're OK, we close it and turn them off. | C'è un controllo di sicurezza acceso, e gli servono le notifiche. Se stai bene, lo chiudiamo e le spegniamo. | Ein Sicherheits-Check-in ist an und braucht Mitteilungen. Wenn es dir gut geht, schließen wir ihn und schalten sie aus. | Un contrôle de sécurité est activé et a besoin des notifications. Si tu vas bien, nous le fermons et les désactivons. | Hay un control de seguridad activado y necesita las notificaciones. Si estás bien, lo cerramos y las desactivamos. |
| 14 sessione scaduta | Your answer didn't go. Log in again, or your contacts may be warned. | La tua risposta non è partita. Accedi di nuovo, o i tuoi contatti potrebbero essere avvisati. | Deine Antwort wurde nicht gesendet. Melde dich wieder an, sonst könnten deine Kontakte gewarnt werden. | Ta réponse n'est pas partie. Reconnecte-toi, sinon tes contacts pourraient être prévenus. | Tu respuesta no se ha enviado. Vuelve a iniciar sesión o es posible que avisemos a tus contactos. |
| 15 posizione ferma (riga) | Check-in on, but your position isn't being sent. | Controllo acceso, ma la tua posizione non viene mandata. | Check-in an, aber deine Position wird nicht gesendet. | Contrôle activé, mais ta position n'est pas envoyée. | Control activado, pero tu posición no se está enviando. |
| 16 batteria | Battery below 10%. If your phone turns off, your contacts may be warned. | Batteria sotto il 10%. Se il telefono si spegne, i tuoi contatti potrebbero essere avvisati. | Akku unter 10 %. Wenn dein Handy ausgeht, könnten deine Kontakte gewarnt werden. | Batterie sous 10 %. Si ton téléphone s'éteint, tes contacts pourraient être prévenus. | Batería por debajo del 10 %. Si el teléfono se apaga, es posible que avisemos a tus contactos. |

**Riusati, già scritti per la push del server** (riga e domanda, secondo il
motivo): «Tutto ok? Sono passate le {time}…» e «Tutto ok? Non ti muovi da 20
minuti…». Inglese e italiano approvati il 2026-12-08; tedesco, francese e
spagnolo sono in `push.py` come traduzione: vanno mostrati all'utente con questi.

## 3. I file

```
apps/mobile/src/safetyCheckin/checkinStore.ts, checkinApi.ts, checkinAlerts.ts,
  checkinNotice.ts, openCheckinAsk.ts, CheckinLine.tsx, CheckinSection.tsx + test
apps/mobile/src/safetyCheckin/checkinQuestion.ts + test    nuovo: suono, vibrazione, voce, domanda, esce dalla tasca
apps/mobile/src/safetyCheckin/checkinReminder.ts + test    nuovo: la notifica del telefono dopo 10 minuti
apps/mobile/src/safetyCheckin/checkinGuard.ts + test       nuovo: la domanda prima di uscire o spegnere
apps/mobile/src/liveShare/LiveShareButton.tsx + test       tasti sempre visibili nel foglio
apps/mobile/src/liveShare/liveShareStore.ts + test         fine della live nota; riprendere la stessa (scelta 2)
apps/mobile/src/liveShare/useLiveEnds.ts                   app riaperta senza attività: la domanda
apps/mobile/src/notifications/pushDevice.ts + test         «Tutto ok?» col suono ad app aperta
apps/mobile/src/match/play/PlayRun.tsx + test              la riga anche a gioco in corso
apps/mobile/src/profile/SettingsPage.tsx                   «Log out» passa dalla domanda
apps/mobile/src/settings/NotificationsSetting.tsx          l'interruttore passa dalla domanda
apps/mobile/__mocks__/expo-notifications.ts, src/i18n/{it,de,fr,es}.ts, docs/UI.md
packages/shared-types/src/safetyCheckin.ts + test          i sei sport dove conta solo l'ora
services/api/tests/test_safety_checkins.py                 che quella lista sia uguale a quella del server
```

`RunDashboard.tsx` non serve. `App.tsx` conto di non toccarlo: «Keep running»
si dovrebbe vedere da `runControl`; se scrivendo non basta, va chiesto.
Nessuna migrazione e nessun cambio nel codice del server. `liveShareStore.ts`
si incrocia con la #2501: scioglie chi entra per secondo.

## 4. Come chiudo gli altri punti (tecnici, nessuna scelta)

- **«Add a contact» con la live spenta:** guardo se la live era accesa *prima*
  della richiesta, come nel rimedio provato dal lettore.
- **La regola di `activityEnded`:** il controllo esiste solo su attività con
  traccia, quindi lo chiude solo la fine di *quella* registrazione (non la
  palestra), e solo se la live l'ha fatta o ripresa questo telefono. Chi ha
  solo toccato la notifica su un secondo telefono non chiude niente.
- **Risposta persa all'accensione, o a «+30 min»:** rilegge lo stato prima di
  dire qualcosa, e prima di ritentare.
- **401:** mai preso per «fatto». La riga resta, col testo 14.
- **«Done» in viaggio:** il foglio non si chiude finché aspetta.
- **«Non ora» a «Dire ai tuoi contatti che stai bene?»:** si richiede alla
  prossima apertura, entro le 24 ore.
- **Contatti aperti sopra il foglio (iOS):** si chiude prima la pagina, poi il
  foglio. Il lettore non l'ha potuto provare: va visto una volta al simulatore.
- **Ora di rientro oltre la fine della live, foglio vuoto, vecchia notifica:**
  come nei rimedi del lettore.

**Fuori da C2b, un difetto che è già in main:** un allenamento in palestra
lasciato piccolo, quando si chiude da solo, finisce anche la live di una corsa
partita dopo (`useLiveShareNumbers.ts`, `finishLiveShare`). Riguarda tutti,
anche senza controllo. La PR è di TASK-592, prima di C2b.

## 5. Prima della prima prova vera

Al simulatore, a turno: foglio su iPhone piccolo e con testo grande, «Tutto
ok?» in modalità tasca su iOS e Android, contatti aperti sopra il foglio.
Suono e vibrazione in tasca, con la musica e durante una telefonata, vanno
provati anche su un telefono vero: che durante la chiamata taccia non è
ancora verificato.

import type { AboutContent, AboutDocument } from "../documents";

/**
 * «Help», «Terms» and «Privacy» in German (TASK-210 F): the same sections
 * as `en.ts`, in the same order (a test compares them). The names of
 * buttons are the ones the app shows in German; the pages as
 * TASK-210 G names them: «Feed», «Zeichnen», «Entdecken». «Terms» and «Privacy» are
 * drafts, as in English, with the same places to fill (the user's choice
 * of 2026-10-07).
 */

/** «Terms» redated for the recipes users publish: your own, nothing copied, not checked by MuW (TASK-564 B0). */
const UPDATED = "5. Dezember 2026";
/** «Privacy» is final since the user approved it (TASK-237 D; without ads, TASK-267 B); dated the day Apple Health and Health Connect entered (TASK-321 B); redated for the whole drawing (TASK-390). Redated for the MuW app on Apple Watch (TASK-370). Redated for the prizes of the game shown on the profile (TASK-423 E2b). Redated for the posts of photos only (TASK-312 C2). Redated for following at once with «Approve followers» off (TASK-459 C). The photo of a meal read on our server for «Add from a photo» (TASK-489 M4). A stretching routine posted in the Feed (TASK-466 E). A recipe you publish: what goes to our server, who sees it, the day of the accepted rules (TASK-564 B0). The distance of a match indoors from Apple Health (TASK-552 B6b). The workouts read with «From Apple Health» (TASK-598 A). A group shape drawn together, a piece each (TASK-602). Redated for «Ready today?», which reads workouts, sleep, the food diary and how one feels on the phone only (TASK-603). A shape stays with the group when who started it deletes the account (TASK-602). Redated for the golf courses, holes and greens asked of OpenStreetMap at the start of a round (TASK-552 C2). */
const PRIVACY_UPDATED = "24. Dezember 2026";

const help: AboutDocument = {
  title: "So funktioniert MuW",
  draft: false,
  updated: null,
  sections: [
    {
      heading: "Was MuW ist",
      blocks: [
        "MuW zeichnet echte Routen, die auf der Karte eine Form ergeben. Du wählst die Form, die Distanz und den Start; du bekommst eine Route auf echten Straßen, mit ihrer GPX-Datei.",
        "Unten gibt es fünf Tabs: «Feed», «Zeichnen», «Nachrichten», «Entdecken» und dein Profil, der Kreis mit deinem Foto. Tippe auf einen Tab, um dorthin zu gehen, tippe noch einmal darauf, um nach oben zurückzukehren. Die «Einstellungen» findest du unter dem Zahnrad oben rechts in deinem Profil.",
      ],
    },
    {
      heading: "Eine Route zeichnen",
      blocks: [
        {
          bullets: [
            "Wähle eine Form: ein Herz, einen Stern, eine Katze und mehr, ein Wort von A bis Z oder den Umriss deines eigenen Fotos.",
            "Stelle die Distanz ein: bis zu 21 km zu Fuß, ab deinem Standort oder ab einem Ort, den du suchst.",
            "Tippe auf «Route zeichnen». MuW zeichnet bis zu drei Routen auf echten Straßen, A, B und C: Behalte die, die dir gefällt.",
            "«GPX exportieren» gibt dir die Datei für deine Uhr oder für eine andere App.",
          ],
        },
        "Eine Route dauert meist ein paar Sekunden; die längsten können bis zu einer Minute brauchen.",
      ],
    },
    {
      heading: "Entdecken",
      blocks: [
        "Routen, die in deiner Stadt schon gezeichnet sind, startklar: kein Warten, wähle einfach eine.",
        "Wähle «In meiner Nähe», einen Ort in der Nähe oder suche eine Stadt, dann tippe auf eine Route, um sie auf der Karte zu sehen.",
      ],
    },
    {
      heading: "Eine Route laufen",
      blocks: [
        {
          bullets: [
            "«Start» beginnt den Lauf nach einem kurzen Countdown.",
            "Eine Stimme sagt dir jede Abbiegung rechtzeitig an. Die Karte zeigt den Teil, den du schon gelaufen bist, und den, der noch vor dir liegt.",
            "«Pause» hält die Uhr an und «Weiter» lässt sie weiterlaufen.",
            "Um den Lauf zu beenden, halte die Stopptaste gedrückt: Kurzes Tippen beendet ihn nicht.",
          ],
        },
        "«Ohne Route laufen» zeichnet deinen Lauf trotzdem auf, ohne Form, der du folgst.",
        "Auf «Daten», mit einem Wisch nach links von der Karte, ist jede Zahl des Laufs eine farbige Kachel:",
        {
          bullets: [
            "Halte eine Kachel gedrückt oder tippe auf «Kacheln bearbeiten», um die Seite zu ändern.",
            "Ziehe eine Kachel, um sie zu verschieben. Tippe sie an, um sie klein, mittel oder groß zu machen und ihre Farbe zu ändern; «−» entfernt sie.",
            "«Hinzufügen» holt eine entfernte Kachel zurück; «Zurücksetzen» stellt die Seite wieder her, wie sie war.",
            "Ein Thema färbt alle Kacheln auf einmal: Aurora, Sonnenuntergang, Ozean, Limette oder Mono. Jede Sportart behält ihre eigene Seite, auf deinem Telefon.",
          ],
        },
        "Eine Route ist ein Vorschlag aus Kartendaten: Behalte die Straße im Blick und halte dich an die Verkehrsregeln.",
      ],
    },
    {
      heading: "Läufe und Routen behalten",
      blocks: [
        "Mit einem Konto legst du einen Lauf am Ende mit «Speichern» in «Meine Aktivitäten» ab, unter «Profil»; «Verwerfen» wirft ihn weg. Ohne Verbindung wartet der Lauf auf dem Handy und wird später gesendet.",
        "Das Herz auf einer Route auf der Karte legt sie in «Favoriten» ab.",
      ],
    },
    {
      heading: "Veröffentlichen und teilen",
      blocks: [
        "Ein gespeicherter Lauf ist privat: Nur du siehst ihn. Andere Mitglieder sehen auf deinem Profil die Summen aller deiner gespeicherten Läufe, Distanz und Anstieg, und deine Bestzeiten (die 5K, die 10K und deine anderen schnellsten Distanzen, zu Fuß und mit dem Rad) mit Zeit und Datum. Ein privater Lauf bleibt geschlossen, auch wenn er eine Bestzeit enthält. Wähle unter «Wer kann es sehen» «Alle» oder «Follower», am Ende des Laufs oder bei einem Lauf in «Meine Aktivitäten», und sie sehen ihn als Zeichnung auf deinem Profil, ganz. Der nächste Lauf, den du beendest, beginnt mit deiner zuletzt gespeicherten Wahl: Du siehst sie vor «Speichern» und kannst sie ändern. Eine aus einer Datei in «Meine Aktivitäten» hinzugefügte Aktivität beginnt mit «Nur ich»; eine aus einer Datei hinzugefügte Aktivität, oder ein von Hand eingetragenes Training im Fitnessstudio, mit dem «+» im Feed beginnt mit «Alle», und du kannst das vor «Speichern» ändern.",
        "Ein Lauf, den du veröffentlichst, kann bis zu 9 Fotos und die Zeichnung haben. Halte eines gedrückt und zieh es, um die Reihenfolge zu ändern: Das erste sieht man im Feed. Wähle ein Layout, um die Zeichnung auf ein Foto zu legen.",
        "Auf einem Foto, das du veröffentlichst, kannst du markieren, was du trägst: was es ist, die Marke und, wenn du willst, das Modell und einen Link zum Shop. Andere tippen auf das Foto, um die Teile zu sehen und den Shop zu öffnen. Unter deinem Beitrag siehst nur du, wie oft sie geöffnet wurden.",
        "«Teilen» macht ein Bild deines Laufs, das du verschicken kannst, wohin du willst.",
      ],
    },
    {
      heading: "Feed und Freunde",
      blocks: [
        "«Feed» zeigt Zeichnungen, die dich auf Ideen bringen: Tippe auf eine, um ihre Route zu öffnen und loszulaufen.",
        "Die Suche oben in «Entdecken» findet andere Mitglieder über ihren Namen. Auf einem Profil kannst du auf «Folgen» tippen; deine Anfragen, deine Follower und wem du folgst, findest du in «Profil».",
        "Auf der öffentlichen Zeichnung eines Mitglieds kannst du mit einem Emoji reagieren, ein Super Like senden und einen Kommentar schreiben. Negative Kommentare werden nicht angenommen.",
      ],
    },
    {
      heading: "Nachrichten",
      blocks: [
        "«Nachricht» auf dem Profil eines Mitglieds schreibt ihm. Folgt es dir, landet deine Nachricht in seinen «Nachrichten»; sonst kommt sie als Anfrage an, und du kannst eine Nachricht schicken, bis die Anfrage angenommen ist.",
        "Deine Unterhaltungen sind in «Nachrichten», dem Tab mit dem Papierflieger, mit «Nachrichtenanfragen» oben. Nimm eine Anfrage an, um euch zu schreiben, lösche sie (wer geschrieben hat, erfährt es nicht) oder blockiere, wer geschrieben hat.",
        "Halte eine Nachricht gedrückt, um deine für euch beide zu löschen oder eine erhaltene zu melden. Niemand sieht, ob du eine Nachricht gelesen hast. Mit Push meldet dir MuW jede Nachricht und jede Anfrage.",
        "Tippe in einer Unterhaltung auf +, um ein Foto, ein Video bis 60 Sekunden oder eine Zeichnung zu senden, oder tippe bei einer Route oder einer Zeichnung auf An Freunde senden. Du kannst sie senden, sobald die andere Person deine Nachricht angenommen hat. Videos bleiben 30 Tage, oder kürzer, wenn unser Platz für Videos voll ist: Die ältesten gehen zuerst. Tippe auf eine Zeichnung, um sie auf der Karte zu öffnen, zu starten, als GPX zu exportieren oder in deinen Favoriten zu behalten.",
      ],
    },
    {
      heading: "Laufen, Rad, Paddeln",
      blocks: [
        "Wähle deinen Sport mit der Taste oben rechts oder in «Einstellungen».",
        {
          bullets: [
            "Laufen: bis zu 21 km auf echten Straßen, mit der Stimme Abbiegung für Abbiegung.",
            "Rad: 10 bis 30 km, auf Radwegen und auf Straßen, die für Räder offen sind. Abbiegungen werden rechtzeitig angesagt und der Bildschirm zeigt deine Geschwindigkeit.",
            "Paddeln: 1 bis 5 km auf Seen und auf dem Meer, nah am Ufer, für dein Kanu, Kajak oder Board. Du folgst der Linie auf der Karte.",
          ],
        },
        "Lies auf dem Wasser vor dem Start den Sicherheitshinweis: Trag eine Schwimmweste, prüfe Wetter und Wind, halte dich an die Regeln vor Ort. Die Route bleibt höchstens 1 km vom Ufer entfernt: Das macht sie weder sicher noch erlaubt.",
      ],
    },
    {
      heading: "Einstellungen",
      blocks: [
        {
          bullets: [
            "Profilbild, E-Mail und Telefonnummer. Die Telefonnummer ist freiwillig und nur du siehst sie.",
            "Sprache: English, Deutsch, Italiano, Español oder Français. Die Stimme folgt ihr.",
            "Offline-Karten: Das Handy behält die Karten um dich herum und zeichnet Routen selbst; «Löschen» gibt den Speicher frei.",
            "Einheiten: die deines Handys, Kilometer oder Meilen. Mit Meilen folgen die Distanzen, das Tempo und die Stimme: eine Ansage bei jeder Meile, die Abbiegungen in Fuß.",
            "Benachrichtigungen: drei Schalter. «E-Mail-Benachrichtigungen» und «Push-Benachrichtigungen» sind aus, bis du sie einschaltest; «E-Mail, wenn ich weg bin» ist an, bis du ihn ausschaltest. Mit Push an, und sobald dein Telefon es erlaubt, meldet dir MuW sofort Folgeanfragen, angenommene Anfragen, neue Follower, Reaktionen, Kommentare und Markierungen; ein Tippen darauf öffnet den Beitrag oder das Profil. Mit E-Mail an kommen dieselben Neuigkeiten in höchstens einer E-Mail am Tag. «E-Mail, wenn ich weg bin»: Wenn du MuW 2 Wochen lang nicht öffnest, eine E-Mail mit den Neuigkeiten.",
          ],
        },
      ],
    },
    {
      heading: "Dein Konto",
      blocks: [
        "Du registrierst dich mit einer E-Mail, einem Benutzernamen und einem Passwort. Du musst mindestens 16 Jahre alt sein.",
        "Ein vergessenes Passwort lässt sich noch nicht zurücksetzen: Bewahre deins gut auf.",
        "«Abmelden» und «Konto löschen» stehen unten in «Einstellungen». Das Konto zu löschen löscht sofort alles, was dir gehört, und lässt sich nicht rückgängig machen.",
      ],
    },
    {
      heading: "Fragen",
      blocks: ["Schreib an [contact email]."],
    },
  ],
};

const terms: AboutDocument = {
  title: "Nutzungsbedingungen",
  draft: true,
  updated: UPDATED,
  sections: [
    {
      heading: "Wer MuW anbietet",
      blocks: [
        "MuW wird von [name] angeboten («wir»). Du kannst uns an [contact email] schreiben.",
        "Diese Bedingungen sind die Vereinbarung zwischen dir und uns über die Nutzung der App MuW. Wenn du ein Konto erstellst oder die App nutzt, akzeptierst du sie.",
      ],
    },
    {
      heading: "Was MuW ist",
      blocks: [
        "MuW zeichnet Routen, die auf der Karte eine Form ergeben, zum Laufen, Radfahren oder Paddeln; es zeichnet deine Aktivität auf, während du ihnen folgst; und es lässt Mitglieder ihre Zeichnungen veröffentlichen, einander folgen, reagieren und kommentieren.",
      ],
    },
    {
      heading: "Wer es nutzen darf",
      blocks: [
        "Du musst mindestens 16 Jahre alt sein, um ein Konto zu erstellen. Um eine Route zu zeichnen, brauchst du kein Konto.",
      ],
    },
    {
      heading: "Dein Konto",
      blocks: [
        {
          bullets: [
            "Du registrierst dich mit einer E-Mail-Adresse, einem Benutzernamen und einem Passwort. Das Konto gehört nur dir: Nutze nicht das Konto einer anderen Person und gib dich nicht als jemand anderes aus.",
            "Halte dein Passwort geheim. Du bist für das verantwortlich, was mit deinem Konto getan wird. Ein vergessenes Passwort lässt sich noch nicht zurücksetzen.",
            "Wenn du eine Telefonnummer hinzufügst, nimm nur eine Nummer, die dir gehört.",
            "Du kannst dich jederzeit in «Einstellungen» abmelden oder dein Konto löschen.",
          ],
        },
      ],
    },
    {
      heading: "Wie du MuW nutzt",
      blocks: [
        "Nutze die App im Rahmen des Gesetzes und mit Respekt vor den anderen Mitgliedern. Insbesondere darfst du nicht:",
        {
          bullets: [
            "beleidigende, hasserfüllte, bedrohende oder belästigende Inhalte veröffentlichen, weder im Benutzernamen noch in Bio, Bild, Titeln oder Kommentaren;",
            "Inhalte veröffentlichen, die du nicht veröffentlichen darfst, oder personenbezogene Daten anderer ohne deren Erlaubnis;",
            "die Teile, die du markierst, für Spam nutzen, für Links zu etwas anderem als dem, was du trägst, für eigene Affiliate-Links oder für Werbung, die du nicht kennzeichnest;",
            "versuchen, den Dienst zu stören, zu überlasten oder zu umgehen, oder mit automatischen Mitteln Daten über seine Mitglieder sammeln.",
          ],
        },
      ],
    },
    {
      heading: "Was du veröffentlichst",
      blocks: [
        "Deine Läufe, deine Zeichnungen, ihre Titel, dein Profil und deine Kommentare bleiben deine. Die Teile, die du auf deinen Fotos markierst, gehören mit ihren Links zu dem, was du veröffentlichst.",
        "Mit der Veröffentlichung erlaubst du uns, sie aufzubewahren und sie in der App den anderen Mitgliedern zu zeigen, nur um den Dienst zu betreiben: eine kostenlose, nicht ausschließliche Erlaubnis, die endet, wenn du den Inhalt oder dein Konto löschst.",
        "Die App nimmt keine Kommentare mit beleidigenden Wörtern an: Ein automatischer Wortfilter lehnt sie ab. Wir können Inhalte entfernen, die gegen diese Bedingungen verstoßen. Um uns auf Inhalte hinzuweisen, die nicht da sein sollten, schreib an [contact email].",
        "Ein Rezept, das du veröffentlichst, muss mit seinen Fotos dein eigenes sein: nichts von Websites oder aus Büchern Kopiertes. Keine beleidigenden Inhalte und keine Gesundheits- oder Diätversprechen. Diese Regeln nimmst du in der App an, wenn du zum ersten Mal ein Rezept veröffentlichst. Der Wortfilter liest auch den Namen des Rezepts, die von Hand geschriebenen Zutaten und die Schritte. MuW prüft die Rezepte der Nutzer nicht, bevor sie erscheinen, auch nicht ihre Zutaten, Mengen oder Zeiten; die Kalorien, die die App anzeigt, sind eine Schätzung, nur aus den Zutaten berechnet, die aus der Lebensmittelliste gewählt wurden. Ein gemeldetes Rezept können wir verbergen. Wenn du eine Allergie oder eine Unverträglichkeit hast, prüfe die Zutaten selbst.",
      ],
    },
    {
      heading: "Sicherheit",
      blocks: [
        "Eine Route ist ein Vorschlag, der aus Kartendaten berechnet wird. Niemand ist sie für dich abgegangen, und die Karte kann unvollständig oder veraltet sein: Eine Straße kann gesperrt, privat, ohne Gehweg oder gefährlich sein.",
        {
          bullets: [
            "Du bist dafür verantwortlich, wohin du gehst. Halte dich an die Verkehrsregeln und die Schilder, auch wenn die Route oder die Stimme etwas anderes sagt.",
            "Prüfe die Bedingungen vor und während deiner Aktivität: Verkehr, Licht, Wetter, den Untergrund, deine eigene Gesundheit und Fitness.",
            "Schau nicht auf das Handy, während du dich im Verkehr bewegst.",
            "Sei auf dem Wasser besonders vorsichtig: Trag eine Schwimmweste, prüfe Wetter und Wind, halte dich an die Regeln vor Ort (Badezonen, Fahrrinnen, Häfen). MuW kennt sie nicht. Eine Route nah am Ufer ist deshalb noch nicht sicher oder erlaubt.",
          ],
        },
        "Distanzen, Zeiten und Geschwindigkeit stammen vom GPS des Handys und sind Schätzungen.",
      ],
    },
    {
      heading: "Ernährung",
      blocks: [
        "«Ernährung» ist ein Tagebuch und ein Rechner, kein Gesundheitsdienst. MuW wird nicht von Ärztinnen und Ärzten, Ernährungsberatungen oder anderen Gesundheitsfachleuten gemacht.",
        "Die Kalorien der Lebensmittel, die Energie, die du verbrauchst, und, wenn du sie möchtest, die Schätzung eines Tagesziels stammen aus öffentlichen Tabellen und Formeln. Es sind Schätzungen, nur zur Information: Sie sind kein medizinischer oder ernährungsbezogener Rat und ersetzen keine Fachperson, die dich kennt. MuW lässt dich kein Zielgewicht unter einem Body-Mass-Index von 18,5 festlegen, und keines, bevor du 18 bist: Diese Grenze stammt aus öffentlichen Schwellenwerten und sagt nicht, ob ein Ziel für dich richtig ist.",
        "Wenn du unter 18 bist, schwanger bist oder stillst, eine Krankheit hast oder eine Essstörung hast oder hattest, sprich mit deiner Ärztin oder deinem Arzt, bevor du Kalorien zählst, dir ein Gewichtsziel setzt oder deine Ernährung änderst.",
        "Aus einem Foto vorgeschlagene Lebensmittel und Gramm sind Schätzungen eines KI-Modells und können falsch sein: Prüfe sie, und verlass dich bei Allergien oder Unverträglichkeiten nie auf sie.",
      ],
    },
    {
      heading: "Keine Gewähr und die Grenzen unserer Haftung",
      blocks: [
        "Wir arbeiten daran, dass MuW läuft und seine Routen gut sind, aber die App wird so bereitgestellt, wie sie ist: Wir versprechen nicht, dass sie immer verfügbar oder fehlerfrei ist, dass sich eine Route zu Ende laufen lässt oder dass ihre Messungen genau sind.",
        "Soweit das Gesetz es erlaubt, haften wir nicht für Schäden, die aus der Nutzung der App oder ihrer Routen entstehen. Nichts in diesen Bedingungen beschränkt eine Haftung, die das Gesetz nicht zu beschränken erlaubt, oder die Rechte, die du als Verbraucher hast.",
      ],
    },
    {
      heading: "Werbung",
      blocks: [
        "MuW zeigt eigene Beiträge, gekennzeichnet mit «Werbung · Affiliate-Links», mit Links zu Shops (MuW Style). Wenn du über einen dieser Links kaufst, zahlt der Shop MuW eine Provision; für dich ändert sich der Preis nicht. Der Kauf findet zwischen dir und dem Shop statt: MuW verkauft diese Produkte nicht und haftet nicht für Preis, Verfügbarkeit, Lieferung oder Rücksendung. Die Fotos dieser Beiträge sind mit KI erstellt und als solche gekennzeichnet: Die Personen darauf gibt es nicht, und die gezeigten Teile ähneln den Produkten, sind aber nicht die Produkte selbst. Du kannst diese Beiträge in «Einstellungen» aus dem Feed ausblenden. Andere Werbung zeigt MuW nicht.",
        "Die Links, die Mitglieder an die Teile in ihren Beiträgen setzen, sind ihre: MuW verdient nichts daran und haftet nicht für die Produkte oder die Shops. Wenn eine Marke dich bezahlt oder dir schenkt, was du markierst, sag es in der Beschreibung des Beitrags.",
      ],
    },
    {
      heading: "Dienste anderer",
      blocks: [
        {
          bullets: [
            "Die Karten stammen von OpenFreeMap und aus den Daten von OpenStreetMap (© OpenStreetMap-Mitwirkende).",
            "Die 3D-Tiere im Video stammen von Quaternius (CC0); der Elefant ist „Elephant Anim“ von Shivoahm und SahuAvdhesh auf Sketchfab (CC BY 4.0), von MuW animiert und angepasst.",
            "Orte werden mit Geoapify gesucht.",
            "Das Wetter in Beiträgen und Skigebieten kommt von MET Norway (CC BY 4.0).",
            "Wenn du Strava verbindest, gelten für die Läufe, die du dorthin sendest, die Bedingungen und Datenschutzeinstellungen von Strava.",
            "Ein Bild, das du teilst, verlässt das Handy über das Teilen-Menü: Die App, die es empfängt, hat ihre eigenen Bedingungen.",
            "Der Link eines markierten Teils öffnet die Seite des Shops in deinem Browser: Der Shop hat seine eigenen Bedingungen.",
          ],
        },
      ],
    },
    {
      heading: "Änderungen",
      blocks: [
        "Wir können die App ändern und Funktionen hinzufügen oder entfernen. Wenn wir diese Bedingungen ändern, ändern wir das Datum oben; ist eine Änderung wichtig, geben wir sie bekannt, bevor sie gilt.",
      ],
    },
    {
      heading: "Das Konto schließen",
      blocks: [
        "Du kannst jederzeit aufhören, MuW zu nutzen, und dein Konto löschen: «Datenschutz» sagt, was wann gelöscht wird. Wir können ein Konto sperren oder schließen, das gegen diese Bedingungen verstößt.",
      ],
    },
    {
      heading: "Anwendbares Recht",
      blocks: [
        "Für diese Bedingungen gilt [governing law]. Wenn du Verbraucher bist, behältst du den Schutz, den das Recht des Landes, in dem du lebst, nicht auszuschließen erlaubt.",
      ],
    },
    {
      heading: "Kontakt",
      blocks: ["[name] · [contact email]"],
    },
  ],
};

const privacy: AboutDocument = {
  title: "Datenschutzerklärung",
  draft: false,
  updated: PRIVACY_UPDATED,
  sections: [
    {
      heading: "Wer für deine Daten verantwortlich ist",
      blocks: [
        "Verantwortlich für deine personenbezogenen Daten ist Luca Pallaoro. Für alles, was deine Daten betrifft, schreib an muw2610@gmail.com.",
        "Dieser Text sagt, welche Daten MuW verarbeitet, wozu, wo sie gespeichert werden und wie lange, und was du tun kannst.",
      ],
    },
    {
      heading: "Ohne Konto",
      blocks: [
        "Du kannst ohne Konto Routen zeichnen, entdecken und laufen. Der Lauf selbst verlässt das Handy dann nicht. Was das Handy trotzdem verlässt, steht unter «Routen, die du anforderst», «Dein Standort» und «Andere, die Daten erhalten».",
      ],
    },
    {
      heading: "Dein Konto",
      blocks: [
        {
          bullets: [
            "Deine E-Mail-Adresse und dein Benutzername, um dich hereinzulassen und die Konten zu unterscheiden.",
            "Dein Passwort, nur als Hash gespeichert (Argon2id): Das Passwort selbst speichern oder sehen wir nie.",
            "Der Tag deiner Registrierung und wann du bestätigt hast, dass du mindestens 16 bist.",
            "Die Sitzung jedes Handys, mit dem du dich angemeldet hast: Das Handy bewahrt ein Token in seinem sicheren Speicher auf, der Server nur einen Hash davon. Eine Sitzung endet 90 Tage nach ihrer letzten Nutzung oder wenn du dich abmeldest.",
            "Deine drei Einstellungen zu Benachrichtigungen in «Einstellungen»: «E-Mail-Benachrichtigungen» und «Push-Benachrichtigungen», aus, bis du sie einschaltest, und «E-Mail, wenn ich weg bin», an, bis du ihn ausschaltest. Mit Push an: der Push-Token deines Telefons, ob es ein iPhone oder ein Android ist, und die Sprache der App, um dir Benachrichtigungen über den Push-Dienst von Expo zu senden, der sie an Apple oder Google weitergibt. Eine Benachrichtigung sagt, wer was getan hat, mit dem Anfang eines Kommentars. Der Token wird gelöscht, wenn du Push ausschaltest, dich abmeldest oder dein Konto löschst.",
            "Die Liste der Glocke: wer was getan hat, bei welchem Beitrag, welcher Challenge oder welchem Gruppenlauf, und ob du es schon gelesen hast, so wie es dir die Push-Benachrichtigungen sagen, auch mit Push aus. Nur du siehst sie. Jede Zeile bleibt 90 Tage; was nicht mehr stimmt, etwa eine zurückgenommene Reaktion oder ein Beitrag, den du nicht mehr siehst, erscheint nicht.",
            "Die Sprache der App bei deiner Anmeldung, um dir unsere E-Mails in dieser Sprache zu schreiben.",
          ],
        },
        "Deine E-Mail-Adresse wird den anderen Mitgliedern nie gezeigt.",
      ],
    },
    {
      heading: "E-Mails von MuW",
      blocks: [
        {
          bullets: [
            "Mit «E-Mail-Benachrichtigungen» an höchstens eine E-Mail am Tag, nur an Tagen mit Neuigkeiten: die Folgeanfragen, angenommenen Anfragen, neuen Follower, Reaktionen, Kommentare und Markierungen des Tages, so wie die Push-Benachrichtigungen sie sagen. Bis sie verschickt ist, behält unser Server, wer was bei welchem Beitrag getan hat, höchstens 7 Tage lang; was beim Schreiben nicht mehr stimmt, bleibt draußen.",
            "«E-Mail, wenn ich weg bin»: Wenn du MuW 2 Wochen lang nicht öffnest, eine E-Mail damit, wie viele neue Zeichnungen es von den Leuten gibt, denen du folgst, mit bis zu drei ihrer Benutzernamen, oder sonst im Feed. Eine pro Abwesenheit: die nächste erst, wenn du zurück und wieder weg bist. Sie ist für jedes Mitglied an, auch für alle, die sich vor diesem Text angemeldet haben; du kannst bei der Anmeldung, in «Einstellungen» oder mit dem Link in der E-Mail Nein sagen.",
            "Jede E-Mail hat den Link «Schickt mir diese E-Mails nicht mehr», der diese E-Mail ausschaltet. Wir verschicken sie über Resend, von einer Adresse von getmuw.app.",
            "E-Mails, die dein Konto braucht und die kein Schalter ausschaltet: eine, um deine Adresse zu bestätigen, wenn du dich anmeldest oder sie änderst, ein Hinweis an deine alte Adresse, wenn du sie änderst, und ein Link für ein neues Passwort, wenn du danach fragst.",
          ],
        },
      ],
    },
    {
      heading: "Deine Telefonnummer (freiwillig)",
      blocks: [
        "Du kannst in «Einstellungen» eine Telefonnummer hinzufügen. Sie ist freiwillig: Die App funktioniert ohne sie genauso.",
        "Sie ist privat: Nur du siehst sie. Sie steht nie auf deinem Profil, in der Suche oder in einer Liste. Sie ist dafür da, dass Freunde, die deine Nummer in den Kontakten ihres Handys haben, dein Konto finden können (siehe «Freunde aus deinen Kontakten»).",
        "Wir prüfen die Nummer nicht und senden keine Nachrichten an sie. Du kannst sie jederzeit in «Einstellungen» entfernen; sie wird mit dem Konto gelöscht.",
      ],
    },
    {
      heading: "Freunde aus deinen Kontakten",
      blocks: [
        "In «Feed» führt «Personen zum Folgen finden» zu «Freunde in deinen Kontakten finden», das die Mitglieder sucht, deren Nummer in den Kontakten deines Handys steht. Die App fragt das Handy erst nach den Kontakten, wenn du darauf tippst, und liest nur die Telefonnummern: nie Namen, E-Mails oder Bilder.",
        "Jede Nummer verlässt das Handy verschlüsselt: mit Ländervorwahl geschrieben und in einen Hash (SHA-256) umgewandelt. Unser Server vergleicht die Codes mit denen der Nummern, die Mitglieder hinzugefügt haben, antwortet mit den gefundenen Mitgliedern und behält nichts von dem, was er erhalten hat: weder in der Datenbank noch in einem Protokoll.",
        "Ein Hash einer Telefonnummer ist kein Geheimnis: Wer die Codes hätte, könnte die Nummern wiederfinden, indem er alle möglichen Nummern ausprobiert. Deshalb ist der eigentliche Schutz, dass unser Server keinen davon behält; sie gehen nur über die verschlüsselte Verbindung.",
        "Die Nummern deiner Kontakte sind Daten anderer Menschen: Sie werden einmal verglichen, um Konten zu finden, und dann vergessen. Damit niemand Nummern einzeln ausprobiert, zählt der Server die Suchen jedes Kontos in einer Stunde, nur im Arbeitsspeicher. Gefunden wird nur, wer seine Nummer hinzugefügt hat, und nie jemand, den du blockiert hast oder der dich blockiert hat.",
      ],
    },
    {
      heading: "Dein Profil",
      blocks: [
        "Dein Benutzername, deine Bio und dein Profilbild sind das, was die anderen Mitglieder von dir sehen. Das Bild wird als kleines quadratisches Bild gespeichert, ohne die Daten, die die Kamera hinzufügt. Jeder mit einem Konto kann Mitglieder nach dem Benutzernamen suchen.",
      ],
    },
    {
      heading: "Deine Läufe und ihre GPS-Spuren",
      blocks: [
        "Mit einem Konto geht der ganze Lauf an unseren Server, wenn du am Ende eines Laufs auf «Speichern» tippst: jede Position mit ihrer Uhrzeit und Höhe, die Pausen, die Route, der du gefolgt bist, Distanz, Dauer, eine Punktzahl dafür, wie genau die Spur der Route folgt (von unserem Server berechnet und in der App nicht angezeigt), und der Name des Ortes. Mit «Verwerfen» wird nichts gesendet.",
        "Ein gespeicherter Lauf ist privat, solange du nichts anderes wählst: Nur dein Konto sieht ihn. Eine Ausnahme ist eine Aktivität, die du aus einer Datei hinzufügst, oder ein Training im Fitnessstudio, das du von Hand einträgst, mit dem «+» im Feed: Sie beginnt mit «Alle», das du vor «Speichern» siehst und ändern kannst. Andere Mitglieder sehen auf deinem Profil die Summen aller deiner gespeicherten Läufe, Distanz und Anstieg, und deine Bestzeiten, zu Fuß und mit dem Rad, mit der Zeit und dem Datum, an dem du sie aufgestellt hast: auch die eines privaten Laufs, der sich aber nicht öffnet. Er bleibt, bis du ihn in «Meine Aktivitäten» löschst oder dein Konto löschst.",
        "Wenn du «Zeigen» wählst, sehen andere Mitglieder auf deinem Profil auch deine VO₂max. Bis Apple Health mit einem späteren Update kommt, ist sie unsere Schätzung aus deinen Lauf-Bestzeiten der letzten 12 Monate, berechnet von unserem Server. Schalte sie in den Einstellungen aus, und sie verschwindet von deinem Profil.",
        "Ein Training im Fitnessstudio wird mit seinen Übungen, Sätzen und Gewichten gespeichert. Andere Mitglieder sehen auf deinem Profil deine Stufen im Fitnessstudio (die Figur, die Übung und deinen besten Satz), gezählt aus den Trainings, die du mit MuW aufzeichnest, auch den privaten, aber nie das Training selbst. Ist der Beitrag eines Trainings für alle sichtbar und zeigt er seine Übungen, kann dein bester Satz des Monats in jeder Übung mit deinem Benutzernamen in der Monatsrangliste dieser Übung erscheinen, die andere Mitglieder sehen. Blende die Übungen des Beitrags aus oder mach ihn privat, und er verlässt die Rangliste.",
        "Deine Trainingspläne (Name, Tage, Übungen und Zielwerte) bleiben auf deinem Telefon und in deinem Konto und werden mit deinem Konto gelöscht. Nur du siehst sie, außer du teilst einen im Feed: Der Beitrag ist eine Kopie des Plans, wie er beim Posten war, mit Name, Ziel, Tagen, Wochen, Übungen und Gewichten. Wer den Beitrag sieht, kann den Plan in seine eigenen Pläne kopieren. Wenn du deinen Plan änderst oder löschst, ändert sich der Beitrag nicht; löschst du den Beitrag, verschwindet er aus dem Feed, aber schon gemachte Kopien bleiben bei denen, die sie gemacht haben. Den Kalender deiner Trainings siehst nur du.",
        "Deine Dehn-Routinen (Name, Übungen und Sekunden) bleiben auf deinem Telefon und in deinem Konto und werden mit deinem Konto gelöscht. Nur du siehst sie, außer du postest eine im Feed: Der Beitrag ist eine Kopie der Routine, wie sie beim Posten war. Wer den Beitrag sieht, kann sie machen oder eine Kopie in seinen eigenen Routinen speichern. Wenn du deine Routine änderst oder löschst, ändert sich der Beitrag nicht; löschst du den Beitrag, verschwindet er aus dem Feed, aber schon gemachte Kopien bleiben bei denen, die sie gemacht haben.",
        "Eine Präventions-Routine wird im Feed gepostet, wenn du sie beendest, außer du schaltest «Im Feed posten» aus. Der Beitrag zeigt den Körperbereich, die Übungen und die Dauer allen, die deine Beiträge sehen können. Ist der Schalter aus, bleibt die Routine nur auf deinem Handy.",
        "Wenn du eine frühere Aktivität aus einer Datei hinzufügst, speichern wir ihre Spur und ihre Uhrzeiten wie bei einem mit MuW aufgezeichneten Lauf. Die Datei selbst speichern wir nicht.",
        "Wenn du ein Training im Fitnessstudio von Hand einträgst, speichern wir Tag, Uhrzeit, Dauer, Übungen, Sätze und Gewichte wie bei einem mit MuW aufgezeichneten Training.",
        "Eine Stretching-Einheit wird mit ihrer Routine, ihrer Dauer und der Zahl der Übungen gespeichert, die du gemacht hast, für sich allein oder im Training im Fitnessstudio, auf das sie folgte.",
        "Ein Beitrag «Nur Fotos» hat keine Spur, keinen Ort und keine Uhrzeiten. Seine Fotos kommen verkleinert auf unseren Server, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann sie aufgenommen wurden. Wer sie sieht, mit dem Titel, der Beschreibung und den Personen, die du markierst, wählst du: «Alle» oder deine «Follower»; «Nur ich» gibt es nicht. Die Wahl beginnt mit der deines letzten Beitrags, oder mit «Alle», und du siehst sie vor «Posten». Der Beitrag bleibt, bis du ihn oder dein Konto löschst.",
        "Ein Lauf beginnt und endet oft an deiner Haustür. Deshalb wird ein Lauf für die anderen Mitglieder nur sichtbar, wenn beim Speichern unter «Wer kann es sehen» «Alle» oder «Follower» gewählt ist, und dann sehen sie die ganze Spur, mit Start und Ziel, mit dem Titel, den du ihr gegeben hast, und ohne Zeiten, Pausen oder die geplante Route, außer in einem «Zusammen»-Video (unten). Deine Wahl bleibt für den nächsten Lauf auf diesem Telefon: Er beginnt mit der zuletzt gespeicherten, du siehst sie vor «Speichern» und kannst sie ändern. Eine aus einer Datei in «Meine Aktivitäten» hinzugefügte Aktivität beginnt mit «Nur ich»; eine aus einer Datei hinzugefügte Aktivität, oder ein von Hand eingetragenes Training im Fitnessstudio, mit dem «+» im Feed beginnt mit «Alle», und du kannst das vor «Speichern» ändern.",
        "Wenn dich jemand im Beitrag eines Laufs markiert und du denselben Lauf zur selben Zeit aufgezeichnet hast und dein Lauf für diese Person sichtbar ist, kann sie deine Strecke in ein «Zusammen»-Video aufnehmen. Deine Linie bewegt sich in deinem echten Tempo, mit deinen Pausen, vom ersten Start bis zum letzten Ziel: Wer das Video sieht, sieht, wie schnell du warst, aber nicht die Uhrzeit oder das Datum. Stell deinen Lauf auf «Nur ich», dann kann er nicht mehr verwendet werden; ein schon gemachtes Video bleibt, wie es ist.",
        "Wer einen deiner Läufe sehen kann, kann ihm auch mit «Start» folgen und dieselbe Spur als GPX-Datei speichern, ohne Zeiten.",
        "Ein Beitrag für «Alle» lässt sich auch mit einem Link öffnen. Du oder jedes Mitglied, das den Beitrag sieht, kann seinen Link teilen, und wer den Link hat, sieht auf einer Webseite die Zeichnung auf der Karte, deinen Benutzernamen, den Titel, die Sportart und die Distanz, auch ohne MuW: nie deine Fotos, die Kommentare oder deine Zeiten. Suchmaschinen werden gebeten, diese Seiten nicht aufzulisten. Schalte «Links zu meinen Beiträgen» in den Einstellungen aus, und kein Link zu deinen Beiträgen funktioniert mehr. Ein Beitrag für «Follower» oder «Nur ich» hat nie einen Link.",
        "Wenn du «Öffentliche Galerie» in den Einstellungen einschaltest und bestätigst, dass du 18 oder älter bist, können deine Beiträge für «Alle», die eine Form, ein Wort oder ein Bild zeichnen, in der MuW-Galerie auf getmuw.app/gallery erscheinen, einer öffentlichen Webseite, die Suchmaschinen aufführen können. Die Galerie zeigt nur die gezeichnete Linie, ohne Karte, ohne ihre ersten und letzten 300 Meter und ohne Koordinaten, mit deinem Benutzernamen, dem, was sie zeichnet, der Sportart und der Distanz: nie deinen Titel, deine Fotos, die Beschreibung, die Kommentare, den Ort, das Datum oder die Zeiten. Die Linie behält ihre echte Form, daher kann jemand, der die Gegend kennt, die Straßen wiedererkennen, und wer die Galerie verfolgt, kann sehen, wann eine Zeichnung zum ersten Mal erscheint. Wörter, Fotos und Handzeichnungen erscheinen erst, nachdem die Person, die MuW betreibt, sie angesehen hat. Wir tun das mit deiner Einwilligung: Nimm einen Beitrag mit «Aus der Galerie nehmen» in seinem «…»-Menü heraus oder schalte die Einstellung aus, und er verlässt die Galerie innerhalb von 10 Minuten. Ein Beitrag für «Follower» oder «Nur ich», ein ausgeblendeter oder ein gelöschter Beitrag erscheint dort nie. Suchmaschinen werden gebeten, keine Kopien zu behalten, können aber eine Weile noch ein altes Ergebnis zeigen.",
        "Jedes Mitglied, das einen deiner Beiträge sehen kann, für «Alle» oder für «Follower», kann davon ein eigenes Foto mit deiner Zeichnung darauf, deinem Benutzernamen, der Distanz und der Zeit machen und es außerhalb von MuW teilen. Das Foto entsteht auf seinem Handy und erreicht uns nie; einmal geteilt, gelten die Regeln der App, die es empfängt. Schalte «Fotos meiner Aktivitäten» in den Einstellungen aus, und niemand sonst kann mehr eines aus deinen Beiträgen machen; schon geteilte Fotos bleiben, wohin sie geschickt wurden.",
        "Ein Foto, das du veröffentlichst, kann die Zeichnung deines Laufs im Bild enthalten. Es ist dieselbe Zeichnung wie im Feed.",
        "Bei einem Skitag vergleicht unser Server die gespeicherte Spur mit den Liften und Pisten von OpenStreetMap, die er selbst vorhält, um festzuhalten, welche du genommen hast und wie oft. Die Namen erscheinen im Beitrag, für alle, die ihn sehen können. Nichts geht an einen anderen Dienst.",
        "Auf den Fotos, die du veröffentlichst, kannst du die Teile markieren, die du trägst: was jedes ist, die Marke und, wenn du willst, das Modell und einen Link zu einem Shop. Wer das Foto sieht, sieht sie. Geht der Lauf zurück auf «Nur ich», verlassen sie mit seinen Fotos unseren Server und bleiben auf diesem Telefon.",
        "Du kannst deine Ausrüstung hinzufügen: Schuhe, ein Rad, Ski, einen Helm, alles, was du benutzt. Zu jedem Teil speichern wir Art, Marke, Modell, den Namen, den du ihm gibst, den Monat, in dem du es gekauft hast, deine Notiz und sein Foto. Das Foto speichern wir verkleinert, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann es aufgenommen wurde. Die Aktivitäten, die du für ein Teil wählst, fügen seinen Summen ihre Distanz und Zeit hinzu; die Summen zählt unser Server aus deinen gespeicherten Aktivitäten. Andere Mitglieder sehen deine Ausrüstung auf deinem Profil, mit Summen, Notizen und Fotos, außer du schaltest für ein Teil «Im Profil ausblenden» ein. Die Sportarten, die du für ein Teil wählst, und sein Limit siehst nur du. Deine Ausrüstung wird mit deinem Konto gelöscht.",
        "Ein Gleitschirmflug, den du speicherst, zählt ohne deinen Namen in der Chronik des Startplatzes, von dem du gestartet bist, auf der Karte der Startplätze: wie viele Flüge und wie viele verschiedene Piloten, Monat für Monat und heute. Unser Server ermittelt das aus dem Startpunkt des gespeicherten Flugs, auch wenn der Flug privat ist, und zeigt diese Zahlen nur, wenn es mindestens drei verschiedene Piloten sind. Dein Name und dein Flug erscheinen in den Rekorden des Startplatzes (der längste Flug, der höchste, der weiteste) nur, wenn der Beitrag des Flugs für alle sichtbar ist. Während du einen Flug live teilst, zeigt der Startplatz, dass jemand in der Luft ist, ohne deinen Namen; dein Link erscheint dort nur, wenn du schon mit allen im Feed teilst. Die Start- und Landeplätze stammen von OpenStreetMap.",
        "Die Karte der Spots für Segeln, Windsurfen, Kitesurfen und Surfen zeigt Orte aus OpenStreetMap. Wenn du einen Spot öffnest, zählt unser Server, wie viele deiner eigenen Touren in seiner Nähe begonnen haben; nur du siehst diese Zahl, und sie wird nicht gespeichert.",
        "Wenn du einen Gleitschirmflug im Feed teilst, enthält der Beitrag auch Zahlen, die auf deinem Telefon berechnet werden: die XC-Wertung, die maximale Höhe, das beste Steigen sowie Steigen und Sinken entlang des Flugs, die seine Linie einfärben. Wer den Beitrag sehen kann, sieht sie, so wie seine Distanz und Zeit.",
        "Bei einem Skitag sendet die App unserem Server deine Position, auf etwa 1 km gerundet, um das nächste Skigebiet zu finden; das Wetter fragt der Server bei MET Norway mit der Position des Skigebiets ab, nie mit deiner. Skigebiet, Schnee und Ausrüstung, die du hinzufügst, stehen auf dem Beitrag, für alle, die ihn sehen können, und der Schnee zählt außerdem, ohne deinen Namen, zum Schnee des Tages im Skigebiet.",
        "Bewertung und Après-Ski, die du einem Skitag gibst, bleiben auf diesem Telefon. Schalte an diesem Tag «Bewertung und Après-Ski teilen» ein, und sie gehen an unseren Server, um in der Rangliste der Abende zu zählen: Du siehst dich und die Personen, denen du folgst, nur an den Tagen, deren Beitrag du sehen kannst. Wer dir folgt und den Beitrag dieses Tages sehen kann, sieht mit deinem Benutzernamen deine Après-Ski-Abende und deine durchschnittliche Bewertung, als Summen, nie Tag für Tag. Schalte es aus, lösche den Tag oder dein Konto, und der Server vergisst sie.",
        "Wenn du eine Aktivität im Freien innerhalb von 3 Stunden nach ihrem Ende speicherst, schickt unser Server MET Norway ihren Startpunkt, auf etwa 1 km gerundet, um das Wetter dieser Stunde abzufragen; MET Norway erhält deinen Namen nicht. Das Wetter (Temperatur, Himmel und Wind) steht auf dem Beitrag, für alle, die ihn sehen können.",
        "Wenn du eine Golfrunde startest, fragt unser Server OpenStreetMap (Overpass) nach den Golfplätzen im Umkreis von etwa einem Kilometer um deinen Standort, mit Löchern, Par und Grüns, um dir das Par und die Entfernung zum Grün zu zeigen. OpenStreetMap erhält nur das Rechteck des Gebiets, nie wer du bist oder deinen genauen Standort; die Antwort bleibt 30 Tage auf unserem Server und ist für alle gleich, die dort spielen. Die Entfernung zum Grün berechnet dein Telefon, nicht unser Server. Die Runde (Löcher, Schläge, Putts, der Name des Platzes) wird mit der Aktivität in deinem Konto gespeichert und verschwindet, wenn du sie löschst.",
        "Wenn du ein Basketball- oder Tennisspiel im Freien aufzeichnest, fragt unser Server am Ende OpenStreetMap (Overpass) nach den Basketball-, Tennis- und Padelplätzen im Umkreis von etwa einem Kilometer um den Ort, an dem du gespielt hast, um zu zeigen, wo du auf dem Platz warst. OpenStreetMap erhält nur das Rechteck des Gebiets, nie wer du bist oder deinen genauen Standort; die Antwort bleibt 30 Tage auf unserem Server und ist für alle gleich, die dort spielen. Wenn OpenStreetMap deinen Platz nicht kennt, kannst du zwei seiner Ecken auf der Karte antippen. Der Platz (seine vier Ecken) und die Zeit in jeder Zone werden mit dem Spiel in deinem Konto gespeichert, wer den Beitrag sehen kann, sieht sie, wie die Strecke, und verschwinden, wenn du es löschst.",
      ],
    },
    {
      heading: "Favoriten, Kommentare, Reaktionen und Folgen",
      blocks: [
        {
          bullets: [
            "Eine Route, die du in «Favoriten» behältst, wird ganz gespeichert, mit ihrer Linie, die oft nahe bei dir zu Hause beginnt. Nur dein Konto sieht sie, bis du sie entfernst oder das Konto löschst.",
            "Deine Kommentare, Antworten und Reaktionen unter einer Zeichnung sehen die Mitglieder, die diese Zeichnung sehen. Eine Reaktion auf einen Kommentar sehen sie nur als Zahl; das Mitglied, das diesen Kommentar geschrieben hat, liest in der Glocke, dass du es warst. Du kannst deine eigenen Kommentare und Antworten löschen und eine Reaktion zurücknehmen.",
            "Wem du folgst, wer dir folgt und die Anfragen zum Folgen werden mit deinem Konto gespeichert.",
            "Mit «Follower bestätigen» aus kann dir jedes Mitglied sofort folgen, ohne Anfrage, und sieht ab dann deine Beiträge für «Follower». Schalte es in «Einstellungen» ein, und jede neue Anfrage wartet auf dein Ja.",
          ],
        },
      ],
    },
    {
      heading: "Private Nachrichten",
      blocks: [
        "Deine privaten Nachrichten liegen auf unserem Server: wer geschrieben hat, an wen, der Text und wann, und für jeden der beiden, ob er die Unterhaltung angenommen hat, wann er sie zuletzt gelesen hat und bis wann er sie aus seiner Ansicht gelöscht hat. Sie sind nicht Ende-zu-Ende-verschlüsselt. In der App sehen eine Unterhaltung nur ihre beiden Mitglieder, und niemand erfährt, ob eine Nachricht gelesen wurde. Wir speichern sie, um dir den Dienst zu geben, den du verlangst (Vertrag).",
        "Eine Nachricht kann ein Foto, ein Video oder eine Zeichnung enthalten. Ein Foto speichern wir verkleinert, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann es aufgenommen wurde. Ein Video speichern wir so, wie dein Handy es schickt, ohne den Ort, an dem es gedreht wurde, und löschen es 30 Tage nach dem Senden, oder früher, die ältesten zuerst, wenn unser Platz für Videos voll ist. Eine Zeichnung ist eine Kopie der Route und kommt ganz an, mit ihrem Start: ein Lauf, den du schickst, wie im Feed, ebenso wie eine geplante Route. Fotos und Videos sind nicht Ende-zu-Ende-verschlüsselt, liegen nicht in unseren Sicherungskopien und werden mit ihrer Nachricht, der Unterhaltung oder deinem Konto gelöscht. Wenn du eine Nachricht meldest, sieht die Person, die MuW betreibt, auch ihr Foto, ihr Video oder ihre Zeichnung.",
        "Eine Nachricht an jemanden, der dir nicht folgt, kommt als Anfrage an; die erste Nachricht einer Anfrage geht durch denselben Wortfilter wie die Kommentare.",
        "Du kannst deine eigenen Nachrichten für euch beide löschen. Eine Unterhaltung zu löschen nimmt sie aus deiner Ansicht; eine Nachricht, die keiner von euch mehr sieht, wird gelöscht. Eine Blockierung löscht die Unterhaltung; wenn du dein Konto löschst, werden alle deine Unterhaltungen gelöscht, mit den Nachrichten von beiden.",
        "Wenn du eine Nachricht meldest, enthält die E-Mail an die Person, die MuW betreibt, nur diese Nachricht, nie den Rest der Unterhaltung. Mit Push trägt die Benachrichtigung einer Nachricht ihren Anfang, über den Push-Dienst von Expo und Apple oder Google, wie bei Kommentaren.",
      ],
    },
    {
      heading: "Meldungen",
      blocks: [
        "Wenn du eine Zeichnung, ein markiertes Teil, ein Teil deiner Ausrüstung, einen Kommentar, ein Profil, einen Gruppenlauf oder eine Gruppe meldest, behalten wir, wer was gemeldet hat, den Grund und wann. Wer MuW betreibt, bekommt die Meldung per E-Mail und kann das Gemeldete vor den anderen Mitgliedern verbergen. Nichts wird gelöscht, und wer es geschrieben hat, sieht es weiter. Deine Meldung wird dem Verfasser nie gezeigt.",
      ],
    },
    {
      heading: "Gruppenläufe",
      blocks: [
        "Wenn du einen Gruppenlauf erstellst oder sagst, dass du hingehst, sehen die Mitglieder, die ihn sehen können, deinen Namen, dein Foto und dass du hingehst. Wenn du dein Konto löschst, löschen wir deine Gruppenläufe und deine Antworten.",
      ],
    },
    {
      heading: "Gruppen",
      blocks: [
        "Wenn du eine Gruppe erstellst oder ihr beitrittst, sehen ihre Mitglieder deinen Namen, dein Foto, deine Rolle in der Gruppe und deine Beiträge in ihren Sportarten, die sie ohnehin sehen können. Wer kein Mitglied ist, sieht nur, wie viele Mitglieder sie hat. Die Admins der Gruppe sehen, wer beitreten möchte und wer eingeladen wurde. Deine Gruppen in deinem Profil siehst nur du. Wenn du dein Konto löschst, löschen wir deine Gruppen, Mitgliedschaften, Anfragen und Einladungen; eine Gruppe, die du leitest, geht vorher an ein anderes Mitglied über.",
        "Wenn du einen Ausflug einer Gruppe ohne Route planst, sehen ihre Mitglieder den Treffpunkt genau dort, wo du ihn auf der Karte setzt, und das «Ziel», das du schreibst; in einer öffentlichen Gruppe sieht sie jeder auf MuW, wenn du «Alle» wählst.",
        "Der Chat einer Gruppe liegt auf unserem Server: wer geschrieben hat, in welcher Gruppe, der Text, das Foto, wenn es eines gibt, und wann, und für jedes Mitglied, bis wohin es gelesen hat. Er ist nicht Ende-zu-Ende-verschlüsselt. Ihn sehen nur die Mitglieder der Gruppe, und nur die Nachrichten, die seit ihrem Beitritt geschrieben wurden; niemand erfährt, ob eine Nachricht gelesen wurde. Zwei Mitglieder, die eine Blockierung trennt, sehen die Nachrichten des anderen nicht. Jeder Text geht durch denselben Wortfilter wie die Kommentare. Ein Foto speichern wir wie bei privaten Nachrichten: verkleinert, ohne die Daten, die dein Handy hinzufügt, und nicht in unseren Sicherungskopien. Wer die Gruppe verlässt oder aus ihr entfernt wird, liest den Chat nicht mehr; seine Nachrichten bleiben mit seinem Namen.",
        "Du kannst deine eigenen Nachrichten löschen, und die Admins und Co-Admins der Gruppe können die Nachrichten aller löschen, für alle. Wenn du eine Nachricht meldest, enthält die E-Mail an die Person, die MuW betreibt, nur diese Nachricht, mit ihrem Foto. Mit Push trägt die Benachrichtigung einer Nachricht, wer sie geschrieben hat, die Gruppe und den Anfang des Textes, über den Push-Dienst von Expo und Apple oder Google, wie bei Kommentaren. Wir löschen deine Nachrichten und ihre Fotos, wenn du dein Konto löschst, und den ganzen Chat, wenn die Gruppe gelöscht wird.",
        "Wenn du bei einer Gruppenform mitmachst, sehen die Mitglieder der Gruppe ihre Route und welches Stück du hältst oder geschafft hast, mit deinem Namen und deinem Foto. Deine aufgezeichnete Strecke, deine Zeiten und dein Tempo sehen sie nie. Wenn ein Mitglied die fertige Form im Feed teilt, sehen Personen außerhalb der Gruppe die Form und wie viele Mitglieder sie gezeichnet haben, nicht deinen Namen. Wenn du dein Konto löschst, entfernen wir deinen Namen und dein Foto von deinen Stücken: Eine Form, die du gestartet hast, und ein Stück, das du gezeichnet hast, bleiben bei der Gruppe, ohne deinen Namen. Wir löschen die ganze Form, wenn die Gruppe gelöscht wird.",
        "Wenn du eine deiner Aktivitäten zu einem Gruppenausflug hinzufügst («Wer dabei war»), sehen die Mitglieder dieser Gruppe deinen Namen, dein Foto sowie Sport, Distanz und Linie der Aktivität auf der Karte des Ausflugs, auch wenn die Aktivität privat ist; nie deine Zeiten, dein Tempo oder deine Herzfrequenz. Du kannst sie jederzeit entfernen. Wir entfernen sie, wenn du die Gruppe verlässt, die Aktivität löschst oder dein Konto löschst.",
      ],
    },
    {
      heading: "Live-Yogastunden",
      blocks: [
        "Live-Yogastunden sind für Erwachsene (18+). Eine Lehrkraft, die sie geben möchte, schickt der Person, die MuW betreibt, per E-Mail ein Ausweisdokument, ein Lehrerzertifikat und einen Versicherungsnachweis. Wir prüfen sie und bewahren sie nicht auf: Unser Server speichert nur den Tag der Prüfung und die zwei Zeilen, die die Lehrkraft über sich schreibt. Alle, die bei MuW angemeldet sind, sehen die Stunden einer Lehrkraft mit ihrem Namen, ihrem Foto und diesen zwei Zeilen.",
        "Wenn du eine Stunde buchst, sieht die Lehrkraft deinen Namen und dein Foto, nie deine E-Mail-Adresse oder deine Telefonnummer. Den Link zum Videoanruf der Lehrkraft bekommen nur die, die gebucht haben, ab 15 Minuten vor Beginn. Die Stunde findet im eigenen Videoanruf der Lehrkraft statt, nicht in MuW: Weder MuW noch die Lehrkraft nehmen sie auf, und es gilt die Datenschutzerklärung dieses Videoanruf-Dienstes. Wenn du dein Konto löschst, löschen wir deine Stunden und deine Buchungen.",
      ],
    },
    {
      heading: "Feedback",
      blocks: [
        "Wenn du uns über «Feedback senden» in «Einstellungen» schreibst, behalten wir deine Nachricht, die Version der App, das System deines Handys (iOS oder Android) und wann du sie geschickt hast. Wer MuW betreibt, bekommt sie per E-Mail mit deinem Benutzernamen und deiner E-Mail-Adresse, um sie zu lesen und dir, wenn nötig, per E-Mail zu antworten. Sie wird den anderen Mitgliedern nie gezeigt. Wenn du dein Konto löschst, werden deine Nachrichten mit ihm von unserem Server gelöscht.",
      ],
    },
    {
      heading: "Das Formenspiel",
      blocks: [
        "Mit einem Konto berechnet unser Server aus deinen gespeicherten Läufen zu Fuß, wie viele Kilometer für das Spiel zählen, deine Bestzeiten über Distanzen von 400 m bis 50 km und die Formen, die du gesammelt hast. Nur du siehst deine Sammlung und deine Bestzeiten. Die Preise des Spiels (Editionen, Rahmen, Titel und Abzeichen) siehst nur du, bis du dich entscheidest, auf deinem Profil einen Rahmen, einen Titel oder bis zu 3 Abzeichen zu zeigen: Ab dann sieht sie, wer dein Profil sehen kann. Ohne deine Wahl wird nichts gezeigt, und du kannst sie jederzeit wieder entfernen. Für die persönlichen Herausforderungen sendet die App mit jedem Lauf auch den Unterschied zwischen der Uhr des Telefons und UTC (die Zeitzone, zum Beispiel +1 Stunde), nie den Ort: Damit zählen wir die Läufe vor 8 Uhr, am Abend oder am Wochenende und die Wochen nach deiner Zeit. Deine persönlichen Herausforderungen und deine Serie siehst nur du. Wenn du einem Team beitrittst, sehen seine Mitglieder deinen Benutzernamen, dein Bild, die Teile einer Herausforderung, die du übernommen hast, und die Kilometer, die du zu jedem beigetragen hast, nie deine Strecken, die Zeiten deiner Läufe oder wo du gelaufen bist. Ein Team findet man nur mit seinem Code: Es ist nie in einer Suche. Wenn du einen Lauf löschst, fallen seine Kilometer aus der Zählung, und die Formen, die du schon gesammelt hast, bleiben. Wenn du dein Konto löschst, werden deine Spieldaten mit gelöscht; in den Herausforderungen eines Teams bleiben die Teile, die du gelaufen bist, für die anderen, ohne deinen Namen.",
      ],
    },
    {
      heading: "Routen, die du anforderst",
      blocks: [
        "Um eine Route zu zeichnen, sendet die App unserem Server den Start, die Form oder das Wort und die Distanz. Hat das Handy die Offline-Karte der Gegend, zeichnet es die Route selbst.",
        "Die Routen, die unser Motor zeichnet, bleiben auf unserem Server, ohne zu speichern, wer sie angefragt hat, um allen, die dieselbe Zeichnung in der Nähe anfragen, sofort zu antworten und um sie vorzuschlagen; wir zählen, wie viele Läufe und Favoriten jeder folgen. Eine Route beginnt dort, wo sie angefragt wurde, oft nahe bei jemandem zu Hause, sagt aber nie, wer sie angefragt hat oder gelaufen ist.",
        "Die Offline-Karten kommen von unserem Server: die um dich herum und, im Voraus, die der Orte in der Nähe. Um diese Downloads zu begrenzen, zählt der Server sie pro Tag nach einer anonymen Nummer, die die App für das Handy erzeugt; die Zählung bleibt nur im Arbeitsspeicher.",
        "Wörter, die eine Form beschreiben, werden auf unserem Server gelesen und an keinen externen KI-Dienst gesendet.",
        "Ein Foto, das du für eine Zeichnung wählst, geht einmal an unseren Server, um seinen Umriss zu finden: Der Server speichert es nicht und protokolliert es nicht.",
        "Eine mit dem Finger gezeichnete Figur oder der Umriss deines Fotos geht einmal an unseren Server, als die Route, die du anfragst: der Server behält sie nicht.",
        "Um die Suche zu verbessern, bewahren wir ein Ereignis für jede Suche und für einige Nutzungen der App auf (eine gewählte Route, eine exportierte GPX-Datei, ein bewerteter Lauf): den Text in Kleinbuchstaben, höchstens 200 Zeichen, mit verborgenen E-Mails und langen Zahlen; Positionen nur als Quadrate von etwa 1 km; nichts, was sagt, wer du bist oder welches Handy es war. Diese Ereignisse werden ohne zeitliche Begrenzung aufbewahrt.",
      ],
    },
    {
      heading: "Dein Standort",
      blocks: [
        "Der Standort des Handys wird auf dem Handy genutzt, um eine Route dort zu beginnen, wo du bist, und um deinem Lauf zu folgen. Er geht genau an unseren Server als Start einer Route, die du anforderst, als Start der Formen, die die App dir in der Nähe vorbereitet, wenn das Handy sie nicht selbst zeichnen kann, und innerhalb eines Laufs, den du speicherst. Abseits der Route eines Laufs, wenn das Handy den Weg zurück nicht selbst findet, geht er genau an unseren Server, mit dem Stück der Route vor dir, um diesen Weg über die Straßen zu finden: Der Server behält beides nicht. Auf etwa 1 km gerundet geht er an den Server, um die Offline-Karte um dich herum, Gleitschirm-Landeplätze in der Nähe, den Höhenwind für einen Flug und den Wind auf dem Wasser, empfohlene Routen, Orte, Zeichnungen, Gruppenläufe und Gruppen in der Nähe zu finden und bei einer Suche die Orte in deiner Nähe zuerst zu zeigen; so gerundet bleibt er nicht mit deinem Konto verbunden. Den Wind lädt unser Server bei DWD und ECMWF für ganze Gebiete, nie mit deiner Position. Wenn du eine Aktivität live teilst, geht deine genaue Position an unseren Server und an alle, die den Link haben, wie unter «Live teilen» beschrieben.",
        "Auf dem iPhone folgt die App während eines Laufs, den du gestartet hast, deinem Standort auch bei gesperrtem Handy oder wenn eine andere App offen ist, bis du den Lauf beendest; das iPhone zeigt das mit einer blauen Markierung oben auf dem Bildschirm. MuW fragt nur nach dem Standort, während du die App benutzt, nie «Immer».",
        "Wie jeder Internetdienst sieht unser Server die Internetadresse (IP), von der eine Anfrage kommt, während er sie beantwortet. Das Protokoll des Servers schreibt keine Positionen, und die Datenbank enthält keine IP-Adressen.",
        "Ein Register der Routenanfragen mit ihrem Start gibt es, um einen Fehler nachzustellen. Auf unserem Server ist es ausgeschaltet; eingeschaltet fasst es höchstens 10 MB, dann gehen die ältesten Zeilen verloren.",
      ],
    },
    {
      heading: "Live teilen",
      blocks: [
        "Während einer Aktivität kannst du auf «Live teilen» tippen, um einen Link zu erstellen. Solange du teilst, erhält unser Server alle 15 Sekunden deine genaue Position mit der Uhrzeit, die Werte der Aktivität (Distanz, Zeit, Pace oder Tempo, Höhenmeter, Kalorien) und deinen Puls, wenn eine Uhr ihn sendet. Wer den Link hat, sieht sie auf einer Seite von getmuw.app, ohne Konto: Du entscheidest, wem du ihn schickst, und wer ihn hat, kann ihn weitergeben. Der Link ist zufällig und nicht zu erraten; unser Server speichert nur einen Hash davon. Er funktioniert eine Stunde nach dem Ende der Aktivität nicht mehr, spätestens 24 Stunden nach ihrem Beginn, oder sobald du das Teilen beendest; dann werden die Positionen und der Puls gelöscht. Dein Puls ist ein Gesundheitsdatum: Er wird nur geteilt, nachdem du es auf dem Bildschirm vor dem Link gelesen hast. Die Karte auf dieser Seite kommt von OpenFreeMap, das die Internetadresse (IP) der Person sieht, die sie öffnet, aber weder den Link noch deine Position. Zum Teilen brauchst du ein Konto; wenn du das Konto löschst, werden auch seine Freigaben gelöscht.",
      ],
    },
    {
      heading: "Diese Website",
      blocks: [
        "getmuw.app setzt keine Cookies und hat weder Statistiken noch Werbung. Wie jede Website sieht unser Server die Internetadresse (IP) der Person, die eine Seite öffnet, um sie ihr zu senden, und führt kein Protokoll der Besuche: Nur technische Fehlerzeilen können eine Adresse enthalten; sie bleiben im Systemprotokoll des Servers, bis es geleert wird. Die Seiten einer Live-Freigabe und eines Beitrags laden ihre Karte von OpenFreeMap, das diese Adresse ebenfalls sieht, aber nicht, wer du bist.",
      ],
    },
    {
      heading: "Werbung",
      blocks: [
        "MuW zeigt eigene Style-Beiträge mit Links zu Shops, gekennzeichnet mit «Werbung · Affiliate-Links». MuW nutzt kein Werbenetzwerk, und die App fragt nie, ob sie dich über andere Apps hinweg verfolgen darf. Wenn du ein Produkt öffnest oder auf «Kaufen» tippst, zählt unser Server nur für diesen Tag und dieses Produkt eins dazu: Er weiß nicht, wer du bist oder welches Telefon es war. «Kaufen» öffnet die Seite des Shops in deinem Browser über den Link unseres Affiliate-Netzwerks Awin: Ab dort erfassen Awin und der Shop den Klick und einen möglichen Kauf, mit ihren Cookies und nach ihren eigenen Datenschutzerklärungen, damit MuW seine Provision erhält. Von ihnen bekommt MuW nur Summen von Klicks, Verkäufen und Provisionen, nie, wer du bist.",
        "Dieselbe Zählung, pro Tag und ohne zu wissen, wer du bist, gilt für die Teile, die Mitglieder in ihren Beiträgen markieren: Wer ein Teil markiert hat, sieht, wie oft es geöffnet wurde und wie oft jemand zum Shop gegangen ist, nie wer. Der Link eines Mitglieds führt direkt zum Shop, ohne Awin: Ab dort erfasst der Shop den Besuch mit seinen Cookies, nach seiner eigenen Datenschutzerklärung.",
      ],
    },
    {
      heading: "Strava",
      blocks: [
        "Ein Lauf geht nur an Strava, wenn du es verlangst, und erst nachdem du dein Strava-Profil verbunden hast. Solange es verbunden ist, bewahrt unser Server deinen Strava-Namen und die Schlüssel auf, die Strava uns für dein Profil gegeben hat. Wir senden Strava dann die Spur mit ihren Zeiten, den Namen und eine Zeile Beschreibung. Wir bitten Strava nur um die Erlaubnis, Aktivitäten hinzuzufügen, nie darum, deine zu lesen. Auf Strava folgt die Aktivität deinen Datenschutzeinstellungen bei Strava, nicht denen von MuW.",
      ],
    },
    {
      heading: "Die MuW-App auf der Apple Watch",
      blocks: [
        "Mit der MuW-App auf der Apple Watch zeichnet die Uhr während eines Trainings, das du startest, deinen Standort, deine Herzfrequenz und deine aktiven Kalorien auf und speichert das Training in Apple Health auf der Uhr.",
        "Das Telefon schickt der Uhr die Routen, die du wählst («An die Uhr senden» und deine Favoriten). Am Ende eines Trainings schickt die Uhr dem Telefon die Spur; sie bleibt dort, bis du sie speicherst oder verwirfst: Ein gespeicherter Lauf geht an unseren Server, wie unter «Deine Läufe und ihre GPS-Spuren» beschrieben.",
        "Während eines Laufs schickt die Uhr dem Telefon deine Herzfrequenz, um sie auf dem Laufbildschirm zu zeigen: Sie erreicht unseren Server nicht. Die Uhr fragt nach deinem Standort nur während eines Trainings.",
      ],
    },
    {
      heading: "Ernährung",
      blocks: [
        "«Ernährung» ist ein Tagebuch, das du für dich führst. Die Lebensmittel, die du hinzufügst, dein Wochenplan, was du für jeden Tag als gegessen einträgst, das Wasser, das du notierst, dein Tagesziel, der Grund, den du für die Nutzung angegeben hast, die Kalorien, die du von Hand korrigierst, deine Wiegungen, deine Körpermaße, dein Zielgewicht und deine Etappen bleiben nur auf deinem Handy: Sie erreichen unseren Server nicht, und niemand sonst sieht sie, außer du schickst sie selbst mit «An meine Ernährungsfachkraft senden». Die «Kalorienbilanz» in deinem Profil wird auf deinem Handy berechnet und nur dir angezeigt.",
        "Um die Energie zu schätzen, die du verbrauchst, zählt MuW auf deinem Handy die Aktivitäten deines Kontos und die Körperdaten, die du in den «Einstellungen» eingegeben hast. Wenn du es möchtest, berechnet MuW auf deinem Handy aus denselben Daten und nach einer öffentlichen Formel auch eine Schätzung für ein tägliches Kalorienziel: nur zur Veranschaulichung und nie für Personen unter 18 Jahren. Jede Zahl ist eine Schätzung: MuW wird nicht von Gesundheitsfachleuten gemacht und gibt keine Diäten oder medizinischen Ratschläge. Dein letztes Wiegen wird auch dein Gewicht in den «Einstellungen». Deine Wiegungen, deine Körpermaße, dein Zielgewicht und deine Etappen gehören zu dem Konto, mit dem du auf dem Handy angemeldet bist: Ein anderes Konto auf demselben Handy sieht sie nicht, und sie werden von diesem Handy gelöscht, wenn du das Konto in der App löschst. Gewichtsziele werden Personen unter 18 Jahren nie angeboten.",
        "Diese Daten waren nie auf unserem Server. Deshalb löscht weder das Abmelden noch das Löschen deines Kontos sie, außer deinen Wiegungen, deinen Körpermaßen, deinem Zielgewicht und deinen Etappen, die gelöscht werden, wenn du das Konto löschst: Der Rest bleibt auf deinem Handy, bis du ihn dort entfernst oder die App deinstallierst.",
        "Wenn du Lebensmittel aus einem Foto hinzufügst, wird das Foto zusammen mit deinem Konto an unseren Server gesendet, damit ein dort laufendes KI-Modell die Lebensmittel und Gramm darauf vorschlagen kann. Der Server behält das Foto nur, während er es liest: Es wird nicht gespeichert, kommt nicht in Sicherungskopien und wird nicht zum Trainieren von Modellen verwendet, und kein anderes Unternehmen erhält es. Die Liste der gefundenen Lebensmittel wartet im Speicher des Servers, bis dein Handy sie abholt, höchstens 30 Minuten, und wird dann gelöscht. Um das Tageslimit anzuwenden, zählen wir die Fotos, die du pro Tag sendest, eine Zählung, die jeden Tag neu beginnt; unser Protokoll behält, wie lange jedes Lesen gedauert hat und wie viele Lebensmittel es gefunden hat, ohne dein Konto: nie das Foto oder die Lebensmittel. Mit Push sagt dir eine Benachrichtigung, dass die Liste fertig ist, über den Push-Dienst von Expo und Apple oder Google: Sie nennt nie die Lebensmittel. Das Foto und die Lebensmittel, die du bestätigst, bleiben auf deinem Handy, in deinem Tagebuch, bis du sie entfernst.",
        "Ein Rezept, das du in «Ernährung» schreibst, bleibt mit seinen Fotos auf deinem Handy, bis du es veröffentlichst. Wenn du es veröffentlichst, kommt es auf unseren Server: sein Name, die Kategorie, die Portionen, die Zeiten, die Sprache, in der es geschrieben ist, die Zutaten, die Schritte und die Fotos. Die Fotos werden verkleinert gespeichert, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann sie aufgenommen wurden. Alle Mitglieder sehen es, mit deinem Benutzernamen und deinem Profilbild: im Feed, in «Rezepte der Community», in deinem Profil und in den Chats, in denen jemand es sendet. «Follower» oder «Nur ich» gibt es nicht. Wenn du zum ersten Mal ein Rezept veröffentlichst, nimmst du die Rezeptregeln an: Wir speichern in deinem Konto den Tag, an dem du es getan hast. Löschst du das Rezept oder dein Konto, werden das Rezept und seine Fotos von unserem Server gelöscht. Wer dein Rezept sieht, kann eine Kopie bei seinen eigenen speichern: Die Kopie bleibt auf seinem Handy, mit deinem Benutzernamen, auch nachdem du das Rezept gelöscht hast.",
      ],
    },
    {
      heading: "Apple Health und Health Connect",
      blocks: [
        "Sobald du «In Apple Health speichern» (iPhone) oder «In Health Connect speichern» (Android) einschaltest, wird jede Aktivität, die du speicherst, auch dort geschrieben, auf deinem Telefon: die Sportart, wann sie begann und endete, die Distanz, die Route und, bei einem Lauf, die geschätzten aktiven Kalorien. Wenn du am Ende eines Schwimmens im Becken oder eines Trainings im Fitnessstudio auf «Herzfrequenz aus Apple Health hinzufügen» tippst, liest MuW die Herzfrequenz, die deine Uhr während dieser Aktivität aufgezeichnet hat, und nichts anderes; nach diesem ersten Tippen liest MuW sie am Ende jedes Schwimmens und jedes Trainings. Durchschnitt und Maximum bleiben mit der Aktivität auf unserem Server und erscheinen in ihrem Beitrag, außer du schaltest «Herzfrequenz zeigen» aus; die Zeit in jeder Zone bleibt auf deinem Telefon. Während eines Spiels in der Halle (Fußball, Futsal, Basketball, Tennis oder Padel mit «In der Halle» eingeschaltet) liest MuW am Ende aus Apple Health die Geh- und Laufdistanz, die dein Telefon oder deine Uhr in dieser Zeit aufgezeichnet hat, nur die Summe, sowie die Herzfrequenz, die deine Uhr in dieser Zeit aufgezeichnet hat, deren Durchschnitt und Maximum wie oben bleiben. Sie bleibt mit dem Spiel auf unserem Server als geschätzte Distanz und ist in seinem Beitrag zu sehen. Ohne die Erlaubnis hat das Spiel nur seine Zeit. Keine deiner Gesundheitsdaten erreicht irgendeine Werbung. Du kannst es in der Health-App oder in Health Connect beenden. Was schon dort ist, bleibt, bis du es dort löschst, auch wenn du den Lauf oder dein Konto löschst.",
        "Sobald du auf «Meinen Schlaf aus Apple Health zeigen» tippst, liest MuW deinen Schlaf aus Apple Health (die Schlafzeit und die Schlafphasen) auf deinem Telefon und berechnet dort einen Schlafwert. Nichts davon erreicht unseren Server, bis du es veröffentlichst: mit «Teilen» in deinem Profil, mit «Veröffentlichen» als eigenen Beitrag oder mit «Schlaf letzte Nacht» im Beitrag einer Aktivität. Dann bleiben der Wert, die geschlafenen Stunden, die Phasen und der Tag auf unserem Server und sind für alle sichtbar, die dein Profil oder diesen Beitrag sehen können, bis du das Teilen beendest, den Beitrag entfernst oder dein Konto löschst. Nie die Uhrzeit, zu der du ins Bett gegangen oder aufgewacht bist.",
        "Wenn du eine frühere Aktivität «Aus Apple Health» hinzufügst, liest MuW auf deinem Telefon die Trainings, die andere Apps dort gespeichert haben, mit ihren Routen. Nur das Training, das du auswählst, kommt auf unseren Server: wenn du es antippst, ein Code aus seiner Startzeit und seinem Startort, um zu prüfen, ob es schon unter deinen Aktivitäten ist; wenn du es speicherst, seine Route und seine Uhrzeiten, die wir wie bei einem mit MuW aufgezeichneten Lauf speichern. Nichts davon erreicht irgendeine Werbung.",
        "Wenn du den Feed öffnest, sucht MuW auf deinem Telefon auch nach neuen Trainings mit Route, die andere Apps in Apple Health gespeichert haben, um sie dir vorzuschlagen. Nichts davon verlässt dein Telefon, bevor du eines hinzufügst.",
      ],
    },
    {
      heading: "Der Kalender deines Handys",
      blocks: [
        "Sobald du «Zum Kalender hinzufügen» einschaltest, legt MuW auf deinem Handy einen Kalender namens «MuW» an und trägt dort die Tage deiner Pläne und deine gespeicherten Aktivitäten ein: die Sportart, den Namen des Trainings, Beginn und Ende sowie die Distanz. An unseren Server geht nichts Neues. MuW nutzt nur diesen Kalender: Deine anderen Termine liest und ändert es nicht. Wenn dein Handy seine Kalender in iCloud, Google oder einem anderen Konto führt, landet auch der Kalender «MuW» dort und folgt den Regeln dieses Kontos. «Alles aus dem Kalender entfernen» löscht den Kalender und alle seine Termine.",
      ],
    },
    {
      heading: "Bereit für heute?",
      blocks: [
        "«Bereit für heute?» liest auf deinem Telefon deine Trainings, deinen Schlaf, was du im Tagebuch von «Ernährung» einträgst, wie du dich morgens fühlst und die FTP, die du fürs Rad einträgst, um dir jeden Tag einen Vorschlag zu machen. Alles bleibt auf dem Telefon: MuW schickt es nicht an seinen Server.",
      ],
    },
    {
      heading: "Andere, die Daten erhalten",
      blocks: [
        {
          bullets: [
            "Hetzner betreibt unseren Server und seine Sicherungskopien, in Deutschland.",
            "Geoapify erhält die Suchen nach Orten, nach Orten in deiner Nähe und nach den Plätzen einer Themenroute, mit der auf etwa 1 km gerundeten Position, und, um den Ort eines gespeicherten Laufs zu benennen, seinen ebenso gerundeten Start: nie deine Haustür, den Lauf oder wer du bist. Antwortet unser Server nicht, geht eine Ortssuche stattdessen an Photon (komoot).",
            "OpenFreeMap liefert die Karte: Wie jeder Kartendienst sieht es, welche Gegend du anschaust.",
            "Die Hügel der 3D-Karte und eines Videos im Stil «3D» kommen von den Terrain Tiles auf Amazon Web Services: Wie jeder Kartendienst sieht es, welche Gegend du anschaust.",
            "Apple auf dem iPhone oder Google auf Android erhält über den Adressdienst des Telefons die Position, von der «Zeichnen» startet, um den Namen der Straße anzuzeigen. MuW sendet sonst nichts und speichert den Namen nicht.",
            "Wikimedia liefert unserem Server die Fotos der Orte: Es sieht welchen Ort, nicht wer fragt.",
            "Bei der Karte «Satellit» liefert Esri die Bilder und bei der Karte «3D» liefert Amazon Web Services die Höhen: Wie jeder Kartendienst sehen sie, welches Gebiet du ansiehst.",
            "Die Overpass-Dienste für OpenStreetMap-Daten (overpass-api.de und, wenn er nicht antwortet, overpass.private.coffee) fragt unser Server nach der Karte einer Gegend, die er noch nicht hat: Sie sehen, welche Gegend, nicht wer gefragt hat.",
            "Für eine Schneeschuh-Route fragt unser Server Amazon Web Services nach den Höhen einer Gegend, die er noch nicht hat: Es sieht, welche Gegend, nicht wer gefragt hat.",
            "unpkg liefert die Bibliothek für die 3D-Tiere im Video, wenn du eins erstellst.",
            "Expo liefert die Updates der App.",
            "Google Ireland Limited (Firebase Cloud Messaging), um Push-Benachrichtigungen an Android-Telefone zu liefern. Wenn du Push einschaltest, fragt die App bei Firebase einen Registrierungs-Token für dein Telefon an; der Push-Dienst von Expo gibt jede Benachrichtigung (wer was getan hat, und den Anfang eines Kommentars) an Google weiter, das sie an dein Telefon liefert. Google sieht den Token und den Inhalt jeder Benachrichtigung, nicht dein Konto und nicht deine Position. Der Token wird von unserem Server entfernt, wenn du Push ausschaltest, dich abmeldest oder dein Konto löschst; der auf dem Telefon verschwindet, wenn du die App deinstallierst.",
            "Resend, in den Vereinigten Staaten, verschickt die E-Mails von MuW: deine E-Mail-Adresse mit der E-Mail selbst. Bei einer Meldung bringt es dem Betreiber von MuW, was gemeldet wurde, seinen Text, den Grund und die Benutzernamen dessen, der es gemeldet hat, und dessen, der es geschrieben hat. Bei «Feedback senden» bringt es deine Nachricht, deinen Benutzernamen und deine E-Mail-Adresse.",
            "Google erhält mit seinem Dienst Web Risk von unserem Server Teile des Fingerabdrucks (Hash) mancher Links, die Mitglieder an ihre Teile setzen, um zu prüfen, dass sie nicht zu gefährlichen Seiten führen: nie den ganzen Link, und nie, wer ihn gesetzt hat oder wer ihn öffnet.",
            "Open Food Facts erhält den Barcode, den du in «Ernährung» scannst oder eingibst, um das Produkt zu finden: Es sieht den Barcode und, wie jede Website, deine IP-Adresse, nie dein Konto oder dein Tagebuch. Das zurückgesendete Produkt bleibt auf deinem Handy.",
            "Strava, wie oben gesagt.",
          ],
        },
        "Ein Bild oder ein Video deines Laufs, das du mit «Teilen» machst, entsteht auf dem Handy und verlässt es nur über das Teilen-Menü, dorthin, wohin du es sendest. Die einzige Ausnahme ist «Im Feed posten» bei einem Bild: Es wird zu einem Foto deines Beitrags, kommt wie die anderen Fotos des Beitrags auf unseren Server, und wer den Beitrag sehen kann, sieht es. Das Video zeigt die Karte rund um deinen Lauf, mit Start und Ziel.",
      ],
    },
    {
      heading: "Wo deine Daten sind und wie lange",
      blocks: [
        {
          bullets: [
            "Auf unserem Server in Deutschland, solange du das Konto hast.",
            "Wenn du dein Konto löschst, wird alles, was dir gehört, sofort gelöscht: Profil, Bild, Telefonnummer, Läufe, Zeichnungen, Favoriten, Kommentare, Reaktionen, Folgen, Spieldaten und die Neuigkeiten, die auf deine E-Mail warten. Die Routen, die unser Motor gezeichnet hat, bleiben: Sie sagen nichts darüber, wer sie angefragt hat.",
            "Jede Nacht wird eine Sicherungskopie der Datenbank gemacht und 13 Tage aufbewahrt: Ein gelöschtes Konto ist nach höchstens 14 Tagen aus jeder Sicherungskopie verschwunden.",
            "Auf deinem Handy: die Sitzung, deine Einstellungen (Sprache, Sport, Seen oder Meer), die Offline-Karten, die Läufe, die noch darauf warten, gesendet zu werden, und mit einem Konto die Gegend, in der deine Aktivitäten meist beginnen, um dir Seen und Meer in der Nähe vorzuschlagen; sie wird gelöscht, wenn du dich abmeldest.",
            "Nur auf deinem Handy, auch nach dem Abmelden: was du in «Ernährung» einträgst (außer einem Rezept, das du veröffentlichst) und die Fotos deiner Mahlzeiten.",
          ],
        },
        "Die Verbindung zwischen der App und unserem Server ist verschlüsselt (HTTPS).",
      ],
    },
    {
      heading: "Warum wir deine Daten nutzen dürfen",
      blocks: [
        {
          bullets: [
            "Um dir den Dienst zu geben, um den du bittest (Vertrag): dein Konto, dein Profil, die Routen, die du anfragst, und die Läufe, Favoriten, Kommentare, Reaktionen und das Folgen, die du speicherst, die E-Mails der Benachrichtigungen, die du eingeschaltet hast, und das Formenspiel.",
            "Unser berechtigtes Interesse, MuW funktionsfähig, sicher und besser zu halten: die kurzen Protokolle des Servers, die Zählungen, die die Kartendownloads begrenzen, und die Suchereignisse, die nichts darüber sagen, wer du bist; der Abgleich der Nummern deiner Kontakte, von denen keine behalten wird; die E-Mail, wenn du weg bist, die du bei der Anmeldung, in «Einstellungen» oder in jeder E-Mail ablehnen kannst; die E-Mails der Meldungen, um MuW sicher zu halten; das Archiv der gezeichneten Routen, das nichts darüber sagt, wer du bist; die Nachrichten von «Feedback senden», um sie zu lesen und dir zu antworten.",
            "Deine Einwilligung: die Telefonnummer, die du hinzufügst, die Verbindung mit Strava, das Speichern deiner Aktivitäten in Apple Health oder Health Connect und das Lesen deiner Herzfrequenz, deiner Distanz und, mit «Aus Apple Health», deiner Trainings und ihrer Routen aus Apple Health. Du kannst eine Einwilligung jederzeit widerrufen; was vorher geschah, bleibt rechtmäßig.",
            "Eine rechtliche Pflicht, wenn ein Gesetz von uns verlangt, Daten aufzubewahren oder herauszugeben.",
          ],
        },
      ],
    },
    {
      heading: "Deine Rechte",
      blocks: [
        "Du kannst jederzeit:",
        {
          bullets: [
            "deine Daten sehen und berichtigen: Benutzername, Bio und Bild in «Profil», E-Mail und Telefonnummer in «Einstellungen»;",
            "einen Lauf in «Meine Aktivitäten», einen Favoriten, einen Kommentar oder das ganze Konto in «Einstellungen», «Konto löschen», löschen;",
            "eine Kopie deiner Daten in «Einstellungen», «Meine Daten herunterladen», herunterladen oder von uns verlangen, dass wir eine Nutzung beenden oder einschränken;",
            "eine Einwilligung widerrufen, die du gegeben hast;",
            "jede E-Mail in «Einstellungen» oder mit ihrem Link ausschalten;",
            "dich bei der Datenschutzbehörde deines Landes beschweren (in Italien beim Garante per la protezione dei dati personali).",
          ],
        },
        "Für alles, was du nicht in der App tun kannst, schreib an muw2610@gmail.com.",
      ],
    },
    {
      heading: "Kinder",
      blocks: [
        "Konten bei MuW sind für Personen ab 16 Jahren. Wenn du glaubst, dass jemand Jüngeres ein Konto hat, schreib uns, und wir löschen es.",
      ],
    },
    {
      heading: "Änderungen an diesem Text",
      blocks: [
        "Wenn sich dieser Text ändert, ändern wir das Datum oben; ist eine Änderung wichtig, geben wir sie bekannt, bevor sie gilt.",
      ],
    },
    {
      heading: "Kontakt",
      blocks: ["Luca Pallaoro · muw2610@gmail.com"],
    },
  ],
};

export const DE: AboutContent = { help, terms, privacy };

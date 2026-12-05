# TASK-564 — Le ricette degli utenti: scriverle, pubblicarle nel Feed, mandarle agli amici

**Stato**: Parte 0 chiusa il 2026-12-05 (sette scelte dell'utente, nessun
codice) · lista dei file approvata dal Coordinatore (fork 4) lo stesso
giorno, con le note sotto; il codice parte in una sessione nuova, sulla
parola dell'utente
**Fase**: 5 · **Filone**: Allenamento/Alimentazione
**Branch**: parte 0 `docs/TASK-564-part-0` (senza PR: la raccoglie il
Coordinatore nel lotto docs); poi una PR per parte, da `origin/main`
**ADR**: ADR-0442 (dal Coordinatore, fork 4, 2026-12-05) ·
**Migrazione**: `0106_recipe_posts.sql` (dal Coordinatore; se prima del
merge ne entra un'altra in `main` si rinumera: vale il primo numero
libero in `main` quando la PR entra)
**Numero**: dato dal Coordinatore (fork 4) il 2026-12-05
**Dipende da**: TASK-489 parte L (le ricette di MuW, ADR-0397 precisazione
7, che la chiamava «L2»), TASK-563 (cinque gruppi, `RecipesView.tsx`),
TASK-312 C (post senza corsa, `photo_posts.py`), TASK-485 e TASK-466 E
(post di piano e di routine: il modello), TASK-455 / ADR-0382 (un post in
chat), TASK-562 (un post senza corsa in chat)
**Si incrocia con**: TASK-563 (`nutrition/RecipesView.tsx`, tabelle i18n:
entra prima lei), TASK-562 B2 (`messages/PostCard.tsx`,
`messages/messagePost.ts`: prima lei), TASK-556 D1a e TASK-561 fetta 4
(`messages/SendToFriend.tsx`: qui si usa, non si tocca), TASK-489 M
(`nutrition/*`, file suoi), i file di privacy e termini (a turno)

## Obiettivo

L'utente il 2026-12-05, nella sessione delle ricette:

1. «E POI DAI LA POSSIBILITà ALL'UTENTE DI CONDIVIDERE LA PROPRIA RICETTA
   CON LA FOTO LE ISTRUZIONI POSSIBILITà DI PUBBLICARLA ANCHE SUL FEED
   INVIARLA AGLIA MICI...»
2. «AGGIUNGI DELLE SCRITTE E GUIDA PER INCENTIVARE LE PERSONE A CARICARE LE
   PROPRIE RICETTE TIPO IN UNA SEZIONE SOTTO LE RICETTE LE RICETTE DEGLI
   UTENTI...»

Alla fine:

1. un utente scrive la sua ricetta con una creazione guidata (foto,
   ingredienti, passi) e la tiene sul telefono;
2. la pubblica: esce nel Feed, nella sezione «Ricette degli utenti» sotto
   le ricette di MuW e sul suo profilo, per tutti;
3. chi la vede la può mandare a un amico in chat, cucinare passo per
   passo, mettere nel diario o nel piano e salvare tra le sue;
4. la sezione invita a scriverne una, con i testi approvati dall'utente.

## Com'è oggi (`main` a `149b7b17`)

- **Le ricette di MuW stanno solo nel telefono.** Il catalogo è codice
  (`nutrition/recipes.ts`, `Recipe`: id, gruppo, porzioni, tempi,
  ingredienti `{key, grams}` della tabella dei cibi, nome, passi); niente
  foto (una figura e una tinta, `DishFigure.tsx`), niente calorie scritte:
  le calcola `recipeMath.ts` (`perServing`). La versione cambiata
  dall'utente è un file del telefono (`ownRecipes.ts`,
  `nutrition-recipes.json`) e butta ogni id che non è in `RECIPES`. Nel
  server non c'è niente sulle ricette.
- **L'elenco** è la terza vista di «Nutrition» (`NutritionPage.tsx`:
  Diary | My plan | Recipes → `RecipesView.tsx`). In fondo, nel blocco
  `styles.foot`, la riga «Home recipes written by MuW, not by a chef.», le
  due frasi per chef e negozi e «Write to MuW». La sezione nuova sta tra i
  gruppi e quel blocco.
- **Un post del Feed è una riga di `drawings`.** Non c'è una colonna col
  tipo: lo dice quale colonna è piena (`drawings.py`, `_SEEN_FIELDS`,
  `source`). I post senza corsa sono: solo foto (`0080`,
  `photo_posts.py`), notte di sonno (`0082`), piano (`0084`,
  `drawings.plan jsonb`, `plan_posts.py`), routine (`0100`,
  `drawings.stretch_routine jsonb`, `routine_posts.py`). Piano e routine
  hanno `GET/PUT/DELETE /me/plan-posts/{key}` e `/me/routine-posts/{key}`
  (il PUT crea o aggiorna, si può mandare due volte).
- **Un'app vede un tipo di post solo se dice di saperlo leggere**:
  `X-MuW-Reads` (`reads.py`, `drawings_sql`: `photos`, `sleep`, `plans`,
  `routines`). Un tipo nuovo vuole la sua parola, e il ramo `photos` deve
  escludere la colonna nuova.
- **Like, commenti, segnalazioni e blocchi valgono già per ogni post**:
  `reactions` e `comments` per `drawing_id`; `POST /reports` col tipo
  `drawing`; `apart_sql` toglie i post di chi è bloccato, nei due versi, e
  quelli nascosti (`hidden_at`). La segnalazione arriva per email a MuW col
  link «Hide» firmato (`report_email.py`); non c'è una coda di moderazione.
  Il filtro delle parole è `comment_filter.py` (italiano e inglese). Nessun
  controllo sulle immagini.
- **Le foto di un post** stanno nel database (`drawing_photos`: `jpeg`,
  `thumb`), rifatte dal server (lato lungo 1080, qualità 82, senza EXIF,
  miniatura a 360), servite a un indirizzo con versione
  (`GET /drawings/{id}/photos/{n}?v=…`), cancellate col post e con
  l'account (`ON DELETE CASCADE`). Già per indirizzo: TASK-556 qui non
  serve.
- **Un post in chat** è un rimando (`messages.post_id` → `drawings`), letto
  coi permessi di chi legge a ogni lettura. Oggi `_sendable_post` e
  `_post_cards` (`messages.py`) vogliono la corsa: un post senza corsa dà
  404. TASK-562 B1 lo apre a piani e routine (`LEFT JOIN`, campo `source`
  nella scheda), B2 fa la scheda nell'app.
- **I termini** («Terms of use», sezione «What you publish») e la privacy
  sono in `apps/mobile/src/about/content/{en,it,de,es,fr}.ts`; il sito ha
  la copia in `site/privacy/` (fatta da `site/tools/make_privacy.mjs`).
  Creare un account vale come accettare i termini; non c'è un passo
  esplicito di accettazione.

## Le scelte dell'utente (parte 0, 2026-12-05, una alla volta)

1. **Chi la vede** → «Sempre per tutti». La ricetta nasce sul telefono;
   pubblicata, la vede chiunque usi MuW, senza la scelta «solo chi mi
   segue». Blocchi e ricette nascoste valgono come per ogni post.
2. **Ingredienti e calorie** → creazione guidata, semplice, con testo
   libero (parole dell'utente: «ricette personalizzate come quelle fatte
   da te, con una guida … deve essere semplice da fare però testo libero
   sicuro, magari una lista di ingredienti e poi testo libero se non c'è
   quello che l'utente ricerca … vedi tu»). Quindi: gli ingredienti si
   cercano nell'elenco dei cibi coi grammi; se un cibo non c'è, una riga
   scritta a mano. Le calorie e i macronutrienti a porzione li calcola
   l'app, come stima, **solo sugli ingredienti dell'elenco**, e la scheda
   lo dice. I passi sono testo libero.
3. **Foto e campi** → da 1 a 4 foto, la prima è la copertina ed è
   obbligatoria per pubblicare. Obbligatori: nome, categoria (Colazione,
   Primi, Secondi, Dolci, Spuntini: i cinque gruppi di TASK-563),
   porzioni, almeno un ingrediente, almeno un passo. Tempi di preparazione
   e cottura facoltativi.
4. **Chi la legge** → tutto: like e commenti, «Send to a friend», «Cook
   step by step», «Add to diary» e «Add to my plan» (per gli ingredienti
   dell'elenco), e «Salva» una copia tra le proprie ricette sul telefono.
   La copia resta anche se l'autore cancella la ricetta, col nome
   dell'autore sotto.
5. **Regole** → alla prima ricetta pubblicata un foglio con le regole,
   una volta, con «Accetto»: solo ricette e foto tue, niente copiato da
   siti o libri, niente offese, niente promesse di salute o di dieta; MuW
   può nascondere una ricetta segnalata. Poi la ricetta esce subito (non
   la approva MuW prima). «Report» e «Block» su ogni ricetta, filtro delle
   parole su nome, ingredienti scritti a mano e passi, e sulla scheda la
   riga «Scritta da un utente, non controllata da MuW».
6. **La sezione e gli ingressi** → sotto le ricette di MuW, la sezione
   «Ricette degli utenti»: in cima l'invito e «Scrivi la tua ricetta», poi
   le schede (foto, nome, autore, calorie), «Vedi tutte» apre l'elenco
   intero con le cinque categorie. Si scrive anche dal «+» del Feed (voce
   «Ricetta»). Le ricette restano nella lingua in cui sono scritte, senza
   traduzione. Ordine: **prima quelle nella lingua del telefono, poi le
   altre; dentro ogni gruppo le più recenti in cima**.
7. **I testi dell'invito** → «Sì, approvo» (tabella sotto).

### Testi approvati dall'utente (2026-12-05, mostrati in italiano)

L'inglese è il testo dell'app.

| Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|
| Titolo della sezione | Community recipes | Ricette degli utenti | Rezepte der Community | Recetas de la comunidad | Recettes de la communauté |
| Invito, prima riga | There's room for your recipe here. | Qui c'è posto per la tua ricetta. | Hier ist Platz für dein Rezept. | Aquí hay sitio para tu receta. | Il y a de la place ici pour ta recette. |
| Invito, sotto | Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time. | Condividi il piatto che ti riesce meglio: una foto, gli ingredienti e i passi. Ti guidiamo un passo alla volta. | Teile das Gericht, das dir am besten gelingt: ein Foto, die Zutaten und die Schritte. Wir führen dich Schritt für Schritt. | Comparte el plato que mejor te sale: una foto, los ingredientes y los pasos. Te guiamos paso a paso. | Partage le plat que tu réussis le mieux : une photo, les ingrédients et les étapes. On te guide pas à pas. |
| Tasto | Write your recipe | Scrivi la tua ricetta | Schreib dein Rezept | Escribe tu receta | Écris ta recette |
| Guida, 1 | 1 · Take a photo of the dish | 1 · Fotografa il piatto | 1 · Fotografiere das Gericht | 1 · Haz una foto del plato | 1 · Prends le plat en photo |
| Guida, 2 | 2 · Choose the ingredients | 2 · Scegli gli ingredienti | 2 · Wähle die Zutaten | 2 · Elige los ingredientes | 2 · Choisis les ingrédients |
| Guida, 3 | 3 · Write how to make it | 3 · Scrivi come si fa | 3 · Schreib, wie es geht | 3 · Escribe cómo se hace | 3 · Écris comment la préparer |
| Sezione vuota | No recipes yet. Be the first to publish one. | Ancora nessuna ricetta. Pubblica tu la prima. | Noch keine Rezepte. Veröffentliche das erste. | Todavía no hay recetas. Publica tú la primera. | Pas encore de recettes. Publie la première. |
| In fondo alla sezione | See all | Vedi tutte | Alle ansehen | Ver todas | Tout voir |
| Scheda, autore | Recipe by {name} | Ricetta di {name} | Rezept von {name} | Receta de {name} | Recette de {name} |
| Scheda, avviso | Written by a user, not checked by MuW. | Scritta da un utente, non controllata da MuW. | Von einem Nutzer geschrieben, nicht von MuW geprüft. | Escrita por un usuario, no revisada por MuW. | Écrite par un utilisateur, non vérifiée par MuW. |
| Dopo la pubblicazione | Your recipe is on MuW. | La tua ricetta è su MuW. | Dein Rezept ist auf MuW. | Tu receta está en MuW. | Ta recette est sur MuW. |
| Dopo la pubblicazione, tasto | Send it to a friend | Mandala a un amico | An einen Freund senden | Envíasela a un amigo | Envoie-la à un ami |

Tedesco, spagnolo e francese sono scritti da MuW come per la parte L di
TASK-489; l'utente ha visto l'italiano.

### Testi della creazione guidata (parte B), approvati dall'utente il 2026-12-05

Mostrati in italiano, in una tabella sola; risposta «Sì, approvo».
L'inglese è il testo dell'app. La creazione ha quattro passi: **Il piatto
→ Foto → Ingredienti → Come si fa**; in alto «La tua ricetta · Passo 1 di
4», in basso «Indietro» / «Avanti», all'ultimo «Salva».

| Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|
| Titolo della creazione | Your recipe | La tua ricetta | Dein Rezept | Tu receta | Ta recette |
| Sotto il titolo | Saved on this phone as you write. | Si salva su questo telefono mentre scrivi. | Wird beim Schreiben auf diesem Telefon gespeichert. | Se guarda en este teléfono mientras escribes. | Elle s'enregistre sur ce téléphone pendant que tu écris. |
| Passo 1, titolo | The dish | Il piatto | Das Gericht | El plato | Le plat |
| Passo 1, esempio nel campo «Nome» | E.g. Grandma's lasagne | Es. Le lasagne della nonna | Z. B. Omas Lasagne | Ej. La lasaña de la abuela | Ex. Les lasagnes de grand-mère |
| Passo 1, etichetta | Category | Categoria | Kategorie | Categoría | Catégorie |
| Passo 1, etichetta | Preparation, in minutes (optional) | Preparazione, in minuti (facoltativo) | Vorbereitung, in Minuten (optional) | Preparación, en minutos (opcional) | Préparation, en minutes (facultatif) |
| Passo 1, etichetta | Cooking, in minutes (optional) | Cottura, in minuti (facoltativo) | Garzeit, in Minuten (optional) | Cocción, en minutos (opcional) | Cuisson, en minutes (facultatif) |
| Passo 2, riga | From 1 to 4 photos. The first is the cover. | Da 1 a 4 foto. La prima è la copertina. | 1 bis 4 Fotos. Das erste ist das Titelbild. | De 1 a 4 fotos. La primera es la portada. | De 1 à 4 photos. La première est la couverture. |
| Passo 2, riga | You need at least one photo to publish the recipe. | Per pubblicare la ricetta serve almeno una foto. | Zum Veröffentlichen des Rezepts brauchst du mindestens ein Foto. | Para publicar la receta hace falta al menos una foto. | Pour publier la recette, il faut au moins une photo. |
| Passo 2, sulla prima foto | Cover | Copertina | Titelbild | Portada | Couverture |
| Passo 2, sulle altre foto | Use as cover | Usa come copertina | Als Titelbild verwenden | Usar como portada | Utiliser comme couverture |
| Passo 3, riga | Search each ingredient in the list and type its grams, for all the servings. | Cerca ogni ingrediente nell'elenco e scrivi i grammi, per tutte le porzioni. | Suche jede Zutat in der Liste und gib die Gramm an, für alle Portionen. | Busca cada ingrediente en la lista y escribe los gramos, para todas las raciones. | Cherche chaque ingrédient dans la liste et écris les grammes, pour toutes les portions. |
| Passo 3, tasto | Can't find it? Type it by hand | Non lo trovi? Scrivilo a mano | Nicht gefunden? Schreib sie von Hand | ¿No lo encuentras? Escríbelo a mano | Tu ne le trouves pas ? Écris-le à la main |
| Passo 3, campo della riga a mano | Ingredient typed by hand | Ingrediente scritto a mano | Von Hand geschriebene Zutat | Ingrediente escrito a mano | Ingrédient écrit à la main |
| Passo 3, esempio nel campo | E.g. a pinch of salt | Es. un pizzico di sale | Z. B. eine Prise Salz | Ej. una pizca de sal | Ex. une pincée de sel |
| Passo 3, sotto i numeri (se c'è un ingrediente non contato) | Calories count only the ingredients from the list. | Le calorie contano solo gli ingredienti dell'elenco. | Die Kalorien zählen nur die Zutaten aus der Liste. | Las calorías solo cuentan los ingredientes de la lista. | Les calories ne comptent que les ingrédients de la liste. |
| Passo 4, riga | One action per step, in the order you do them. | Un'azione per passo, nell'ordine in cui le fai. | Eine Handlung pro Schritt, in der Reihenfolge, in der du sie machst. | Una acción por paso, en el orden en que las haces. | Une action par étape, dans l'ordre où tu les fais. |
| Passo 4, etichetta | Step {step} | Passo {step} | Schritt {step} | Paso {step} | Étape {step} |
| Passo 4, esempio nel campo | Write what to do | Scrivi cosa fare | Schreib, was zu tun ist | Escribe qué hacer | Écris quoi faire |
| Passo 4, tasto | Add a step | Aggiungi un passo | Schritt hinzufügen | Añadir un paso | Ajouter une étape |
| «Salva» con campi mancanti | Before you save: | Prima di salvare: | Vor dem Speichern: | Antes de guardar: | Avant d'enregistrer : |
| — manca il nome | Write the name. | Scrivi il nome. | Schreib den Namen. | Escribe el nombre. | Écris le nom. |
| — manca la categoria | Choose the category. | Scegli la categoria. | Wähle die Kategorie. | Elige la categoría. | Choisis la catégorie. |
| — nessun ingrediente | Add at least one ingredient. | Aggiungi almeno un ingrediente. | Füge mindestens eine Zutat hinzu. | Añade al menos un ingrediente. | Ajoute au moins un ingrédient. |
| — nessun passo | Write at least one step. | Scrivi almeno un passo. | Schreib mindestens einen Schritt. | Escribe al menos un paso. | Écris au moins une étape. |
| Telefono pieno | This recipe could not be kept on the phone. Try again. | Questa ricetta non si è potuta tenere sul telefono. Riprova. | Dieses Rezept konnte nicht auf dem Telefon behalten werden. Versuch es noch einmal. | Esta receta no se ha podido guardar en el teléfono. Inténtalo de nuevo. | Cette recette n'a pas pu être gardée sur le téléphone. Réessaie. |
| Titolo dell'elenco | My recipes | Le mie ricette | Meine Rezepte | Mis recetas | Mes recettes |
| Elenco vuoto | No recipes of yours yet. Write the first one. | Ancora nessuna ricetta tua. Scrivi la prima. | Noch kein eigenes Rezept. Schreib das erste. | Todavía no tienes recetas. Escribe la primera. | Pas encore de recette à toi. Écris la première. |
| Segno su una ricetta incompleta | Draft | Bozza | Entwurf | Borrador | Brouillon |
| Bozza senza nome | Untitled recipe | Ricetta senza nome | Rezept ohne Namen | Receta sin nombre | Recette sans nom |
| Tasto | Delete recipe | Elimina ricetta | Rezept löschen | Eliminar receta | Supprimer la recette |
| Conferma | Delete this recipe? It is removed from this phone, with its photos. | Eliminare questa ricetta? Viene tolta da questo telefono, con le sue foto. | Dieses Rezept löschen? Es wird von diesem Telefon entfernt, mit seinen Fotos. | ¿Eliminar esta receta? Se quita de este teléfono, con sus fotos. | Supprimer cette recette ? Elle est retirée de ce téléphone, avec ses photos. |

Tedesco, spagnolo e francese sono scritti da MuW; l'utente ha visto
l'italiano. Riusati come sono, già nell'app: Name, Servings, Ingredients,
How to make it, Photos, Photo, Add an ingredient, Add photo, Choose a
picture, Take a photo, Remove photo, Remove, Move up, Move down, Back,
Next, Save, Cancel, Delete, Add, Opening…, «Step {step} of {steps}»,
«{kcal} kcal per serving (est.)», Breakfast, Snacks e gli avvisi sulle
foto. «Write your recipe» (tabella della parte 0) entra nelle tabelle con
la parte B, che lo usa in «Le mie ricette». «First courses», «Main
courses», «Desserts» sono della TASK-563 e non sono nel blocco «TASK-564».

### Testi ancora da approvare (li propone chi scrive il codice, prima della parte)

- «Pubblica» (parte C1); le altre etichette della creazione guidata e la
  riga sotto i numeri sono nella tabella qui sopra.
- Il foglio delle regole (parte C1): la sostanza è la scelta 5; le parole
  nelle cinque lingue vanno mostrate all'utente.
- La voce «Ricetta» del «+» del Feed e la scheda del post (parte C2).
- La frase della privacy e quella dei termini (parte B0, sotto).

## Decisioni tecniche (proposta; diventano ADR-0442)

Decise dall'agente su delega dell'utente, da confermare da chi scrive il
codice leggendo i file.

1. **Una ricetta pubblicata è un post senza corsa**, come piano e routine:
   `drawings.recipe jsonb` con il suo CHECK (niente corsa, notte, piano,
   routine; `visibility = 'everyone'`). Così like, commenti, segnalazioni,
   blocchi, «nascosta», profilo, cancellazione con l'account e rimando in
   chat sono quelli che ci sono già. Scartato: una tabella `user_recipes` a
   parte (ogni cosa da rifare, due posti da tenere uguali).
2. **Le foto sono foto del post** (`drawing_photos`, `store_photo`): già
   rifatte dal server, senza EXIF, a un indirizzo con versione, cancellate
   col post. Al massimo 4 per una ricetta. Come per i post di sole foto,
   la ricetta è pubblicata quando c'è la prima foto.
3. **Il tipo nuovo ha la sua parola in `X-MuW-Reads`** (`recipes`): un'app
   di prima non vede i post di ricetta, né nel Feed né in chat.
4. **Dentro `recipe`**: nome, gruppo (uno dei cinque di TASK-563:
   `breakfast`, `first`, `second`, `desserts`, `snacks`), porzioni, tempi
   facoltativi, lingua (quella dell'app quando è stata scritta), passi, e
   gli ingredienti di due specie: `{key, grams}` della tabella dei cibi
   dell'app, oppure `{text}` scritto a mano. **Nessun numero di calorie**
   (ADR-0397 precisazione 7, punto 2): lo calcola ogni telefono dalla sua
   tabella, e i nomi dei cibi dell'elenco escono nella lingua di chi legge.
   Un cibo dell'utente o letto da un codice a barre non è nella tabella
   degli altri telefoni: nella ricetta pubblicata diventa una riga scritta
   a mano, non contata.
5. **L'elenco «Ricette degli utenti»** è una lettura nuova del server
   (ricette pubblicate, non nascoste, non di chi è bloccato; filtro per
   gruppo; prima la lingua chiesta, poi le altre, dalla più recente; a
   pagine), con un indice parziale sulle righe con `recipe`.
6. **L'accettazione delle regole resta sul server** (una data
   sull'account), non solo sul telefono: vale anche dopo una
   reinstallazione, e il server rifiuta una pubblicazione senza.
7. **Le mie ricette e le copie salvate stanno sul telefono**, in file
   nuovi accanto a quelli di «Nutrition» (`ownRecipes.ts` resta per le
   versioni cambiate delle ricette di MuW e non si tocca). La copia
   salvata porta nome e id pubblico dell'autore.
8. **Tutto spento** dietro `userRecipesOn.ts` fino alla parte E.
9. Da decidere leggendo il codice, e da dire all'utente se cambia quello
   che vede: la ricetta pubblicata si può correggere dall'autore (proposta:
   sì, nome, ingredienti, passi e foto; la routine pubblicata invece resta
   com'è); «Share link» e la pagina pubblica `getmuw.app/p/` per una
   ricetta (proposta: no in questo task, come gli altri post senza corsa).

## Le parti e i «File toccati»

`m/` = `apps/mobile/src/`, `api/` = `services/api/`. I file segnati
**nuovo** non hanno padroni. La lista per parti è **approvata dal
Coordinatore (fork 4) il 2026-12-05**, con queste note:

- **A** può partire subito: `reads.py`, `drawings.py`, `photo_posts.py`,
  `app.py` e `shared-types/src/index.ts` non sono in nessuna PR aperta
  oggi. TASK-565 e TASK-569 potranno chiedere `drawings.py` e
  `photo_posts.py`: prima questa.
- **B** in parallelo ad A: la cartella nuova è libera.
  `nutrition/AddFoodSheet.tsx` **no** senza chiederlo al Coordinatore
  (può servire a TASK-541 B).
- **B0**: il turno sui file di privacy va chiesto; il testo all'utente.
- **C1** dopo «563 in `main`» (`RecipesView.tsx`).
- **C2**: `social/DrawingCard.tsx` è nella #2019 aperta (TASK-466 EC):
  dopo di lei. `feed/FeedPost.tsx` è libero.
- **D** dopo TASK-562 B2, col turno su `messages/`.
- **E** è del Coordinatore, col sì dell'utente.
- **i18n**: la regola del blocco («TASK-564»), niente in coda.

### A — Server: il post di ricetta e l'elenco

- `api/migrations/0106_recipe_posts.sql` (**nuovo**): `drawings.recipe jsonb` + CHECK `NOT VALID`, l'indice
  parziale, la data delle regole accettate
- `api/shaperoute_api/recipe_posts.py` (**nuovo**): `GET/PUT/DELETE
  /me/recipe-posts/{key}`, `PUT/DELETE /me/recipe-posts/{key}/photos/{n}`
  (1–4), `GET /recipes` (l'elenco), le regole accettate; schemi qui dentro
  (non in `schemas.py`, che sta nell'`engine.zip`)
- `api/shaperoute_api/reads.py`: la parola `recipes`; il ramo `photos`
  esclude `d.recipe`
- `api/shaperoute_api/drawings.py`: `DrawingSource` e `_SEEN_FIELDS`
  (`source = 'recipe'`, il campo `recipe` nel post visto)
- `api/shaperoute_api/photo_posts.py`: `PHOTO_POST_SQL` esclude anche
  `recipe` (un post di sole foto è quello senza nessun'altra colonna);
  `plan_posts.py` e `routine_posts.py` non si toccano
- `api/shaperoute_api/app.py`: l'installazione del modulo
- `api/tests/test_recipe_posts.py` (**nuovo**), e i test di `reads`
- `packages/shared-types/src/recipePosts.ts` (**nuovo**),
  `packages/shared-types/src/index.ts` (l'export), fixture **nuove**
  `my-recipe-post.json`, `recipe-post-request.json`,
  `community-recipes.json`
- Va sul server con un passo, col sì dell'utente (Coordinatore). Documenti
  (ramo docs): `API.md` «Recipe posts», `DATABASE.md`, la voce ADR.

### B — App: scrivere la ricetta (solo telefono, spenta)

- `m/nutrition/userRecipes/` (**cartella nuova**): `userRecipesOn.ts`,
  `myRecipes.ts` (tipo, campi obbligatori, conti con `recipeMath`),
  `myRecipesStore.ts` (file del telefono, foto sul telefono),
  `useMyRecipes.ts`, `RecipeWizard.tsx` (i passi guidati),
  `IngredientsStep.tsx`, `StepsStep.tsx`, `PhotosStep.tsx`,
  `MyRecipesList.tsx`, i loro test
- `m/nutrition/AddFoodSheet.tsx`: solo se serve una prop per «Non lo
  trovi? Scrivilo a mano» (file di TASK-489; altrimenti si riusa com'è con
  la prop `title`)
- `m/i18n/{it,fr,de,es}.ts`: un blocco «TASK-564» (a turno)
- Nessun server. Foto dal simulatore all'utente (turno dal Coordinatore).

**Stato della parte B (2026-12-05)**: FATTA. La PR #2039 (branch
`feat/TASK-564-b-recipe-wizard`) è in `main` dal 2026-12-05, merge
`0bdf6110`. Resta spenta (`USER_RECIPES_ON = false`) fino alla parte E;
la monta la C1. Tocca solo la cartella nuova e il blocco
«TASK-564 part B» nelle quattro tabelle; `AddFoodSheet.tsx` non è toccato
(riusato con la prop `title`; «Non lo trovi? Scrivilo a mano» è una riga
di `IngredientsStep.tsx`). La 563 è entrata in `main` (#2046) e la PR ha
fatto merge di `main`: le tre chiavi dei gruppi sono quelle della 563,
non ripetute nel blocco «TASK-564». La categoria scelta dice `checked`,
non `selected` (regola di `a11y/radioChecked.test.ts`, TASK-541).
Niente foto dal simulatore in questa parte: nessuna pagina monta la
creazione prima della C1, lo sguardo dell'utente arriva lì.

Decisioni dell'agente su delega dell'utente (parte B; da riportare
nell'ADR-0442):

1. **Com'è tenuta una ricetta sul telefono** (`myRecipes.ts`): id locale
   `mine-N` mai ridato, nome, gruppo (o nessuno finché non è scelto),
   porzioni, minuti di preparazione e cottura facoltativi, lingua dell'app
   quando è stata cominciata, passi, fino a 4 nomi di foto, e ingredienti
   di tre specie: `{key, grams}` (cibo della tabella), `{key, grams,
   ownName}` (cibo dell'utente o da codice a barre) e `{text}` (riga a
   mano). Nessun numero di calorie, nemmeno per i cibi dell'utente: sono
   tenuti con chiave e nome e contati cercando la chiave tra i cibi
   dell'utente; se il cibo viene cancellato la riga resta col suo nome e
   non è più contata. **Per la C1**: un ingrediente con `ownName` si
   pubblica come riga di testo.
2. **Un file suo**, `nutrition-my-recipes.json`, e le foto accanto
   (`nutrition-my-recipe-<id>-<ms>.jpg`, il JPEG già rimpicciolito da
   `pickPhotos`: lato lungo 1080, senza EXIF). `nutrition-recipes.json`
   resta delle versioni cambiate delle ricette di MuW.
3. **Ogni modifica è scritta subito**, quindi una ricetta incompleta
   esiste: è una «Bozza» (non c'è un campo: è bozza quella a cui manca
   nome, categoria, un ingrediente o un passo). Aprire la creazione e
   chiuderla senza scrivere niente non lascia nulla. «Salva» chiude solo
   una ricetta intera, toglie gli spazi attorno a nome e passi e i passi
   vuoti. La foto non è chiesta per salvare, solo per pubblicare (C1).
4. **Limiti** (costante `MY_RECIPE`), mai più larghi di quelli del server
   (parte A), così una ricetta scritta qui si pubblica com'è: nome 60
   caratteri, 40 ingredienti, riga a mano 80, 30 passi da 500 caratteri,
   4 foto, minuti 0–1440, grammi 1–5000. Le porzioni sul telefono sono
   1–12 (come le ricette di MuW, `SERVINGS`), dentro l'1–24 del server.
   **Per la C1**: il server rifiuta le chiavi `own-…` e ogni campo in più
   (`ownName`): vanno tolti o resi riga di testo prima di mandare; il
   filtro delle parole può rifiutare nome, righe a mano e passi, e la
   pubblicazione deve dirlo chiaramente.
5. **I cinque gruppi** vengono da `recipes.ts` (`RECIPE_GROUPS`, TASK-563):
   la PR ha fatto merge di `main` dopo la #2046. I loro nomi sono le tre
   chiavi della 563, usate con `t()`.
6. **Spento**: `RecipeWizard` e `MyRecipesList` non disegnano niente con
   `USER_RECIPES_ON` falso, e un test controlla che nessun file fuori
   dalla cartella la importi (la C1 cambia quel controllo quando monta la
   sezione).
7. **«Elimina ricetta»** sta nell'elenco, con una conferma nella riga
   stessa; toglie anche le foto dal telefono.

### B0 — Termini e privacy (prima della parte C1; testo approvato dall'utente)

- `m/about/content/{en,it,de,es,fr}.ts`, `m/about/documents.test.ts`
- `site/privacy/**` (rifatto da `site/tools/make_privacy.mjs`), e la
  copia dei termini sul sito se c'è
- File condivisi: turno dal Coordinatore; il sito online lo copia il
  Coordinatore col sì dell'utente.

### C1 — App: pubblicare, la sezione, la scheda

- `m/api/recipePosts.ts` (**nuovo**), `m/api/reads.ts` (`RECIPES_READ`)
- `m/nutrition/userRecipes/` (**nuovi**): `publishRecipe.ts`,
  `RecipeRulesSheet.tsx`, `UserRecipesSection.tsx` (invito, guida, schede,
  «See all»), `CommunityRecipes.tsx` (l'elenco intero coi cinque gruppi),
  `UserRecipeSheet.tsx` (foto, anelli, ingredienti, passi, `CookSteps`,
  «Add to diary», «Add to my plan», «Salva», `social/ReportMenu`),
  `savedRecipes.ts`, i test
- **`m/nutrition/RecipesView.tsx`** e `RecipesView.test.tsx`: un import e
  una riga che monta `UserRecipesSection` tra i gruppi e il blocco
  `styles.foot`. **È il file che tocca anche TASK-563** (gruppi nuovi):
  prima entra la 563, poi questa riga, partendo dal `main` che ha già la
  563. Dalla 563 si leggono, senza toccarli, `RECIPE_GROUPS` e i nomi dei
  gruppi in `recipes.ts`.
- `m/nutrition/CookSteps.tsx`, `MacroRings.tsx`, `recipeMath.ts`: riusati
  senza modifiche (`CookSteps` prende già `name` e `steps`)
- `m/i18n/{it,fr,de,es}.ts` (a turno)

### C2 — App: il post nel Feed, il «+», il profilo

- `m/feed/RecipePost.tsx`, `m/feed/RecipePostFlow.tsx` (**nuovi**) e test
- `m/feed/FeedPost.tsx` (o `FeedRow.tsx`): il ramo `source === "recipe"`,
  come `PLAN_SOURCE` e `ROUTINE_SOURCE`
- `m/feed/addToFeedEntries.ts`, `m/feed/AddToFeed.tsx`: la voce «Recipe»
- `m/feed/PostActions.tsx`, `m/feed/PostShareSheet.tsx`: solo se «Share»
  su una ricetta deve offrire soltanto «Send to a friend» (da leggere dopo
  TASK-562)
- La casella della ricetta nella griglia del profilo e la pagina del
  post: `m/social/DrawingCard.tsx` (il ramo del tipo, come per piano e
  routine) e `m/social/RecipeGridTile.tsx` (**nuovo**, sul modello di
  `PlanGridTile.tsx`)
- `m/i18n/{it,fr,de,es}.ts` (a turno)

### D — La ricetta in chat (dopo TASK-562 B1 e B2)

- `api/shaperoute_api/messages.py`: `_post_cards` e `PostCardBody` con
  `source = "recipe"`, nome e copertina (dopo B1 della 562, che apre i post
  senza corsa e aggiunge `source`)
- `packages/shared-types/fixtures/message-post.json` e i tipi di
  `MessagePostCard` (solo campi in più)
- `m/messages/PostCard.tsx`, `m/messages/messagePost.ts` e test: **sono
  della TASK-562 B2** (sessione `local_ce9b6e37`); questa parte parte dal
  `main` che ha già la B2, col turno dal Coordinatore
- `m/messages/SendToFriend.tsx`: usato da «Mandala a un amico», non
  toccato (TASK-556 D1a, TASK-561 fetta 4)
- `api/tests/test_message_posts.py`: una ricetta mandata, letta da chi
  legge `recipes`, assente per chi non le legge
- Un passo sul server, poi l'app.

### E — Accensione

- `m/nutrition/userRecipes/userRecipesOn.ts` a `true`
- Solo dopo: A e D sul server, B0 in `main` e sul sito, le foto del
  simulatore viste dall'utente, la nota per l'App Store qui sotto
  controllata. OTA dal Coordinatore, col sì dell'utente.

**Ordine**: TASK-563 in `main` → A (può partire subito: non tocca file
dell'app) → B → B0 → C1 → C2 → D (dopo 562 B2) → E. A e B possono andare
insieme, in due PR.

## Privacy: che cosa cambia

Oggi «Nutrition» non manda niente al server (ADR-0397 precisazione 7,
punto 8: «Niente di nuovo esce dal telefono»). Con questo task una ricetta
**pubblicata** esce dal telefono. Serve una frase nuova nelle cinque
lingue, con la data, nel documento dell'app e sul sito, **prima** della
parte C1. Proposta in inglese, da far approvare all'utente:

> **Recipes you publish.** When you publish a recipe, its name, category,
> servings, times, ingredients, steps and photos are stored on our server
> and shown with your name and profile photo to everyone who uses MuW: in
> the Feed, in «Community recipes», on your profile and in the chats where
> someone sends it. A recipe you only write or save stays on your phone.
> Deleting the recipe or your account removes it and its photos from our
> server; a copy that someone saved stays on their phone, with your name.

Da dire anche: le foto sono rifatte dal server senza i dati EXIF (già
vero per le foto dei post); la data in cui si sono accettate le regole è
tenuta sull'account.

Nei termini, sezione «What you publish»: le ricette e le loro foto devono
essere di chi le pubblica (niente copiato da siti o libri), MuW può
nascondere una ricetta segnalata, MuW non controlla le ricette degli
utenti né i loro numeri.

## Nota per l'App Store (contenuti degli utenti, linea guida 1.2)

Apple chiede quattro cose a un'app con contenuti scritti dagli utenti;
MuW le ha già per i post, e questo task le estende alle ricette:

1. **un filtro** per il materiale offensivo: `comment_filter.py` su nome,
   ingredienti scritti a mano e passi (oggi italiano e inglese: da vedere
   se bastano con cinque lingue);
2. **un modo per segnalare**, con risposta in tempi brevi: «Report» su
   ogni ricetta, email a MuW col link «Hide». Nessuno approva le ricette
   prima (scelta 5): l'email delle segnalazioni va letta ogni giorno;
3. **bloccare chi abusa**: «Block», che toglie tutte le ricette di quella
   persona da Feed, sezione e chat;
4. **un contatto pubblicato**: `hello@getmuw.app`, nei termini.

In più: il foglio delle regole con «Accetto» alla prima pubblicazione, e
la riga «Written by a user, not checked by MuW.» su ogni scheda. **Non
c'è un controllo automatico sulle foto**: una foto fuori posto esce
finché qualcuno non la segnala; è il rischio accettato con la scelta 5.
Da controllare a mano in App Store Connect quando si accende (utente o
Coordinatore, col sì): le etichette «App Privacy» (foto e altri contenuti
dell'utente, già dichiarati per il Feed) e le note per la revisione. Lo
stesso per la scheda «Sicurezza dei dati» di Google Play (TASK-294).

## Criteri di accettazione

- [ ] La creazione guidata porta da zero a una ricetta salvata sul
      telefono, senza account e senza rete; i campi obbligatori della
      scelta 3 fermano «Pubblica» dicendo che cosa manca.
- [ ] Un ingrediente dell'elenco coi grammi fa muovere calorie e
      macronutrienti a porzione; una riga scritta a mano non li cambia, e
      la scheda dice che contano solo quelli dell'elenco.
- [ ] Nei dati di una ricetta non c'è nessun numero di calorie (test).
- [ ] Senza regole accettate il server rifiuta la pubblicazione; il foglio
      esce una volta sola per account.
- [ ] Una ricetta pubblicata ha da 1 a 4 foto ed è `everyone`; esce nel
      Feed, nell'elenco e sul profilo dell'autore; cancellata, sparisce da
      tutti e tre e in chat diventa «This post is no longer available.».
- [ ] Un'app che non dice `recipes` non riceve i post di ricetta, né nel
      Feed né in chat, e i post di sole foto restano quelli di prima
      (test di `reads`).
- [ ] L'elenco: prima la lingua chiesta, poi le altre, dalla più recente;
      filtro per i cinque gruppi; niente ricette nascoste o di persone
      bloccate, nei due versi (test).
- [ ] Il filtro delle parole rifiuta nome, riga a mano o passo offensivi.
- [ ] «Report» e «Block» si aprono dalla scheda di ogni ricetta di un
      altro.
- [ ] «Add to diary» e «Add to my plan» scrivono gli ingredienti
      dell'elenco di una porzione come cibi normali; «Salva» tiene la copia
      sul telefono col nome dell'autore anche dopo che l'autore l'ha
      cancellata.
- [ ] La sezione sta sotto i gruppi di MuW e sopra il blocco di chef e
      negozi, coi testi approvati nelle cinque lingue; vuota, mostra la
      riga della sezione vuota.
- [ ] Una ricetta mandata a un amico esce in chat con nome e copertina e
      si apre.
- [ ] Cancellare l'account cancella ricette e foto dal server (test).
- [ ] La frase della privacy e quella dei termini sono in `main` e sul
      sito prima dell'accensione.
- [ ] Spento (`userRecipesOn` falso) l'app è quella di oggi: nessuna
      sezione, nessuna voce nel «+», nessuna chiamata nuova.
- [ ] Impronta iOS invariata (solo JS), nessuna dipendenza nuova.

## Fuori scope

- Tradurre le ricette degli utenti; cercare per parola; ordinare per like.
- Le ricette di chef e la spesa online (idee registrate in TASK-489 L).
- Pubblicare la propria versione cambiata di una ricetta di MuW.
- Il link pubblico di una ricetta fuori dall'app.
- Un controllo automatico delle foto; una coda di moderazione.
- Il video nei post (TASK-336).

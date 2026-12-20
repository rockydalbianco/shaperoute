# TASK-564 — Le ricette degli utenti: scriverle, pubblicarle nel Feed, mandarle agli amici

**Stato**: Parte 0 chiusa il 2026-12-05 (sette scelte dell'utente) · lista
dei file approvata dal Coordinatore (fork 4) lo stesso giorno · codice
partito il 2026-12-05 sulla parola dell'utente · **parte A (server): fatta,
PR #2041 in `main` il 2026-12-05 (`9e3f6f87`)**; resta da portarla sul
server con un passo (migrazione `0106`; Coordinatore, col sì dell'utente)
· parte B in un'altra sessione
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

### Testi della parte C1 (pubblicare, la sezione, la scheda), approvati dall'utente il 2026-12-05

Mostrati in italiano con le quattro scelte sotto; risposta «Sì, approvo».
L'inglese è il testo dell'app; tedesco, spagnolo e francese sono scritti
da MuW. «All (per le ricette)» e «Saved (per una ricetta)» sono chiavi con
il contesto (`All@@recipes`, `Saved@@recipe`): in italiano «Tutte» e
«Salvata», non «Tutti» e «Salvato».

**Il foglio delle regole (una volta per account, alla prima pubblicazione)**

| # | Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|---|
| 1 | Titolo | Before you publish | Prima di pubblicare | Bevor du veröffentlichst | Antes de publicar | Avant de publier |
| 2 | Sotto il titolo | Everyone who uses MuW will see your recipe, with your name. | La tua ricetta la vedrà chiunque usi MuW, con il tuo nome. | Alle, die MuW nutzen, sehen dein Rezept, mit deinem Namen. | Tu receta la verá cualquiera que use MuW, con tu nombre. | Tous ceux qui utilisent MuW verront ta recette, avec ton nom. |
| 3 | Regola 1 | Publish only recipes and photos that are yours. | Pubblica solo ricette e foto tue. | Veröffentliche nur eigene Rezepte und Fotos. | Publica solo recetas y fotos tuyas. | Ne publie que des recettes et des photos à toi. |
| 4 | Regola 2 | Nothing copied from websites or books. | Niente copiato da siti o libri. | Nichts, was von Webseiten oder aus Büchern kopiert ist. | Nada copiado de webs o libros. | Rien de copié de sites ou de livres. |
| 5 | Regola 3 | Nothing offensive. | Niente offese. | Nichts Beleidigendes. | Nada ofensivo. | Rien d'offensant. |
| 6 | Regola 4 | No health or diet promises. | Niente promesse di salute o di dieta. | Keine Gesundheits- oder Diätversprechen. | Nada de promesas de salud o de dieta. | Pas de promesses de santé ou de régime. |
| 7 | Sotto le regole | MuW can hide a recipe that is reported. | MuW può nascondere una ricetta segnalata. | MuW kann ein gemeldetes Rezept ausblenden. | MuW puede ocultar una receta denunciada. | MuW peut masquer une recette signalée. |
| 8 | Tasto | I agree | Accetto | Einverstanden | Acepto | J'accepte |

**Pubblicare (in «My recipes», sulla riga di una ricetta completa)**

| # | Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|---|
| 9 | Senza account | Log in to publish your recipe. | Accedi per pubblicare la tua ricetta. | Melde dich an, um dein Rezept zu veröffentlichen. | Inicia sesión para publicar tu receta. | Connecte-toi pour publier ta recette. |
| 10 | Domanda prima di pubblicare (dalla seconda volta: la prima c'è il foglio) | Publish this recipe? Everyone who uses MuW will see it, with your name. | Pubblicare questa ricetta? La vedrà chiunque usi MuW, con il tuo nome. | Dieses Rezept veröffentlichen? Alle, die MuW nutzen, sehen es, mit deinem Namen. | ¿Publicar esta receta? La verá cualquiera que use MuW, con tu nombre. | Publier cette recette ? Tous ceux qui utilisent MuW la verront, avec ton nom. |
| 11 | Nella domanda, solo se la ricetta ha cibi aggiunti dall'utente | Foods you added yourself are published as written lines: for others they are not counted in the calories. | I cibi che hai aggiunto tu vengono pubblicati come righe scritte: per gli altri non contano nelle calorie. | Selbst hinzugefügte Lebensmittel werden als geschriebene Zeilen veröffentlicht: Bei den anderen zählen sie nicht zu den Kalorien. | Los alimentos que has añadido tú se publican como líneas escritas: para los demás no cuentan en las calorías. | Les aliments que tu as ajoutés toi-même sont publiés comme des lignes écrites : pour les autres, ils ne comptent pas dans les calories. |
| 12 | Mentre parte | Publishing… | Pubblico… | Wird veröffentlicht… | Publicando… | Publication… |
| 13 | Il filtro delle parole rifiuta | This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again. | Questa ricetta non si può pubblicare: nel nome, in un ingrediente scritto a mano o in un passo ci sono parole che non si possono usare. Cambiale e riprova. | Dieses Rezept kann nicht veröffentlicht werden: Im Namen, in einer von Hand geschriebenen Zutat oder in einem Schritt stehen Wörter, die nicht verwendet werden können. Ändere sie und versuche es noch einmal. | Esta receta no se puede publicar: en el nombre, en un ingrediente escrito a mano o en un paso hay palabras que no se pueden usar. Cámbialas y vuelve a intentarlo. | Cette recette ne peut pas être publiée : son nom, un ingrédient écrit à la main ou une étape contient des mots qui ne peuvent pas être utilisés. Change-les et réessaie. |
| 14 | Non è partita (altro motivo) | The recipe could not be published. Try again. | Non è stato possibile pubblicare la ricetta. Riprova. | Das Rezept konnte nicht veröffentlicht werden. Versuche es noch einmal. | No se ha podido publicar la receta. Vuelve a intentarlo. | La recette n'a pas pu être publiée. Réessaie. |
| 15 | Pubblicata, ma una foto dopo la copertina non è partita | The recipe is on MuW, but a photo could not be sent. Try again. | La ricetta è su MuW, ma una foto non è partita. Riprova. | Das Rezept ist auf MuW, aber ein Foto konnte nicht gesendet werden. Versuche es noch einmal. | La receta está en MuW, pero una foto no se ha podido enviar. Vuelve a intentarlo. | La recette est sur MuW, mais une photo n'a pas pu être envoyée. Réessaie. |
| 16 | Stato sulla riga | On MuW | Su MuW | Auf MuW | En MuW | Sur MuW |
| 17 | La ricetta è stata cambiata sul telefono dopo | Changed after publishing. | Cambiata dopo la pubblicazione. | Nach dem Veröffentlichen geändert. | Cambiada después de publicarla. | Modifiée après la publication. |
| 18 | Tasto accanto al 17 | Update on MuW | Aggiorna su MuW | Auf MuW aktualisieren | Actualizar en MuW | Mettre à jour sur MuW |
| 19 | Tasto | Remove from MuW | Togli da MuW | Von MuW entfernen | Quitar de MuW | Retirer de MuW |
| 20 | Domanda del 19 | Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones. | Togliere questa ricetta da MuW? Resta sul tuo telefono. Le copie salvate dagli altri restano sui loro telefoni. | Dieses Rezept von MuW entfernen? Es bleibt auf deinem Handy. Kopien, die andere gespeichert haben, bleiben auf ihren Handys. | ¿Quitar esta receta de MuW? Se queda en tu teléfono. Las copias que otros han guardado se quedan en sus teléfonos. | Retirer cette recette de MuW ? Elle reste sur ton téléphone. Les copies enregistrées par d'autres restent sur leurs téléphones. |
| 21 | Dopo il 19 | Removed from MuW. | Tolta da MuW. | Von MuW entfernt. | Quitada de MuW. | Retirée de MuW. |
| 22 | «Delete recipe» su una ricetta pubblicata | Delete this recipe? It is removed from this phone, with its photos, and from MuW. | Eliminare questa ricetta? Viene tolta da questo telefono, con le sue foto, e da MuW. | Dieses Rezept löschen? Es wird von diesem Handy entfernt, mit seinen Fotos, und von MuW. | ¿Eliminar esta receta? Se quita de este teléfono, con sus fotos, y de MuW. | Supprimer cette recette ? Elle est retirée de ce téléphone, avec ses photos, et de MuW. |

Dopo la pubblicazione: «Your recipe is on MuW.» (già approvato).

**La sezione e l'elenco intero**

| # | Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|---|
| 23 | Sezione, senza account (l'invito e «Write your recipe» restano) | Log in to see the community's recipes. | Accedi per vedere le ricette degli utenti. | Melde dich an, um die Rezepte der Community zu sehen. | Inicia sesión para ver las recetas de la comunidad. | Connecte-toi pour voir les recettes de la communauté. |
| 24 | L'elenco non si carica (con «Try again») | The recipes could not be loaded. | Non è stato possibile caricare le ricette. | Die Rezepte konnten nicht geladen werden. | No se han podido cargar las recetas. | Les recettes n'ont pas pu être chargées. |
| 25 | Elenco intero, prima etichetta dei gruppi | All (per le ricette) | Tutte | Alle | Todas | Toutes |
| 26 | Elenco intero, gruppo vuoto | No recipes in this category yet. | Ancora nessuna ricetta in questa categoria. | Noch keine Rezepte in dieser Kategorie. | Todavía no hay recetas en esta categoría. | Pas encore de recettes dans cette catégorie. |

**La scheda di una ricetta e «Save»**

| # | Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|---|
| 27 | Tasto, dopo «Save» | Saved (per una ricetta) | Salvata | Gespeichert | Guardada | Enregistrée |
| 28 | Sotto «Save» | A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW. | La copia salvata resta sul tuo telefono, col nome dell'autore, anche se la ricetta viene tolta da MuW. | Die gespeicherte Kopie bleibt auf deinem Handy, mit dem Namen des Autors, auch wenn das Rezept von MuW entfernt wird. | La copia guardada se queda en tu teléfono, con el nombre del autor, aunque la receta se quite de MuW. | La copie enregistrée reste sur ton téléphone, avec le nom de l'auteur, même si la recette est retirée de MuW. |
| 29 | Titolo dell'elenco delle copie, nella sezione | Saved recipes | Ricette salvate | Gespeicherte Rezepte | Recetas guardadas | Recettes enregistrées |
| 30 | Tasto sulla copia | Remove from saved | Togli dalle salvate | Aus den gespeicherten entfernen | Quitar de las guardadas | Retirer des enregistrées |
| 31 | Copia aperta quando l'autore ha tolto la ricetta | This recipe is no longer on MuW. This is the copy saved on your phone. | Questa ricetta non è più su MuW. Questa è la copia salvata sul tuo telefono. | Dieses Rezept ist nicht mehr auf MuW. Das ist die Kopie, die auf deinem Handy gespeichert ist. | Esta receta ya no está en MuW. Esta es la copia guardada en tu teléfono. | Cette recette n'est plus sur MuW. Voici la copie enregistrée sur ton téléphone. |

Riusati come sono, già approvati o già nell'app: i 13 testi dell'invito
(parte 0), «Calories count only the ingredients from the list.» e «You
need at least one photo to publish the recipe.» (parte B), i nomi dei
cinque gruppi (TASK-563), Publish, Cancel, Save, Try again, Loading…, Show
more, «No connection. Try again when you are online.», Servings,
Ingredients, How to make it, Cook step by step, Add to diary, Add to my
plan, Which day?, Which meal?, Added, «Check the ingredients if you have
an allergy or an intolerance.», Report, Block, Like, Comment,
«Preparation: {minutes} min», «Cooking: {minutes} min», «{kcal} kcal per
serving (est.)». Dopo la pubblicazione: «Your recipe is on MuW.» (parte
0); il tasto «Send it to a friend» resta alla parte D.

Scelte dell'utente dentro la proposta (2026-12-05, «Sì, approvo»):

1. **La copia salvata tiene i testi e il nome dell'autore, non le foto**:
   le foto si vedono finché la ricetta è su MuW; tolta dall'autore, la
   copia mostra la scheda senza foto e la riga 31.
2. **«Publish» sta sulla riga della ricetta in «My recipes»**, solo per
   una ricetta completa. La prima volta apre il foglio delle regole e con
   «I agree» la ricetta esce subito; dalla seconda volta c'è la domanda 10.
3. **Una ricetta cambiata sul telefono dopo la pubblicazione non si
   aggiorna da sola**: la riga dice 17 e offre 18.
4. **Senza ingredienti dell'elenco la scheda non mostra «Add to diary» e
   «Add to my plan»**: non c'è niente da scrivere.

### Testi della parte C2 (il «+» del Feed, la scheda del post, il profilo), approvati dall'utente il 2026-12-05

L'utente ha visto l'italiano e ha risposto «Sì, approvo». L'inglese è il
testo dell'app; tedesco, spagnolo e francese sono scritti da MuW.

| # | Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|---|
| 1 | Voce del «+» del Feed; anche l'etichetta sopra il nome nella scheda del Feed e nella casella del profilo (come «Workout plan» e «Stretching routine») | Recipe | Ricetta | Rezept | Receta | Recette |
| 2 | Riga sotto la voce del «+» | Share a recipe of yours, with photo and steps | Condividi una tua ricetta, con foto e passi | Teile ein eigenes Rezept, mit Foto und Schritten | Comparte una receta tuya, con foto y pasos | Partage une de tes recettes, avec photo et étapes |
| 3 | Titolo dell'elenco, nel «+», delle ricette già scritte e non ancora su MuW | Choose a recipe | Scegli una ricetta | Rezept auswählen | Elige una receta | Choisis une recette |

Non sono qui, perché già approvati o già nell'app: i nomi dei cinque
gruppi (TASK-563), «{kcal} kcal per serving (est.)», «{count} servings»,
«{minutes} min», «Write your recipe» (parte 0), «Draft», «Untitled recipe»
e «You need at least one photo to publish the recipe.» (parte B); il foglio
delle regole, la domanda e «Your recipe is on MuW.» sono della parte C1.

Scelte dell'utente dentro la proposta (2026-12-05, «Sì, approvo»):

1. **Il «+» › «Recipe»**: se sul telefono ci sono ricette scritte e non
   ancora su MuW, si apre «Choose a recipe» con in cima «Write your
   recipe»; una ricetta completa va alla pubblicazione (parte C1), una
   bozza riapre la creazione guidata. Se non ce n'è nessuna si apre subito
   la creazione guidata; salvata la ricetta, si passa alla pubblicazione.
2. **La scheda nel Feed**: la foto di copertina larga quanto il post;
   sotto «RECIPE», il nome, il gruppo e i numeri («420 kcal per serving
   (est.) · 4 servings · 30 min»; senza ingredienti dell'elenco, niente
   calorie). Un tocco apre la scheda intera della ricetta
   (`UserRecipeSheet`, parte C1). Sotto: like e commenti. L'autore è la
   riga in cima al post, come per gli altri post: «Recipe by {name}» e
   «Written by a user, not checked by MuW.» non sono ripetuti nel Feed,
   stanno sulla scheda che si apre.
3. **«Share» sotto un post di ricetta non c'è** finché la ricetta non si
   può mandare in chat (parte D, che lo riaccende).
   *Aggiornamento della sera del 2026-12-05*: la D1 è in `main`, quindi la
   C2 lo porta già acceso, con il solo «Send to a friend» (vedi «Codice
   della parte C2»).
4. **Sul profilo**: la casella è la foto di copertina con «Recipe» e il
   nome sopra; aperta, la pagina del post mostra la stessa scheda del Feed.

### Testi ancora da approvare (li propone chi scrive il codice, prima della parte)

- Le etichette della creazione guidata (parte B), i testi della parte C1
  (foglio delle regole, pubblicazione, «Salva») e quelli della parte C2
  (la voce «Ricetta» del «+», la scheda del post) sono nelle tre tabelle
  qui sopra: approvati.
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

**Parte A, com'è andata (2026-12-05, PR #2041, ADR-0442).** Fatto
quello che la lista dice, più i file che una parola nuova in
`X-MuW-Reads` e un campo nuovo del post chiedono sempre (come la 466 EA):
`fixtures/reads.json` (solo `kinds`), `"recipe": null` in otto esempi di
disegni e Feed, due righe in `tests/test_drawings.py` e una in
`tests/test_feed.py`, e il test nuovo `shared-types/test/recipePosts.test.ts`.
**File fuori lista, ok del Coordinatore (fork 4) il 2026-12-05**:
`packages/shared-types/fixtures/reads.json`,
`fixtures/{drawing-details-imported,drawing-details-photos,drawing-flight,drawing-ski,drawing-sleep,feed-imported,feed-photos,feed-sleep}.json`,
`services/api/tests/test_drawings.py`, `services/api/tests/test_feed.py`,
`packages/shared-types/test/recipePosts.test.ts`; in
`shared-types/src/index.ts`, oltre all'export, `recipe?` e `RECIPE_SOURCE`.
Deciso leggendo il codice (ADR-0442): l'autore può rimandare la ricetta
cambiata; le regole sono `GET`/`PUT /me/recipe-rules` con una data; l'elenco
è `GET /recipes?language=&group=&limit=&cursor=`. **Per le parti dopo**:
E (accensione, non C1: l'app dice `recipes` solo a interruttore acceso)
aggiunge `recipes` a `this_app` di `reads.json` (e toglie `recipes` da
`TODAY_APP` in `test_photo_posts.py`); D aggiunge la ricetta a
`messages.SENDABLE_SQL`; prima di E l'email delle segnalazioni
(`report_email.py`) deve mostrare il testo della ricetta segnalata: oggi
mostra solo titolo e descrizione, che una ricetta non ha (chiesto dal
Coordinatore il 2026-12-05, una PR piccola a parte).
**Esito**: in `main` il 2026-12-05 con la PR #2041 (`9e3f6f87`), dopo aver
unito `main` una volta (la #2005 aveva toccato `tests/test_drawings.py`;
`test_recipe_posts.py` usa solo il database già migrato, regola del
conftest della TASK-559). `tests/test_reads.py` è nel diff perché segue
`reads.json` (ok del Coordinatore). Resta: il passo sul server (`0106`).

**Parte A2, l'email delle segnalazioni (2026-12-05, ok del Coordinatore
ai due file).** `services/api/shaperoute_api/report_email.py` e
`services/api/tests/test_report_email.py`: di una ricetta segnalata
l'email porta nome, gruppo, porzioni, lingua, ingredienti e passi
(`recipe_lines`) al posto di «Title: (none)» e «Description: (none)».
Nessuna migrazione, nessun testo che l'utente vede (l'email va a chi
modera, in inglese). Le foto non sono nell'email, come per ogni altro
post. Va sul server con un passo dopo il 43 (Coordinatore).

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

**Stato della parte C1 (2026-12-05)**: testi approvati dall'utente
(tabella sopra); codice scritto sul `main` che ha la #2046 (TASK-563), la
#2041 (parte A) e la #2039 (parte B), dopo il via del Coordinatore.
**PR #2080**, branch `feat/TASK-564-c1-community-recipes`, solo i
file della lista qui sotto, tutto dietro `USER_RECIPES_ON` (ancora
`false`). In locale: i test dei file toccati e il test delle tabelle dei
testi verdi, `tsc`, lint e Prettier puliti sui file toccati; la suite
intera la fa la CI. **Prova nel simulatore il 2026-12-05** (Expo Go, API e
database locali di prova, interruttore acceso solo nel worktree): 16 foto
in `out/TASK-564/c1/` (la sezione, «See all» coi gruppi, la scheda con una
e due foto, il menu della segnalazione, «Save», pubblicare, togliere da
MuW). **L'utente le ha viste e ha detto «Sì, pronta» il 2026-12-05**:
bozza tolta, «#2080 pronta al verde» `7d353aee` al Coordinatore, che la
unisce a CI verde. **CI rossa a `7d353aee` (job mobile), corretta il
2026-12-05, testa nuova `2da620c2`** (dentro anche `main` unito): due
controlli su tutto il codice non fatti girare in locale —
`a11y/radioChecked.test.ts` (i chip dei gruppi di «See all» hanno ruolo
`radio`: dicono `checked`, non `selected`; `CommunityRecipes.tsx` e il suo
test) e `tabs/TabSwipeOwners.test.ts` (le foto della scheda sono uno
scorrimento orizzontale: una voce per `UserRecipeSheet.tsx` in `ROWS`,
unico file fuori lista, con l'ok del Coordinatore). «#2080 pronta»
`2da620c2`, riarmata dal Coordinatore. Per la prossima volta: un
componente nuovo con un `radio` o uno `ScrollView` orizzontale vuole
`src/a11y` e `src/tabs/TabSwipeOwners.test.ts` in locale. **#2080 unita
in `main` il 2026-12-05 (`61a02eb9`): la parte C1 è chiusa per il
codice**, `USER_RECIPES_ON` ancora `false`. **Resta**: l'OTA 38 a funzione
spenta (Coordinatore); l'accensione è della parte E.

**Decise scrivendo il codice (dall'agente su delega dell'utente; da
portare nella voce dell'ADR-0442)**:

1. **Tedesco**: nei testi 20, 22, 28 e 31 «Telefon» al posto di «Handy»,
   come nel blocco della parte B («…von diesem Telefon entfernt…»): la
   stessa cartella non parla del telefono in due modi. L'italiano
   approvato non cambia.
2. **Quel che il telefono sa di una pubblicazione è dell'account**
   (`publishedRecipes.ts`, file `nutrition-published-recipes.json`:
   ricetta, account, chiave, id del post, quel che è partito, le foto
   arrivate). Un altro account sullo stesso telefono non vede «On MuW» e
   pubblica con una chiave sua.
3. **«On MuW» solo dopo la prima foto arrivata** (il server pubblica con
   la prima foto). Se la prima foto non parte la ricetta non è pubblica, la
   chiave resta e il tentativo dopo la riusa; se non parte una foto dopo la
   prima, la ricetta è su MuW e il foglio offre «Try again» (testo 15).
4. **«Update on MuW»** rimanda le parole con la stessa chiave, solo le
   foto cambiate (per posto) e toglie i posti oltre le foto della ricetta
   (DELETE fino al posto 4). Nessuna domanda e nessun foglio delle regole:
   la ricetta è già pubblica.
5. **Eliminare una ricetta che è su MuW** (testo 22): prima il DELETE del
   post, poi il telefono. Senza rete resta su entrambi e la riga dice
   perché.
6. **Copia salvata** (`savedRecipes.ts`, file
   `nutrition-saved-recipes.json`, le ultime 200): aperta, chiede il post
   (`GET /drawings/{id}`); se c'è ancora tornano foto, reazioni, commenti e
   segnalazione; con 404 la riga 31 e solo la copia. Senza account la copia
   si legge lo stesso e non si chiede nulla.
7. **Sulla propria ricetta** la scheda non ha «Save» né la segnalazione.
8. **Elenco non arrivato**: «The recipes could not be loaded.» (testo 24)
   più, se è la rete o la sessione, la loro riga; mai il testo della
   pubblicazione. La sezione mostra 4 schede, «See all» 20 a pagina con
   «Show more».
9. **Nomi che le altre parti importano** (C2, D): `UserRecipeSheet({
   visible, recipe: CommunityRecipe | null, copy?, onClose, onBlocked?,
   door? })`; `PublishRecipeFlow({ visible, recipeId, onDone(published),
   door? })` e `MyRecipePublish` in `MyRecipePublish.tsx` (la vista «Your
   recipe is on MuW.» ha l'id del post a portata per il tasto della parte
   D); `usePublishedRecipes()`, `publishedOf(id, owner)`,
   `signedInOwner(door)`; `isRecipePosted`, `isCommunityRecipe` in
   `api/recipePosts.ts`; `postedPortions`, `postedNumbers`,
   `postedHasUncounted`, `shownIngredients` in `postedRecipe.ts`;
   `CommunityRecipeCard`, `useCommunityRecipes` in `CommunityRecipes.tsx`.
10. **`userRecipesOff.test.tsx`**: fuori dalla cartella la raggiungono
    solo `nutrition/RecipesView.tsx` e `api/reads.ts`, e tutti e due
    chiedono prima l'interruttore; i componenti nuovi, spenti, non
    disegnano e non chiedono nulla.
11. **Le schede della sezione si chiedono di nuovo quando una ricetta del
    telefono va su MuW o ne esce** (visto nel simulatore: dopo «Publish» o
    «Remove from MuW» restavano quelle di prima fino a riaprire la pagina).
    `UserRecipesSection.tsx` guarda `usePublishedRecipes()` e richiama
    `reload` dell'elenco; un test lo copre.
12. **Spazio sopra «Publish» / «On MuW»** nella riga di «My recipes»
    (`MyRecipePublish.tsx`): il tasto toccava la foto della ricetta.
13. **Il foglio delle regole pubblica subito** («I agree», la prima
    volta); la domanda del testo «Publish this recipe?» arriva dalla
    seconda pubblicazione, come nella scelta 5 dell'utente.

**Aggiunte alla lista, ok del Coordinatore (fork 4) il 2026-12-05**:

- file **nuovi**: `m/nutrition/userRecipes/publishedRecipes.ts` (quale
  ricetta del telefono è pubblicata e con quale chiave: il tipo `MyRecipe`
  della parte B butta ogni campo che non conosce),
  `m/nutrition/userRecipes/MyRecipePublish.tsx` («Publish», «Update on
  MuW», «Remove from MuW» sulla riga di «My recipes»),
  `m/api/readsRecipes.test.ts` (sul modello di `readsSleep.test.ts`), coi
  loro test;
- `m/nutrition/userRecipes/MyRecipesList.tsx` e il suo test (parte B): una
  prop facoltativa per la riga, solo dopo «#2039 in `main`», nessun cambio
  per chi non la passa; `RecipeWizard.tsx` non si tocca;
- like e commenti sulla scheda: codice nuovo in `UserRecipeSheet.tsx` che
  riusa `useDrawingReactions`, `useDrawingComments`, `CommentsSheet` e
  `ReactionMark` senza modifiche; `feed/PostActions.tsx` non si tocca (un
  export mancante si chiede prima);
- da `nutrition/AddFoodSheet.tsx` solo l'import di `NutritionSheet`;
- **spostato a E, ok del coordinatore 12-05**: `this_app` in
  `packages/shared-types/fixtures/reads.json`, `TODAY_APP` in
  `services/api/tests/test_photo_posts.py` e la riga di
  `m/api/reads.test.ts`. L'app dice `recipes` solo a interruttore acceso
  (come `sleep` con `sleepPostsOn`): spenta è l'app di oggi, e il Feed non
  sa disegnare un post di ricetta prima della C2. In C1 entrano solo
  `m/api/reads.ts` e `m/api/readsRecipes.test.ts`.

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

**Stato della parte C2 (2026-12-05)**: sessione
`local_f79f3fce-4a03-4633-b402-b754e273d039`. Testi e scelte approvati
dall'utente (tabella sopra). Nessun codice e nessun ramo di codice: si
parte quando il Coordinatore scrive che la PR della C1 è in `main`; i due
file di `social/` solo dopo «#2019 in `main`» (TASK-466 EC). Poi ramo
`feat/TASK-564-c2-recipe-feed`, worktree `.claude/worktrees/task-564-c2`.
Foto dal simulatore della scheda del Feed e della voce del «+» all'utente
prima di «pronta» (turno dal Coordinatore).

Letto in `main` (`be6c5562`) e nel ramo della parte A:

- `isPhotoPost` resta `source === "photos"`: un post di ricetta non è
  preso per un post di sole foto, `feed/FeedRow.tsx` lo manda a
  `FeedPost` e il ramo sta lì, accanto a `PLAN_SOURCE` e `ROUTINE_SOURCE`.
  **`FeedRow.tsx` non si tocca.**
- La voce del «+» usa il segno `assets/ui/icons/utensils.png`, già in
  `main`: nessun file nuovo tra le immagini.
- Dopo una pubblicazione dal «+» il Feed rilegge con `onActivityPosted`
  di `AddToFeed`, che c'è già: `FeedScreen.tsx` non si tocca.
- In `social/DrawingCard.tsx` la ricetta entra tra i post senza corsa
  (`runless`, `posted`): niente numeri di una corsa, niente «Send to a
  friend», niente «Draw it near me»; al posto della striscia di foto, la
  stessa scheda del Feed.
- Il conto a porzione, la guardia `isRecipePosted`, la scheda, il passo di
  pubblicazione e l'elenco delle ricette già pubblicate si importano dalla
  parte C1 (accordo tra le due sessioni del 2026-12-05, nomi definitivi
  nella PR della C1); dalla parte B, senza toccarli, `RecipeWizard`,
  `useMyRecipes`, `isDraft`, `groupName`, `USER_RECIPES_ON`.

Test nuovi, oltre a quelli dei tre file nuovi:
`m/feed/AddToFeedRecipe.test.tsx`, `m/feed/addToFeedEntriesRecipe.test.ts`,
`m/feed/PostActionsRecipe.test.tsx`, `m/social/DrawingCardRecipe.test.tsx`,
`m/social/DrawingsGridRecipe.test.tsx`.

**Aggiunte alla lista, ok del Coordinatore (fork 4) il 2026-12-05** (la
lista qui sopra e i test nuovi approvati come scritti; il turno su
`PostActions.tsx` si chiede al momento) — due file fuori dalla lista:

- `m/social/DrawingsGrid.tsx`: la casella della griglia del profilo è lì
  (`DrawingCell`), non in `DrawingCard.tsx`; senza un ramo una ricetta
  esce come una corsa vuota. Un import e un ramo che monta
  `RecipeGridTile`. È nella #2019 aperta: solo dopo «#2019 in `main`».
- `m/feed/PostActions.tsx`: una condizione accanto a `isPhotoPost` e
  `isSleepPost`. Oggi «Share» esce su ogni post proprio che non è foto o
  sonno (per una ricetta aprirebbe «Poster and video» di una corsa) e sui
  post altrui offre «Send to a friend», che dà 404 fino alla parte D.
  `PostShareSheet.tsx` non si tocca. **La parte D toglie la condizione.**

**Codice della parte C2 (2026-12-05, sera)**: dopo «564 C1 in `main`»
(`61a02eb9`), ramo `feat/TASK-564-c2-recipe-feed`, PR #2099 in bozza
(`b03e080d`), 25 file. Nomi: `recipeOfPost`, `postedRecipeOf`,
`recipePostLine`, `RecipePostTile`, `RecipePost` in
`m/feed/RecipePost.tsx`; `RecipePostFlow` in `m/feed/RecipePostFlow.tsx`;
`RecipeGridTile` in `m/social/RecipeGridTile.tsx`. Decisioni prese quella
sera, tutte col Coordinatore (fork 4):

- **«Share» sotto un post di ricetta non è nascosto: offre solo «Send to a
  friend»**, anche sul proprio post (scelta n. 4 dell'utente nella parte 0;
  la scelta 3 qui sopra valeva «finché la ricetta non si può mandare in
  chat», e la D1 è in `main`). Senza i messaggi «Share» non c'è. Niente
  «Poster and video», «Share link», «Photo with track»: una ricetta non ha
  una linea. Cambia solo `m/feed/PostActions.tsx`; `PostShareSheet.tsx`
  non è toccato. Alla parte D non resta niente da togliere lì.
- **Prop opzionale `onGone`** su `NutritionSheet`
  (`m/nutrition/AddFoodSheet.tsx`) e su `RecipeWizard`
  (`m/nutrition/userRecipes/RecipeWizard.tsx`), due file fuori lista con
  l'ok di fork 4: il foglio è sparito dallo schermo (`onHidden` su
  Android, `onDismiss` su iOS). Nel «+» la pubblicazione si apre solo
  allora: su iOS un foglio aperto mentre un altro si chiude non si vede.
  Chi non la passa ha il foglio di prima (test
  `m/nutrition/userRecipes/RecipeWizardGone.test.tsx`). Deciso
  dall'agente su delega dell'utente; niente attesa a tempo.
- `m/nutrition/userRecipes/userRecipesOff.test.tsx` (ok di fork 4): tre
  righe nell'elenco dei file che raggiungono la cartella,
  `src/feed/AddToFeed.tsx`, `src/feed/RecipePost.tsx`,
  `src/feed/RecipePostFlow.tsx`, ognuno chiede prima l'interruttore.
- **Difetto trovato in `main`**: `readsActivity` in `m/api/drawings.ts`
  rifiuta un post con `source: "recipe"` e `activity: null` (così lo manda
  il server), quindi a interruttore acceso `isFeedPage` rifiuterebbe
  l'intera pagina del Feed con dentro una ricetta, e così la griglia del
  profilo e `GET /drawings/{id}`. La correzione **non è nella C2**: va
  nella PR `fix/TASK-564-recipe-post-reader` della parte D. Fino a «lettore
  ricette in `main`» quattro test della #2099 sono rossi apposta (il post
  realistico in `m/feed/RecipePost.test.tsx`, i tre di
  `m/social/DrawingCardRecipe.test.tsx`).
- La casella della griglia del profilo legge il nome della ricetta nella
  sua etichetta per lo screen reader, non il giorno del post.
- **Prova nel simulatore (2026-12-05 sera, turno dato da fork 4)**: iPhone
  17e, Expo Go, API e database usa-e-getta sul Mac, interruttore acceso
  solo in una copia locale. Visto: la scheda nel Feed, la pagina della
  ricetta al tocco, «Share» con il solo «Send to a friend», la voce
  «Recipe» in fondo al «+», la guida dentro il «+» con la foto, e il
  passaggio guida → regole → «Your recipe is on MuW.» → Feed riletto con
  la ricetta nuova in cima: `onGone` regge su iOS. Poi il riquadro nella
  griglia del proprio profilo e di un altro autore, e la pagina del post
  aperta dalla griglia. Foto in `out/TASK-564/c2/` (11, non nel
  repository), mandate all'utente come informazione.
- Due difetti trovati con la prova e corretti nella #2099:
  1. accanto al nome dell'autore di una ricetta compariva l'emoji della
     corsa (`postSport` prende la corsa quando il post non ha sport, e una
     ricetta arriva con `activity: null`). Ora un post-ricetta non ha
     emoji (`m/feed/FeedPost.tsx`, test in `m/feed/RecipePost.test.tsx`).
     Deciso dall'agente su delega dell'utente: una ricetta non è uno sport;
  2. sul profilo di **un altro** autore il riquadro restava senza
     copertina: `RecipeGridTile` leggeva indirizzo dell'API e token dalla
     porta dei follow (`useFollowsDoor`), che `screens/ProfileLayer.tsx`
     dà solo a «Profile», non alla pagina di un membro (`PeopleScreen`).
     Ora la copertina passa dalla porta dei disegni (`thumbSource` /
     `photoSource` di `useDrawingsDoor`), la stessa da cui la griglia legge
     la sua pagina e `DrawingCard` la copertina; se la miniatura non si
     legge, la foto intera una volta. Il test della griglia ora monta la
     griglia come sul profilo di un membro, senza porta dei follow.
- Visto e **non** toccato (fuori dalla C2, per fork 4 / parte E):
  - `FirstPhoto` in `m/social/DrawingsGrid.tsx` (il post di sole foto
    nella griglia) legge allo stesso modo da `useFollowsDoor`: sul profilo
    di un altro autore avrebbe lo stesso buio. Non provato nel simulatore;
  - la pagina di un post aperta dal profilo mostra in alto la mappa anche
    per una ricetta (come per un piano o una routine): una mappa vuota
    sull'Italia;
  - le foto di una ricetta compaiono anche nella scheda «Photos» del
    profilo, come le foto di ogni post;
  - sul proprio profilo il riquadro «Your first drawing» resta finché non
    c'è una corsa, anche con una ricetta pubblicata (una ricetta non è un
    disegno: sembra giusto così).
- `main` unito nel ramo dopo «lettore ricette in `main`» (#2097,
  5d68a771): i quattro test rossi apposta ora passano;
  `userRecipesOff.test.tsx` tiene le righe della C2 e quella della parte D
  (`src/messages/MessageRecipe.tsx`).
- **Parte C2 fatta il 2026-12-05**: PR #2099 unita in `main` (a0163ba1)
  dal Coordinatore, a CI verde, 25 file tutti in `apps/mobile/src/`.
  Resta spenta dietro `USER_RECIPES_ON` fino alla parte E; entra nell'OTA
  38 senza cambiare l'app di oggi. Restano, non della C2: i quattro punti
  «visto e non toccato» qui sopra (nella lista della parte E), la prova
  sul telefono vero e l'accensione.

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

**Stato della parte D (2026-12-05)**: sessione
`local_0714fbb7-c276-4c0a-9804-d0f164aa2c74`, due PR, ognuna col suo
cancello aperto dal Coordinatore (fork 4).

- **D1 — server = PR #2073** (`feat/TASK-564-d1-recipe-message`, da
  `origin/main` `9e3f6f87`, quello che ha la parte A). File:
  `messages.py`, `test_message_posts.py`, `shared-types/src/index.ts`,
  `fixtures/message-post.json`; fuori lista, col sì di fork 4:
  `fixtures/message-post-plan.json` (una riga: il campo nuovo a `null`,
  perché il test del server vuole nell'esempio gli stessi campi di
  `PostCardBody`) e i nuovi `fixtures/message-post-recipe.json` e
  `test/message-post-recipe.test.ts`. Nessuna migrazione, niente
  `schemas.py`, niente motore. In locale: `test_message_posts.py` 21
  verdi (5 nuovi), `ruff` e `black` puliti, `tsc` di `shared-types`
  pulito. Documento: `API.md`, «Un post in un messaggio».
- **Decisioni della D1** (dell'agente su delega dell'utente; precisazione
  di ADR-0442, da riportare nella sua voce):
  1. si manda solo una ricetta **pubblicata** (`published_at` pieno):
     quella senza foto è `404` anche per chi l'ha scritta, e una ricetta
     rimasta senza foto dopo l'invio dà «non più disponibile» a tutti;
  2. la scheda ha `source = "recipe"`, `name` = nome della ricetta e il
     campo nuovo facoltativo `cover` (`url` con versione, `width`,
     `height`): la prima foto per posto, come dice `recipe_posts.py`.
     Scartato riusare `PhotoBody` (porta posto e `outfit_tags`, che alla
     scheda non servono);
  3. `activity` della scheda dice `recipe`: il campo è obbligatorio dal
     TASK-455 e una ricetta non ha uno sport; l'app guarda `source`;
  4. chi la riceve lo decide `Reads.drawings_sql()` della parte A (la
     parola `recipes`): nessun controllo nuovo in `messages.py`.
- **D1 unita il 2026-12-05: #2073 = `5bec525f`.** Sul server con lo step
  44 del Coordinatore (sì dell'utente).
- **D2 — app = PR #2098, unita il 2026-12-05 = `29a191cc`** (`feat/TASK-564-d2-recipe-chat-card`, da
  `origin/main` `61a02eb9`, quello che ha 562 B2, 561 fetta 4 e 564 C1).
  Tutto dietro `USER_RECIPES_ON` (ancora `false`). Lista approvata da
  fork 4 il 2026-12-05, 15 file:
  - `messages/messagePost.ts` (+ test): `postByline` dice «Recipe by
    {name}» per una ricetta; `postCover(card, apiUrl, token, apiKey?)` dà
    la sorgente della copertina con le intestazioni delle foto di un post,
    `null` per ogni altro post;
  - `messages/PostCard.tsx` (+ test): la copertina al posto della linea
    disegnata (`testID` `message-post-cover`), nome, autore, tipo;
  - `messages/MessageMedia.tsx`: una riga, indirizzo e token arrivano alla
    scheda;
  - `messages/MessageRecipe.tsx` (**nuovo**, + test): `opensRecipe(card)`
    (`USER_RECIPES_ON` e `source === "recipe"`), `recipeOfDrawing(drawing)`
    (un `CommunityRecipe` dalla risposta di `GET /drawings/{id}`) e il
    componente che legge il post e apre `UserRecipeSheet` della C1; un
    post sparito dice «This post is no longer available.»;
  - `messages/ConversationScreen.tsx`: il ramo piccolo in `postOpener`
    (una ricetta apre `MessageRecipe`, ogni altro post la mappa);
  - `nutrition/userRecipes/MyRecipePublish.tsx` (+ test): «Send it to a
    friend» sotto «Your recipe is on MuW.» (`testID` `publish-send`), solo
    per chi può scrivere messaggi; apre `messages/SendToFriend.tsx` (usato,
    non toccato) col post appena pubblicato;
  - `nutrition/userRecipes/userRecipesOff.test.tsx`: `MessageRecipe.tsx`
    entra nell'elenco dei file che raggiungono la cartella (chiede prima
    l'interruttore);
  - `i18n/{it,fr,de,es}.ts`: un blocco «TASK-564 part D» col solo «Send it
    to a friend», accanto al blocco della C1.
- **Il lettore dei post di ricetta = PR #2097, unita il 2026-12-05 =
  `5d68a771`**
  (`fix/TASK-564-recipe-post-reader`, da `origin/main` `8721b3b7`; PR a
  parte per decisione di fork 4, così C2 e D2 non dipendono l'una
  dall'altra). Difetto trovato scrivendo la D2: su `main` `readsActivity`
  in `m/api/drawings.ts` lasciava passare `activity: null` solo per foto,
  piano, routine e sonno, quindi `isDrawing` e `isDrawingDetail`
  rifiutavano un post di ricetta: `GET /drawings/{id}` illeggibile e una
  pagina del Feed con dentro una ricetta rifiutata **intera**
  (`isFeedPage` vuole ogni post leggibile). Tre file: `api/drawings.ts`
  (`|| body.source === RECIPE_SOURCE`), `api/drawings.test.ts`,
  `api/feed.test.ts`. Nessun effetto oggi: l'app non dice `recipes`. La
  #2098 è rimasta in bozza, con un test rosso, finché la #2097 non è
  entrata in `main` ed è stata unita nel ramo.
- **Decisioni della D2** (dell'agente su delega dell'utente):
  1. il tocco sulla scheda in chat apre la **scheda intera** della
     ricetta (`UserRecipeSheet` della C1), non la mappa: una ricetta non
     ha un disegno. Scartato aprire la pagina del post del Feed (è della
     C2, non ancora in `main`);
  2. la scheda si legge con `GET /drawings/{id}` al momento del tocco,
     coi permessi di chi legge: niente copia della ricetta nel messaggio;
  3. la copertina usa la miniatura delle foto dei post
     (`drawingThumbSource`, TASK-503), stesso lato della linea disegnata;
  4. il tasto dopo la pubblicazione c'è solo per chi può scrivere messaggi
     (accesso fatto e messaggi disponibili), come «Send to a friend»
     altrove.
- **Fuori dalla D2** (fork 4, 2026-12-05): «Share» sotto un post di
  ricetta nel Feed lo fa la **C2** — su una ricetta offre soltanto «Send
  to a friend» (scelta n. 4 dell'utente), niente terza PR; le foto del
  simulatore della scheda in chat e del tasto vanno nella **parte E**,
  prima dell'accensione, con una prova con una ricetta vera nel Feed e in
  chat.
- In locale (D2), dopo l'unione di `main` con la #2097: 9 file di test,
  105 test verdi, `tsc`, Prettier ed eslint puliti; `a11y/radioChecked` e
  `tabs/TabSwipeOwners` verdi. CI verde alla testa `bde8db47`.
- **Parte D chiusa il 2026-12-05.** Tre PR in `main`: D1 #2073
  (`5bec525f`), il lettore #2097 (`5d68a771`), D2 #2098 (`29a191cc`).
  Tutto spento dietro `USER_RECIPES_ON`. Resta, non di questa parte: la
  D1 sul server (step 44 del Coordinatore), l'OTA 38 con la funzione
  spenta (Coordinatore, sì dell'utente), e nella **parte E**, prima
  dell'accensione, le foto del simulatore della scheda in chat e del
  tasto e una prova con una ricetta vera nel Feed e in chat.

### E — Accensione

- `m/nutrition/userRecipes/userRecipesOn.ts` a `true`
- Con l'interruttore l'app comincia a dire `recipes`: nella stessa PR
  `packages/shared-types/fixtures/reads.json` (`this_app` con `recipes`),
  `services/api/tests/test_photo_posts.py` (`TODAY_APP` senza `recipes`,
  `test_the_app_of_today_reads_everything` di nuovo su `EVERYTHING`) e la
  riga di `m/api/reads.test.ts` (spostati qui dalla C1, ok del
  Coordinatore il 2026-12-05)
- Solo dopo: A e D sul server, B0 in `main` e sul sito, le foto del
  simulatore viste dall'utente, la nota per l'App Store qui sotto
  controllata. OTA dal Coordinatore, col sì dell'utente.

#### Condizioni dalla scansione del 2026-12-05 (pomeriggio)

Dal Coordinatore (fork 4), da `out/scan-2026-12-05/PROPOSTE.md`, «Da
passare ai task aperti»; sì dell'utente alla scansione alle 12:12Z.

1. **Prima dell'accensione — le ricette scritte sul telefono si possono
   perdere o mescolare** (`m/nutrition/userRecipes/myRecipesStore.ts`,
   `saveMyRecipes`, righe 93–101 su `main` `8f1765ff`). Due cose:
   - la scrittura non è atomica: `file.create({ overwrite: true })` vuota
     il file e solo dopo `file.write(...)` lo riempie. Se l'app viene
     chiusa in mezzo resta un file vuoto; `loadMyRecipes` allora non
     riesce a leggerlo e risponde «nessuna ricetta», e il salvataggio dopo
     ci scrive sopra;
   - il file è uno solo per il telefono, non uno per account: chi entra
     con un altro account trova le ricette del primo e le può pubblicare a
     suo nome (contro TASK-507 / ADR-0406, «i dati del telefono restano di
     chi li ha fatti»).

   Passata dal Coordinatore alla sessione della parte C1, che l'ha
   confermata su `main` (`61a02eb9`) e la corregge in una PR piccola,
   **C1b** (salvataggio sicuro; lista dei file al Coordinatore): va in
   `main` prima dell'interruttore.

   **Stato della C1b (2026-12-05)**: **PR #2103**, branch
   `fix/TASK-564-c1b-recipes-safe-save`, otto file in
   `m/nutrition/userRecipes/` approvati dal Coordinatore, tutto ancora
   dietro `USER_RECIPES_ON` (`false`). Deciso dall'agente su delega
   dell'utente, sulla strada dell'ADR-0446 (TASK-566):
   - `myRecipesStore.ts` (le ricette scritte) e `savedRecipes.ts` (le
     copie salvate delle ricette altrui: stesso difetto, trovato scrivendo
     la C1b) leggono e scrivono con `ownedKept`: copia accanto al file e
     un file per account (`nutrition-my-recipes.<id>.json`,
     `nutrition-saved-recipes.<id>.json`);
   - `useMyRecipes.ts` e `savedRecipes.ts` dimenticano quello che hanno
     letto quando entra un altro account, o nessuno (`onOwnerChange`): le
     pagine seguono chi è entrato;
   - `publishedRecipes.ts` (cosa è su MuW) scrive con `keptDocument`:
     resta un file del telefono, perché ogni riga ha già il suo account;
   - `keepRecipePhoto` resta com'è: una foto ha un nome nuovo che la
     ricetta elenca solo dopo, quindi una scrittura interrotta non perde
     nulla;
   - **il file unico di prima** passa al primo account che lo legge
     (`ownedFile`, come corpo, sci e yoga), contatore compreso; le foto
     non si spostano. Con nessuno entrato le ricette sono del telefono e
     passano al primo che entra. A vista: chi esce dall'account vede «My
     recipes» e le salvate vuote finché non rientra, e un secondo account
     parte da zero (detto all'utente dal Coordinatore).

   In locale: i test della cartella, di `storage` e di `account` verdi (23
   suite, 228 test), `tsc`, ESLint e Prettier puliti sui file toccati.
   **#2103 unita in `main` il 2026-12-05 (`094bc8ce`): condizione 1 a
   posto.** La C1c (punto 3) dimentica anche le copie salvate dell'account.
2. **Prima dell'accensione — l'app deve saper leggere un post di
   ricetta**: la PR piccola `fix/TASK-564-recipe-post-reader`
   (`m/api/drawings.ts`, trovata dalla D2; stato nella sezione della D2)
   in `main`.
3. **Prima dell'accensione — C1c: dimenticare le ricette di un account
   cancellato** (aggiunta del Coordinatore, 2026-12-05). Quando un
   account viene cancellato, o il suo numero passa a un altro,
   `forgetPhoneDataOf` (`m/account/phoneOwners.ts`) toglie dal telefono
   tutto quello che era suo; le ricette scritte e le copie salvate, con le
   loro foto, oggi non sono nell'elenco. Viene dopo la C1b (che dà a ogni
   account il suo file) e parte dopo «C2 e D2 in `main`»; sessione C1,
   lista dei file al Coordinatore.

   **Stato della C1c (2026-12-05)**: **PR #2110**, branch
   `fix/TASK-564-c1c-forget-account-recipes`, sette file approvati dal
   Coordinatore (`m/account/phoneOwners.ts` e il suo test; nuovi
   `m/nutrition/userRecipes/forgetRecipesOf.ts` e test;
   `publishedRecipes.ts` e test; `userRecipesOff.test.tsx`), ancora dietro
   `USER_RECIPES_ON` (`false`). Deciso dall'agente su delega dell'utente
   (ADR-0442 con ADR-0406):
   - `forgetPhoneDataOf` chiama `forgetRecipesOf(owner)`, che toglie le
     ricette scritte dall'account e la loro copia, le foto che elencano
     (lette dal file e dalla copia prima di cancellarli), le copie salvate
     e la loro copia, e le righe di `publishedRecipes` di quell'account
     (`forgetPublishedOf`); a MuW non si chiede nulla;
   - **non chiede l'interruttore**: quello che un telefono ha tenuto a
     funzione accesa va via comunque. Per questo `account/phoneOwners.ts`
     è l'unico file nell'elenco di `userRecipesOff.test.tsx` che raggiunge
     la cartella senza chiedere `USER_RECIPES_ON`;
   - se l'account è ancora quello entrato, anche quello che le pagine
     avevano letto viene dimenticato, così il salvataggio dopo non
     riscrive le ricette di prima;
   - le ricette scritte con nessuno entrato non sono dell'account e
     restano;
   - se file e copia delle ricette sono tutti e due illeggibili, le foto
     di quell'account non si sanno più distinguere (due account hanno
     entrambi «mine-1»): restano sul telefono, senza nessuna ricetta che
     le mostri. Nessun file o foto di un altro account viene toccato
     (test chiesto dal Coordinatore).

   In locale: i test della cartella, di `storage` e di `account` e i 12
   controlli su tutto il codice dell'app verdi, `tsc`, ESLint e Prettier
   puliti sui file toccati. **#2110 unita in `main` il 2026-12-05
   (`bed23328`): condizione 3 a posto**, `USER_RECIPES_ON` ancora `false`.
4. **Dopo, non ferma l'accensione — `GET /recipes` legge tutte le ricette
   a ogni pagina** (`recipe_posts.py`, `community`, righe 468–528 su
   `main` `8f1765ff`; letto il 2026-12-05, **non misurato**: nessuna
   prova su un database).
   - L'ordine è fatto in SQL, non in Python, e le pagine sono a cursore
     con `LIMIT`: il server non carica l'elenco in memoria.
   - Ma la prima chiave dell'ordine è «è nella lingua chiesta?»
     (`(d.recipe ->> 'language' = …)::int`), che cambia a ogni richiesta:
     l'indice della `0106` (`drawings_recipes_idx`, `published_at DESC, id
     DESC` sulle righe con `recipe`) trova le ricette ma non può dare
     quell'ordine, e nemmeno la condizione del cursore lo può usare. Ogni
     pagina, anche la seconda e le successive, legge **tutte** le ricette
     pubblicate, apre il `jsonb` di ognuna per la lingua (e per il gruppo,
     se chiesto), controlla blocchi e ricette nascoste riga per riga, e
     tiene le prime 21.
   - Stima, da leggere come ordine di grandezza: uno o due centesimi di
     millisecondo per ricetta letta, quindi con qualche migliaio di
     ricette decine di millisecondi a pagina; da decine di migliaia in su
     diventano centinaia. All'accensione le ricette sono zero.
   - **Soglia per riaprirla**: quando le ricette pubblicate passano le
     2000, o `GET /recipes` supera i 150 ms nel registro delle richieste,
     un `EXPLAIN (ANALYZE, BUFFERS)` in sola lettura sul server
     (Coordinatore).
   - **Correzione proposta** (una PR piccola del server, lista dei file al
     Coordinatore prima): due letture in fila al posto di una. Prima le
     ricette nella lingua chiesta, poi le altre, ognuna ordinata per
     `published_at DESC, id DESC` e fermata dal `LIMIT`; il cursore porta
     già la fase (`1-…` / `0-…`), quindi il contratto non cambia. La fase
     «le altre» usa l'indice di oggi; per la fase «nella lingua» serve un
     indice in più su `((recipe ->> 'language'), published_at DESC, id
     DESC)` per le righe con `recipe` (una migrazione, numero dal
     Coordinatore). Senza la migrazione la riscrittura aiuta già le lingue
     più usate, che si fermano presto; una lingua rara continuerebbe a
     scorrere tutto.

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

### B0 — testi approvati dall'utente (2026-12-05)

**Fatta il 2026-12-05**: PR #2051 (`feat/TASK-564-b0-privacy`, sessione
`local_754cde16`) in `main` a `8a18a85e`, unita dal Coordinatore (fork 4).
Solo testo, tutto resta spento. Il turno sui file di privacy, dato dal
Coordinatore lo stesso giorno, è tornato libero al merge (passato alla
533 D).

- File: i cinque `about/content/*.ts`, `about/documents.test.ts` (un test
  nuovo per le cinque lingue; le righe «On your phone only» del test di
  TASK-489 M4 seguono il testo nuovo), `site/privacy/**` e, fuori dalla
  lista di partenza, `about/AboutPage.test.tsx` con l'ok del Coordinatore:
  due righe, la pagina legge la data dei termini. Chi cambia di nuovo la
  data dei termini tocca anche quel file (la prima CI è caduta lì).
- **Resta per la parte E**: copiare `site/privacy/**` online (passo del
  Coordinatore col sì dell'utente; se prima serve copiare la privacy per
  un'altra frase, da uno SHA precedente a `8a18a85e`) e il controllo delle
  schede degli store, qui sotto. Il criterio «in `main` e sul sito prima
  dell'accensione» è a metà: `main` sì, sito no.

L'utente ha visto italiano e inglese in una sola domanda e ha scelto «Sì,
con riga allergie» il 2026-12-05: i due paragrafi come proposti, più
l'ultima frase dei termini sulle allergie (proposta dall'agente, non era
tra le regole della scelta 5). Tedesco, spagnolo e francese sono scritti
da MuW con lo stesso contenuto, come per gli altri testi del task.

- **Privacy**: un paragrafo nuovo in fondo alla sezione «Nutrition»
  (dopo «Add from a photo»); la riga «On your phone only» di «Where your
  data is and for how long» prende l'eccezione tra parentesi. La data
  della privacy era già il 5 dicembre 2026.
- **Termini**: un paragrafo nuovo in fondo a «What you publish»; la data
  dei termini passa dal 4 al 5 dicembre 2026.
- **Sito**: `site/privacy/**` rifatto con `make_privacy.mjs`. Sul sito non
  c'è una copia dei termini: niente da rifare lì.
- Rispetto alla proposta di sopra: «username» e «profile picture» come nel
  resto del documento (il server mostra `author.username`), la lingua
  della ricetta tra i dati tenuti, «There is no «Followers» or «Only
  me»», la frase sulle foto con le parole già usate per i post «Photos
  only», il giorno delle regole accettate. Nei termini: il filtro di
  parole su nome, righe a mano e passi (parte A, 422 `comment_rejected`),
  le calorie come stima sui soli ingredienti dell'elenco (scelta 2).

| Dove | English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|---|
| Privacy, «Nutrition» | A recipe you write in «Nutrition» stays on your phone, with its photos, until you publish it. When you publish it, it goes to our server: its name, category, servings, times, the language it is written in, ingredients, steps and photos. The photos are kept resized, without the data your phone adds to them, such as where and when they were taken. Every member sees it, with your username and your profile picture: in the Feed, in «Community recipes», on your profile and in the chats where someone sends it. There is no «Followers» or «Only me». The first time you publish a recipe you accept the recipe rules: we keep the day you did on your account. Deleting the recipe or your account deletes it and its photos from our server. Whoever sees your recipe can save a copy among their own: the copy stays on their phone, with your username, even after you delete the recipe. | Una ricetta che scrivi in «Alimentazione» resta sul tuo telefono, con le sue foto, finché non la pubblichi. Quando la pubblichi arriva al nostro server: il nome, la categoria, le porzioni, i tempi, la lingua in cui è scritta, gli ingredienti, i passi e le foto. Le foto sono ridotte e senza i dati che il telefono aggiunge, come dove e quando sono state scattate. La vedono tutti gli iscritti, con il tuo nome utente e la tua foto del profilo: nel Feed, in «Ricette degli utenti», sul tuo profilo e nelle chat in cui qualcuno la manda. Non c'è «Follower» né «Solo io». La prima volta che pubblichi una ricetta accetti le regole delle ricette: teniamo sul tuo account il giorno in cui l'hai fatto. Se cancelli la ricetta o elimini l'account, la ricetta e le sue foto vengono cancellate dal nostro server. Chi vede la tua ricetta può salvarne una copia tra le sue: la copia resta sul suo telefono, con il tuo nome utente, anche dopo che hai cancellato la ricetta. | Ein Rezept, das du in «Ernährung» schreibst, bleibt mit seinen Fotos auf deinem Handy, bis du es veröffentlichst. Wenn du es veröffentlichst, kommt es auf unseren Server: sein Name, die Kategorie, die Portionen, die Zeiten, die Sprache, in der es geschrieben ist, die Zutaten, die Schritte und die Fotos. Die Fotos werden verkleinert gespeichert, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann sie aufgenommen wurden. Alle Mitglieder sehen es, mit deinem Benutzernamen und deinem Profilbild: im Feed, in «Rezepte der Community», in deinem Profil und in den Chats, in denen jemand es sendet. «Follower» oder «Nur ich» gibt es nicht. Wenn du zum ersten Mal ein Rezept veröffentlichst, nimmst du die Rezeptregeln an: Wir speichern in deinem Konto den Tag, an dem du es getan hast. Löschst du das Rezept oder dein Konto, werden das Rezept und seine Fotos von unserem Server gelöscht. Wer dein Rezept sieht, kann eine Kopie bei seinen eigenen speichern: Die Kopie bleibt auf seinem Handy, mit deinem Benutzernamen, auch nachdem du das Rezept gelöscht hast. | Una receta que escribes en «Nutrición» se queda en tu teléfono, con sus fotos, hasta que la publicas. Cuando la publicas llega a nuestro servidor: el nombre, la categoría, las raciones, los tiempos, el idioma en que está escrita, los ingredientes, los pasos y las fotos. Las fotos se guardan reducidas, sin los datos que tu teléfono les añade, como dónde y cuándo se hicieron. La ven todos los miembros, con tu nombre de usuario y tu foto de perfil: en el Feed, en «Recetas de la comunidad», en tu perfil y en los chats donde alguien la envía. No hay «Seguidores» ni «Solo yo». La primera vez que publicas una receta aceptas las reglas de las recetas: guardamos en tu cuenta el día en que lo hiciste. Si borras la receta o eliminas tu cuenta, la receta y sus fotos se borran de nuestro servidor. Quien ve tu receta puede guardar una copia entre las suyas: la copia se queda en su teléfono, con tu nombre de usuario, incluso después de que borres la receta. | Une recette que tu écris dans «Nutrition» reste sur ton téléphone, avec ses photos, jusqu'à ce que tu la publies. Quand tu la publies, elle arrive sur notre serveur : son nom, sa catégorie, les portions, les temps, la langue dans laquelle elle est écrite, les ingrédients, les étapes et les photos. Les photos sont gardées réduites, sans les données que ton téléphone y ajoute, comme le lieu et le moment où elles ont été prises. Tous les membres la voient, avec ton nom d'utilisateur et ta photo de profil : dans le Feed, dans «Recettes de la communauté», sur ton profil et dans les chats où quelqu'un l'envoie. Il n'y a ni «Abonnés» ni «Moi seulement». La première fois que tu publies une recette, tu acceptes les règles des recettes : nous gardons sur ton compte le jour où tu l'as fait. Si tu supprimes la recette ou ton compte, la recette et ses photos sont effacées de notre serveur. Toute personne qui voit ta recette peut en enregistrer une copie parmi les siennes : la copie reste sur son téléphone, avec ton nom d'utilisateur, même après que tu as supprimé la recette. |
| Privacy, «On your phone only» | what you write in «Nutrition» (except a recipe you publish) and the photos of your meals. | quello che scrivi in «Alimentazione» (tranne una ricetta che pubblichi) e le foto dei tuoi pasti. | was du in «Ernährung» einträgst (außer einem Rezept, das du veröffentlichst) und die Fotos deiner Mahlzeiten. | lo que escribes en «Nutrición» (salvo una receta que publicas) y las fotos de tus comidas. | ce que tu écris dans «Nutrition» (sauf une recette que tu publies) et les photos de tes repas. |
| Termini, «What you publish» | A recipe you publish, with its photos, must be your own: nothing copied from websites or books. No offensive content and no promises about health or diets. You accept these rules in the app the first time you publish a recipe. The word filter also reads a recipe's name, the ingredients you type by hand and its steps. MuW does not check users' recipes before they appear, nor their ingredients, quantities or times; the calories the app shows are an estimate, worked out only from the ingredients picked from the food list. We may hide a recipe that is reported. If you have an allergy or an intolerance, check the ingredients yourself. | Una ricetta che pubblichi, con le sue foto, deve essere tua: niente copiato da siti o libri. Niente contenuti offensivi e niente promesse di salute o di dieta. Accetti queste regole nell'app la prima volta che pubblichi una ricetta. Il filtro di parole legge anche il nome della ricetta, gli ingredienti scritti a mano e i passi. MuW non controlla le ricette degli utenti prima che escano, né i loro ingredienti, le quantità o i tempi; le calorie che l'app mostra sono una stima, calcolata solo sugli ingredienti scelti dall'elenco dei cibi. Possiamo nascondere una ricetta segnalata. Se hai un'allergia o un'intolleranza, controlla tu gli ingredienti. | Ein Rezept, das du veröffentlichst, muss mit seinen Fotos dein eigenes sein: nichts von Websites oder aus Büchern Kopiertes. Keine beleidigenden Inhalte und keine Gesundheits- oder Diätversprechen. Diese Regeln nimmst du in der App an, wenn du zum ersten Mal ein Rezept veröffentlichst. Der Wortfilter liest auch den Namen des Rezepts, die von Hand geschriebenen Zutaten und die Schritte. MuW prüft die Rezepte der Nutzer nicht, bevor sie erscheinen, auch nicht ihre Zutaten, Mengen oder Zeiten; die Kalorien, die die App anzeigt, sind eine Schätzung, nur aus den Zutaten berechnet, die aus der Lebensmittelliste gewählt wurden. Ein gemeldetes Rezept können wir verbergen. Wenn du eine Allergie oder eine Unverträglichkeit hast, prüfe die Zutaten selbst. | Una receta que publicas, con sus fotos, debe ser tuya: nada copiado de webs o libros. Nada de contenido ofensivo ni de promesas de salud o de dieta. Aceptas estas reglas en la app la primera vez que publicas una receta. El filtro de palabras lee también el nombre de la receta, los ingredientes escritos a mano y los pasos. MuW no revisa las recetas de los usuarios antes de que aparezcan, ni sus ingredientes, cantidades o tiempos; las calorías que muestra la app son una estimación, calculada solo con los ingredientes elegidos de la lista de alimentos. Podemos ocultar una receta denunciada. Si tienes una alergia o una intolerancia, comprueba tú los ingredientes. | Une recette que tu publies, avec ses photos, doit être la tienne : rien de copié sur des sites ou dans des livres. Pas de contenu offensant ni de promesses de santé ou de régime. Tu acceptes ces règles dans l'app la première fois que tu publies une recette. Le filtre de mots lit aussi le nom de la recette, les ingrédients écrits à la main et les étapes. MuW ne vérifie pas les recettes des utilisateurs avant leur parution, ni leurs ingrédients, leurs quantités ou leurs temps ; les calories affichées par l'app sont une estimation, calculée seulement à partir des ingrédients choisis dans la liste des aliments. Nous pouvons masquer une recette signalée. Si tu as une allergie ou une intolérance, vérifie toi-même les ingrédients. |

Da ricordare all'accensione (parte E): la nota per l'App Store qui sotto
chiede di controllare «App Privacy» e «Sicurezza dei dati». Il sito online
lo copia il Coordinatore col sì dell'utente, e **solo all'accensione**
(fork 4, 2026-12-05): prima il sito prometterebbe una cosa che l'app non
ha ancora.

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
- [x] Una ricetta mandata a un amico esce in chat con nome e copertina e
      si apre (parte D, nei test; la prova con una ricetta vera è della
      parte E).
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

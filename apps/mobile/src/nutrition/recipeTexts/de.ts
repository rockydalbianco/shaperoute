import type { RecipeTexts } from "../recipeTexts";

/**
 * The recipes of MuW in German (TASK-489 part L, ADR-0397): written by
 * MuW, under each recipe's id (recipes.ts). The steps never name the
 * grams: the user can change them.
 */
export const DE: RecipeTexts = {
  "porridge-banana-walnuts": {
    name: "Porridge mit Banane und Walnüssen",
    steps: [
      "Gib die Haferflocken und die Milch mit einer Prise Salz in einen kleinen Topf.",
      "Bring alles leicht zum Kochen und lass es bei niedriger Hitze unter Rühren köcheln, bis der Porridge cremig ist.",
      "Fülle ihn in eine Schale und gib die Banane in Scheiben, die grob gehackten Walnüsse und den Honig darauf.",
    ],
  },
  "greek-yogurt-berries-granola": {
    name: "Griechischer Joghurt mit Beeren und Granola",
    steps: [
      "Gib den Joghurt in eine Schale.",
      "Wasche die Beeren, tupfe sie trocken und verteile sie auf dem Joghurt.",
      "Gib das Granola erst zum Schluss dazu, damit es knusprig bleibt, und träufle etwas Honig darüber.",
    ],
  },
  "scrambled-eggs-wholemeal-toast": {
    name: "Rührei auf Vollkornbrot",
    steps: [
      "Verquirle die Eier in einer Schüssel mit einer Prise Salz.",
      "Lass die Butter in einer Pfanne bei niedriger Hitze schmelzen, gieße die Eier hinein und rühre langsam, bis sie cremig sind: Nimm sie vom Herd, bevor sie trocken werden.",
      "Toaste das Brot, gib das Rührei mit etwas frisch gemahlenem Pfeffer darauf und serviere es mit der Tomate in Scheiben.",
    ],
  },
  "pasta-tomato": {
    name: "Pasta mit Tomatensauce",
    steps: [
      "Erhitze das Öl mit dem angedrückten Knoblauch eine Minute lang bei niedriger Hitze in einer Pfanne.",
      "Gib die passierten Tomaten und eine Prise Salz dazu. Lass die Sauce etwa zehn Minuten leise köcheln.",
      "Koche inzwischen die Pasta in kochendem Salzwasser al dente und gieße sie ab; hebe etwas Kochwasser auf.",
      "Nimm den Knoblauch heraus, schwenke die Pasta mit einem Löffel Kochwasser in der Sauce und serviere sie mit dem Parmesan und ein paar Basilikumblättern.",
    ],
  },
  "rice-salad": {
    name: "Reissalat",
    steps: [
      "Koche den Reis in kochendem Salzwasser bissfest, gieße ihn ab und spüle ihn mit kaltem Wasser ab, damit er nicht weitergart.",
      "Lass den Thunfisch und den Mais abtropfen. Schneide das gekochte Ei in Spalten und die Oliven in Ringe.",
      "Mische alles in einer Schüssel mit den Erbsen, dem Öl und einer Prise Salz.",
      "Lass den Salat vor dem Servieren mindestens eine halbe Stunde im Kühlschrank ziehen.",
    ],
  },
  "lentil-soup": {
    name: "Linsensuppe",
    steps: [
      "Hacke Zwiebel, Karotte und Sellerie fein und dünste sie fünf Minuten bei niedriger Hitze im Öl in einem Topf an.",
      "Gib die abgespülten Linsen (kleine müssen nicht eingeweicht werden), die passierten Tomaten und so viel Wasser dazu, dass alles zwei Finger hoch bedeckt ist.",
      "Lass die Suppe zugedeckt etwa fünfundzwanzig Minuten kochen, bis die Linsen weich sind. Gieße bei Bedarf heißes Wasser nach und salze erst am Ende.",
      "Serviere sie mit dem getoasteten Brot und, wenn du magst, mit Rosmarin oder Lorbeer.",
    ],
  },
  "couscous-chickpeas-vegetables": {
    name: "Couscous mit Kichererbsen und Gemüse",
    steps: [
      "Würfle Zucchini, Paprika und Karotte und brate sie etwa acht Minuten mit der Hälfte des Öls in einer Pfanne: Sie sollen knackig bleiben. Salze sie.",
      "Gib die abgetropften Kichererbsen dazu und erwärme sie zwei Minuten.",
      "Gieße die gleiche Menge kochendes Salzwasser (nach Volumen) über den Couscous, decke ihn ab und lass ihn fünf Minuten quellen. Lockere ihn dann mit einer Gabel und dem restlichen Öl auf.",
      "Mische Gemüse und Kichererbsen unter den Couscous. Minze oder Petersilie nach Geschmack.",
    ],
  },
  "wholemeal-pasta-courgettes-prawns": {
    name: "Vollkornpasta mit Zucchini und Garnelen",
    steps: [
      "Schneide die Zucchini in kleine Würfel. Schäle die Garnelen und entferne den dunklen Darm auf dem Rücken.",
      "Erhitze das Öl mit dem angedrückten Knoblauch in einer großen Pfanne, gib die Zucchini dazu und gare sie etwa acht Minuten bei mittlerer Hitze. Salze sie.",
      "Koche inzwischen die Pasta in kochendem Salzwasser, gieße sie al dente ab und hebe etwas Kochwasser auf.",
      "Gib die Garnelen zwei bis drei Minuten zu den Zucchini, bis sie rosa sind. Nimm den Knoblauch heraus, schwenke die Pasta mit einem Löffel Kochwasser darin und schmecke zum Schluss mit Zitronenschale und Zitronensaft ab.",
    ],
  },
  "pasta-chickpeas": {
    name: "Pasta mit Kichererbsen",
    steps: [
      "Hacke die Zwiebel und dünste sie mit dem angedrückten Knoblauch und einem Zweig Rosmarin in einem Topf bei niedriger Hitze im Öl an.",
      "Gib die abgetropften Kichererbsen und die passierten Tomaten dazu, gieße mit heißem Wasser auf und lass alles zehn Minuten kochen. Püriere eine Kelle davon und rühre sie wieder unter.",
      "Gib die Pasta dazu und koche sie in der Suppe, dabei oft umrühren und bei Bedarf heißes Wasser nachgießen, so lange, wie auf der Packung steht.",
      "Salze am Ende, nimm Rosmarin und Knoblauch heraus und lass die Suppe vor dem Servieren ein paar Minuten ruhen.",
    ],
  },
  minestrone: {
    name: "Gemüse-Minestrone",
    steps: [
      "Schneide Zwiebel, Karotte, Sellerie, Kartoffeln und Zucchini in Würfel. Schneide die grünen Bohnen in kurze Stücke.",
      "Dünste Zwiebel, Karotte und Sellerie in einem großen Topf fünf Minuten in der Hälfte des Öls an.",
      "Gib das übrige Gemüse, die passierten Tomaten und so viel Wasser dazu, dass alles gut bedeckt ist. Lass es mit Deckel etwa fünfundzwanzig Minuten kochen.",
      "Gib die abgetropften Bohnen und die Pasta dazu und koche, bis die Pasta gar ist. Salze und serviere die Suppe mit dem restlichen Öl, roh darübergegeben.",
    ],
  },
  "mushroom-risotto": {
    name: "Pilzrisotto",
    steps: [
      "Halte einen Topf mit leicht gesalzenem Wasser auf dem Herd heiß. Putze die Pilze mit einem feuchten Tuch und schneide sie in Scheiben.",
      "Dünste die gehackte Zwiebel im Öl an, gib die Pilze dazu und brate sie fünf Minuten bei starker Hitze.",
      "Gib den Reis dazu und röste ihn unter Rühren eine Minute an. Gieße dann nach und nach kellenweise das heiße Wasser dazu und warte jeweils, bis es aufgesogen ist, etwa achtzehn Minuten lang.",
      "Rühre vom Herd genommen den Parmesan und die gehackte Petersilie unter. Lass das Risotto vor dem Servieren eine Minute zugedeckt ruhen.",
    ],
  },
  "barley-salad-feta": {
    name: "Gerstensalat mit Feta und Gemüse",
    steps: [
      "Koche die Perlgraupen etwa dreißig Minuten in kochendem Salzwasser, gieße sie ab und lass sie abkühlen.",
      "Schneide Tomaten, Gurke und Feta in Würfel und halbiere die Oliven.",
      "Mische alles mit der Gerste, dem Öl, einer Prise Oregano und etwas Salz: Der Feta ist schon salzig.",
      "Der Salat hält sich einen Tag im Kühlschrank: Nimm ihn etwas vor dem Essen heraus.",
    ],
  },
  "pumpkin-soup": {
    name: "Kürbissuppe",
    steps: [
      "Schäle den Kürbis und die Kartoffeln und schneide sie in Stücke. Schneide die Zwiebel in Scheiben.",
      "Dünste die Zwiebel im Öl in einem Topf an, gib Kürbis und Kartoffeln dazu und gieße so viel Wasser auf, dass sie knapp bedeckt sind.",
      "Lass alles mit Deckel etwa zwanzig Minuten kochen, bis es weich ist, und püriere es dann glatt. Salze und gib heißes Wasser dazu, wenn die Suppe zu dick ist.",
      "Serviere sie mit dem getoasteten Brot in Würfeln, den Kürbiskernen und etwas frisch gemahlenem Pfeffer.",
    ],
  },
  "wholemeal-pasta-broccoli-anchovies": {
    name: "Vollkornpasta mit Brokkoli und Sardellen",
    steps: [
      "Teile den Brokkoli in kleine Röschen und koche sie vier Minuten in Salzwasser. Gib dann die Pasta in dasselbe Wasser.",
      "Erhitze inzwischen das Öl mit dem Knoblauch, nach Belieben etwas Chili und den Sardellen, die bei niedriger Hitze in einer Minute zergehen.",
      "Gieße Pasta und Brokkoli al dente ab und hebe etwas Wasser auf.",
      "Schwenke alles in der Pfanne mit einem Löffel Wasser, bis der Brokkoli cremig wird. Probiere, bevor du Salz dazugibst.",
    ],
  },
  "spaghetti-clams": {
    name: "Spaghetti mit Venusmuscheln",
    steps: [
      "Lege die Muscheln eine Stunde in kaltes Salzwasser, damit sie ihren Sand loswerden, und spüle sie dann ab.",
      "Erhitze das Öl mit dem Knoblauch in einer großen Pfanne, gib die Muscheln dazu, decke sie zu und gare sie bei starker Hitze, bis sie sich öffnen. Wirf alle weg, die geschlossen bleiben.",
      "Koche die Spaghetti in leicht gesalzenem Wasser und gieße sie zwei Minuten vor Ende der Garzeit ab.",
      "Gare sie in der Pfanne mit den Muscheln und ihrem Saft fertig, gib gehackte Petersilie dazu und serviere sie.",
    ],
  },
  "chicken-rice-broccoli": {
    name: "Hähnchen mit Reis und Brokkoli",
    steps: [
      "Koche den Reis in kochendem Salzwasser und gieße ihn ab.",
      "Teile den Brokkoli in Röschen und gare ihn fünf bis sechs Minuten im Dampf oder in kochendem Wasser: Er soll grün und bissfest bleiben.",
      "Schneide das Hähnchen in Streifen, salze es und brate es mit der Hälfte des Öls bei starker Hitze in einer Pfanne, bis es außen goldbraun und innen durchgegart ist.",
      "Richte Reis, Brokkoli und Hähnchen auf dem Teller an. Gib das restliche Öl und den Zitronensaft darüber.",
    ],
  },
  "salmon-potatoes-green-beans": {
    name: "Lachs mit Kartoffeln und grünen Bohnen",
    steps: [
      "Schäle die Kartoffeln, schneide sie in Stücke und koche sie etwa fünfzehn Minuten in Salzwasser. Gib für die letzten sechs bis sieben Minuten die geputzten grünen Bohnen dazu.",
      "Salze inzwischen den Lachs und brate ihn in einer beschichteten Pfanne, zuerst auf der Hautseite, drei bis vier Minuten pro Seite.",
      "Gieße Kartoffeln und Bohnen ab und mische sie mit dem Öl.",
      "Serviere den Lachs mit dem Gemüse und dem Zitronensaft.",
    ],
  },
  "courgette-frittata": {
    name: "Zucchini-Frittata",
    steps: [
      "Schneide die Zucchini in dünne Scheiben und die Zwiebel in feine Streifen. Brate beides acht bis zehn Minuten mit dem Öl in einer Pfanne, bis es weich ist, und salze es.",
      "Verquirle die Eier mit dem Parmesan, einer Prise Salz und Pfeffer.",
      "Gieße die Eier über die Zucchini, stelle die Hitze kleiner, lege den Deckel auf und lass alles fünf Minuten stocken.",
      "Wende die Frittata mithilfe eines Tellers und brate sie noch zwei bis drei Minuten.",
    ],
  },
  "caprese-bread": {
    name: "Caprese mit Brot",
    steps: [
      "Schneide Tomaten und Mozzarella in gleich dicke Scheiben.",
      "Lege sie abwechselnd auf einen Teller.",
      "Gib das Öl, eine Prise Salz und Basilikumblätter darüber.",
      "Serviere die Caprese mit dem Brot.",
    ],
  },
  "baked-cod-tomatoes-olives": {
    name: "Gebackener Kabeljau mit Tomaten und Oliven",
    steps: [
      "Heize den Ofen auf 200 °C vor. Schneide die Tomaten in Stücke und gib sie mit den Oliven, der Hälfte des Öls und einer Prise Salz in eine Auflaufform.",
      "Lege die Kabeljaufilets darauf, salze sie leicht und träufle das restliche Öl darüber.",
      "Backe alles fünfzehn bis zwanzig Minuten, bis sich der Fisch leicht zerteilen lässt.",
      "Gib zum Schluss Petersilie oder Basilikum darüber und serviere es mit dem Brot.",
    ],
  },
  "lemon-turkey-salad": {
    name: "Zitronen-Putenschnitzel mit Salat",
    steps: [
      "Klopfe die Putenscheiben dünn, salze sie und bestäube sie leicht mit dem Mehl.",
      "Brate sie in einer Pfanne mit zwei Dritteln des Öls bei starker Hitze, zwei Minuten pro Seite.",
      "Gib den Zitronensaft und einen Löffel Wasser dazu und lass alles eine Minute zu einer leichten Sauce eindicken.",
      "Serviere dazu den Salat und die Tomaten in Scheiben, mit dem restlichen Öl angemacht.",
    ],
  },
  "tofu-vegetable-stir-fry": {
    name: "Tofu-Gemüse-Pfanne",
    steps: [
      "Tupfe den Tofu trocken und schneide ihn in Würfel. Schneide das Gemüse in dünne Streifen und den Brokkoli in kleine Röschen.",
      "Brate den Tofu in einer großen Pfanne mit der Hälfte des Öls bei starker Hitze goldbraun an und stelle ihn beiseite.",
      "Gare in derselben Pfanne das Gemüse mit dem restlichen Öl fünf bis sechs Minuten unter Rühren: Es soll knackig bleiben. Nach Geschmack geriebenen Ingwer dazugeben.",
      "Gib den Tofu zurück in die Pfanne, füge die Sojasauce dazu, schwenke alles eine Minute und serviere es.",
    ],
  },
  "sea-bass-papillote-potatoes": {
    name: "Wolfsbarsch im Päckchen mit Kartoffeln",
    steps: [
      "Heize den Ofen auf 200 °C vor. Schneide die Kartoffeln in dünne Scheiben, mische sie mit der Hälfte des Öls und einer Prise Salz und backe sie fünfzehn Minuten.",
      "Lege auf zwei Bögen Backpapier die Wolfsbarschfilets mit den Tomaten in Stücken, Zitronenscheiben, Salz und dem restlichen Öl.",
      "Verschließe das Papier zu Päckchen, schiebe sie neben die Kartoffeln in den Ofen und backe sie weitere fünfzehn Minuten.",
      "Öffne die Päckchen am Tisch und serviere die Kartoffeln daneben.",
    ],
  },
  "tagliata-rocket-parmesan": {
    name: "Tagliata mit Rucola und Parmesan",
    steps: [
      "Nimm das Steak eine halbe Stunde vorher aus dem Kühlschrank. Erhitze eine Grillpfanne oder eine schwere Pfanne, bis sie sehr heiß ist.",
      "Brate das Steak drei bis vier Minuten pro Seite und lass es dann fünf Minuten auf einem Brett ruhen.",
      "Verteile den Rucola und die halbierten Tomaten auf den Tellern.",
      "Schneide das Steak in Scheiben, lege es auf den Rucola und gib zum Schluss Salz, das Öl, den Balsamico und Parmesanspäne darüber.",
    ],
  },
  "eggs-tomato-wholemeal-bread": {
    name: "Eier in Tomatensauce mit Vollkornbrot",
    steps: [
      "Dünste die gehackte Zwiebel im Öl in einer weiten Pfanne an, gib die passierten Tomaten und eine Prise Salz dazu und lass alles zehn Minuten leise köcheln.",
      "Drücke mit einem Löffel vier Mulden in die Sauce und schlage in jede ein Ei.",
      "Decke die Pfanne zu und gare alles sechs bis acht Minuten bei niedriger Hitze, bis das Eiweiß gestockt und das Eigelb noch weich ist.",
      "Gib zum Schluss Basilikum und Pfeffer darüber und serviere es mit dem getoasteten Brot.",
    ],
  },
  "chicken-pepper-skewers": {
    name: "Hähnchen-Paprika-Spieße",
    steps: [
      "Schneide Hähnchen, Paprika und Zwiebel in gleich große Stücke.",
      "Mische sie mit dem Öl, dem Zitronensaft, Salz und Rosmarin oder Oregano und lass sie mindestens fünfzehn Minuten ziehen.",
      "Stecke sie abwechselnd mit Hähnchen und Gemüse auf Spieße.",
      "Gare die Spieße zwölf bis fünfzehn Minuten auf einer heißen Grillpfanne oder unter dem Backofengrill und wende sie dabei, bis das Hähnchen durchgegart ist.",
    ],
  },
  "octopus-potato-salad": {
    name: "Oktopus-Kartoffel-Salat",
    steps: [
      "Gib den Oktopus mit einem Lorbeerblatt in einen Topf mit kaltem Wasser, bring ihn zum Kochen und lass ihn vierzig bis fünfzig Minuten sanft garen, bis eine Gabel leicht eindringt. Lass ihn in seinem Wasser abkühlen.",
      "Koche inzwischen die Kartoffeln mit der Schale, schäle sie dann und schneide sie in Stücke.",
      "Schneide den Oktopus in Stücke und den Sellerie in dünne Scheiben.",
      "Mische alles mit dem Öl, dem Zitronensaft, Petersilie und einer Prise Salz. Serviere den Salat warm oder bei Zimmertemperatur.",
    ],
  },
  "baked-apples-walnuts": {
    name: "Bratäpfel mit Walnüssen",
    steps: [
      "Heize den Ofen auf 180 °C vor. Wasche die Äpfel und entferne das Kerngehäuse von oben, sodass der Boden geschlossen bleibt.",
      "Fülle sie mit den gehackten Walnüssen, den Rosinen und einer Prise Zimt.",
      "Setze sie in eine Auflaufform mit zwei Fingerbreit Wasser und backe sie dreißig bis fünfunddreißig Minuten, bis sie weich sind.",
      "Serviere sie warm mit dem darübergegossenen Honig.",
    ],
  },
  "wholemeal-banana-bread": {
    name: "Vollkorn-Bananenbrot",
    steps: [
      "Heize den Ofen auf 180 °C vor und lege eine Kastenform mit Backpapier aus.",
      "Zerdrücke die reifen Bananen mit einer Gabel und verrühre sie dann mit den Eiern, dem Joghurt und dem Öl: Die Bananen sind alle Süße, die es braucht.",
      "Rühre das Mehl mit einem Päckchen Backpulver, einer Prise Salz und Zimt unter, dann die gehackten Walnüsse.",
      "Fülle den Teig in die Form und backe ihn etwa fünfzig Minuten, bis ein Holzstäbchen trocken herauskommt. Lass das Brot vor dem Anschneiden abkühlen.",
    ],
  },
  "greek-yogurt-cocoa-mousse": {
    name: "Mousse aus griechischem Joghurt und Kakao",
    steps: [
      "Verquirle den Joghurt mit dem Kakao und dem Honig, bis alles glatt und gleichmäßig in der Farbe ist.",
      "Fülle die Creme in zwei Gläser und stelle sie mindestens eine halbe Stunde in den Kühlschrank.",
      "Reibe vor dem Servieren die dunkle Schokolade darüber und gib die Himbeeren dazu.",
    ],
  },
  "yogurt-cheesecake-jar": {
    name: "Joghurt-Cheesecake im Glas mit Erdbeeren",
    steps: [
      "Zerbrösele den Toast auf den Boden von zwei Gläsern.",
      "Verquirle den Joghurt mit dem Ricotta, dem Honig und etwas geriebener Zitronenschale, bis er cremig ist, und gib ihn auf die Brösel.",
      "Wasche die Erdbeeren, schneide sie klein und lege sie obenauf.",
      "Stelle das Glas mindestens eine Stunde in den Kühlschrank, damit der Boden etwas weich wird.",
    ],
  },
  "banana-cocoa-nice-cream": {
    name: "Bananen-Kakao-Eis",
    steps: [
      "Schäle die Bananen, schneide sie in Scheiben und friere sie mindestens vier Stunden oder über Nacht ein.",
      "Püriere die gefrorenen Scheiben mit dem Kakao und der Milch, halte ab und zu an und streiche die Ränder ab, bis es wie weiches Eis aussieht.",
      "Serviere es sofort mit den gehackten Mandeln oder stelle es für eine halbe Stunde zurück ins Gefrierfach, wenn du es fester magst.",
    ],
  },
  "oat-banana-cookies": {
    name: "Hafer-Bananen-Kekse",
    steps: [
      "Heize den Ofen auf 180 °C vor und lege ein Blech mit Backpapier aus.",
      "Zerdrücke die reifen Bananen und mische dann die Haferflocken, die gehackte Schokolade und eine Prise Zimt unter. Lass den Teig fünf Minuten ruhen.",
      "Forme mit nassen Händen zwölf Kugeln, setze sie aufs Blech und drücke sie etwas flach.",
      "Backe sie zwölf bis fünfzehn Minuten, bis die Ränder goldbraun sind. Beim Abkühlen werden sie fester.",
    ],
  },
  "pear-oat-crumble": {
    name: "Birnen-Hafer-Crumble",
    steps: [
      "Heize den Ofen auf 180 °C vor. Schäle die Birnen, schneide sie in Würfel, mische sie mit dem Zitronensaft und einer Prise Zimt und gib sie in eine Auflaufform.",
      "Verreibe die Haferflocken, die gehackten Mandeln, die weiche Butter und den Ahornsirup mit den Fingern, bis die Masse krümelig ist.",
      "Verteile die Streusel über den Birnen.",
      "Backe den Crumble etwa dreißig Minuten, bis er oben goldbraun ist. Schmeckt warm oder kalt.",
    ],
  },
  "chia-cocoa-pudding": {
    name: "Chia-Kakao-Pudding",
    steps: [
      "Verquirle die Milch mit dem Kakao und dem Honig und rühre dann die Chiasamen unter.",
      "Rühre nach zehn Minuten noch einmal um, damit sie nicht verklumpen, und stelle den Pudding mindestens vier Stunden oder über Nacht in den Kühlschrank.",
      "Serviere ihn in Gläsern mit den in Stücke geschnittenen Erdbeeren.",
    ],
  },
  "hummus-pita-carrots": {
    name: "Hummus mit Pitabrot und Karotten",
    steps: [
      "Püriere die abgetropften Kichererbsen mit dem Tahin, dem Zitronensaft, dem Knoblauch, einer Prise Salz und zwei bis drei Löffeln Wasser, bis die Creme glatt ist.",
      "Probiere und schmecke mit Salz und Zitrone ab.",
      "Fülle den Hummus in eine Schale und gib das Öl und, wenn du magst, Paprikapulver oder Kreuzkümmel darüber.",
      "Schneide die Karotten in Stifte und das Pitabrot in Ecken und serviere beides zum Hummus.",
    ],
  },
};

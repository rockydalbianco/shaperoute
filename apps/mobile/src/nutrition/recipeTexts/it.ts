import type { RecipeTexts } from "../recipeTexts";

/**
 * The recipes of MuW in Italian (TASK-489 part L, ADR-0397): written by
 * MuW, under each recipe's id (recipes.ts). The steps never name the
 * grams: the user can change them.
 */
export const IT: RecipeTexts = {
  "porridge-banana-walnuts": {
    name: "Porridge con banana e noci",
    steps: [
      "Versa i fiocchi d'avena e il latte in un pentolino, con un pizzico di sale.",
      "Porta a un bollore leggero e cuoci a fuoco basso, mescolando, finché il porridge diventa cremoso.",
      "Versa in una ciotola e aggiungi la banana a rondelle, le noci spezzettate e il miele.",
    ],
  },
  "greek-yogurt-berries-granola": {
    name: "Yogurt greco con frutti di bosco e granola",
    steps: [
      "Metti lo yogurt in una ciotola.",
      "Lava e asciuga i frutti di bosco e disponili sopra lo yogurt.",
      "Aggiungi la granola all'ultimo momento, così resta croccante, e finisci con un filo di miele.",
    ],
  },
  "scrambled-eggs-wholemeal-toast": {
    name: "Uova strapazzate su pane integrale",
    steps: [
      "Sbatti le uova in una ciotola con un pizzico di sale.",
      "Sciogli il burro in una padella a fuoco basso, versa le uova e mescola piano finché sono cremose: toglile dal fuoco prima che si asciughino.",
      "Tosta il pane, mettici sopra le uova con una macinata di pepe e servi con il pomodoro a fette.",
    ],
  },
  "pasta-tomato": {
    name: "Pasta al pomodoro",
    steps: [
      "Scalda l'olio in una padella con l'aglio schiacciato, a fuoco basso, per un minuto.",
      "Aggiungi la passata e un pizzico di sale. Lascia sobbollire una decina di minuti.",
      "Intanto cuoci la pasta in acqua bollente salata e scolala al dente, tenendo da parte un po' d'acqua di cottura.",
      "Togli l'aglio, salta la pasta nel sugo con un cucchiaio della sua acqua e servi con il parmigiano e qualche foglia di basilico.",
    ],
  },
  "rice-salad": {
    name: "Insalata di riso",
    steps: [
      "Cuoci il riso in acqua bollente salata, scolalo al dente e passalo sotto l'acqua fredda per fermare la cottura.",
      "Scola il tonno e il mais. Taglia l'uovo sodo a spicchi e le olive a rondelle.",
      "Mescola tutto in una ciotola con i piselli, l'olio e un pizzico di sale.",
      "Lascia riposare in frigorifero almeno mezz'ora prima di servire.",
    ],
  },
  "lentil-soup": {
    name: "Zuppa di lenticchie",
    steps: [
      "Trita cipolla, carota e sedano e falli appassire nell'olio in una pentola, a fuoco basso, per cinque minuti.",
      "Aggiungi le lenticchie sciacquate (quelle piccole non hanno bisogno di ammollo), la passata e acqua fino a coprirle di due dita.",
      "Cuoci con il coperchio per circa venticinque minuti, finché le lenticchie sono tenere. Aggiungi acqua calda se serve e sala solo alla fine.",
      "Servi con il pane tostato e, se ti piace, rosmarino o alloro.",
    ],
  },
  "couscous-chickpeas-vegetables": {
    name: "Cuscus con ceci e verdure",
    steps: [
      "Taglia zucchine, peperone e carota a dadini e saltali in padella con metà dell'olio per circa otto minuti: devono restare croccanti. Sala.",
      "Aggiungi i ceci scolati e scalda per due minuti.",
      "Versa sul cuscus lo stesso volume di acqua bollente salata, copri e lascia gonfiare cinque minuti. Poi sgranalo con una forchetta e il resto dell'olio.",
      "Unisci verdure e ceci al cuscus. Menta o prezzemolo a piacere.",
    ],
  },
  "wholemeal-pasta-courgettes-prawns": {
    name: "Pasta integrale con zucchine e gamberi",
    steps: [
      "Taglia le zucchine a cubetti. Sguscia i gamberi e togli il filo scuro sul dorso.",
      "Scalda l'olio con l'aglio schiacciato in una padella larga, aggiungi le zucchine e cuocile a fuoco medio per circa otto minuti. Salale.",
      "Intanto cuoci la pasta in acqua bollente salata e scolala al dente, tenendo da parte un po' d'acqua di cottura.",
      "Aggiungi i gamberi alle zucchine per due o tre minuti, finché diventano rosa. Togli l'aglio, salta la pasta con un cucchiaio della sua acqua e finisci con la scorza e il succo del limone.",
    ],
  },
  "pasta-chickpeas": {
    name: "Pasta e ceci",
    steps: [
      "Trita la cipolla e falla appassire nell'olio con l'aglio schiacciato e un rametto di rosmarino, in una pentola a fuoco basso.",
      "Aggiungi i ceci scolati e la passata, copri con acqua calda e cuoci per dieci minuti. Frulla un mestolo di zuppa e rimettilo nella pentola.",
      "Aggiungi la pasta e cuocila nella zuppa, mescolando spesso e aggiungendo acqua calda se serve, per il tempo scritto sulla confezione.",
      "Sala alla fine, togli rosmarino e aglio e lascia riposare un paio di minuti prima di servire.",
    ],
  },
  minestrone: {
    name: "Minestrone di verdure",
    steps: [
      "Taglia a cubetti cipolla, carota, sedano, patate e zucchine. Taglia i fagiolini a pezzetti.",
      "Fai appassire cipolla, carota e sedano in metà dell'olio, in una pentola capiente, per cinque minuti.",
      "Aggiungi le altre verdure, la passata e acqua quanto basta per coprirle bene. Cuoci con il coperchio per circa venticinque minuti.",
      "Aggiungi i fagioli scolati e la pasta e cuoci finché la pasta è pronta. Sala e servi con il resto dell'olio, a crudo.",
    ],
  },
  "mushroom-risotto": {
    name: "Risotto ai funghi",
    steps: [
      "Tieni sul fuoco una pentola d'acqua calda leggermente salata. Pulisci i funghi con un panno umido e affettali.",
      "Fai appassire la cipolla tritata nell'olio, aggiungi i funghi e cuocili a fuoco vivo per cinque minuti.",
      "Aggiungi il riso e tostalo per un minuto, mescolando. Poi versa l'acqua calda un mestolo alla volta, aspettando che si asciughi, per circa diciotto minuti.",
      "A fuoco spento manteca con il parmigiano e il prezzemolo tritato. Lascia riposare coperto un minuto prima di servire.",
    ],
  },
  "barley-salad-feta": {
    name: "Insalata d'orzo con feta e verdure",
    steps: [
      "Cuoci l'orzo perlato in acqua bollente salata per circa trenta minuti, scolalo e lascialo raffreddare.",
      "Taglia a cubetti i pomodori, il cetriolo e la feta, e taglia a metà le olive.",
      "Mescola tutto con l'orzo, l'olio, un pizzico di origano e poco sale: la feta è già salata.",
      "Si conserva bene in frigo per un giorno: tirala fuori un po' prima di mangiarla.",
    ],
  },
  "pumpkin-soup": {
    name: "Vellutata di zucca",
    steps: [
      "Sbuccia la zucca e le patate e tagliale a pezzi. Affetta la cipolla.",
      "Fai appassire la cipolla nell'olio in una pentola, aggiungi zucca e patate e coprile d'acqua appena a filo.",
      "Cuoci con il coperchio per circa venti minuti, finché sono morbide, poi frulla fino a una crema liscia. Sala e aggiungi acqua calda se è troppo densa.",
      "Servi con il pane tostato a cubetti, i semi di zucca e una macinata di pepe.",
    ],
  },
  "wholemeal-pasta-broccoli-anchovies": {
    name: "Pasta integrale con broccoli e acciughe",
    steps: [
      "Taglia i broccoli a cimette piccole e lessale in acqua salata per quattro minuti. Poi butta la pasta nella stessa acqua.",
      "Intanto scalda l'olio con l'aglio, un po' di peperoncino se ti piace e le acciughe, che a fuoco basso si sciolgono in un minuto.",
      "Scola pasta e broccoli al dente, tenendo da parte un po' d'acqua.",
      "Saltali in padella con un cucchiaio d'acqua finché i broccoli diventano cremosi. Assaggia prima di salare.",
    ],
  },
  "spaghetti-clams": {
    name: "Spaghetti alle vongole",
    steps: [
      "Lascia le vongole per un'ora in acqua fredda salata, così perdono la sabbia, poi sciacquale.",
      "Scalda l'olio con l'aglio in una padella larga, aggiungi le vongole, copri e cuoci a fuoco vivo finché si aprono. Butta quelle che restano chiuse.",
      "Cuoci gli spaghetti in acqua poco salata e scolali due minuti prima.",
      "Finisci la cottura in padella con le vongole e il loro sugo, poi aggiungi il prezzemolo tritato e servi.",
    ],
  },
  "chicken-rice-broccoli": {
    name: "Pollo con riso e broccoli",
    steps: [
      "Cuoci il riso in acqua bollente salata e scolalo.",
      "Dividi i broccoli in cimette e cuocili a vapore o in acqua bollente per cinque o sei minuti: devono restare verdi e sodi.",
      "Taglia il pollo a strisce, salalo e cuocilo in padella con metà dell'olio, a fuoco vivace, finché è dorato fuori e cotto all'interno.",
      "Componi il piatto con riso, broccoli e pollo. Condisci con il resto dell'olio e il succo di limone.",
    ],
  },
  "salmon-potatoes-green-beans": {
    name: "Salmone con patate e fagiolini",
    steps: [
      "Sbuccia le patate, tagliale a pezzi e lessale in acqua salata per circa quindici minuti. Negli ultimi sei o sette minuti aggiungi i fagiolini spuntati.",
      "Intanto sala il salmone e cuocilo in una padella antiaderente, prima dal lato della pelle, tre o quattro minuti per lato.",
      "Scola patate e fagiolini e condiscili con l'olio.",
      "Servi il salmone con le verdure e il succo di limone.",
    ],
  },
  "courgette-frittata": {
    name: "Frittata di zucchine",
    steps: [
      "Taglia le zucchine a rondelle sottili e la cipolla a fettine. Cuocile in padella con l'olio per otto o dieci minuti, finché sono morbide, e sala.",
      "Sbatti le uova con il parmigiano, un pizzico di sale e pepe.",
      "Versa le uova sulle zucchine, abbassa il fuoco, copri e cuoci cinque minuti.",
      "Gira la frittata aiutandoti con un piatto e cuoci altri due o tre minuti.",
    ],
  },
  "caprese-bread": {
    name: "Caprese con pane",
    steps: [
      "Taglia i pomodori e la mozzarella a fette dello stesso spessore.",
      "Alternale su un piatto.",
      "Condisci con l'olio, un pizzico di sale e foglie di basilico.",
      "Servi con il pane.",
    ],
  },
  "baked-cod-tomatoes-olives": {
    name: "Merluzzo al forno con pomodori e olive",
    steps: [
      "Scalda il forno a 200 °C. Taglia i pomodori a pezzi e mettili in una teglia con le olive, metà dell'olio e un pizzico di sale.",
      "Appoggia sopra i filetti di merluzzo, salali poco e condiscili con il resto dell'olio.",
      "Cuoci in forno da quindici a venti minuti, finché il pesce si sfalda facilmente.",
      "Finisci con prezzemolo o basilico e servi con il pane.",
    ],
  },
  "lemon-turkey-salad": {
    name: "Tacchino al limone con insalata",
    steps: [
      "Batti le fette di tacchino sottili, salale e infarinale leggermente.",
      "Cuocile in padella con due terzi dell'olio a fuoco vivo, due minuti per lato.",
      "Aggiungi il succo di limone e un cucchiaio d'acqua e lascia addensare per un minuto in una salsa leggera.",
      "Servi con la lattuga e i pomodori a fette, conditi con il resto dell'olio.",
    ],
  },
  "tofu-vegetable-stir-fry": {
    name: "Tofu saltato con verdure",
    steps: [
      "Asciuga il tofu e taglialo a cubetti. Taglia le verdure a listarelle sottili e i broccoli a cimette piccole.",
      "Rosola il tofu in una padella larga con metà dell'olio a fuoco vivo, poi mettilo da parte.",
      "Nella stessa padella cuoci le verdure con il resto dell'olio per cinque o sei minuti, mescolando: devono restare croccanti. Zenzero grattugiato a piacere.",
      "Rimetti il tofu, aggiungi la salsa di soia, salta per un minuto e servi.",
    ],
  },
  "sea-bass-papillote-potatoes": {
    name: "Branzino al cartoccio con patate",
    steps: [
      "Scalda il forno a 200 °C. Affetta sottili le patate, condiscile con metà dell'olio e un pizzico di sale e infornale per quindici minuti.",
      "Su due fogli di carta forno appoggia i filetti di branzino con i pomodori a pezzi, fettine di limone, sale e il resto dell'olio.",
      "Chiudi la carta a cartoccio, metti i cartocci in forno accanto alle patate e cuoci per altri quindici minuti.",
      "Apri i cartocci a tavola, con le patate accanto.",
    ],
  },
  "tagliata-rocket-parmesan": {
    name: "Tagliata con rucola e parmigiano",
    steps: [
      "Tira fuori la carne dal frigo mezz'ora prima. Scalda bene una piastra o una padella dal fondo spesso.",
      "Cuoci la bistecca tre o quattro minuti per lato, poi lasciala riposare su un tagliere per cinque minuti.",
      "Distribuisci nei piatti la rucola e i pomodori tagliati a metà.",
      "Taglia la carne a fette, appoggiala sulla rucola e finisci con sale, l'olio, l'aceto balsamico e scaglie di parmigiano.",
    ],
  },
  "eggs-tomato-wholemeal-bread": {
    name: "Uova al pomodoro con pane integrale",
    steps: [
      "Fai appassire la cipolla tritata nell'olio in una padella larga, aggiungi la passata e un pizzico di sale e lascia sobbollire dieci minuti.",
      "Con un cucchiaio fai quattro conche nel sugo e rompi un uovo in ognuna.",
      "Copri e cuoci a fuoco basso da sei a otto minuti, finché gli albumi sono rappresi e i tuorli ancora morbidi.",
      "Finisci con basilico e pepe e servi con il pane tostato.",
    ],
  },
  "chicken-pepper-skewers": {
    name: "Spiedini di pollo e peperoni",
    steps: [
      "Taglia il pollo, i peperoni e la cipolla a pezzi della stessa grandezza.",
      "Mescolali con l'olio, il succo di limone, sale e rosmarino o origano e lasciali riposare almeno quindici minuti.",
      "Infilali negli spiedini, alternando pollo e verdure.",
      "Cuocili su una piastra calda o sotto il grill del forno da dodici a quindici minuti, girandoli, finché il pollo è cotto anche dentro.",
    ],
  },
  "octopus-potato-salad": {
    name: "Insalata di polpo e patate",
    steps: [
      "Metti il polpo in una pentola d'acqua fredda con una foglia di alloro, porta a bollore e cuoci piano da quaranta a cinquanta minuti, finché una forchetta entra facilmente. Lascialo raffreddare nella sua acqua.",
      "Intanto lessa le patate con la buccia, poi sbucciale e tagliale a pezzi.",
      "Taglia il polpo a pezzi e il sedano a fettine sottili.",
      "Mescola tutto con l'olio, il succo di limone, prezzemolo e un pizzico di sale. Servi tiepida o a temperatura ambiente.",
    ],
  },
  "baked-apples-walnuts": {
    name: "Mele al forno con noci",
    steps: [
      "Scalda il forno a 180 °C. Lava le mele e togli il torsolo dall'alto, lasciando chiuso il fondo.",
      "Riempile con le noci tritate, l'uvetta e un pizzico di cannella.",
      "Mettile in una teglia con due dita d'acqua e cuocile da trenta a trentacinque minuti, finché sono morbide.",
      "Servile tiepide con il miele versato sopra.",
    ],
  },
  "wholemeal-banana-bread": {
    name: "Banana bread integrale",
    steps: [
      "Scalda il forno a 180 °C e fodera uno stampo da plumcake con carta forno.",
      "Schiaccia le banane mature con una forchetta, poi unisci le uova, lo yogurt e l'olio: la dolcezza la danno solo le banane.",
      "Incorpora la farina con una bustina di lievito, un pizzico di sale e cannella, poi le noci tritate.",
      "Versa nello stampo e cuoci per circa cinquanta minuti, finché uno stecchino esce asciutto. Lascia raffreddare prima di tagliarlo.",
    ],
  },
  "greek-yogurt-cocoa-mousse": {
    name: "Mousse di yogurt greco e cacao",
    steps: [
      "Sbatti lo yogurt con il cacao e il miele finché è liscio e di colore uniforme.",
      "Versalo in due bicchieri e lascialo in frigo almeno mezz'ora.",
      "Prima di servire grattugia sopra il cioccolato fondente e aggiungi i lamponi.",
    ],
  },
  "yogurt-cheesecake-jar": {
    name: "Cheesecake allo yogurt in barattolo con fragole",
    steps: [
      "Sbriciola le fette biscottate sul fondo di due barattoli o bicchieri.",
      "Sbatti lo yogurt con la ricotta, il miele e un po' di scorza di limone grattugiata finché è cremoso, e versalo sulle briciole.",
      "Lava e taglia le fragole e mettile sopra.",
      "Lascia in frigo almeno un'ora, così il fondo si ammorbidisce un po'.",
    ],
  },
  "banana-cocoa-nice-cream": {
    name: "Gelato di banana e cacao",
    steps: [
      "Sbuccia le banane, tagliale a rondelle e mettile in freezer per almeno quattro ore, o per una notte.",
      "Frulla le rondelle congelate con il cacao e il latte, fermandoti ogni tanto per staccarle dai bordi, finché sembra un gelato morbido.",
      "Servi subito con le mandorle tritate, o rimetti in freezer mezz'ora se lo preferisci più sodo.",
    ],
  },
  "oat-banana-cookies": {
    name: "Biscotti di avena e banana",
    steps: [
      "Scalda il forno a 180 °C e fodera una teglia con carta forno.",
      "Schiaccia le banane mature, poi unisci i fiocchi d'avena, il cioccolato tritato e un pizzico di cannella. Lascia riposare cinque minuti.",
      "Con le mani bagnate fai dodici palline, mettile sulla teglia e schiacciale un poco.",
      "Cuoci da dodici a quindici minuti, finché sono dorati ai bordi. Diventano sodi raffreddandosi.",
    ],
  },
  "pear-oat-crumble": {
    name: "Crumble di pere e avena",
    steps: [
      "Scalda il forno a 180 °C. Sbuccia le pere, tagliale a cubetti, condiscile con il succo di limone e un pizzico di cannella e mettile in una pirofila.",
      "Lavora con le dita i fiocchi d'avena, le mandorle tritate, il burro morbido e lo sciroppo d'acero finché diventano briciole.",
      "Distribuisci le briciole sulle pere.",
      "Cuoci per circa trenta minuti, finché la superficie è dorata. Buono tiepido o freddo.",
    ],
  },
  "chia-cocoa-pudding": {
    name: "Budino di semi di chia al cacao",
    steps: [
      "Sbatti il latte con il cacao e il miele, poi unisci i semi di chia.",
      "Mescola di nuovo dopo dieci minuti, così non si attaccano tra loro, e lascia in frigo almeno quattro ore, o per una notte.",
      "Servi nei bicchieri con le fragole a pezzetti.",
    ],
  },
  "hummus-pita-carrots": {
    name: "Hummus con pane pita e carote",
    steps: [
      "Frulla i ceci scolati con la tahina, il succo di limone, l'aglio, un pizzico di sale e due o tre cucchiai d'acqua, finché la crema è liscia.",
      "Assaggia e regola di sale e limone.",
      "Versa in una ciotola e completa con l'olio e, se ti piace, paprika o cumino.",
      "Taglia le carote a bastoncini e la pita a spicchi, e servili con l'hummus.",
    ],
  },
};

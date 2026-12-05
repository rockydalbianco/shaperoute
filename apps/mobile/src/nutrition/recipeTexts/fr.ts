import type { RecipeTexts } from "../recipeTexts";

/**
 * The recipes of MuW in French (TASK-489 part L, ADR-0397): written by
 * MuW, under each recipe's id (recipes.ts). The steps never name the
 * grams: the user can change them.
 */
export const FR: RecipeTexts = {
  "porridge-banana-walnuts": {
    name: "Porridge à la banane et aux noix",
    steps: [
      "Mets les flocons d'avoine et le lait dans une petite casserole avec une pincée de sel.",
      "Porte à léger frémissement et fais cuire à feu doux, en remuant, jusqu'à ce que le porridge soit crémeux.",
      "Verse dans un bol et ajoute la banane en rondelles, les noix concassées et le miel.",
    ],
  },
  "greek-yogurt-berries-granola": {
    name: "Yaourt grec aux fruits rouges et granola",
    steps: [
      "Mets le yaourt dans un bol.",
      "Lave et sèche les fruits rouges, puis dispose-les sur le yaourt.",
      "Ajoute le granola au dernier moment, pour qu'il reste croquant, et termine par un filet de miel.",
    ],
  },
  "scrambled-eggs-wholemeal-toast": {
    name: "Œufs brouillés sur pain complet",
    steps: [
      "Bats les œufs dans un bol avec une pincée de sel.",
      "Fais fondre le beurre dans une poêle à feu doux, verse les œufs et remue doucement jusqu'à ce qu'ils soient crémeux : retire-les du feu avant qu'ils ne sèchent.",
      "Fais griller le pain, dépose les œufs dessus avec un tour de moulin à poivre et sers avec la tomate en tranches.",
    ],
  },
  "pasta-tomato": {
    name: "Pâtes à la sauce tomate",
    steps: [
      "Fais chauffer l'huile dans une poêle avec l'ail écrasé, à feu doux, pendant une minute.",
      "Ajoute le coulis de tomate et une pincée de sel. Laisse mijoter une dizaine de minutes.",
      "Pendant ce temps, fais cuire les pâtes dans de l'eau bouillante salée et égoutte-les al dente, en gardant un peu d'eau de cuisson.",
      "Retire l'ail, fais sauter les pâtes dans la sauce avec une cuillerée de leur eau et sers avec le parmesan et quelques feuilles de basilic.",
    ],
  },
  "rice-salad": {
    name: "Salade de riz",
    steps: [
      "Fais cuire le riz dans de l'eau bouillante salée, égoutte-le al dente et passe-le sous l'eau froide pour arrêter la cuisson.",
      "Égoutte le thon et le maïs. Coupe l'œuf dur en quartiers et les olives en rondelles.",
      "Mélange le tout dans un saladier avec les petits pois, l'huile et une pincée de sel.",
      "Laisse reposer au réfrigérateur au moins une demi-heure avant de servir.",
    ],
  },
  "lentil-soup": {
    name: "Soupe de lentilles",
    steps: [
      "Hache l'oignon, la carotte et le céleri et fais-les revenir dans l'huile dans une casserole, à feu doux, pendant cinq minutes.",
      "Ajoute les lentilles rincées (les petites n'ont pas besoin de trempage), le coulis de tomate et de l'eau jusqu'à les recouvrir de deux doigts.",
      "Fais cuire à couvert environ vingt-cinq minutes, jusqu'à ce que les lentilles soient tendres. Ajoute de l'eau chaude si besoin et sale seulement à la fin.",
      "Sers avec le pain grillé et, si tu aimes, du romarin ou du laurier.",
    ],
  },
  "couscous-chickpeas-vegetables": {
    name: "Couscous aux pois chiches et aux légumes",
    steps: [
      "Coupe les courgettes, le poivron et la carotte en dés et fais-les sauter à la poêle avec la moitié de l'huile pendant environ huit minutes : ils doivent rester croquants. Sale.",
      "Ajoute les pois chiches égouttés et réchauffe deux minutes.",
      "Verse sur la semoule le même volume d'eau bouillante salée, couvre et laisse gonfler cinq minutes. Égrène-la ensuite à la fourchette avec le reste de l'huile.",
      "Mélange les légumes et les pois chiches à la semoule. Menthe ou persil à volonté.",
    ],
  },
  "wholemeal-pasta-courgettes-prawns": {
    name: "Pâtes complètes aux courgettes et aux crevettes",
    steps: [
      "Coupe les courgettes en petits dés. Décortique les crevettes et retire le fil noir du dos.",
      "Fais chauffer l'huile avec l'ail écrasé dans une grande poêle, ajoute les courgettes et fais-les cuire à feu moyen environ huit minutes. Sale-les.",
      "Pendant ce temps, fais cuire les pâtes dans de l'eau bouillante salée et égoutte-les al dente, en gardant un peu d'eau de cuisson.",
      "Ajoute les crevettes aux courgettes pendant deux ou trois minutes, jusqu'à ce qu'elles soient roses. Retire l'ail, fais sauter les pâtes avec une cuillerée de leur eau et termine avec le zeste et le jus de citron.",
    ],
  },
  "pasta-chickpeas": {
    name: "Pâtes aux pois chiches",
    steps: [
      "Hache l'oignon et fais-le revenir doucement dans l'huile avec l'ail écrasé et une branche de romarin, dans une casserole, à feu doux.",
      "Ajoute les pois chiches égouttés et le coulis de tomate, couvre d'eau chaude et fais cuire dix minutes. Mixe une louche du mélange et remets-la dans la casserole.",
      "Ajoute les pâtes et fais-les cuire dans la soupe, en remuant souvent et en ajoutant de l'eau chaude si besoin, pendant le temps indiqué sur le paquet.",
      "Sale à la fin, retire le romarin et l'ail et laisse reposer deux minutes avant de servir.",
    ],
  },
  minestrone: {
    name: "Minestrone de légumes",
    steps: [
      "Coupe en dés l'oignon, la carotte, le céleri, les pommes de terre et les courgettes. Coupe les haricots verts en petits morceaux.",
      "Fais revenir l'oignon, la carotte et le céleri dans la moitié de l'huile, dans une grande casserole, pendant cinq minutes.",
      "Ajoute les autres légumes, le coulis de tomate et assez d'eau pour bien les couvrir. Fais cuire avec le couvercle environ vingt-cinq minutes.",
      "Ajoute les haricots égouttés et les pâtes et fais cuire jusqu'à ce que les pâtes soient prêtes. Sale, et sers avec le reste de l'huile, crue.",
    ],
  },
  "mushroom-risotto": {
    name: "Risotto aux champignons",
    steps: [
      "Garde une casserole d'eau légèrement salée au chaud sur le feu. Nettoie les champignons avec un linge humide et coupe-les en lamelles.",
      "Fais revenir l'oignon haché dans l'huile, ajoute les champignons et fais-les cuire à feu vif cinq minutes.",
      "Ajoute le riz et fais-le nacrer une minute, en remuant. Verse ensuite l'eau chaude louche par louche, en attendant qu'elle soit absorbée, pendant environ dix-huit minutes.",
      "Hors du feu, incorpore le parmesan et le persil haché. Laisse reposer une minute à couvert avant de servir.",
    ],
  },
  "barley-salad-feta": {
    name: "Salade d'orge à la feta et aux légumes",
    steps: [
      "Fais cuire l'orge perlé dans de l'eau bouillante salée environ trente minutes, égoutte-le et laisse-le refroidir.",
      "Coupe en dés les tomates, le concombre et la feta, et coupe les olives en deux.",
      "Mélange le tout avec l'orge, l'huile, une pincée d'origan et un peu de sel : la feta est déjà salée.",
      "Elle se conserve bien un jour au réfrigérateur : sors-la un peu avant de la manger.",
    ],
  },
  "pumpkin-soup": {
    name: "Soupe de potiron",
    steps: [
      "Épluche le potiron et les pommes de terre et coupe-les en morceaux. Émince l'oignon.",
      "Fais revenir l'oignon dans l'huile dans une casserole, ajoute le potiron et les pommes de terre et couvre-les d'eau à hauteur.",
      "Fais cuire avec le couvercle environ vingt minutes, jusqu'à ce que ce soit tendre, puis mixe jusqu'à obtenir une soupe lisse. Sale, et ajoute de l'eau chaude si elle est trop épaisse.",
      "Sers avec le pain grillé en dés, les graines de courge et un tour de moulin à poivre.",
    ],
  },
  "wholemeal-pasta-broccoli-anchovies": {
    name: "Pâtes complètes au brocoli et aux anchois",
    steps: [
      "Coupe le brocoli en petites fleurettes et fais-les cuire dans de l'eau salée quatre minutes. Ajoute ensuite les pâtes dans la même eau.",
      "Pendant ce temps, fais chauffer l'huile avec l'ail, un peu de piment si tu veux et les anchois, qui fondent en une minute à feu doux.",
      "Égoutte les pâtes et le brocoli al dente, en gardant un peu d'eau de cuisson.",
      "Fais-les sauter dans la poêle avec une cuillerée de cette eau jusqu'à ce que le brocoli devienne crémeux. Goûte avant de saler.",
    ],
  },
  "spaghetti-clams": {
    name: "Spaghettis aux palourdes",
    steps: [
      "Laisse les palourdes une heure dans de l'eau froide salée, pour qu'elles rejettent leur sable, puis rince-les.",
      "Fais chauffer l'huile avec l'ail dans une grande poêle, ajoute les palourdes, couvre et fais cuire à feu vif jusqu'à ce qu'elles s'ouvrent. Jette celles qui restent fermées.",
      "Fais cuire les spaghettis dans de l'eau légèrement salée et égoutte-les deux minutes avant la fin de cuisson.",
      "Termine leur cuisson dans la poêle avec les palourdes et leur jus, puis ajoute du persil haché et sers.",
    ],
  },
  "chicken-rice-broccoli": {
    name: "Poulet, riz et brocoli",
    steps: [
      "Fais cuire le riz dans de l'eau bouillante salée et égoutte-le.",
      "Sépare le brocoli en fleurettes et fais-les cuire à la vapeur ou à l'eau bouillante cinq à six minutes : elles doivent rester vertes et fermes.",
      "Coupe le poulet en lanières, sale-le et fais-le cuire à la poêle avec la moitié de l'huile, à feu vif, jusqu'à ce qu'il soit doré et cuit à cœur.",
      "Dresse l'assiette avec le riz, le brocoli et le poulet. Assaisonne avec le reste de l'huile et le jus de citron.",
    ],
  },
  "salmon-potatoes-green-beans": {
    name: "Saumon, pommes de terre et haricots verts",
    steps: [
      "Épluche les pommes de terre, coupe-les en morceaux et fais-les cuire dans de l'eau salée environ quinze minutes. Pour les six ou sept dernières minutes, ajoute les haricots verts équeutés.",
      "Pendant ce temps, sale le saumon et fais-le cuire dans une poêle antiadhésive, d'abord côté peau, trois à quatre minutes par face.",
      "Égoutte les pommes de terre et les haricots verts et assaisonne-les avec l'huile.",
      "Sers le saumon avec les légumes et le jus de citron.",
    ],
  },
  "courgette-frittata": {
    name: "Frittata aux courgettes",
    steps: [
      "Coupe les courgettes en fines rondelles et l'oignon en lamelles. Fais-les cuire à la poêle avec l'huile huit à dix minutes, jusqu'à ce qu'ils soient tendres, puis sale.",
      "Bats les œufs avec le parmesan, une pincée de sel et du poivre.",
      "Verse les œufs sur les courgettes, baisse le feu, couvre et laisse cuire cinq minutes.",
      "Retourne la frittata à l'aide d'une assiette et poursuis la cuisson deux à trois minutes.",
    ],
  },
  "caprese-bread": {
    name: "Caprese et pain",
    steps: [
      "Coupe les tomates et la mozzarella en tranches de même épaisseur.",
      "Alterne-les sur une assiette.",
      "Assaisonne avec l'huile, une pincée de sel et des feuilles de basilic.",
      "Sers avec le pain.",
    ],
  },
  "baked-cod-tomatoes-olives": {
    name: "Cabillaud au four, tomates et olives",
    steps: [
      "Préchauffe le four à 200 °C. Coupe les tomates en morceaux et mets-les dans un plat avec les olives, la moitié de l'huile et une pincée de sel.",
      "Dépose les filets de cabillaud dessus, sale-les légèrement et arrose avec le reste de l'huile.",
      "Fais cuire au four quinze à vingt minutes, jusqu'à ce que le poisson s'effeuille facilement.",
      "Termine avec du persil ou du basilic et sers avec le pain.",
    ],
  },
  "lemon-turkey-salad": {
    name: "Dinde au citron et salade",
    steps: [
      "Aplatis finement les tranches de dinde, sale-les et farine-les légèrement.",
      "Fais-les cuire à la poêle avec les deux tiers de l'huile, à feu vif, deux minutes de chaque côté.",
      "Ajoute le jus de citron et une cuillerée d'eau et laisse épaissir en une légère sauce pendant une minute.",
      "Sers avec la laitue et les tomates en tranches, assaisonnées avec le reste de l'huile.",
    ],
  },
  "tofu-vegetable-stir-fry": {
    name: "Wok de tofu aux légumes",
    steps: [
      "Sèche le tofu avec du papier absorbant et coupe-le en dés. Coupe les légumes en fines lanières et le brocoli en petites fleurettes.",
      "Fais dorer le tofu dans une grande poêle avec la moitié de l'huile, à feu vif, puis mets-le de côté.",
      "Dans la même poêle, fais cuire les légumes avec le reste de l'huile cinq ou six minutes, en remuant : ils doivent rester croquants. Gingembre râpé selon ton goût.",
      "Remets le tofu, ajoute la sauce soja, fais sauter une minute et sers.",
    ],
  },
  "sea-bass-papillote-potatoes": {
    name: "Bar en papillote et pommes de terre",
    steps: [
      "Préchauffe le four à 200 °C. Coupe les pommes de terre en fines tranches, mélange-les avec la moitié de l'huile et une pincée de sel et fais-les cuire au four quinze minutes.",
      "Sur deux feuilles de papier sulfurisé, dépose les filets de bar avec les tomates en morceaux, des rondelles de citron, du sel et le reste de l'huile.",
      "Ferme le papier en papillotes, mets-les au four à côté des pommes de terre et fais cuire quinze minutes de plus.",
      "Ouvre les papillotes à table, avec les pommes de terre à côté.",
    ],
  },
  "tagliata-rocket-parmesan": {
    name: "Tagliata de bœuf à la roquette et au parmesan",
    steps: [
      "Sors le steak du réfrigérateur une demi-heure avant. Fais chauffer une plaque à griller ou une poêle épaisse jusqu'à ce qu'elle soit très chaude.",
      "Fais cuire le steak trois ou quatre minutes de chaque côté, puis laisse-le reposer sur une planche cinq minutes.",
      "Répartis la roquette et les tomates coupées en deux dans les assiettes.",
      "Coupe le steak en tranches, dépose-le sur la roquette et termine avec du sel, l'huile, le vinaigre balsamique et des copeaux de parmesan.",
    ],
  },
  "eggs-tomato-wholemeal-bread": {
    name: "Œufs à la tomate et pain complet",
    steps: [
      "Fais revenir l'oignon haché dans l'huile dans une grande poêle, ajoute le coulis de tomate et une pincée de sel et laisse mijoter dix minutes.",
      "Creuse quatre petits creux dans la sauce avec une cuillère et casse un œuf dans chacun.",
      "Couvre et fais cuire à feu doux six à huit minutes, jusqu'à ce que les blancs soient pris et les jaunes encore coulants.",
      "Termine avec du basilic et du poivre et sers avec le pain grillé.",
    ],
  },
  "chicken-pepper-skewers": {
    name: "Brochettes de poulet et poivrons",
    steps: [
      "Coupe le poulet, les poivrons et l'oignon en morceaux de la même taille.",
      "Mélange-les avec l'huile, le jus de citron, du sel et du romarin ou de l'origan et laisse mariner au moins quinze minutes.",
      "Enfile-les sur des brochettes, en alternant poulet et légumes.",
      "Fais-les cuire sur une plaque à griller bien chaude ou sous le gril du four douze à quinze minutes, en les retournant, jusqu'à ce que le poulet soit cuit à cœur.",
    ],
  },
  "octopus-potato-salad": {
    name: "Salade de poulpe et pommes de terre",
    steps: [
      "Mets le poulpe dans une casserole d'eau froide avec une feuille de laurier, porte à ébullition et fais cuire doucement quarante à cinquante minutes, jusqu'à ce qu'une fourchette s'enfonce facilement. Laisse-le refroidir dans son eau.",
      "Pendant ce temps, fais cuire les pommes de terre dans leur peau, puis épluche-les et coupe-les en morceaux.",
      "Coupe le poulpe en morceaux et le céleri en fines tranches.",
      "Mélange le tout avec l'huile, le jus de citron, le persil et une pincée de sel. Sers tiède ou à température ambiante.",
    ],
  },
  "baked-apples-walnuts": {
    name: "Pommes au four aux noix",
    steps: [
      "Préchauffe le four à 180 °C. Lave les pommes et retire le cœur par le haut, en laissant le fond fermé.",
      "Remplis-les avec les noix concassées, les raisins secs et une pincée de cannelle.",
      "Mets-les dans un plat avec deux doigts d'eau et fais cuire au four trente à trente-cinq minutes, jusqu'à ce qu'elles soient tendres.",
      "Sers-les tièdes avec le miel versé dessus.",
    ],
  },
  "wholemeal-banana-bread": {
    name: "Banana bread complet",
    steps: [
      "Préchauffe le four à 180 °C et chemise un moule à cake avec du papier sulfurisé.",
      "Écrase les bananes mûres à la fourchette, puis incorpore les œufs, le yaourt et l'huile : les bananes apportent toute la douceur nécessaire.",
      "Ajoute la farine avec un sachet de levure chimique, une pincée de sel et de la cannelle, puis les noix concassées.",
      "Verse dans le moule et fais cuire au four environ cinquante minutes, jusqu'à ce qu'une brochette ressorte sèche. Laisse refroidir avant de couper.",
    ],
  },
  "greek-yogurt-cocoa-mousse": {
    name: "Mousse de yaourt grec au cacao",
    steps: [
      "Fouette le yaourt avec le cacao et le miel jusqu'à obtenir une crème lisse et de couleur uniforme.",
      "Répartis-la dans deux verres et laisse-la au réfrigérateur au moins une demi-heure.",
      "Avant de servir, râpe le chocolat noir dessus et ajoute les framboises.",
    ],
  },
  "yogurt-cheesecake-jar": {
    name: "Cheesecake au yaourt en pot, aux fraises",
    steps: [
      "Émiette le pain grillé au fond de deux pots ou verres.",
      "Fouette le yaourt avec la ricotta, le miel et un peu de zeste de citron râpé jusqu'à obtenir une crème onctueuse, et verse-la sur les miettes.",
      "Lave et coupe les fraises et dispose-les dessus.",
      "Laisse au réfrigérateur au moins une heure, pour que le fond ramollisse un peu.",
    ],
  },
  "banana-cocoa-nice-cream": {
    name: "Glace à la banane et au cacao",
    steps: [
      "Épluche les bananes, coupe-les en rondelles et mets-les au congélateur au moins quatre heures, ou toute la nuit.",
      "Mixe les rondelles congelées avec le cacao et le lait, en t'arrêtant de temps en temps pour racler les parois, jusqu'à obtenir la texture d'une glace molle.",
      "Sers aussitôt avec les amandes concassées, ou remets au congélateur une demi-heure si tu la préfères plus ferme.",
    ],
  },
  "oat-banana-cookies": {
    name: "Cookies à l'avoine et à la banane",
    steps: [
      "Préchauffe le four à 180 °C et chemise une plaque avec du papier sulfurisé.",
      "Écrase les bananes mûres, puis mélange-les avec les flocons d'avoine, le chocolat haché et une pincée de cannelle. Laisse reposer cinq minutes.",
      "Forme douze boules avec les mains mouillées, dépose-les sur la plaque et aplatis-les un peu.",
      "Fais cuire au four douze à quinze minutes, jusqu'à ce que les bords soient dorés. Ils durcissent en refroidissant.",
    ],
  },
  "pear-oat-crumble": {
    name: "Crumble aux poires et à l'avoine",
    steps: [
      "Préchauffe le four à 180 °C. Épluche les poires et coupe-les en dés, mélange-les avec le jus de citron et une pincée de cannelle et mets-les dans un plat.",
      "Travaille du bout des doigts les flocons d'avoine, les amandes concassées, le beurre mou et le sirop d'érable jusqu'à obtenir une pâte sableuse.",
      "Répartis le crumble sur les poires.",
      "Fais cuire au four environ trente minutes, jusqu'à ce que le dessus soit doré. Bon tiède ou froid.",
    ],
  },
  "chia-cocoa-pudding": {
    name: "Pudding chia et cacao",
    steps: [
      "Fouette le lait avec le cacao et le miel, puis ajoute les graines de chia.",
      "Mélange à nouveau après dix minutes, pour qu'elles ne s'agglutinent pas, et laisse au réfrigérateur au moins quatre heures, ou toute la nuit.",
      "Sers dans des verres avec les fraises coupées en morceaux.",
    ],
  },
  "hummus-pita-carrots": {
    name: "Houmous, pain pita et carottes",
    steps: [
      "Mixe les pois chiches égouttés avec le tahin, le jus de citron, l'ail, une pincée de sel et deux ou trois cuillerées d'eau, jusqu'à obtenir une crème lisse.",
      "Goûte et rectifie le sel et le citron.",
      "Verse dans un bol et termine avec l'huile et, si tu aimes, du paprika ou du cumin.",
      "Coupe les carottes en bâtonnets et la pita en triangles, et sers-les avec le houmous.",
    ],
  },
};

import type { RecipeTexts } from "../recipeTexts";

/**
 * The recipes of MuW in Spanish (TASK-489 part L, ADR-0397): written by
 * MuW, under each recipe's id (recipes.ts). The steps never name the
 * grams: the user can change them.
 */
export const ES: RecipeTexts = {
  "porridge-banana-walnuts": {
    name: "Porridge con plátano y nueces",
    steps: [
      "Pon los copos de avena y la leche en un cazo con una pizca de sal.",
      "Lleva a un hervor suave y cuece a fuego bajo, removiendo, hasta que el porridge esté cremoso.",
      "Viértelo en un cuenco y añade el plátano en rodajas, las nueces troceadas y la miel.",
    ],
  },
  "greek-yogurt-berries-granola": {
    name: "Yogur griego con frutos rojos y granola",
    steps: [
      "Pon el yogur en un cuenco.",
      "Lava y seca los frutos rojos y repártelos sobre el yogur.",
      "Añade la granola en el último momento, para que siga crujiente, y termina con un hilo de miel.",
    ],
  },
  "scrambled-eggs-wholemeal-toast": {
    name: "Huevos revueltos sobre pan integral",
    steps: [
      "Bate los huevos en un cuenco con una pizca de sal.",
      "Derrite la mantequilla en una sartén a fuego bajo, vierte los huevos y remueve despacio hasta que estén cremosos: retíralos del fuego antes de que se sequen.",
      "Tuesta el pan, pon encima los huevos con un poco de pimienta recién molida y sirve con el tomate en rodajas.",
    ],
  },
  "pasta-tomato": {
    name: "Pasta con tomate",
    steps: [
      "Calienta el aceite en una sartén con el ajo aplastado, a fuego bajo, durante un minuto.",
      "Añade el tomate triturado y una pizca de sal. Deja que hierva suavemente unos diez minutos.",
      "Mientras tanto, cuece la pasta en agua hirviendo con sal y escúrrela al dente, guardando un poco del agua de cocción.",
      "Retira el ajo, saltea la pasta en la salsa con una cucharada de su agua y sirve con el parmesano y unas hojas de albahaca.",
    ],
  },
  "rice-salad": {
    name: "Ensalada de arroz",
    steps: [
      "Cuece el arroz en agua hirviendo con sal, escúrrelo al dente y pásalo por agua fría para cortar la cocción.",
      "Escurre el atún y el maíz. Corta el huevo duro en gajos y las aceitunas en rodajas.",
      "Mézclalo todo en un cuenco con los guisantes, el aceite y una pizca de sal.",
      "Déjala reposar en la nevera al menos media hora antes de servir.",
    ],
  },
  "lentil-soup": {
    name: "Sopa de lentejas",
    steps: [
      "Pica la cebolla, la zanahoria y el apio y póchalos en el aceite en una olla, a fuego bajo, durante cinco minutos.",
      "Añade las lentejas lavadas (las pequeñas no necesitan remojo), el tomate triturado y agua hasta cubrirlas dos dedos.",
      "Cuece con la tapa puesta unos veinticinco minutos, hasta que las lentejas estén tiernas. Añade agua caliente si hace falta y sala solo al final.",
      "Sirve con el pan tostado y, si te gusta, romero o laurel.",
    ],
  },
  "couscous-chickpeas-vegetables": {
    name: "Cuscús con garbanzos y verduras",
    steps: [
      "Corta en dados los calabacines, el pimiento y la zanahoria y saltéalos en una sartén con la mitad del aceite unos ocho minutos: deben quedar crujientes. Sálalos.",
      "Añade los garbanzos escurridos y calienta dos minutos.",
      "Vierte sobre el cuscús el mismo volumen de agua hirviendo con sal, tapa y deja que se hinche cinco minutos. Después suéltalo con un tenedor y el resto del aceite.",
      "Mezcla las verduras y los garbanzos con el cuscús. Menta o perejil al gusto.",
    ],
  },
  "wholemeal-pasta-courgettes-prawns": {
    name: "Pasta integral con calabacín y gambas",
    steps: [
      "Corta el calabacín en cubitos. Pela las gambas y quítales el hilo oscuro del lomo.",
      "Calienta el aceite con el ajo aplastado en una sartén grande, añade el calabacín y cocínalo a fuego medio unos ocho minutos. Sálalo.",
      "Mientras tanto, cuece la pasta en agua hirviendo con sal y escúrrela al dente, guardando un poco del agua de cocción.",
      "Añade las gambas al calabacín durante dos o tres minutos, hasta que se pongan rosadas. Retira el ajo, incorpora la pasta con una cucharada de su agua y termina con la ralladura y el zumo de limón.",
    ],
  },
  "pasta-chickpeas": {
    name: "Pasta con garbanzos",
    steps: [
      "Pica la cebolla y póchala en el aceite con el ajo aplastado y una ramita de romero en una olla a fuego bajo.",
      "Añade los garbanzos escurridos y el tomate triturado, cubre con agua caliente y cuece diez minutos. Tritura un cazo y vuelve a añadirlo.",
      "Añade la pasta y cuécela en la sopa, removiendo a menudo y añadiendo agua caliente si hace falta, el tiempo que indique el paquete.",
      "Sala al final, retira el romero y el ajo y deja reposar un par de minutos antes de servir.",
    ],
  },
  minestrone: {
    name: "Minestrone de verduras",
    steps: [
      "Corta en dados la cebolla, la zanahoria, el apio, las patatas y el calabacín. Corta las judías verdes en trozos cortos.",
      "Pocha la cebolla, la zanahoria y el apio en la mitad del aceite en una olla grande durante cinco minutos.",
      "Añade el resto de las verduras, el tomate triturado y agua suficiente para cubrirlas bien. Cuece con la tapa puesta unos veinticinco minutos.",
      "Añade las alubias escurridas y la pasta y cuece hasta que la pasta esté hecha. Sala y sirve con el resto del aceite, en crudo.",
    ],
  },
  "mushroom-risotto": {
    name: "Risotto de champiñones",
    steps: [
      "Mantén al fuego una olla de agua ligeramente salada, caliente. Limpia los champiñones con un paño húmedo y lamínalos.",
      "Pocha la cebolla picada en el aceite, añade los champiñones y cocínalos a fuego vivo cinco minutos.",
      "Añade el arroz y tuéstalo un minuto, removiendo. Luego añade el agua caliente poco a poco, un cazo cada vez, esperando a que se absorba, durante unos dieciocho minutos.",
      "Fuera del fuego, incorpora el parmesano y el perejil picado. Déjalo tapado un minuto antes de servir.",
    ],
  },
  "barley-salad-feta": {
    name: "Ensalada de cebada con queso feta y verduras",
    steps: [
      "Cuece la cebada perlada en agua hirviendo con sal unos treinta minutos, escúrrela y déjala enfriar.",
      "Corta en dados los tomates, el pepino y el queso feta, y parte las aceitunas por la mitad.",
      "Mézclalo todo con la cebada, el aceite, una pizca de orégano y un poco de sal: el feta ya es salado.",
      "Aguanta bien un día en la nevera: sácala un rato antes de comer.",
    ],
  },
  "pumpkin-soup": {
    name: "Crema de calabaza",
    steps: [
      "Pela la calabaza y las patatas y córtalas en trozos. Corta la cebolla en rodajas.",
      "Pocha la cebolla en el aceite en una olla, añade la calabaza y las patatas y cúbrelas con agua justo hasta el borde.",
      "Cuece con la tapa puesta unos veinte minutos, hasta que estén tiernas, y tritura hasta obtener una crema fina. Sala y añade agua caliente si queda demasiado espesa.",
      "Sirve con el pan tostado en cubitos, las pipas de calabaza y un poco de pimienta recién molida.",
    ],
  },
  "wholemeal-pasta-broccoli-anchovies": {
    name: "Pasta integral con brócoli y anchoas",
    steps: [
      "Corta el brócoli en ramilletes pequeños y cuécelo en agua con sal cuatro minutos. Luego añade la pasta al mismo agua.",
      "Mientras tanto, calienta el aceite con el ajo, un poco de guindilla si quieres y las anchoas, que se deshacen en un minuto a fuego bajo.",
      "Escurre la pasta y el brócoli al dente, guardando un poco del agua.",
      "Saltéalos en la sartén con una cucharada del agua hasta que el brócoli quede cremoso. Prueba antes de añadir sal.",
    ],
  },
  "spaghetti-clams": {
    name: "Espaguetis con almejas",
    steps: [
      "Deja las almejas una hora en agua fría con sal, para que suelten la arena, y acláralas.",
      "Calienta el aceite con el ajo en una sartén grande, añade las almejas, tapa y cocina a fuego vivo hasta que se abran. Tira las que sigan cerradas.",
      "Cuece los espaguetis en agua con poca sal y escúrrelos dos minutos antes.",
      "Termina de cocinarlos en la sartén con las almejas y su jugo, añade perejil picado y sirve.",
    ],
  },
  "chicken-rice-broccoli": {
    name: "Pollo con arroz y brócoli",
    steps: [
      "Cuece el arroz en agua hirviendo con sal y escúrrelo.",
      "Separa el brócoli en ramilletes y cuécelo al vapor o en agua hirviendo cinco o seis minutos: debe quedar verde y firme.",
      "Corta el pollo en tiras, sálalo y cocínalo en una sartén con la mitad del aceite, a fuego vivo, hasta que esté dorado por fuera y hecho por dentro.",
      "Monta el plato con el arroz, el brócoli y el pollo. Aliña con el resto del aceite y el zumo de limón.",
    ],
  },
  "salmon-potatoes-green-beans": {
    name: "Salmón con patatas y judías verdes",
    steps: [
      "Pela las patatas, córtalas en trozos y cuécelas en agua con sal unos quince minutos. En los últimos seis o siete minutos añade las judías verdes sin las puntas.",
      "Mientras tanto, sala el salmón y cocínalo en una sartén antiadherente, primero por el lado de la piel, tres o cuatro minutos por cada lado.",
      "Escurre las patatas y las judías verdes y alíñalas con el aceite.",
      "Sirve el salmón con las verduras y el zumo de limón.",
    ],
  },
  "courgette-frittata": {
    name: "Frittata de calabacín",
    steps: [
      "Corta los calabacines en rodajas finas y la cebolla en tiras. Cocínalos en una sartén con el aceite de ocho a diez minutos, hasta que estén tiernos, y sálalos.",
      "Bate los huevos con el parmesano, una pizca de sal y pimienta.",
      "Vierte los huevos sobre los calabacines, baja el fuego, tapa y cocina cinco minutos.",
      "Da la vuelta a la frittata con ayuda de un plato y cocínala dos o tres minutos más.",
    ],
  },
  "caprese-bread": {
    name: "Caprese con pan",
    steps: [
      "Corta los tomates y la mozzarella en rodajas del mismo grosor.",
      "Altérnalas en un plato.",
      "Aliña con el aceite, una pizca de sal y hojas de albahaca.",
      "Sirve con el pan.",
    ],
  },
  "baked-cod-tomatoes-olives": {
    name: "Bacalao al horno con tomate y aceitunas",
    steps: [
      "Calienta el horno a 200 °C. Corta los tomates en trozos y ponlos en una fuente de horno con las aceitunas, la mitad del aceite y una pizca de sal.",
      "Coloca encima los lomos de bacalao, sálalos ligeramente y rocíalos con el resto del aceite.",
      "Hornea de quince a veinte minutos, hasta que el pescado se desmigue con facilidad.",
      "Termina con perejil o albahaca y sirve con el pan.",
    ],
  },
  "lemon-turkey-salad": {
    name: "Pavo al limón con ensalada",
    steps: [
      "Aplana bien los filetes de pavo, sálalos y pásalos ligeramente por la harina.",
      "Cocínalos en una sartén con dos tercios del aceite a fuego vivo, dos minutos por cada lado.",
      "Añade el zumo de limón y una cucharada de agua y deja que espese un minuto hasta formar una salsa ligera.",
      "Sirve con la lechuga y el tomate en rodajas, aliñados con el resto del aceite.",
    ],
  },
  "tofu-vegetable-stir-fry": {
    name: "Salteado de tofu con verduras",
    steps: [
      "Seca el tofu con papel de cocina y córtalo en cubos. Corta las verduras en tiras finas y el brócoli en ramilletes pequeños.",
      "Dora el tofu en una sartén grande con la mitad del aceite a fuego vivo y resérvalo.",
      "En la misma sartén cocina las verduras con el resto del aceite cinco o seis minutos, removiendo: deben quedar crujientes. Jengibre rallado al gusto.",
      "Vuelve a poner el tofu, añade la salsa de soja, saltea un minuto y sirve.",
    ],
  },
  "sea-bass-papillote-potatoes": {
    name: "Lubina en papillote con patatas",
    steps: [
      "Calienta el horno a 200 °C. Corta las patatas en rodajas finas, mézclalas con la mitad del aceite y una pizca de sal y hornéalas quince minutos.",
      "Sobre dos hojas de papel de horno coloca los lomos de lubina con el tomate en trozos, rodajas de limón, sal y el resto del aceite.",
      "Cierra el papel en forma de paquetes, ponlos en el horno junto a las patatas y hornea quince minutos más.",
      "Abre los paquetes en la mesa, con las patatas al lado.",
    ],
  },
  "tagliata-rocket-parmesan": {
    name: "Tagliata de ternera con rúcula y parmesano",
    steps: [
      "Saca el filete de la nevera media hora antes. Calienta una plancha o una sartén gruesa hasta que esté muy caliente.",
      "Cocina el filete tres o cuatro minutos por cada lado y déjalo reposar cinco minutos sobre una tabla.",
      "Reparte la rúcula y los tomates partidos por la mitad en los platos.",
      "Corta el filete en lonchas, colócalo sobre la rúcula y termina con sal, el aceite, el vinagre balsámico y lascas de parmesano.",
    ],
  },
  "eggs-tomato-wholemeal-bread": {
    name: "Huevos en salsa de tomate con pan integral",
    steps: [
      "Pocha la cebolla picada en el aceite en una sartén ancha, añade el tomate triturado y una pizca de sal y deja que hierva suavemente diez minutos.",
      "Haz cuatro huecos en la salsa con una cuchara y casca un huevo en cada uno.",
      "Tapa y cocina a fuego bajo de seis a ocho minutos, hasta que las claras cuajen y las yemas sigan blandas.",
      "Termina con albahaca y pimienta y sirve con el pan tostado.",
    ],
  },
  "chicken-pepper-skewers": {
    name: "Brochetas de pollo y pimiento",
    steps: [
      "Corta el pollo, los pimientos y la cebolla en trozos del mismo tamaño.",
      "Mézclalos con el aceite, el zumo de limón, sal y romero u orégano y déjalos al menos quince minutos.",
      "Ensártalos en pinchos, alternando pollo y verduras.",
      "Cocínalos en una plancha caliente o bajo el grill del horno de doce a quince minutos, dándoles la vuelta, hasta que el pollo esté hecho por dentro.",
    ],
  },
  "octopus-potato-salad": {
    name: "Ensalada de pulpo y patata",
    steps: [
      "Pon el pulpo en una olla con agua fría y una hoja de laurel, lleva a ebullición y cuece a fuego suave de cuarenta a cincuenta minutos, hasta que un tenedor entre con facilidad. Déjalo enfriar en su agua.",
      "Mientras tanto, cuece las patatas con piel, luego pélalas y córtalas en trozos.",
      "Corta el pulpo en trozos y el apio en rodajas finas.",
      "Mézclalo todo con el aceite, el zumo de limón, perejil y una pizca de sal. Sirve templada o a temperatura ambiente.",
    ],
  },
  "baked-apples-walnuts": {
    name: "Manzanas al horno con nueces",
    steps: [
      "Calienta el horno a 180 °C. Lava las manzanas y quítales el corazón por arriba, dejando cerrada la base.",
      "Rellénalas con las nueces troceadas, las pasas y una pizca de canela.",
      "Ponlas en una fuente de horno con dos dedos de agua y hornea de treinta a treinta y cinco minutos, hasta que estén tiernas.",
      "Sírvelas templadas con la miel por encima.",
    ],
  },
  "wholemeal-banana-bread": {
    name: "Pan de plátano integral",
    steps: [
      "Calienta el horno a 180 °C y forra un molde de plum cake con papel de horno.",
      "Aplasta los plátanos maduros con un tenedor y bate después los huevos, el yogur y el aceite: los plátanos ya aportan todo el dulzor que hace falta.",
      "Incorpora la harina con un sobre de levadura, una pizca de sal y canela, y después las nueces troceadas.",
      "Vierte la masa en el molde y hornea unos cincuenta minutos, hasta que un palillo salga seco. Déjalo enfriar antes de cortarlo.",
    ],
  },
  "greek-yogurt-cocoa-mousse": {
    name: "Mousse de yogur griego y cacao",
    steps: [
      "Bate el yogur con el cacao y la miel hasta que quede suave y de color uniforme.",
      "Reparte la crema en dos vasos y déjala en la nevera al menos media hora.",
      "Antes de servir, ralla el chocolate negro por encima y añade las frambuesas.",
    ],
  },
  "yogurt-cheesecake-jar": {
    name: "Tarta de queso con yogur en vasito con fresas",
    steps: [
      "Desmenuza el pan tostado en el fondo de dos tarros o vasos.",
      "Bate el yogur con la ricota, la miel y un poco de ralladura de limón hasta que quede cremoso y viértelo sobre las migas.",
      "Lava y corta las fresas y colócalas encima.",
      "Déjalo en la nevera al menos una hora, para que la base se ablande un poco.",
    ],
  },
  "banana-cocoa-nice-cream": {
    name: "Helado de plátano y cacao",
    steps: [
      "Pela los plátanos, córtalos en rodajas y congélalos al menos cuatro horas, o toda la noche.",
      "Tritura las rodajas congeladas con el cacao y la leche, parando de vez en cuando para rascar los lados, hasta que parezca un helado blando.",
      "Sirve enseguida con las almendras troceadas, o vuelve a ponerlo en el congelador media hora si lo prefieres más firme.",
    ],
  },
  "oat-banana-cookies": {
    name: "Galletas de avena y plátano",
    steps: [
      "Calienta el horno a 180 °C y forra una bandeja con papel de horno.",
      "Aplasta los plátanos maduros y mezcla después la avena, el chocolate troceado y una pizca de canela. Déjalo reposar cinco minutos.",
      "Haz doce bolas con las manos húmedas, colócalas en la bandeja y aplánalas un poco.",
      "Hornea de doce a quince minutos, hasta que los bordes estén dorados. Se endurecen al enfriarse.",
    ],
  },
  "pear-oat-crumble": {
    name: "Crumble de pera y avena",
    steps: [
      "Calienta el horno a 180 °C. Pela las peras y córtalas en dados, mézclalas con el zumo de limón y una pizca de canela y ponlas en una fuente de horno.",
      "Mezcla con los dedos la avena, las almendras troceadas, la mantequilla blanda y el sirope de arce hasta que quede desmenuzado.",
      "Reparte el crumble sobre las peras.",
      "Hornea unos treinta minutos, hasta que esté dorado por encima. Está rico tibio o frío.",
    ],
  },
  "chia-cocoa-pudding": {
    name: "Pudin de chía y cacao",
    steps: [
      "Bate la leche con el cacao y la miel y añade después las semillas de chía.",
      "Vuelve a remover a los diez minutos, para que no se apelmacen, y déjalo en la nevera al menos cuatro horas, o toda la noche.",
      "Sirve en vasos con las fresas cortadas en trozos.",
    ],
  },
  "hummus-pita-carrots": {
    name: "Hummus con pan de pita y zanahorias",
    steps: [
      "Tritura los garbanzos escurridos con el tahini, el zumo de limón, el ajo, una pizca de sal y dos o tres cucharadas de agua, hasta que la crema quede fina.",
      "Prueba y rectifica de sal y limón.",
      "Viértelo en un cuenco y termina con el aceite y, si te gusta, pimentón o comino.",
      "Corta las zanahorias en bastones y la pita en triángulos, y sírvelas con el hummus.",
    ],
  },
};

import type { Language } from "../i18n/languages";
import { DE } from "./content/de";
import { EN } from "./content/en";
import { ES } from "./content/es";
import { FR } from "./content/fr";
import { IT } from "./content/it";
import {
  ABOUT_IDS,
  type AboutBlock,
  type AboutContent,
  type AboutDocument,
  aboutDocument,
  isAboutId,
  PLACEHOLDER,
  PLACEHOLDER_PATTERN,
} from "./documents";

/** The five languages (TASK-210 F). */
const CONTENTS: [Language, AboutContent][] = [
  ["en", EN],
  ["de", DE],
  ["it", IT],
  ["es", ES],
  ["fr", FR],
];

/** Every paragraph and point of a text, with its title and headings. */
function lines(text: AboutDocument): string[] {
  return [
    text.title,
    ...text.sections.flatMap((section) => [
      section.heading,
      ...section.blocks.flatMap((block) =>
        typeof block === "string" ? [block] : block.bullets,
      ),
    ]),
  ];
}

function all(text: AboutDocument): string {
  return lines(text).join("\n");
}

/** Who controls the data and where to write, given by the user (TASK-237 D). */
const CONTROLLER = "Luca Pallaoro";
const CONTACT = "muw2610@gmail.com";

/** A paragraph, or how many points: what two languages must share. */
function shape(block: AboutBlock): string {
  return typeof block === "string" ? "paragraph" : `${block.bullets.length} points`;
}

describe.each(ABOUT_IDS)("«%s»", (id) => {
  test.each(CONTENTS)(
    "in «%s» has the sections of English, block by block",
    (_, content) => {
      const english = EN[id].sections.map((section) => section.blocks.map(shape));
      const other = content[id].sections.map((section) => section.blocks.map(shape));
      expect(other).toEqual(english);
      expect(content[id].draft).toBe(EN[id].draft);
      expect(content[id].updated === null).toBe(EN[id].updated === null);
    },
  );

  test.each(CONTENTS)(
    "in «%s» no text is empty, and no heading comes twice",
    (_, content) => {
      const text = content[id];
      expect(lines(text).filter((line) => line.trim() === "")).toEqual([]);
      const headings = text.sections.map((section) => section.heading);
      expect(new Set(headings).size).toBe(headings.length);
      for (const section of text.sections) {
        expect(section.blocks.length).toBeGreaterThan(0);
      }
    },
  );

  test.each(CONTENTS)("in «%s» there is no address and no link", (_, content) => {
    // The only address is where to write about one's data.
    const text = all(content[id]).replaceAll(CONTACT, "");
    // An email address, a web address, a phone number: none is decided yet.
    expect(text).not.toMatch(/[^\s@[]+@[^\s@]+\.[a-z]{2,}/i);
    expect(text).not.toMatch(/https?:|www\./i);
    expect(text).not.toMatch(/\+\d{6,}/);
  });
});

test.each(CONTENTS)(
  "«Help» in «%s» has around ten short sections and is not a draft",
  (_, content) => {
    expect(content.help.draft).toBe(false);
    expect(content.help.updated).toBeNull();
    expect(content.help.sections.length).toBeGreaterThanOrEqual(8);
    expect(content.help.sections.length).toBeLessThanOrEqual(12);
    // Where to write is still to fill.
    expect(all(content.help)).toContain(PLACEHOLDER.contact);
  },
);

test("«Help» in Italian names the buttons as the app shows them now", () => {
  // «Draw» and the run are in Italian since TASK-210 B and D.
  const text = all(IT.help);
  expect(text).not.toMatch(/«(Draw route|Export GPX|Start|Pause|Resume|Discard)»/);
  expect(text).toContain("«Disegna il percorso»");
  expect(text).toContain("«Pausa» ferma il tempo e «Riprendi»");
});

describe("«Terms» is a draft", () => {
  test.each(CONTENTS)("in «%s», with its day", (_, content) => {
    expect(content.terms.draft).toBe(true);
    // Redated for the recipes users publish (TASK-564 part B0).
    expect(content.terms.updated).toMatch(
      /^5 (December|dicembre|décembre) 2026$|^5\. Dezember 2026$|^5 de diciembre de 2026$/,
    );
  });

  test.each(CONTENTS)(
    "in «%s» who runs MuW and where to write are to fill",
    (_, content) => {
      const text = all(content.terms);
      expect(text).toContain(PLACEHOLDER.name);
      expect(text).toContain(PLACEHOLDER.contact);
    },
  );
});

describe("«Privacy» is final, approved by the user (TASK-237 D)", () => {
  test.each(CONTENTS)("in «%s», with the day of the approval", (_, content) => {
    expect(content.privacy.draft).toBe(false);
    // Redated for the estimate of a daily target in «Nutrition» (TASK-489 part J).
    // Redated for the paragliding landings nearby and the wind aloft (TASK-479 parts D6, H).
    // Redated for following at once with «Approve followers» off (TASK-459 part C).
    // Redated for the meeting point and «Destination» of an outing (TASK-495 part C2).
    // Redated for the photo with the drawing that others may share (TASK-525).
    // Redated for a paragliding flight's numbers in its post (TASK-479 F4a).
    // And for the chat of a group, its messages and photos (TASK-495 part E).
    // Redated for a picture of «Share» as a photo of the post (TASK-546 part B).
    // Redated for the photo of a meal read on our server (TASK-489 part M4).
    // Redated for a ski day's rating and après-ski, shared (TASK-549 part G).
    // And for the live yoga classes held by teachers (TASK-548 part D).
    // And for the recipes users publish (TASK-564 part B0).
    // And for the wind on the water and the map of spots (TASK-533 parts D0, E0).
    // Redated for the copy of one's data in «Settings» and the bell without
    // contests (TASK-574, TASK-578).
    // And for the visitors of the website (TASK-589 D).
    // Redated for the workouts read with «From Apple Health» (TASK-598 A).
    // Redated for the group shape drawn together, a piece each (TASK-602).
    // Redated for «Ready today?», on the phone only (TASK-603).
    // And for a shape that stays with the group when who started it
    // deletes the account (TASK-602).
    // Redated for the golf courses, holes and greens asked of OpenStreetMap
    // at the start of a round (TASK-552 part C2).
    // Redated for «Who was there» (TASK-612), the water in «Nutrition»
    // (TASK-611) and the heart rate of a match indoors (TASK-552 B6b).
    // Redated for the body measurements kept on the phone (TASK-624).
    // Redated for the phone's calendar (TASK-635).
    // And for the diary a user sends with «Send to my dietitian» (TASK-648).
    // And for the post of a «Prevention» routine done (TASK-634).
    expect(content.privacy.updated).toMatch(
      /^23 December 2026$|^23 dicembre 2026$|^23\. Dezember 2026$|^23 décembre 2026$|^23 de diciembre de 2026$/,
    );
  });

  test.each(CONTENTS)(
    "in «%s» nothing is left to fill: the controller, where to write, the legal bases",
    (_, content) => {
      const text = all(content.privacy);
      expect(text).not.toMatch(PLACEHOLDER_PATTERN);
      expect(text).toContain(CONTROLLER);
      expect(text).toContain(CONTACT);
      const bases =
        content.privacy.sections[
          EN.privacy.sections.findIndex(
            (section) => section.heading === "Why we may use your data",
          )
        ];
      expect(bases.blocks).toHaveLength(1);
      expect(shape(bases.blocks[0])).toBe("4 points");
    },
  );
});

test("who provides MuW is still to fill; who controls the data is the user (TASK-237 D)", () => {
  expect(all(EN.terms)).toMatch(/provided by \[name\]/);
  expect(all(IT.terms)).toMatch(/offerta da \[name\]/);
  expect(all(EN.privacy)).toMatch(/controller of your personal data is Luca Pallaoro/);
  expect(all(IT.privacy)).toMatch(
    /titolare del trattamento dei tuoi dati personali è Luca Pallaoro/,
  );
  expect(all(DE.terms)).toMatch(/von \[name\] angeboten/);
  expect(all(ES.terms)).toMatch(/la ofrece \[name\]/);
  expect(all(FR.terms)).toMatch(/fournie par \[name\]/);
  expect(all(DE.privacy)).toMatch(/personenbezogenen Daten ist Luca Pallaoro/);
  expect(all(ES.privacy)).toMatch(/tus datos personales es Luca Pallaoro/);
  expect(all(FR.privacy)).toMatch(/tes données personnelles est Luca Pallaoro/);
  // «write to» is followed by the place to fill, by «us», or by the address.
  for (const [, content] of CONTENTS) {
    for (const id of ABOUT_IDS) {
      const after = [
        ...all(content[id]).matchAll(
          // A whole word: not the «escribe a» of "describe a shape".
          /(?<!\p{L})(?:write to|scrivi a|schreib an|escribe a|écris à) (\S+)/giu,
        ),
      ];
      for (const match of after) {
        expect(["[contact", "us", CONTACT]).toContain(match[1].replace(/[.,]$/, ""));
      }
    }
  }
});

test.each(CONTENTS)("the law of the terms is an open point in «%s»", (_, content) => {
  expect(all(content.terms)).toContain(PLACEHOLDER.law);
});

test("the places to fill are found by the page's pattern", () => {
  for (const mark of Object.values(PLACEHOLDER)) {
    expect(`a ${mark} b`.split(PLACEHOLDER_PATTERN)).toEqual(["a ", mark, " b"]);
  }
});

test("«Privacy» says what the phone number is for (ADR-0150, TASK-262 C)", () => {
  const english = all(EN.privacy);
  expect(english).toMatch(/It is optional/);
  expect(english).toMatch(/only you see it/);
  expect(english).toMatch(
    /friends who have your number in their phone's contacts can find/,
  );
  expect(english).not.toMatch(/does not exist yet/);
  expect(english).toMatch(/remove it at any time from «Settings»/);
  const italian = all(IT.privacy);
  expect(italian).toMatch(/È facoltativo/);
  expect(italian).toMatch(/lo vedi solo tu/);
  expect(italian).toMatch(/gli amici che hanno il tuo numero nella rubrica/);
  expect(italian).not.toMatch(/ancora non esiste/);
  expect(italian).toMatch(/toglierlo in ogni momento da «Impostazioni»/);
});

describe("«Privacy» says honestly what the search from the contacts sends (TASK-262 C)", () => {
  const sections: Record<string, string> = {
    en: "Friends from your contacts",
    it: "Amici dalla rubrica",
    de: "Freunde aus deinen Kontakten",
    fr: "Des amis dans tes contacts",
    es: "Amigos de tus contactos",
  };
  // The hash can be undone by trying every number: the protection is the server keeping none.
  const honest: Record<string, RegExp[]> = {
    en: [/trying every possible number/, /keeps none of them/, /only when you tap it/],
    it: [
      /provando tutti i numeri possibili/,
      /non ne tiene nessuno/,
      /solo quando lo tocchi/,
    ],
    de: [
      /alle möglichen Nummern ausprobiert/,
      /keinen davon behält/,
      /wenn du darauf tippst/,
    ],
    fr: [
      /tous les numéros possibles/,
      /n'en garde aucun/,
      /seulement quand tu le touches/,
    ],
    es: [/todos los números posibles/, /no conserva ninguno/, /solo cuando lo tocas/],
  };
  test.each(CONTENTS)("in «%s»", (language, content) => {
    const section = content.privacy.sections.find(
      (one) => one.heading === sections[language],
    );
    expect(section).toBeDefined();
    const text = all({ ...content.privacy, sections: section ? [section] : [] });
    expect(text).toMatch(/SHA-256/);
    for (const words of honest[language]) {
      expect(text).toMatch(words);
    }
  });
});

test("«Help» and «Privacy» say what push and the emails send (ADR-0206, ADR-0226, ADR-0244)", () => {
  for (const text of [all(EN.help), all(EN.privacy)]) {
    expect(text).toMatch(/off until you turn them on/);
    // «Email when I'm away» is on until turned off (TASK-284).
    expect(text).toMatch(/on until you turn it off/);
    expect(text).not.toMatch(/no emails yet/);
  }
  for (const text of [all(IT.help), all(IT.privacy)]) {
    expect(text).toMatch(/spent[ie] finché non l[ie] accendi/);
    expect(text).toMatch(/acces[oa] finché non l[oa] spegni/);
    expect(text).not.toMatch(/non manda ancora email/);
  }
  // The emails: one a day at most for the news, one per absence, Resend.
  expect(all(EN.privacy)).toMatch(/one email a day at most/);
  expect(all(EN.privacy)).toMatch(/One per absence/);
  expect(all(EN.privacy)).toMatch(/Resend, in the United States, sends MuW's emails/);
  // The emails the account needs (TASK-300), with no switch.
  expect(all(EN.privacy)).toMatch(
    /Emails your account needs, which no switch turns off/,
  );
  expect(all(IT.privacy)).toMatch(/Le email che servono al tuo account/);
  expect(all(IT.privacy)).toMatch(/al massimo una email al giorno/);
  expect(all(EN.help)).toMatch(
    /follow requests, accepted requests, new followers, reactions, comments and tags/,
  );
  expect(all(IT.help)).toMatch(
    /richieste di follow, richieste accettate, nuovi follower, reazioni, commenti e tag/,
  );
  // Who gets the token, and when it goes.
  expect(all(EN.privacy)).toMatch(
    /Expo's push service, which hands them to Apple or Google/,
  );
  expect(all(EN.privacy)).toMatch(/turn push off, log out or delete your account/);
  expect(all(IT.privacy)).toMatch(
    /servizio push di Expo, che le passa ad Apple o a Google/,
  );
});

test("«Privacy» says how the account is deleted and what goes with it", () => {
  const english = all(EN.privacy);
  expect(english).toMatch(
    /delete your account, everything that is yours is deleted at once/,
  );
  expect(english).toMatch(/«Settings», «Delete account»/);
  expect(english).toMatch(/out of every backup within 14 days/);
  expect(english).toMatch(/the whole track, start and end included/);
  expect(english).toMatch(/at least 16/);
  const italian = all(IT.privacy);
  expect(italian).toMatch(
    /elimini l'account, tutto quello che è tuo si cancella subito/,
  );
  expect(italian).toMatch(/«Impostazioni», «Elimina account»/);
  expect(italian).toMatch(/fuori da ogni copia entro 14 giorni/);
  expect(italian).toMatch(/la traccia intera, partenza e arrivo compresi/);
  expect(italian).toMatch(/almeno 16 anni/);
});

test("«Terms» says the route is a suggestion and who answers for the way", () => {
  expect(all(EN.terms)).toMatch(/A route is a suggestion computed from map data/);
  expect(all(EN.terms)).toMatch(/You are responsible for where you go/);
  expect(all(EN.terms)).toMatch(/at least 16 years old/);
  expect(all(IT.terms)).toMatch(
    /Un percorso è un suggerimento calcolato dai dati della mappa/,
  );
  expect(all(IT.terms)).toMatch(/Sei tu responsabile di dove vai/);
});

test("each language reads its own texts (TASK-210 F)", () => {
  for (const [language, content] of CONTENTS) {
    for (const id of ABOUT_IDS) {
      expect(aboutDocument(id, language)).toBe(content[id]);
    }
  }
});

test("the three texts are told from the other pages of «Profile»", () => {
  expect(ABOUT_IDS.every(isAboutId)).toBe(true);
  expect(isAboutId("settings")).toBe(false);
});

test("«Help» and «Privacy» say «Everyone» is for an activity added from a file, or a gym workout written by hand, with the Feed's «+», not one recorded from it (TASK-481 A, TASK-484 B)", () => {
  const fromFile: Record<Language, RegExp> = {
    en: /from a file/,
    it: /da un file/,
    de: /aus einer Datei/,
    fr: /depuis un fichier/,
    es: /desde un archivo/,
  };
  const byHand: Record<Language, RegExp> = {
    en: /gym workout (?:you write|written) by hand/,
    it: /allenamento in palestra scritto a mano/,
    de: /(?:Training im Fitnessstudio, das du von Hand einträgst|von Hand eingetragenes Training im Fitnessstudio)/,
    fr: /séance en salle écrite à la main/,
    es: /entrenamiento de gimnasio (?:que escribes|escrito) a mano/,
  };
  for (const [language, content] of CONTENTS) {
    // The guide says what the app does now: no workout by hand in MuW for
    // routes only (TASK-726). «Privacy» also covers who has a MuW of before.
    for (const [text, gym] of [
      [all(content.help), false],
      [all(content.privacy), true],
    ] as const) {
      const plus = text
        .split(/(?<=\.)\s/)
        .filter((sentence) => sentence.includes("«+»"));
      expect(plus.length).toBeGreaterThan(0);
      for (const sentence of plus) {
        expect(sentence).toMatch(fromFile[language]);
        expect(byHand[language].test(sentence)).toBe(gym);
      }
    }
  }
});

test("«Privacy» says what a gym workout written by hand keeps, and that the gym milestones count only what MuW records (TASK-484 B)", () => {
  const kept: Record<Language, RegExp> = {
    en: /gym workout written by hand, we keep its day, time, duration, exercises, sets and weights/,
    it: /allenamento in palestra scritto a mano, ne teniamo giorno, ora, durata, esercizi, serie e pesi/,
    de: /von Hand einträgst, speichern wir Tag, Uhrzeit, Dauer, Übungen, Sätze und Gewichte/,
    fr: /écrite à la main, nous gardons son jour, son heure, sa durée, ses exercices, ses séries et ses poids/,
    es: /escrito a mano, guardamos su día, hora, duración, ejercicios, series y pesos/,
  };
  const milestones: Record<Language, RegExp> = {
    en: /counted from the workouts you record with MuW/,
    it: /contati dagli allenamenti che registri con MuW/,
    de: /gezählt aus den Trainings, die du mit MuW aufzeichnest/,
    fr: /comptés sur les séances que tu enregistres avec MuW/,
    es: /contados de los entrenamientos que registras con MuW/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(kept[language]);
    expect(all(content.privacy)).toMatch(milestones[language]);
  }
});

test("«Privacy» says a gym plan shared in the Feed is a copy that others can copy, in all five languages (TASK-485 B)", () => {
  const shared: Record<Language, RegExp[]> = {
    en: [
      /unless you share one in the Feed/,
      /copy the plan into their own plans/,
      /copies already made stay with whoever made them/,
    ],
    it: [
      /a meno che tu non ne condivida una nel Feed/,
      /può copiare la scheda tra le sue/,
      /le copie già fatte restano a chi le ha fatte/,
    ],
    de: [
      /außer du teilst einen im Feed/,
      /den Plan in seine eigenen Pläne kopieren/,
      /schon gemachte Kopien bleiben/,
    ],
    fr: [
      /sauf si tu en partages un dans le Feed/,
      /copier le programme dans ses propres programmes/,
      /les copies déjà faites restent/,
    ],
    es: [
      /salvo que compartas una en el Feed/,
      /copiar la rutina entre sus propias rutinas/,
      /las copias ya hechas se quedan/,
    ],
  };
  for (const [language, content] of CONTENTS) {
    const privacy = all(content.privacy);
    for (const sentence of shared[language]) {
      expect(privacy).toMatch(sentence);
    }
    // The help does not promise it: only «Privacy» tells what a shared plan carries.
    expect(all(content.help)).not.toMatch(shared[language][0]);
  }
});

test("«Privacy» says the heart rate is read at the end of a gym workout too, by itself after the first tap (TASK-385 G3)", () => {
  const gym: Record<Language, RegExp[]> = {
    en: [
      /or a workout at the gym you tap «Add heart rate from Apple Health»/,
      /at the end of each swim and workout/,
    ],
    it: [
      /o a fine allenamento in palestra tocchi «Aggiungi il battito da Salute»/,
      /alla fine di ogni nuotata e di ogni allenamento/,
    ],
    de: [
      /oder eines Trainings im Fitnessstudio auf «Herzfrequenz aus Apple Health hinzufügen»/,
      /am Ende jedes Schwimmens und jedes Trainings/,
    ],
    es: [
      /o de un entrenamiento en el gimnasio tocas «Añadir la frecuencia cardiaca desde Salud»/,
      /al final de cada sesión de natación y de cada entrenamiento/,
    ],
    fr: [
      /ou d'une séance en salle de sport, tu touches «Ajouter la fréquence cardiaque depuis Santé»/,
      /à la fin de chaque nage et de chaque séance/,
    ],
  };
  for (const [language, content] of CONTENTS) {
    const privacy = all(content.privacy);
    for (const sentence of gym[language]) {
      expect(privacy).toMatch(sentence);
    }
  }
});

test("«Privacy» says what is kept of the gear and who sees it, in all five languages (TASK-486)", () => {
  const gear: Record<Language, RegExp[]> = {
    en: [/You can add your gear/, /«Hide from profile»/, /an item of gear/],
    it: [
      /Puoi aggiungere la tua attrezzatura/,
      /«Nascondi dal profilo»/,
      /un attrezzo, un commento/,
    ],
    de: [
      /Du kannst deine Ausrüstung hinzufügen/,
      /«Im Profil ausblenden»/,
      /ein Teil deiner Ausrüstung/,
    ],
    fr: [
      /Tu peux ajouter ton matériel/,
      /«Masquer du profil»/,
      /un article de matériel/,
    ],
    es: [/Puedes añadir tu equipo/, /«Ocultar del perfil»/, /un artículo de equipo/],
  };
  for (const [language, content] of CONTENTS) {
    const privacy = all(content.privacy);
    for (const sentence of gear[language]) {
      expect(privacy).toMatch(sentence);
    }
    // The help does not tell of the gear yet.
    expect(all(content.help)).not.toMatch(gear[language][0]);
  }
});

test("«Privacy» says a saved flight counts, without a name, in the history of its takeoff, shown from three pilots (TASK-493 B)", () => {
  const fromThree: Record<Language, RegExp> = {
    en: /at least three different pilots/,
    it: /almeno tre/,
    de: /mindestens drei verschiedene Piloten/,
    fr: /au moins trois pilotes différents/,
    es: /al menos tres pilotos distintos/,
  };
  for (const [language, content] of CONTENTS) {
    const text = all(content.privacy);
    expect(text).toMatch(fromThree[language]);
    expect(text).toMatch(/OpenStreetMap\./);
  }
});

test("«Privacy» says the weigh-ins and the body measurements stay on the phone, with the account signed in, and go when it is deleted (TASK-489 K1, TASK-624)", () => {
  const weighIns: Record<Language, [RegExp, RegExp]> = {
    en: [
      /your weigh-ins, your body measurements, your goal weight and your milestones are kept on your phone only/,
      /deleted from this phone when you delete the account/,
    ],
    it: [
      /le tue pesate, le tue misure del corpo, il tuo peso obiettivo e le tue tappe restano solo sul tuo telefono/,
      /si cancellano da questo telefono quando elimini l'account/,
    ],
    de: [
      /deine Wiegungen, deine Körpermaße, dein Zielgewicht und deine Etappen bleiben nur auf deinem Handy/,
      /von diesem Handy gelöscht, wenn du das Konto in der App löschst/,
    ],
    fr: [
      /tes pesées, tes mensurations, ton poids objectif et tes étapes restent uniquement sur ton téléphone/,
      /effacés de ce téléphone quand tu supprimes le compte/,
    ],
    es: [
      /tus pesadas, tus medidas corporales, tu peso objetivo y tus etapas se guardan solo en tu teléfono/,
      /se borran de este teléfono cuando eliminas la cuenta/,
    ],
  };
  for (const [language, content] of CONTENTS) {
    const text = all(content.privacy);
    for (const line of weighIns[language]) {
      expect(text).toMatch(line);
    }
    expect(text).toMatch(/18/);
  }
});

test("«Terms» say the goal weight's limit comes from public thresholds (TASK-489 K1)", () => {
  const limit: Record<Language, RegExp> = {
    en: /below a body mass index of 18\.5, or before you are 18/,
    it: /sotto un indice di massa corporea di 18,5, né prima dei 18 anni/,
    de: /unter einem Body-Mass-Index von 18,5 festlegen, und keines, bevor du 18 bist/,
    fr: /sous un indice de masse corporelle de 18,5, ni avant tes 18 ans/,
    es: /por debajo de un índice de masa corporal de 18,5, ni antes de los 18 años/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.terms)).toMatch(limit[language]);
  }
});

test("«Privacy» says what is kept of a stretching session, on its own or inside a workout at the gym (TASK-466 C)", () => {
  const stretching: Record<Language, RegExp> = {
    en: /A stretching session is saved with its routine, its length and how many exercises you did/,
    it: /Una sessione di stretching si salva con la sua routine/,
    de: /Eine Stretching-Einheit wird mit ihrer Routine/,
    fr: /Une séance d'étirements est enregistrée avec sa routine/,
    es: /Una sesión de estiramientos se guarda con su rutina/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(stretching[language]);
  }
});

test("«Privacy» says the group runs and the groups nearby are found with the position rounded to about 1 km (TASK-309 B2, TASK-495 D)", () => {
  const nearby: Record<Language, RegExp> = {
    en: /rounded to about 1 km to find [^.]*towns, drawings, group runs and groups nearby/,
    it: /arrotondata a circa 1 km per trovare [^.]*i paesi, i disegni, le corse di gruppo e i gruppi vicini/,
    de: /Auf etwa 1 km gerundet [^.]*Orte, Zeichnungen, Gruppenläufe und Gruppen in der Nähe/,
    fr: /arrondie à environ 1 km pour trouver [^.]*les villes, les dessins, les courses en groupe et les groupes proches/,
    es: /redondeada a cerca de 1 km para encontrar [^.]*los pueblos, los dibujos, las carreras en grupo y los grupos cercanos/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(nearby[language]);
  }
});

test("«Privacy» says the members of a group see the meeting point and the «Destination» of an outing without a route (TASK-495 C2)", () => {
  const outing: Record<Language, RegExp> = {
    en: /its members see the meeting point exactly where you place it on the map and the «Destination» you write/,
    it: /i membri del gruppo vedono il punto di ritrovo esattamente dove lo metti sulla mappa e la «Meta» che scrivi/,
    de: /sehen ihre Mitglieder den Treffpunkt genau dort, wo du ihn auf der Karte setzt, und das «Ziel»/,
    fr: /ses membres voient le point de rendez-vous exactement là où tu le places sur la carte et la «Destination»/,
    es: /sus miembros ven el punto de encuentro exactamente donde lo pones en el mapa y el «Destino»/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(outing[language]);
  }
});

test("«Privacy» says who may share a photo with the drawing and the switch that stops it (TASK-525)", () => {
  const photo: Record<Language, RegExp> = {
    en: /can make a photo of their own with your drawing on top, your username, the distance and the time[^]*«Photos of my activities»/,
    it: /può farne una sua foto con sopra il tuo disegno, il tuo nome utente, la distanza e il tempo[^]*«Foto delle mie attività»/,
    de: /eigenes Foto mit deiner Zeichnung darauf, deinem Benutzernamen, der Distanz und der Zeit[^]*«Fotos meiner Aktivitäten»/,
    fr: /sa propre photo avec ton dessin par-dessus, ton nom d'utilisateur, la distance et le temps[^]*«Photos de mes activités»/,
    es: /una foto suya con tu dibujo encima, tu nombre de usuario, la distancia y el tiempo[^]*«Fotos de mis actividades»/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(photo[language]);
  }
});

test("«Privacy» says which numbers of a flight its post carries, and who sees them (TASK-479 F4a)", () => {
  const numbers: Record<Language, RegExp> = {
    en: /the XC score, the highest altitude, the best climb, and the climb and sink along the flight[^]*Anyone who can see the post sees them/,
    it: /il punteggio XC, la quota massima, la salita migliore e la salita e la discesa lungo il volo[^]*Li vede chi può vedere il post/,
    de: /die XC-Wertung, die maximale Höhe, das beste Steigen sowie Steigen und Sinken entlang des Flugs[^]*Wer den Beitrag sehen kann, sieht sie/,
    fr: /le score XC, l'altitude max, la meilleure montée, et la montée et la descente le long du vol[^]*Qui peut voir la publication les voit/,
    es: /la puntuación XC, la altitud máxima, el mejor ascenso, y el ascenso y el descenso a lo largo del vuelo[^]*Quien puede ver la publicación los ve/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(numbers[language]);
  }
});

test("«Privacy» says what a group's chat keeps, who sees it, who deletes it and what its push carries (TASK-495 E)", () => {
  const chat: Record<Language, RegExp> = {
    en: /A group's chat is kept on our server[^]*Only the group's members see it, and only the messages written since they joined[^]*the group's admins and co-admins can delete anyone's, for everyone[^]*the whole chat when the group is deleted/,
    it: /La chat di un gruppo è sul nostro server[^]*La vedono solo i membri del gruppo, e solo i messaggi scritti da quando sono entrati[^]*gli admin e i co-admin del gruppo possono eliminare quelli di tutti, per tutti[^]*tutta la chat quando il gruppo viene cancellato/,
    de: /Der Chat einer Gruppe liegt auf unserem Server[^]*Ihn sehen nur die Mitglieder der Gruppe, und nur die Nachrichten, die seit ihrem Beitritt geschrieben wurden[^]*die Admins und Co-Admins der Gruppe können die Nachrichten aller löschen, für alle[^]*den ganzen Chat, wenn die Gruppe gelöscht wird/,
    fr: /Le chat d'un groupe est gardé sur notre serveur[^]*Seuls les membres du groupe le voient, et seulement les messages écrits depuis qu'ils l'ont rejoint[^]*les admins et co-admins du groupe peuvent supprimer ceux de tout le monde, pour tout le monde[^]*tout le chat quand le groupe est supprimé/,
    es: /El chat de un grupo se guarda en nuestro servidor[^]*Solo lo ven los miembros del grupo, y solo los mensajes escritos desde que se unieron[^]*los administradores y coadmins del grupo pueden borrar los de todos, para todos[^]*todo el chat cuando se elimina el grupo/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(chat[language]);
  }
});

test("«Privacy» and «Terms» say what happens to the photo of a meal, its list and its push (TASK-489 M4)", () => {
  const photo: Record<Language, RegExp> = {
    en: /If you add food from a photo, the photo is sent to our server with your account[^]*The server keeps the photo only while it reads it: it is not saved, not copied to backups and not used to train models, and no other company receives it[^]*for 30 minutes at most[^]*without your account: never the photo or the foods[^]*it never names the foods/,
    it: /Se aggiungi cibo da una foto, la foto viene mandata al nostro server insieme al tuo account[^]*Il server tiene la foto solo mentre la legge: non viene salvata, non entra nelle copie di sicurezza e non serve ad addestrare modelli, e nessun'altra azienda la riceve[^]*al massimo 30 minuti[^]*senza il tuo account: mai la foto né i cibi[^]*non nomina mai i cibi/,
    de: /Wenn du Lebensmittel aus einem Foto hinzufügst, wird das Foto zusammen mit deinem Konto an unseren Server gesendet[^]*Der Server behält das Foto nur, während er es liest: Es wird nicht gespeichert, kommt nicht in Sicherungskopien und wird nicht zum Trainieren von Modellen verwendet, und kein anderes Unternehmen erhält es[^]*höchstens 30 Minuten[^]*ohne dein Konto: nie das Foto oder die Lebensmittel[^]*Sie nennt nie die Lebensmittel/,
    fr: /Si tu ajoutes des aliments depuis une photo, la photo est envoyée à notre serveur avec ton compte[^]*Le serveur ne conserve la photo que le temps de la lire : elle n'est pas enregistrée, n'entre pas dans les sauvegardes et ne sert pas à entraîner des modèles, et aucune autre entreprise ne la reçoit[^]*30 minutes au plus[^]*sans ton compte : jamais la photo ni les aliments[^]*elle ne nomme jamais les aliments/,
    es: /Si añades alimentos desde una foto, la foto se envía a nuestro servidor junto con tu cuenta[^]*El servidor conserva la foto solo mientras la lee: no se guarda, no entra en las copias de seguridad y no se usa para entrenar modelos, y ninguna otra empresa la recibe[^]*30 minutos como máximo[^]*sin tu cuenta: nunca la foto ni los alimentos[^]*nunca nombra los alimentos/,
  };
  const phoneOnly: Record<Language, string> = {
    en: "what you write in «Nutrition» (except a recipe you publish) and the photos of your meals.",
    it: "quello che scrivi in «Alimentazione» (tranne una ricetta che pubblichi) e le foto dei tuoi pasti.",
    de: "was du in «Ernährung» einträgst (außer einem Rezept, das du veröffentlichst) und die Fotos deiner Mahlzeiten.",
    fr: "ce que tu écris dans «Nutrition» (sauf une recette que tu publies) et les photos de tes repas.",
    es: "lo que escribes en «Nutrición» (salvo una receta que publicas) y las fotos de tus comidas.",
  };
  const estimate: Record<Language, RegExp> = {
    en: /Foods and grams suggested from a photo are estimates made by an AI model[^]*never rely on them for allergies or intolerances/,
    it: /I cibi e i grammi proposti da una foto sono stime di un modello di AI[^]*non fidarti mai di loro per allergie o intolleranze/,
    de: /Aus einem Foto vorgeschlagene Lebensmittel und Gramm sind Schätzungen eines KI-Modells[^]*verlass dich bei Allergien oder Unverträglichkeiten nie auf sie/,
    fr: /Les aliments et les grammes proposés d'après une photo sont des estimations d'un modèle d'IA[^]*ne t'y fie jamais pour les allergies ou les intolérances/,
    es: /Los alimentos y gramos propuestos a partir de una foto son estimaciones de un modelo de IA[^]*nunca te fíes de ellos para alergias o intolerancias/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(photo[language]);
    expect(all(content.privacy)).toContain(phoneOnly[language]);
    expect(all(content.terms)).toMatch(estimate[language]);
  }
});

test("«Privacy» says what is kept of one's stretching routines and what their post shows (TASK-466 E)", () => {
  const routines: Record<Language, RegExp> = {
    en: /Your stretching routines \(their names, exercises and seconds\) are kept on your phone and on your account/,
    it: /Le tue routine di stretching \(nome, esercizi e secondi\) restano sul telefono/,
    de: /Deine Dehn-Routinen \(Name, Übungen und Sekunden\) bleiben auf deinem Telefon/,
    fr: /Tes routines d'étirements \(nom, exercices et secondes\) restent sur ton téléphone/,
    es: /Tus rutinas de estiramientos \(nombre, ejercicios y segundos\) se quedan en tu teléfono/,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(routines[language]);
  }
});

test("«Privacy» says nobody else sees the diary unless the user sends it (TASK-648)", () => {
  // The diary stays on the phone (ADR-0397); «Send to my dietitian» makes a
  // file the user sends through the phone's share sheet (precisazione 15).
  const sent: Record<Language, string> = {
    en: "they do not reach our server, and nobody else sees them unless you send them yourself with «Send to my dietitian».",
    it: "non arrivano al nostro server e nessun altro li vede, a meno che tu non li mandi con «Invia al mio dietista».",
    de: "Sie erreichen unseren Server nicht, und niemand sonst sieht sie, außer du schickst sie selbst mit «An meine Ernährungsfachkraft senden».",
    fr: "ils n'arrivent pas sur notre serveur et personne d'autre ne les voit, sauf si tu les envoies toi-même avec «Envoyer à mon diététicien».",
    es: "no llegan a nuestro servidor y nadie más los ve, salvo que los envíes tú con «Enviar a mi dietista».",
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toContain(sent[language]);
    expect(all(content.privacy)).not.toMatch(
      /nobody else can see them|nessun altro può vederli|niemand sonst kann sie sehen|personne d'autre ne peut les voir|nadie más puede verlos/,
    );
  }
});

test("«Privacy» and «Terms» say what a published recipe sends, who sees it and whose it must be (TASK-564 B0)", () => {
  // Until now «Nutrition» sent nothing off the phone (ADR-0397): a recipe
  // the user publishes is the first thing that does (ADR-0442).
  const published: Record<Language, RegExp> = {
    en: /A recipe you write in «Nutrition» stays on your phone, with its photos, until you publish it[^]*Every member sees it, with your username and your profile picture: in the Feed, in «Community recipes», on your profile and in the chats where someone sends it[^]*we keep the day you did on your account[^]*Deleting the recipe or your account deletes it and its photos from our server[^]*the copy stays on their phone, with your username, even after you delete the recipe/,
    it: /Una ricetta che scrivi in «Alimentazione» resta sul tuo telefono, con le sue foto, finché non la pubblichi[^]*La vedono tutti gli iscritti, con il tuo nome utente e la tua foto del profilo: nel Feed, in «Ricette degli utenti», sul tuo profilo e nelle chat in cui qualcuno la manda[^]*teniamo sul tuo account il giorno in cui l'hai fatto[^]*la ricetta e le sue foto vengono cancellate dal nostro server[^]*la copia resta sul suo telefono, con il tuo nome utente, anche dopo che hai cancellato la ricetta/,
    de: /Ein Rezept, das du in «Ernährung» schreibst, bleibt mit seinen Fotos auf deinem Handy, bis du es veröffentlichst[^]*Alle Mitglieder sehen es, mit deinem Benutzernamen und deinem Profilbild: im Feed, in «Rezepte der Community», in deinem Profil und in den Chats, in denen jemand es sendet[^]*Wir speichern in deinem Konto den Tag, an dem du es getan hast[^]*werden das Rezept und seine Fotos von unserem Server gelöscht[^]*Die Kopie bleibt auf seinem Handy, mit deinem Benutzernamen, auch nachdem du das Rezept gelöscht hast/,
    fr: /Une recette que tu écris dans «Nutrition» reste sur ton téléphone, avec ses photos, jusqu'à ce que tu la publies[^]*Tous les membres la voient, avec ton nom d'utilisateur et ta photo de profil : dans le Feed, dans «Recettes de la communauté», sur ton profil et dans les chats où quelqu'un l'envoie[^]*nous gardons sur ton compte le jour où tu l'as fait[^]*la recette et ses photos sont effacées de notre serveur[^]*la copie reste sur son téléphone, avec ton nom d'utilisateur, même après que tu as supprimé la recette/,
    es: /Una receta que escribes en «Nutrición» se queda en tu teléfono, con sus fotos, hasta que la publicas[^]*La ven todos los miembros, con tu nombre de usuario y tu foto de perfil: en el Feed, en «Recetas de la comunidad», en tu perfil y en los chats donde alguien la envía[^]*guardamos en tu cuenta el día en que lo hiciste[^]*la receta y sus fotos se borran de nuestro servidor[^]*la copia se queda en su teléfono, con tu nombre de usuario, incluso después de que borres la receta/,
  };
  // The photos, in the words already used for the posts of photos only.
  const photos: Record<Language, string> = {
    en: "The photos are kept resized, without the data your phone adds to them, such as where and when they were taken.",
    it: "Le foto sono ridotte e senza i dati che il telefono aggiunge, come dove e quando sono state scattate.",
    de: "Die Fotos werden verkleinert gespeichert, ohne die Daten, die dein Handy hinzufügt, etwa wo und wann sie aufgenommen wurden.",
    fr: "Les photos sont gardées réduites, sans les données que ton téléphone y ajoute, comme le lieu et le moment où elles ont été prises.",
    es: "Las fotos se guardan reducidas, sin los datos que tu teléfono les añade, como dónde y cuándo se hicieron.",
  };
  const rules: Record<Language, RegExp> = {
    en: /A recipe you publish, with its photos, must be your own: nothing copied from websites or books\. No offensive content and no promises about health or diets[^]*MuW does not check users' recipes before they appear[^]*the calories the app shows are an estimate[^]*We may hide a recipe that is reported\. If you have an allergy or an intolerance, check the ingredients yourself\./,
    it: /Una ricetta che pubblichi, con le sue foto, deve essere tua: niente copiato da siti o libri\. Niente contenuti offensivi e niente promesse di salute o di dieta[^]*MuW non controlla le ricette degli utenti prima che escano[^]*le calorie che l'app mostra sono una stima[^]*Possiamo nascondere una ricetta segnalata\. Se hai un'allergia o un'intolleranza, controlla tu gli ingredienti\./,
    de: /Ein Rezept, das du veröffentlichst, muss mit seinen Fotos dein eigenes sein: nichts von Websites oder aus Büchern Kopiertes\. Keine beleidigenden Inhalte und keine Gesundheits- oder Diätversprechen[^]*MuW prüft die Rezepte der Nutzer nicht, bevor sie erscheinen[^]*die Kalorien, die die App anzeigt, sind eine Schätzung[^]*Ein gemeldetes Rezept können wir verbergen\. Wenn du eine Allergie oder eine Unverträglichkeit hast, prüfe die Zutaten selbst\./,
    fr: /Une recette que tu publies, avec ses photos, doit être la tienne : rien de copié sur des sites ou dans des livres\. Pas de contenu offensant ni de promesses de santé ou de régime[^]*MuW ne vérifie pas les recettes des utilisateurs avant leur parution[^]*les calories affichées par l'app sont une estimation[^]*Nous pouvons masquer une recette signalée\. Si tu as une allergie ou une intolérance, vérifie toi-même les ingrédients\./,
    es: /Una receta que publicas, con sus fotos, debe ser tuya: nada copiado de webs o libros\. Nada de contenido ofensivo ni de promesas de salud o de dieta[^]*MuW no revisa las recetas de los usuarios antes de que aparezcan[^]*las calorías que muestra la app son una estimación[^]*Podemos ocultar una receta denunciada\. Si tienes una alergia o una intolerancia, comprueba tú los ingredientes\./,
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toMatch(published[language]);
    expect(all(content.privacy)).toContain(photos[language]);
    expect(all(content.terms)).toMatch(rules[language]);
    // The rules stay inside «What you publish», the sixth section of «Terms».
    expect(
      lines({ ...content.terms, sections: [content.terms.sections[5]] }).join("\n"),
    ).toMatch(rules[language]);
  }
});

test("«Privacy» says what the website sees of who opens it, in all five languages (TASK-589 D)", () => {
  const headings: Record<Language, string> = {
    en: "This website",
    it: "Questo sito",
    de: "Diese Website",
    fr: "Ce site",
    es: "Este sitio web",
  };
  for (const [language, content] of CONTENTS) {
    const section = content.privacy.sections.find(
      (one) => one.heading === headings[language],
    );
    expect(section).toBeDefined();
    const text = section?.blocks.join(" ") ?? "";
    expect(text).toMatch(/^getmuw\.app /);
    expect(text).toContain("(IP)");
    expect(text).toContain("OpenFreeMap");
  }
});

test("«Privacy» says the phone's calendar is MuW's own, written on the phone only (TASK-635)", () => {
  const calendar: Record<Language, [RegExp, RegExp]> = {
    en: [
      /MuW uses only that calendar: it does not read or change your other events/,
      /Nothing new goes to our server/,
    ],
    it: [
      /MuW usa solo quel calendario: non legge e non cambia gli altri tuoi eventi/,
      /Al nostro server non va niente di nuovo/,
    ],
    de: [
      /MuW nutzt nur diesen Kalender: Deine anderen Termine liest und ändert es nicht/,
      /An unseren Server geht nichts Neues/,
    ],
    fr: [
      /MuW n'utilise que ce calendrier : il ne lit pas et ne modifie pas tes autres événements/,
      /Rien de nouveau ne part vers notre serveur/,
    ],
    es: [
      /MuW solo usa ese calendario: no lee ni cambia tus otros eventos/,
      /A nuestro servidor no va nada nuevo/,
    ],
  };
  for (const [language, content] of CONTENTS) {
    const text = all(content.privacy);
    for (const line of calendar[language]) {
      expect(text).toMatch(line);
    }
    // The other account the calendar may follow is said.
    expect(text).toMatch(/iCloud, Google/);
  }
});

test("«Privacy» says a «Prevention» routine done is posted unless the switch is off (TASK-634)", () => {
  // The user's text of 2026-12-21 (tasks/TASK-634.md, P4): what the post
  // shows and to whom, and that with the switch off it stays on the phone.
  const posted: Record<Language, string> = {
    en: "A Prevention routine is posted to the Feed when you finish it, unless you turn «Post to Feed» off. The post shows the body area, the exercises and how long it took to the people who can see your posts. With the switch off, the routine stays on your phone only.",
    it: "Una routine di Prevenzione viene pubblicata nel Feed quando la finisci, a meno che tu non spenga «Pubblica nel Feed». Il post mostra la zona del corpo, gli esercizi e la durata a chi può vedere i tuoi post. Con l'interruttore spento, la routine resta solo sul tuo telefono.",
    de: "Eine Präventions-Routine wird im Feed gepostet, wenn du sie beendest, außer du schaltest «Im Feed posten» aus. Der Beitrag zeigt den Körperbereich, die Übungen und die Dauer allen, die deine Beiträge sehen können. Ist der Schalter aus, bleibt die Routine nur auf deinem Handy.",
    fr: "Une routine de Prévention est publiée dans le Feed quand tu la termines, sauf si tu désactives «Publier dans le Feed». Le post montre la zone du corps, les exercices et la durée aux personnes qui peuvent voir tes posts. Si l'interrupteur est désactivé, la routine reste uniquement sur ton téléphone.",
    es: "Una rutina de Prevención se publica en el Feed cuando la terminas, salvo que apagues «Publicar en el Feed». La publicación muestra la zona del cuerpo, los ejercicios y la duración a quienes pueden ver tus publicaciones. Con el interruptor apagado, la rutina se queda solo en tu teléfono.",
  };
  for (const [language, content] of CONTENTS) {
    expect(all(content.privacy)).toContain(posted[language]);
  }
});

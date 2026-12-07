/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

import { TABLES } from "./translate";

/**
 * French speaks to the user with «tu» everywhere (the user's choice of
 * 2026-12-07, TASK-590 B1): no «vous», «votre», «vos» of politeness, no
 * imperative in «-ez». A «vous» to two people or more is plural, not
 * polite, and stays: those phrases are listed here.
 */

// Plural «vous» and words that only end like a verb.
const ALLOWED = [
  "vous deux",
  "rendez-vous",
  "Retrouvez-vous dans un lieu public, jamais chez l'un de vous",
  "pour vous écrire",
  "Toi, ou tout membre qui voit la publication, pouvez",
  "Vous ne verrez plus les dessins, commentaires, messages ni le profil l'un de l'autre, tout abonnement entre vous prend fin, les identifications entre vous sont retirées et votre conversation est supprimée.",
  "Allez, en avant toute",
];
const NOT_VERBS = new Set(["chez", "assez", "nez"]);

// Texts the Apple Watch reads too: they change with its strings, at the
// native cut (TASK-590 B2).
const WATCH_UNTIL_B2 = new Set([
  "Get ready",
  "Send a route from MuW on your iPhone",
  "Reach the route to start",
]);

const POLITE = /\b(?:vous|votre|vos)\b|\b[a-zà-ÿ]+ez\b/giu;

function polite(text: string): string[] {
  let rest = text;
  for (const phrase of ALLOWED) {
    rest = rest.split(phrase).join(" ");
  }
  return [...rest.matchAll(POLITE)]
    .map((match) => match[0])
    .filter((word) => !NOT_VERBS.has(word.toLowerCase()));
}

test("the app's French table says «tu»", () => {
  const found = Object.entries(TABLES.fr)
    .filter(([english]) => !WATCH_UNTIL_B2.has(english))
    .flatMap(([english, french]) =>
      polite(french).length > 0 ? [`${english} → ${french}`] : [],
    );
  expect(found).toEqual([]);
});

test.each([join("voice", "fr.ts"), join("about", "content", "fr.ts")])(
  "src/%s says «tu»",
  (path) => {
    const text = readFileSync(join(__dirname, "..", path), "utf8");
    const found = text
      .split("\n")
      .flatMap((line, at) =>
        polite(line).length > 0 ? [`${at + 1}: ${line.trim()}`] : [],
      );
    expect(found).toEqual([]);
  },
);

test("the check finds a «vous» of politeness, and the watch's texts wait for B2", () => {
  expect(polite("Tournez à gauche")).toEqual(["Tournez"]);
  expect(polite("Recherche de votre position…")).toEqual(["votre"]);
  expect(polite("Supprimer ce message pour vous deux ?")).toEqual([]);
  for (const english of WATCH_UNTIL_B2) {
    expect(polite(TABLES.fr[english as keyof typeof TABLES.fr])).not.toEqual([]);
  }
});

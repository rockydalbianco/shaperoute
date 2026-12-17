import {
  forgetParsOf,
  PAR_COURSES_MAX,
  PAR_MEMORY_FILE,
  rememberedPars,
  rememberPars,
} from "./parMemory";

// The pars set by hand come back on the same course (TASK-552 part C3), for
// the account that set them.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const COURSE = "way/111";

beforeEach(() => {
  written.clear();
});

test("remembered by course and account, a par set later wins", () => {
  expect(PAR_MEMORY_FILE).toBe("golf-pars.json");
  expect(rememberPars(7, COURSE, { 1: 4, 2: 3 })).toBe(true);
  rememberPars(7, COURSE, { 2: 5, 3: 4 });
  expect(rememberedPars(7, COURSE)).toEqual({ 1: 4, 2: 5, 3: 4 });
  expect(rememberedPars(8, COURSE)).toEqual({});
  expect(rememberedPars(7, "way/222")).toEqual({});
  expect(rememberedPars(7, null)).toEqual({});
});

test("no course, or an odd par or hole, is not remembered", () => {
  expect(rememberPars(7, null, { 1: 4 })).toBe(false);
  expect(rememberPars(7, "node/1", { 1: 4 })).toBe(false);
  rememberPars(7, COURSE, { 0: 4, 19: 4, 1: 2, 2: 7, 3: 4 });
  expect(rememberedPars(7, COURSE)).toEqual({ 3: 4 });
});

test("at most so many courses an account, the oldest leave", () => {
  for (let i = 0; i < PAR_COURSES_MAX + 3; i += 1) {
    rememberPars(7, `way/${i + 1}`, { 1: 4 });
  }
  rememberPars(8, COURSE, { 1: 5 });
  expect(rememberedPars(7, "way/1")).toEqual({});
  expect(rememberedPars(7, "way/4")).toEqual({ 1: 4 });
  expect(rememberedPars(7, `way/${PAR_COURSES_MAX + 3}`)).toEqual({ 1: 4 });
  expect(rememberedPars(8, COURSE)).toEqual({ 1: 5 });
});

test("an account's pars go with it, another's stay", () => {
  rememberPars(7, COURSE, { 1: 4 });
  rememberPars(8, COURSE, { 1: 5 });
  forgetParsOf(7);
  expect(rememberedPars(7, COURSE)).toEqual({});
  expect(rememberedPars(8, COURSE)).toEqual({ 1: 5 });
});

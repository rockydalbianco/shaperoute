import { dayKindName, markAsOther } from "./trainingDayTexts";

test("the day says its kind, and the tap offers the other one", () => {
  expect(dayKindName("training")).toBe("Training day");
  expect(dayKindName("rest")).toBe("Rest day");
  expect(markAsOther("training")).toBe("Mark as rest day");
  expect(markAsOther("rest")).toBe("Mark as training day");
});

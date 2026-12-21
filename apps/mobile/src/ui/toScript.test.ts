import { toScript } from "./toScript";

test("a value is JSON that a page can read back", () => {
  const value = { name: "Monte Baldo", points: [[45.7, 10.8]], open: true };
  expect(JSON.parse(toScript(value))).toEqual(value);
});

test("no string can close the script it is written into", () => {
  const text = toScript({ name: "</script><script>alert(1)</script>" });
  expect(text).not.toContain("<");
  expect(text).toContain("\\u003c/script>");
  expect(JSON.parse(text)).toEqual({ name: "</script><script>alert(1)</script>" });
});

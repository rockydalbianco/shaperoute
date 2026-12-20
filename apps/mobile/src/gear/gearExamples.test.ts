import { GEAR_KINDS } from "@shaperoute/shared-types";

import { GEAR_EXAMPLES } from "./gearExamples";

test("each kind of gear has its own example, no running shoe on a rope (TASK-540)", () => {
  expect(Object.keys(GEAR_EXAMPLES).sort()).toEqual([...GEAR_KINDS].sort());
  expect(GEAR_EXAMPLES.rope.brand).not.toBe("Nike");
  expect(GEAR_EXAMPLES.paraglider.model).not.toBe("Pegasus 41");
  // «Other» shows nothing: there is no example of anything.
  expect(GEAR_EXAMPLES.other).toEqual({ brand: "", model: "" });
});

import counts from "@shaperoute/shared-types/fixtures/group-runs-attended-counts.json";
import { renderHook, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { useAttendedCounts } from "./useAttendedCounts";

const base = { apiUrl: "http://api", token: "t", groupId: "g-1", apiKey: null };

test("the counts of the group's outings, by outing", async () => {
  const fetchFn = answers({ status: 200, body: counts });
  const { result } = await renderHook(() =>
    useAttendedCounts({
      ...base,
      on: true,
      fetchFn: fetchFn as unknown as typeof fetch,
    }),
  );
  await waitFor(() => expect(result.current.size).toBe(2));
  expect(result.current.get(counts.outings[0].group_run_id)).toBe(5);
  expect(fetchFn.mock.calls[0][0]).toBe("http://api/groups/g-1/outings/attended");
});

test("off, nothing is asked and nothing shown", async () => {
  const fetchFn = answers({ status: 200, body: counts });
  const { result } = await renderHook(() =>
    useAttendedCounts({
      ...base,
      on: false,
      fetchFn: fetchFn as unknown as typeof fetch,
    }),
  );
  expect(result.current.size).toBe(0);
  expect(fetchFn).not.toHaveBeenCalled();
});

test("an API of before shows the cards as before", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error") });
  const { result } = await renderHook(() =>
    useAttendedCounts({
      ...base,
      on: true,
      fetchFn: fetchFn as unknown as typeof fetch,
    }),
  );
  await waitFor(() => expect(fetchFn).toHaveBeenCalled());
  expect(result.current.size).toBe(0);
});

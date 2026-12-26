// TASK-714, simulator proof only: never committed. Copied beside index.ts in
// the build copy and imported by it. The app is the real one; this asks the
// Mac which step to run and runs it with the app's own functions.
import { nativeBackupExclusion } from "./modules/backup-exclusion";
import { currentOwner, setCurrentOwner } from "./src/account/currentOwner";
import { phoneOnlyKept } from "./src/cycle/phoneOnlyFile";
import { addPlace, keepPlaces, readPlaces } from "./src/engine/keptPlaces";
import { deleteZones, downloadZone, savedZones, zonesDirectory } from "./src/engine/zones";

const MAC = "http://127.0.0.1:8714";
const LEVICO: [number, number] = [46.0122, 11.2986];

const steps: Record<string, () => unknown> = {
  hello: () => ({
    module: nativeBackupExclusion() !== null,
    zones: zonesDirectory().uri,
  }),
  download: () => downloadZone(MAC, "foot", LEVICO, { apiKey: null, token: null }),
  saved: () => savedZones(),
  place: () => [addPlace("Levico Terme, Trentino", LEVICO, "foot"), readPlaces()],
  // As at the opening of the app, once the position is known.
  places: async () => {
    await keepPlaces(MAC, { apiKey: null, token: null });
    return readPlaces();
  },
  delete: () => {
    deleteZones();
    return { there: zonesDirectory().exists };
  },
  phoneOnly: () => {
    const before = currentOwner();
    setCurrentOwner(12);
    const saved = phoneOnlyKept("days.json").save({ proof: true });
    const read = phoneOnlyKept("days.json").load();
    setCurrentOwner(before);
    return { saved, read };
  },
  // What the module answers for what it must refuse.
  refusals: () => ({
    missing: nativeBackupExclusion()?.excludeFolder(`${zonesDirectory().uri}nothing/`),
    file: nativeBackupExclusion()?.excludeFolder(
      zonesDirectory().uri.replace(/zones\/$/, "zones.json"),
    ),
  }),
};

async function follow(): Promise<never> {
  for (;;) {
    try {
      const { step } = (await (await fetch(`${MAC}/__next`)).json()) as { step: string };
      let result: unknown;
      try {
        result = { step, ok: true, result: await steps[step]() };
      } catch (error) {
        result = { step, ok: false, error: String(error) };
      }
      await fetch(`${MAC}/__done`, { method: "POST", body: JSON.stringify(result) });
    } catch {
      await new Promise((later) => setTimeout(later, 500));
    }
  }
}
void follow();

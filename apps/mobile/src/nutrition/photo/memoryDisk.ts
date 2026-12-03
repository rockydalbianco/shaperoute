/**
 * The phone's documents folder, in memory, for the tests of this folder:
 * what expo-file-system is to mealPhotos.ts and photoReadings.ts. Used as
 * `jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk())`.
 */
export function memoryDisk() {
  const files = new Map<string, string>();
  const state = { failing: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.failing) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files, state };
}

export type MemoryDisk = ReturnType<typeof memoryDisk>;

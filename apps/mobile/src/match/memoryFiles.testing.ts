/**
 * The phone's documents folder, in memory, for the tests of the match's
 * files (TASK-552 part B3): `jest.mock("expo-file-system", () =>
 * jest.requireActual("./memoryFiles.testing"))`, then `files.clear()`.
 */
export const files = new Map<string, string>();

export class File {
  uri: string;
  constructor(directory: { uri: string }, name: string) {
    this.uri = `${directory.uri}${name}`;
  }
  get exists(): boolean {
    return files.has(this.uri);
  }
  create(): void {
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

export const Paths = {
  document: { uri: "file:///documents/" },
  cache: { uri: "file:///cache/" },
};

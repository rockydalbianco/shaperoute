import { expoFiles, UploadType } from "./expoFiles";
import { CACHE_ROOT, DOCUMENT_ROOT, memoryFiles } from "./memoryFiles";

function fresh() {
  const files = memoryFiles();
  return { files, ...expoFiles(files) };
}

describe("Paths", () => {
  it("has the two roots the app writes under", () => {
    const { Paths } = fresh();
    expect(Paths.document.uri).toBe(DOCUMENT_ROOT);
    expect(Paths.cache.uri).toBe(CACHE_ROOT);
    expect(Paths.document.exists).toBe(true);
  });
});

describe("File", () => {
  it("is addressed by a place and names, or by an address alone", () => {
    const { File, Directory, Paths } = fresh();
    expect(new File(Paths.document, "note.json").uri).toBe(
      "file:///document/note.json",
    );
    expect(new File(Paths.document, "zones", "trento.bin").uri).toBe(
      "file:///document/zones/trento.bin",
    );
    const zones = new Directory(Paths.document, "zones");
    expect(new File(zones, "trento.bin").uri).toBe("file:///document/zones/trento.bin");
    expect(new File("file:///document/note.json").uri).toBe(
      "file:///document/note.json",
    );
    // What the app's tests pass: anything with an address.
    expect(new File({ uri: DOCUMENT_ROOT }, "note.json").uri).toBe(
      "file:///document/note.json",
    );
    expect(() => new File()).toThrow("needs an address");
  });

  it("knows its name, its extension and its kind", () => {
    const { File, Paths } = fresh();
    const photo = new File(Paths.document, "photos", "Summit.JPG");
    expect(photo.name).toBe("Summit.JPG");
    expect(photo.extension).toBe(".JPG");
    expect(photo.type).toBe("image/jpeg");
    expect(photo.parentDirectory.uri).toBe("file:///document/photos/");
    expect(new File(Paths.document, "route.gpx").type).toBe("application/gpx+xml");
    expect(new File(Paths.document, "zone").extension).toBe("");
    expect(new File(Paths.document, ".hidden").extension).toBe("");
    expect(new File(Paths.document, "zone.bin").type).toBe("application/octet-stream");
  });

  it("is written and read at once, as the app's kept values are", () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "note.json");
    expect(file.exists).toBe(false);
    file.create({ overwrite: true });
    expect(file.exists).toBe(true);
    expect(file.textSync()).toBe("");
    file.write('{"sport":"run"}');
    expect(JSON.parse(file.textSync())).toEqual({ sport: "run" });
    expect(file.size).toBe(15);
    // Another object for the same address sees the same file.
    expect(new File(Paths.document, "note.json").textSync()).toBe('{"sport":"run"}');
  });

  it("reads the same later, for the calls that wait", async () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "a.bin");
    file.write(new Uint8Array([77, 117, 87]));
    await expect(file.text()).resolves.toBe("MuW");
    await expect(file.bytes()).resolves.toEqual(new Uint8Array([77, 117, 87]));
    await expect(file.base64()).resolves.toBe("TXVX");
    expect(file.base64Sync()).toBe("TXVX");
  });

  it("makes base64 of a file longer than one piece", () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "long.bin");
    file.write(new Uint8Array(70_000).fill(255));
    const text = file.base64Sync();
    expect(text).toHaveLength(Math.ceil(70_000 / 3) * 4);
    expect(text.startsWith("////")).toBe(true);
  });

  it("throws where the phone throws", async () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "note.json");
    expect(() => file.textSync()).toThrow("No such file");
    await expect(file.text()).rejects.toThrow("No such file");
    expect(() => file.delete()).toThrow("No such file");
    file.create();
    expect(() => file.create()).toThrow("already exists");
    file.delete();
    expect(file.exists).toBe(false);
  });

  it("is not a file when its address is a folder's", () => {
    const { File, Directory, Paths } = fresh();
    new Directory(Paths.document, "zones").create();
    new File(Paths.document, "zones", "trento.bin").write("1");
    const wrong = new File(Paths.document, "zones");
    expect(wrong.exists).toBe(false);
    // Deleting it must not take the folder and what is inside.
    expect(() => wrong.delete()).toThrow("No such file");
    expect(new File(Paths.document, "zones", "trento.bin").exists).toBe(true);
  });

  it("moves into a folder with its name, or to a file's place", async () => {
    const { File, Directory, Paths } = fresh();
    const file = new File(Paths.cache, "download.tmp");
    file.write("zone");
    const zones = new Directory(Paths.document, "zones");
    file.moveSync(zones);
    expect(file.uri).toBe("file:///document/zones/download.tmp");
    expect(new File(Paths.cache, "download.tmp").exists).toBe(false);

    await file.move(new File(zones, "trento.bin"));
    expect(file.uri).toBe("file:///document/zones/trento.bin");
    expect(file.textSync()).toBe("zone");

    file.rename("bolzano.bin");
    expect(file.name).toBe("bolzano.bin");
    expect(zones.list().map((entry) => entry.name)).toEqual(["bolzano.bin"]);
  });

  it("copies and stays where it is", async () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "note.json");
    file.write("kept");
    const copy = new File(Paths.document, "note.json.copy");
    file.copySync(copy);
    await file.copy(Paths.cache);
    expect(file.uri).toBe("file:///document/note.json");
    expect(copy.textSync()).toBe("kept");
    expect(new File(Paths.cache, "note.json").textSync()).toBe("kept");
  });

  it("says plainly what the browser does not have", async () => {
    const { File, Paths } = fresh();
    const file = new File(Paths.document, "zone.bin");
    expect(() => file.open()).toThrow("not available in the browser");
    await expect(file.upload()).rejects.toThrow("not available in the browser yet");
    await expect(File.downloadFileAsync()).rejects.toThrow(
      "not available in the browser yet",
    );
  });

  it("has UploadType, with the package's own numbers: importing it breaks nothing", () => {
    // api/messageMedia.ts imports it by name beside File and Paths.
    expect(UploadType).toEqual({ BINARY_CONTENT: 0, MULTIPART: 1 });
    expect(fresh().UploadType).toBe(UploadType);
    const real =
      jest.requireActual<typeof import("expo-file-system")>("expo-file-system");
    expect(UploadType.BINARY_CONTENT).toBe(real.UploadType.BINARY_CONTENT);
    expect(UploadType.MULTIPART).toBe(real.UploadType.MULTIPART);
  });
});

describe("Directory", () => {
  it("ends its address with a slash, however it was written", () => {
    const { Directory, Paths } = fresh();
    expect(new Directory(Paths.document, "zones").uri).toBe("file:///document/zones/");
    expect(new Directory("file:///document/zones/").uri).toBe(
      "file:///document/zones/",
    );
    expect(new Directory(Paths.document, "zones").name).toBe("zones");
    expect(new Directory(Paths.document, "zones").parentDirectory.uri).toBe(
      DOCUMENT_ROOT,
    );
  });

  it("is made once, or again when asked not to mind", () => {
    const { Directory, Paths } = fresh();
    const zones = new Directory(Paths.document, "zones");
    expect(zones.exists).toBe(false);
    zones.create({ idempotent: true, intermediates: true });
    expect(zones.exists).toBe(true);
    zones.create({ idempotent: true, intermediates: true });
    expect(() => zones.create()).toThrow("already exists");
  });

  it("lists what is right inside, files as files and folders as folders", () => {
    const { File, Directory, Paths } = fresh();
    const zones = new Directory(Paths.document, "zones");
    zones.create();
    zones.createFile("trento.bin").write("12345");
    zones.createDirectory("old");
    new File(zones, "old", "verona.bin").write("123");
    const listed = zones.list();
    expect(listed.map((entry) => [entry.name, entry instanceof Directory])).toEqual([
      ["old", true],
      ["trento.bin", false],
    ]);
    expect(zones.size).toBe(8);
  });

  it("is deleted with all that is inside, and throws when not there", () => {
    const { File, Directory, Paths } = fresh();
    const zones = new Directory(Paths.document, "zones");
    new File(zones, "trento.bin").write("1");
    zones.delete();
    expect(zones.exists).toBe(false);
    expect(new File(zones, "trento.bin").exists).toBe(false);
    expect(() => zones.delete()).toThrow("No such file");
  });
});

describe("with a store behind", () => {
  it("tells every write, so that it is kept", () => {
    const { files, File, Paths } = fresh();
    const told: string[] = [];
    files.onChange((change) =>
      told.push(`${change.bytes === null ? "gone" : "kept"} ${change.uri}`),
    );
    const file = new File(Paths.document, "note.json");
    file.create({ overwrite: true });
    file.write("x");
    file.delete();
    expect(told).toEqual([
      "kept file:///document/note.json",
      "kept file:///document/note.json",
      "gone file:///document/note.json",
    ]);
  });
});

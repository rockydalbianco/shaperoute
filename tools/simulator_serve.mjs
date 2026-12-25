// Serves an `expo export` folder to Expo Go, as an update server does
// (TASK-698): no Metro beside the simulator, which a GitHub Mac's memory
// does not seem to hold. Local only.
//   node simulator_serve.mjs <export folder> <expo config json> <port>
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const [dist, configFile, port] = process.argv.slice(2);
const base = `http://127.0.0.1:${port}`;
const { bundle, assets } = JSON.parse(
  readFileSync(path.join(dist, "metadata.json"), "utf8"),
).fileMetadata.ios;
const expoClient = JSON.parse(readFileSync(configFile, "utf8"));

const TYPES = { png: "image/png", jpg: "image/jpeg", ttf: "font/ttf", json: "application/json" };

function entry(file, ext, contentType) {
  const bytes = readFileSync(path.join(dist, file));
  return {
    hash: createHash("sha256").update(bytes).digest("base64url"),
    key: createHash("md5").update(bytes).digest("hex"),
    fileExtension: `.${ext}`,
    contentType,
    url: `${base}/${file}`,
  };
}

const manifest = {
  id: randomUUID(),
  createdAt: new Date().toISOString(),
  runtimeVersion: `exposdk:${expoClient.sdkVersion}`,
  launchAsset: entry(bundle, "bundle", "application/javascript"),
  assets: assets.map((a) => entry(a.path, a.ext, TYPES[a.ext] ?? "application/octet-stream")),
  metadata: {},
  extra: { expoClient, scopeKey: `@anonymous/${expoClient.slug}` },
};
// Only the files of the export are served, whatever the address asks.
const files = new Set([bundle, ...assets.map((a) => a.path)]);

const server = createServer((request, response) => {
  const file = decodeURIComponent(new URL(request.url, base).pathname).slice(1);
  console.log(request.method, `/${file}`);
  if (file === "") {
    response.writeHead(200, {
      "content-type": "application/expo+json",
      "expo-protocol-version": "0",
      "expo-sfv-version": "0",
      "cache-control": "private, max-age=0",
    });
    response.end(JSON.stringify(manifest));
  } else if (files.has(file)) {
    response.writeHead(200);
    response.end(readFileSync(path.join(dist, file)));
  } else {
    response.writeHead(404).end();
  }
});
// Expo Go looks for a development server's sockets and, refused, asked again
// three times a second: held open and silent, it asks once.
server.on("upgrade", (request, socket) => {
  console.log("held", request.url);
  socket.on("error", () => {});
});
server.listen(Number(port), "127.0.0.1", () => console.log(`ready on ${base}`));

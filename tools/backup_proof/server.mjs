// TASK-714, simulator proof only: a small server on the Mac that stands for
// the API's maps, and hands the app one step at a time.
//   node server.mjs            listens on 127.0.0.1:8714
//   POST /__run  {"step":"download"}   from the Mac: runs it in the app, answers with its result
//   POST /__version {"version":2}      the maps change: another body, another ETag
import { createServer } from "node:http";

const PORT = 8714;
const ZONE = (network) => `${network}_45.95830_11.22070_46.06620_11.37660.zone.json.gz`;
let version = 1;
let waiting = null; // the app, asking what to do
let queued = null; // the step it has not taken yet
let running = null; // the Mac, waiting for the result
const seen = [];

const body = (req) =>
  new Promise((ok) => {
    let text = "";
    req.on("data", (part) => (text += part));
    req.on("end", () => ok(text ? JSON.parse(text) : {}));
  });
const json = (res, status, value) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(value));
};
function hand() {
  if (waiting && queued) {
    json(waiting, 200, queued);
    waiting = queued = null;
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname === "/__next") {
    waiting = res;
    res.on("close", () => { if (waiting === res) waiting = null; });
    return hand();
  }
  if (url.pathname === "/__done") {
    const result = await body(req);
    json(res, 200, {});
    if (running) json(running, 200, result);
    running = null;
    return;
  }
  if (url.pathname === "/__run") {
    queued = await body(req);
    running = res;
    return hand();
  }
  if (url.pathname === "/__version") {
    version = (await body(req)).version;
    return json(res, 200, { version });
  }
  if (url.pathname === "/__seen") return json(res, 200, seen);
  const zone = /^\/phone-zones\/(foot|bike)$/.exec(url.pathname);
  if (zone && req.method === "GET") {
    const etag = `"${zone[1]}-v${version}"`;
    const asked = req.headers["if-none-match"] ?? null;
    const status = asked === etag ? 304 : 200;
    seen.push({ zone: zone[1], asked, status, version });
    res.writeHead(status, {
      ETag: etag,
      "Content-Disposition": `attachment; filename="${ZONE(zone[1])}"`,
    });
    return res.end(status === 200 ? `map ${zone[1]} version ${version} `.repeat(4000 * version) : undefined);
  }
  json(res, 404, { error: {} });
}).listen(PORT, "127.0.0.1", () => console.log(`listening on ${PORT}`));

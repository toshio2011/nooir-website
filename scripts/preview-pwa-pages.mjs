import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const basePath = process.env.PWA_BASE_PATH ?? "/nooir-website/";
const port = Number(process.env.PWA_PORT ?? 4174);
const dist = resolve("dist");
const mime = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".mjs": "text/javascript",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    if (!pathname.startsWith(basePath)) {
      response.writeHead(404).end();
      return;
    }
    const relative = pathname.slice(basePath.length).replace(/^\/+/, "");
    let file = resolve(dist, relative || "index.html");
    if (file !== dist && !file.startsWith(dist + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      if (!(await stat(file)).isFile()) file = resolve(dist, "index.html");
    } catch {
      if (extname(file)) {
        response.writeHead(404).end();
        return;
      }
      file = resolve(dist, "index.html");
    }
    response.writeHead(200, { "Content-Type": mime[extname(file)] ?? "application/octet-stream" });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).pipe(response);
  } catch {
    response.writeHead(400).end();
  }
}).listen(port, "0.0.0.0");

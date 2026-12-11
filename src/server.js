"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { FONTS } = require("./fonts");

function startMiniAppServer({ rootDir, host = "127.0.0.1", port = 3090 }) {
  const htmlPath = path.join(rootDir, "docs", "index.html");
  let cachedHtml = "";

  function loadHtml() {
    try {
      cachedHtml = fs.readFileSync(htmlPath, "utf8");
    } catch (err) {
      console.error("[web] failed to read docs/index.html:", err.message);
    }
    return cachedHtml;
  }
  loadHtml();

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];

    if (reqPath === "/health") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, styles: FONTS.length }));
      return;
    }

    if (reqPath === "/" || reqPath === "/index.html" || reqPath === "/fonts" || reqPath === "/fonts/") {
      const body = cachedHtml || loadHtml();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      res.end(body);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({ server, host, port: actualPort });
    });
  });
}

module.exports = { startMiniAppServer };

try {
  require("dotenv").config();
} catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") {
    throw error;
  }
}

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.METALS_API_KEY;
const ROOT_DIR = __dirname;

if (!API_KEY) {
  console.error("Missing METALS_API_KEY in the environment.");
  console.error("Set it before starting the server, e.g.:");
  console.error("METALS_API_KEY=your_key_here node server.js");
  process.exit(1);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, { "Content-Type": MIME_TYPES[".json"] });
  res.end(JSON.stringify(payload));
};

const serveStatic = (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const resolvedPath = path.normalize(path.join(ROOT_DIR, requestedPath));

  if (!resolvedPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(resolvedPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(resolvedPath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
};

const handlePrice = async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const metal = url.searchParams.get("metal");
  const currency = url.searchParams.get("currency");

  if (!metal || !currency) {
    sendJson(res, 400, { error: "Missing metal or currency." });
    return;
  }

  try {
    const apiUrl = new URL("https://api.metals.dev/v1/latest");
    apiUrl.searchParams.set("api_key", API_KEY);
    apiUrl.searchParams.set("currency", currency);
    apiUrl.searchParams.set("unit", "toz");
    apiUrl.searchParams.set("metals", metal);

    const response = await fetch(apiUrl.toString());
    if (!response.ok) {
      sendJson(res, response.status, { error: "Upstream pricing request failed." });
      return;
    }

    const data = await response.json();
    const price = data && data.metals ? data.metals[metal] : null;

    if (typeof price !== "number") {
      sendJson(res, 502, { error: "Unexpected upstream response." });
      return;
    }

    sendJson(res, 200, {
      price,
      currency: data.currency || currency,
      metal,
      timestamp: data.timestamp || null,
      source: "metals.dev",
    });
  } catch (error) {
    sendJson(res, 500, { error: "Unable to fetch pricing data." });
  }
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/price") {
    handlePrice(req, res);
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

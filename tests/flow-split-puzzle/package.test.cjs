"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");

const root = resolve(__dirname, "../..");
const source = join(root, "src", "flow-split-puzzle");
const dist = join(root, "dist", "flow-split-puzzle");
const assets = ["app.js", "index.html", "model.js", "puzzle.css"];

test("distribution is exactly the four source assets, byte for byte", () => {
  assert.deepEqual(readdirSync(dist).sort(), assets);
  for (const file of assets) {
    assert.deepEqual(readFileSync(join(dist, file)), readFileSync(join(source, file)), file);
  }
});

test("builder checks the distribution in-process and rejects unknown arguments", async () => {
  const { build } = await import(pathToFileURL(join(source, "build.mjs")));
  assert.match(await build(["--check"]), /Verified 4 assets/);
  await assert.rejects(build(["--unknown"]), /Usage/);
});

test("local assets, restrictive CSP, no indexing, external calls or persistent storage", () => {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const css = readFileSync(join(dist, "puzzle.css"), "utf8");
  const js = ["app.js", "model.js"].map(file => readFileSync(join(dist, file), "utf8")).join("\n");
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const directives = Object.fromEntries(policy.split(";").map(s => s.trim().split(/\s+/)));
  for (const [key, value] of Object.entries({
    "default-src": "'none'", "connect-src": "'none'", "script-src": "'self'", "style-src": "'self'",
    "base-uri": "'none'", "form-action": "'none'"
  })) {
    assert.equal(directives[key], value);
    assert.ok(policy.split(";").some(rule => rule.trim() === `${key} ${value}`));
  }
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /<html lang="ja">/);
  assert.match(html, /content="width=device-width, initial-scale=1"/);
  assert.match(html, /role="status"/);
  assert.match(html, /<script defer src="\.\/model\.js"><\/script>\s*<script defer src="\.\/app\.js"><\/script>/);
  assert.doesNotMatch(html, /\s(?:style|on\w+)\s*=|<(?:iframe|base|object|embed|form)\b/i);
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (url.startsWith("#")) assert.ok(html.includes(`id="${url.slice(1)}"`), url);
    else assert.ok(assets.some(name => url === "./" + name), url);
  }
  assert.doesNotMatch(css, /@import\b|url\s*\(|@font-face|@keyframes|animation\s*:/i);
  assert.doesNotMatch(js, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|localStorage|sessionStorage|indexedDB|caches|serviceWorker|sendBeacon)\b|document\.cookie|https?:\/\//);
});

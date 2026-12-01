"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const dist = path.resolve(__dirname, "../../dist/flow-split-puzzle");

// A small event/element fixture for the shipped controller. It performs no layout.
class FixtureElement {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = new Map();
    this.events = new Map();
    this.text = "";
  }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(node => node.textContent).join(""); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.text = ""; this.children = nodes; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  removeAttribute(key) { this.attributes.delete(key); }
  toggleAttribute(key, force) {
    if (force) this.attributes.set(key, "");
    else this.attributes.delete(key);
  }
  addEventListener(type, fn) { this.events.set(type, fn); }
  fire(type) { this.events.get(type)(); }
  focus() { this.focused = true; }
  descendants() { return this.children.flatMap(node => [node, ...node.descendants()]); }
  querySelector(selector) {
    const match = /^input\[name="(left|right)"\]:checked$/.exec(selector);
    assert.ok(match, selector);
    return this.descendants().find(node => node.tag === "input" && node.name === match[1] && node.checked);
  }
}

function openGame() {
  const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const elements = new Map();
  for (const [, tag, id] of html.matchAll(/<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"/gi)) {
    assert.ok(!elements.has(id), `unique id: ${id}`);
    elements.set(id, new FixtureElement(tag));
  }
  const stages = Array.from(html.matchAll(/<button\b[^>]*? data-stage="(\d+)"/g), ([, stage]) => {
    const button = new FixtureElement("button");
    button.dataset = { stage };
    return button;
  });
  const get = id => elements.get(id);
  const document = {
    createElement: tag => new FixtureElement(tag),
    getElementById: get,
    querySelectorAll: selector => { assert.equal(selector, "[data-stage]"); return stages; }
  };
  const context = vm.createContext({ document });
  for (const [, file] of html.matchAll(/<script defer src="\.\/([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(dist, file), "utf8"), context, { filename: file });
  }
  function choose(side, value) {
    const radios = get("controls").descendants().filter(node => node.tag === "input" && node.name === side);
    assert.ok(radios.some(radio => radio.value === value));
    for (const radio of radios) radio.checked = radio.value === value;
    get("controls").fire("change");
  }
  return { get, stages, choose, click: id => get(id).fire("click") };
}

test("default stage, wrong answer, retry, editing and advancing", () => {
  const { get, click, choose, stages } = openGame();
  assert.equal(stages.length, 3);
  assert.equal(get("left-flow").textContent, "4");
  assert.equal(get("right-flow").textContent, "4");
  assert.equal(get("total").textContent, "8");
  assert.equal(get("total-kind").textContent, "計算値");
  assert.equal(get("pressure-kind").textContent, "固定");
  assert.equal(get("feedback").textContent, "");
  assert.ok(get("controls").descendants().every(n => n.name !== "left"));
  click("check");
  assert.match(get("feedback").textContent, /右枝の流量は未達/);
  assert.equal(get("retry").hidden, false);
  assert.ok(get("next").hidden);
  click("retry");
  assert.equal(get("feedback").textContent, "");
  choose("right", "6");
  click("check");
  assert.match(get("feedback").textContent, /ステージクリア/);
  assert.equal(get("next").hidden, false);
  choose("right", "12");
  assert.equal(get("feedback").textContent, "");
  assert.doesNotMatch(get("goals").textContent, /一致|未達/);
  assert.ok(get("next").hidden);
  choose("right", "6");
  click("check");
  click("next");
  assert.equal(stages[1].attributes.get("aria-current"), "step");
  assert.equal(get("feedback").textContent, "");
  assert.equal(get("task-title").focused, true);
});

test("partial matches, three pressure drops, independent stage navigation and full reset", () => {
  const { get, stages, choose, click } = openGame();
  choose("right", "6");
  click("check");
  stages[1].fire("click");
  choose("right", "6");
  click("check");
  assert.match(get("feedback").textContent, /流量比（左：右）は一致です。全流量は未達です/);
  assert.match(get("goals").children[0].textContent, /2 : 1一致/);
  assert.match(get("goals").children[1].textContent, /6 L\/min未達/);
  choose("left", "2");
  choose("right", "4");
  click("check");
  click("next");
  assert.equal(get("condition").textContent, "全流量固定");
  assert.equal(get("total-kind").textContent, "固定");
  assert.equal(get("pressure-kind").textContent, "計算値");
  for (const [rl, rr, dp] of [["2", "4", "8"], ["3", "6", "12"], ["6", "12", "24"]]) {
    choose("left", rl);
    choose("right", rr);
    assert.equal(get("feedback").textContent, "");
    assert.equal(get("total").textContent, "6");
    assert.equal(get("pressure").textContent, dp);
    assert.equal(get("left-flow").textContent, "4");
    assert.equal(get("right-flow").textContent, "2");
    click("check");
    assert.match(get("feedback").textContent, /全3ステージクリア/);
    assert.ok(get("next").hidden);
  }
  click("reset");
  assert.equal(stages[0].attributes.get("aria-current"), "step");
  assert.ok(stages.every(button => !button.attributes.has("data-cleared")));
  assert.equal(get("condition").textContent, "差圧固定");
  assert.equal(get("feedback").textContent, "");
  assert.equal(get("right-flow").textContent, "4");
  assert.ok(get("retry").hidden);
  stages[2].fire("click");
  choose("left", "2");
  click("check");
  assert.match(get("feedback").textContent, /^ステージクリア/);
});

test("missing or invalid radio value clears old readings and can be retried", () => {
  const { get, click, choose } = openGame();
  choose("right", "6");
  click("check");
  const checked = get("controls").querySelector('input[name="right"]:checked');
  checked.value = "0";
  get("controls").fire("change");
  assert.equal(get("pressure").textContent, "—");
  assert.doesNotMatch(get("goals").textContent, /一致|未達/);
  assert.match(get("feedback").textContent, /選び直して/);
  checked.checked = false;
  click("check");
  assert.ok(get("next").hidden);
  assert.equal(get("retry").hidden, false);
  click("retry");
  assert.equal(get("feedback").textContent, "");
  assert.equal(get("pressure").textContent, "12");
  assert.equal(get("right-flow").textContent, "4");
});

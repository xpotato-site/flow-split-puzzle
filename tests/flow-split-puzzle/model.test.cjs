"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, stageFor, fraction, equals, format } = require("../../src/flow-split-puzzle/model.js");

// Independent hand-calculated values: Rl, Rr, Ql, Qr, Qt, Δp, individual goals.
const matrix = [
  [
    ["3", "3", "4", "4", "8", "12", [false]],
    ["3", "6", "4", "2", "6", "12", [true]],
    ["3", "12", "4", "1", "5", "12", [false]]
  ],
  [
    ["2", "4", "6", "3", "9", "12", [true, true]],
    ["2", "6", "6", "2", "8", "12", [false, false]],
    ["2", "12", "6", "1", "7", "12", [false, false]],
    ["3", "4", "4", "3", "7", "12", [false, false]],
    ["3", "6", "4", "2", "6", "12", [true, false]],
    ["3", "12", "4", "1", "5", "12", [false, false]],
    ["6", "4", "2", "3", "5", "12", [false, false]],
    ["6", "6", "2", "2", "4", "12", [false, false]],
    ["6", "12", "2", "1", "3", "12", [true, false]]
  ],
  [
    ["2", "4", "4", "2", "6", "8", [true, true]],
    ["2", "6", "9/2", "3/2", "6", "9", [false, false]],
    ["2", "12", "36/7", "6/7", "6", "72/7", [false, false]],
    ["3", "4", "24/7", "18/7", "6", "72/7", [false, false]],
    ["3", "6", "4", "2", "6", "12", [true, true]],
    ["3", "12", "24/5", "6/5", "6", "72/5", [false, false]],
    ["6", "4", "12/5", "18/5", "6", "72/5", [false, false]],
    ["6", "6", "3", "3", "6", "18", [false, false]],
    ["6", "12", "4", "2", "6", "24", [true, true]]
  ]
];

function assertExact(value, expected, label) {
  const [n, d = 1n] = expected.split("/").map(BigInt);
  assert.equal(typeof value.n, "bigint");
  assert.equal(typeof value.d, "bigint");
  assert.ok(value.d > 0n);
  assert.equal(value.n * d, n * value.d, label);
}

for (const [index, rows] of matrix.entries()) {
  const id = index + 1;
  test(`stage ${id}: complete matrix, readings and individual verdicts`, () => {
    const stage = stageFor(id);
    assert.deepEqual(stage.left.flatMap(l => stage.right.map(r => [l, r])), rows.map(row => row.slice(0, 2)));
    assert.deepEqual(stage.fixed, id === 3 ? { kind: "total", value: 6n } : { kind: "pressure", value: 12n });
    let solutions = 0;
    for (const [rl, rr, ql, qr, qt, dp, matches] of rows) {
      const result = evaluate(id, rl, rr);
      for (const [key, expected] of Object.entries({ left: ql, right: qr, total: qt, pressure: dp })) {
        assertExact(result.actual[key], expected, `${rl}/${rr}: ${key}`);
      }
      assertExact(result.actual.ratio, `${rr}/${rl}`, "inverse resistance ratio");
      assert.deepEqual(result.matches, matches);
      assert.equal(result.accepted, matches.every(Boolean));
      if (result.accepted) solutions++;
    }
    assert.equal(solutions, [1, 1, 3][index]);
  });
}

test("independent SI conversions, equivalent target rates and conservation for every pair", () => {
  // Q in m³/s = (L/min) / 60000. R in Pa/(m³/s) = R in game units × 60000000.
  const asCubicMetersPerSecond = ({ n, d }) => [n, d * 60_000n];
  const sameRate = ([n, d], a, b) => n * b === a * d;
  for (let id = 1; id <= 3; id++) {
    for (const [rl, rr] of matrix[id - 1]) {
      const { actual, accepted } = evaluate(id, rl, rr);
      const l = asCubicMetersPerSecond(actual.left);
      const r = asCubicMetersPerSecond(actual.right);
      const t = asCubicMetersPerSecond(actual.total);
      for (const [resistance, [n, d]] of [[rl, l], [rr, r]]) {
        assert.equal(BigInt(resistance) * 60_000_000n * n * actual.pressure.d,
          actual.pressure.n * 1_000n * d, "both branches give the same pressure in Pa");
      }
      assert.equal((l[0] * r[1] + r[0] * l[1]) * t[1], t[0] * l[1] * r[1]);
      if (id === 1) assert.equal(accepted, sameRate(r, 1n, 30_000n));
      if (id === 2) assert.equal(accepted, l[0] * r[1] === 2n * r[0] * l[1] && sameRate(t, 3n, 20_000n));
      if (id === 3) assert.equal(accepted, sameRate(l, 1n, 15_000n) && sameRate(r, 1n, 30_000n));
    }
  }
});

test("exact equivalence beyond double precision and concise exact presentation", () => {
  const big = 2n ** 100n;
  assert.ok(equals({ n: big + 1n, d: big }, { n: 3n * (big + 1n), d: 3n * big }));
  assert.ok(!equals({ n: big + 1n, d: big }, { n: big, d: big }));
  for (const [n, d, text] of [[0n, 4n, "0"], [12n, 1n, "12"], [36n, 7n, "36/7"],
    [72n, 5n, "14.4"], [1n, 4n, "0.25"], [-1n, 2n, "-0.5"], [4n, -2n, "-2"]]) {
    assert.equal(format(fraction(n, d)), text);
  }
});

test("malformed stage, missing input, wrong type and out-of-stage settings", () => {
  for (const id of [null, 0, -1, 4, "1", 1.5, NaN]) assert.throws(() => stageFor(id), RangeError);
  for (const value of [undefined, null, "0", "-1", "3.0", " 3", "03", "", "9", 3, 3n]) {
    assert.throws(() => evaluate(1, value, "6"), RangeError);
    assert.throws(() => evaluate(1, "3", value), RangeError);
  }
  assert.throws(() => evaluate(1, "2", "6"), RangeError);
  assert.throws(() => evaluate(2, "3", "3"), RangeError);
  assert.throws(() => fraction(1n, 0n), RangeError);
  assert.throws(() => fraction(1, 2n), RangeError);
});

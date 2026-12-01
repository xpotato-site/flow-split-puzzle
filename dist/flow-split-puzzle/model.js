"use strict";

const FlowSplitPuzzle = (() => {
  function gcd(a, b) {
    while (b !== 0n) [a, b] = [b, a % b];
    return a < 0n ? -a : a;
  }

  function fraction(n, d = 1n) {
    if (typeof n !== "bigint" || typeof d !== "bigint" || d === 0n) {
      throw new RangeError("分数には整数の分子と 0 以外の分母が必要です。");
    }
    const divisor = gcd(n, d) * (d < 0n ? -1n : 1n);
    return { n: n / divisor, d: d / divisor };
  }

  function equals(a, b) {
    return a.n * b.d === b.n * a.d;
  }

  function format({ n, d }) {
    if (d === 1n) return String(n);
    if (100n % d !== 0n) return `${n}/${d}`;
    const magnitude = n < 0n ? -n : n;
    const digits = String((magnitude % d) * 100n / d).padStart(2, "0").replace(/0+$/, "");
    return `${n < 0n ? "-" : ""}${magnitude / d}.${digits}`;
  }

  const adjustableLeft = ["2", "3", "6"];
  const adjustableRight = ["4", "6", "12"];
  const stages = [
    {
      title: "右枝の流量を合わせよう",
      instruction: "左枝の抵抗は固定です。右枝の抵抗を選んでください。",
      fixed: { kind: "pressure", value: 12n },
      left: ["3"], right: ["3", "6", "12"], initial: ["3", "3"],
      goals: [{ key: "right", value: fraction(2n) }],
      lesson: "共通の差圧が一定なら、右枝の抵抗を変えても左枝の流量は一定です。"
    },
    {
      title: "流量比と全流量を合わせよう",
      instruction: "左右の抵抗を選び、流量比と全流量の両方を目標に合わせてください。",
      fixed: { kind: "pressure", value: 12n },
      left: adjustableLeft, right: adjustableRight, initial: ["3", "4"],
      goals: [{ key: "ratio", value: fraction(2n) }, { key: "total", value: fraction(9n) }],
      lesson: "抵抗の比が同じでも、差圧が一定なら抵抗の大きさで全流量が変わります。"
    },
    {
      title: "決まった全流量を分けよう",
      instruction: "全流量は一定です。左右の流量がそれぞれの目標になる抵抗を選んでください。",
      fixed: { kind: "total", value: 6n },
      left: adjustableLeft, right: adjustableRight, initial: ["3", "4"],
      goals: [{ key: "left", value: fraction(4n) }, { key: "right", value: fraction(2n) }],
      lesson: "両方の抵抗を同じ倍率にすると、左右の流量はそのままで、共通の差圧が同じ倍率になります。"
    }
  ];

  function stageFor(id) {
    if (!Number.isInteger(id) || id < 1 || id > stages.length) {
      throw new RangeError("ステージを 1 から 3 までの整数で指定してください。");
    }
    return stages[id - 1];
  }

  function evaluate(id, leftChoice, rightChoice) {
    const stage = stageFor(id);
    if (!stage.left.includes(leftChoice) || !stage.right.includes(rightChoice)) {
      throw new RangeError("このステージの候補から左右の抵抗を選んでください。");
    }
    const rl = BigInt(leftChoice);
    const rr = BigInt(rightChoice);
    const given = stage.fixed.value;
    let pressure, left, right, total;
    if (stage.fixed.kind === "pressure") {
      pressure = fraction(given);
      left = fraction(given, rl);
      right = fraction(given, rr);
      total = fraction(left.n * right.d + right.n * left.d, left.d * right.d);
    } else {
      total = fraction(given);
      left = fraction(given * rr, rl + rr);
      right = fraction(given * rl, rl + rr);
      pressure = fraction(left.n * rl, left.d);
    }
    const ratio = fraction(left.n * right.d, left.d * right.n);
    const actual = { pressure, left, right, total, ratio };
    const matches = stage.goals.map(({ key, value }) => equals(actual[key], value));
    return { actual, matches, accepted: matches.every(Boolean) };
  }

  return { stageFor, evaluate, fraction, equals, format };
})();

if (typeof module !== "undefined" && module.exports) module.exports = FlowSplitPuzzle;

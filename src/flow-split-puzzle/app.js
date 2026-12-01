"use strict";

(() => {
  const { stageFor, evaluate, format } = FlowSplitPuzzle;
  const byId = (id) => document.getElementById(id);
  const stageButtons = Array.from(document.querySelectorAll("[data-stage]"));
  const names = { left: "左枝の流量", right: "右枝の流量", ratio: "流量比（左：右）", total: "全流量" };
  const cleared = new Set();
  let id = 1;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function makeControl(side, options, selected) {
    const row = element("div");
    row.className = "control-row";
    const name = side === "left" ? "左枝" : "右枝";
    const label = element("span", name);
    label.className = "control-label";
    row.append(label);
    if (options.length === 1) {
      const reading = element("div", options[0]);
      reading.className = "fixed-reading";
      reading.append(element("small", "固定"));
      row.append(reading);
      return row;
    }
    const fieldset = element("fieldset");
    const legend = element("legend", `${name}の抵抗（kPa/(L/min)）`);
    legend.className = "sr-only";
    const choices = element("div");
    choices.className = "choices";
    for (const value of options) {
      const choice = element("label");
      choice.className = "choice";
      const radio = element("input");
      radio.type = "radio";
      radio.name = side;
      radio.value = value;
      radio.checked = value === selected;
      choice.append(radio, element("span", value));
      choices.append(choice);
    }
    fieldset.append(legend, choices);
    row.append(fieldset);
    return row;
  }

  function selected(side) {
    const options = stageFor(id)[side];
    if (options.length === 1) return options[0];
    return byId("controls").querySelector(`input[name="${side}"]:checked`)?.value;
  }

  function display(key, value) {
    if (key === "ratio") return `${value.n} : ${value.d}`;
    return `${format(value)} L/min`;
  }

  function updateStages() {
    for (const button of stageButtons) {
      const number = Number(button.dataset.stage);
      button.toggleAttribute("data-cleared", cleared.has(number));
      button.setAttribute("aria-label", `ステージ ${number}${cleared.has(number) ? "（クリア済み）" : ""}`);
      if (number === id) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
  }

  function updateReadings(checkAnswer = false) {
    const stage = stageFor(id);
    let result;
    try {
      result = evaluate(id, selected("left"), selected("right"));
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
    const actual = result?.actual;
    for (const [key, target] of [["left", "left-flow"], ["right", "right-flow"], ["pressure", "pressure"], ["total", "total"]]) {
      byId(target).textContent = actual ? format(actual[key]) : "—";
    }
    byId("goals").replaceChildren();
    stage.goals.forEach(({ key, value }, index) => {
      const row = element("tr");
      const label = element("th", names[key]);
      label.scope = "row";
      const current = element("td", actual ? display(key, actual[key]) : "—");
      if (checkAnswer && result) {
        const matched = result.matches[index];
        const verdict = element("span", matched ? "一致" : "未達");
        verdict.className = matched ? "match" : "match missed";
        current.append(verdict);
      }
      row.append(label, element("td", display(key, value)), current);
      byId("goals").append(row);
    });

    byId("retry").hidden = !checkAnswer && Boolean(result);
    byId("next").hidden = true;
    let feedback = "";
    if (!result) {
      feedback = "候補から左右の抵抗を選び直してください。";
    } else if (checkAnswer && result.accepted) {
      cleared.add(id);
      updateStages();
      const success = cleared.size === 3 ? "全3ステージクリア！" : "ステージクリア！";
      feedback = `${success} ${stage.lesson}`;
      byId("next").hidden = id === 3;
    } else if (checkAnswer) {
      feedback = stage.goals.map(({ key }, index) =>
        `${names[key]}は${result.matches[index] ? "一致" : "未達"}です。`
      ).join("") + "抵抗を変えて試そう。";
    }
    byId("feedback").textContent = feedback;
  }

  function showStage(number, focusTitle = false) {
    const stage = stageFor(number);
    id = number;
    const fixedPressure = stage.fixed.kind === "pressure";
    byId("stage-count").textContent = `ステージ 0${id} / 03`;
    byId("task-title").textContent = stage.title;
    byId("instruction").textContent = stage.instruction;
    byId("condition").textContent = fixedPressure ? "差圧固定" : "全流量固定";
    for (const [kind, fixed] of [["pressure-kind", fixedPressure], ["total-kind", !fixedPressure]]) {
      byId(kind).className = fixed ? "kind fixed" : "kind";
      byId(kind).textContent = fixed ? "固定" : "計算値";
    }
    byId("controls").replaceChildren(
      makeControl("left", stage.left, stage.initial[0]),
      makeControl("right", stage.right, stage.initial[1])
    );
    updateStages();
    updateReadings();
    if (focusTitle) byId("task-title").focus();
  }

  byId("controls").addEventListener("change", () => updateReadings());
  byId("check").addEventListener("click", () => updateReadings(true));
  byId("retry").addEventListener("click", () => showStage(id, true));
  byId("next").addEventListener("click", () => showStage(id + 1, true));
  byId("reset").addEventListener("click", () => {
    cleared.clear();
    showStage(1, true);
  });
  for (const button of stageButtons) {
    button.addEventListener("click", () => showStage(Number(button.dataset.stage)));
  }
  showStage(1);
})();

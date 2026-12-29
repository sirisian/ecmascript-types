// The same expanded fixture drives the interpreted and DOM checks.
// The caller supplies scheduling, paint and focus, never a substitute diff.
function controlsTrace(effect, view, paint, focus, inspect) {
  let pads = [{ step: 0, value: "120" }, { step: 1, value: "180" }];
  let selected = "B";
  let hidden = false;
  let allowed = true;
  let edits = 0;
  const sections = [{ name: "recent", ids: ["B"] }, { name: "catalog", ids: ["A", "B"] }];
  function choices() {
    const result = [];
    for (const section of sections) {
      for (const id of section.ids) {
        if (id !== "B" || (allowed && !hidden)) result.push({ id, value: section.name + "/" + id });
      }
    }
    return result;
  }
  function choose(value) {
    const current = choices().find(c => c.value === value);
    if (!current) return false;
    selected = current.id;
    edits++;
    return true;
  }
  const loop = (items, key, row) => jsxCreate("for", { items, key, children: [row] });
  function render() {
    const current = choices().find(c => c.id === selected);
    return [
      loop(() => pads, p => p.step, p => jsxCreate("input", {
        value: jsxAttr("value", () => p.value),
        change: jsxAttr("change", () => text => { p.value = text; })
      })),
      jsxCreate("select", {
        value: jsxAttr("value", () => current ? current.value : ""),
        change: jsxAttr("change", () => choose),
        children: [
          jsxCreate("option", { value: "", text: "Choose", disabled: true }),
          loop(choices, c => c.value, c => jsxCreate("option", { value: c.value, text: c.id }))
        ]
      })
    ];
  }
  const panel = mountPanel(render, effect, view, paint);
  const log = [];
  let saved;
  let pad;
  let picker;
  return {
    panel, log,
    start() {
      pad = panel.nodes("input")[1];
      picker = panel.nodes("select")[0];
      saved = picker.events.change;
      focus(panel, pad, 1, 2);
      log.push([panel.listeners, ...inspect(panel, pad), picker.props.value, panel.nodes("option").length]);
      pads = [{ step: 1, value: "190" }, pads[0]];
    },
    replace() {
      log.push([panel.nodes("input")[0] === pad, pad.props.value, ...inspect(panel, pad), panel.listeners]);
      focus(panel, picker, 0, 0);
      saved("catalog/B");
      hidden = true;
    },
    hide() {
      log.push([selected, picker.props.value, ...inspect(panel, picker), panel.nodes("option").length]);
      hidden = false;
    },
    revoke() {
      log.push([picker.props.value, ...inspect(panel, picker), panel.listeners]);
      allowed = false;
      log.push(saved("recent/B"));
    },
    close() {
      log.push([picker.props.value, selected, edits]);
      panel.close();
      log.push([saved("catalog/A"), panel.listeners, selected, edits]);
    }
  };
}

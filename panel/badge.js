/**
 * @param {HTMLElement} container
 * @param {import("./index.d.ts").PanelHandle} panel
 */
export function mountPanelBadge(container, panel) {
  const root = document.createElement("div");
  root.style.cssText =
    "display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:999px;background:#1c1c1e;color:#f5f5f7;font:12px/1 -apple-system,sans-serif;";
  const dot = document.createElement("span");
  dot.style.cssText = "width:8px;height:8px;border-radius:50%;background:#ff9f0a;display:inline-block;";
  const label = document.createElement("span");
  label.textContent = "BT-CP";
  root.append(dot, label);
  container.replaceChildren(root);

  let state = "disconnected";
  let errorText = "";

  function paint() {
    if (errorText) {
      dot.style.background = "#ff3b30";
      root.title = errorText;
      return;
    }
    if (state === "responding") {
      dot.style.background = "#007AFF";
      root.title = "Panel responding";
      return;
    }
    dot.style.background = "#ff9f0a";
    if (state === "taken") root.title = "Another page has the panel";
    else if (state === "absent") root.title = "No panel";
    else root.title = "No bridge";
  }

  panel.onState((next) => {
    state = next;
    if (next === "responding") errorText = "";
    paint();
  });
  panel.onError((error) => {
    errorText = error.message || error.code;
    paint();
  });
  paint();
}

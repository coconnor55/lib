import type { PanelHandle } from "./index.js";

/**
 * Draws the `BT-CP` capsule into `container` with an 8 px status dot.
 * Blue `#007AFF` when responding; orange when `absent`, `taken`, or
 * `disconnected` (no bridge / no panel / another page); red after `onError`.
 * The tooltip names the cause. Styles are inline (no stylesheet). DOM only, never canvas.
 */
export function mountPanelBadge(
  container: HTMLElement,
  panel: PanelHandle,
): void;

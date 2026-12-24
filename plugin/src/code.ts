import { dispatch } from "./handlers";
import type { BridgeRequest } from "./handlers/protocol";

figma.showUI(__html__, { width: 240, height: 120, themeColors: true });

function post(message: unknown) {
  try {
    figma.ui.postMessage(message);
  } catch (err) {
    try {
      console.warn("[figma-bridge] postMessage failed", err);
    } catch {}
  }
}

figma.on("selectionchange", () => {
  try {
    post({
      source: "figma-bridge",
      type: "event",
      name: "selectionchange",
      nodes: figma.currentPage.selection.map((n) => n.id),
    });
  } catch (err) {
    try {
      console.warn("[figma-bridge] selectionchange failed", err);
    } catch {}
  }
});

figma.ui.onmessage = (msg: BridgeRequest) => {
  try {
    if (msg?.source !== "figma-bridge") return;
    dispatch(msg);
  } catch (err) {
    // dispatch guarantees a reply itself; this is a last-resort guard so the
    // plugin never throws out of the message handler.
    try {
      console.warn("[figma-bridge] onmessage failed", err);
    } catch {}
  }
};

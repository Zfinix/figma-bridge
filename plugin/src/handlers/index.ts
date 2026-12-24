import * as tree from "./tree";
import * as layout from "./layout";
import * as nodes from "./nodes";
import type { BridgeRequest, MethodDef } from "./protocol";

export const METHODS: Record<string, MethodDef> = {
  ping: nodes.ping,
  get_tree: tree.getTree,
  get_node: tree.getNode,
  get_layout: layout.getLayout,
  create_frame: nodes.createFrame,
  create_text: nodes.createText,
  set_properties: nodes.setProperties,
  delete_node: nodes.deleteNode,
  clone_node: nodes.cloneNode,
  set_image_fill: nodes.setImageFill,
  set_effects: nodes.setEffects,
  set_fills: nodes.setFills,
  set_strokes: nodes.setStrokes,
  import_component: nodes.importComponent,
  get_selection: nodes.getSelection,
  set_selection: nodes.setSelection,
  get_screenshot: nodes.screenshot,
  export_node: nodes.exportNode,
  notify: nodes.notify,
  execute: nodes.execute,
};

export function dispatch(msg: BridgeRequest): void {
  try {
    handle(msg);
  } catch (err) {
    safeReply(typeof msg?.id === "number" ? msg.id : -1, false, null, errorMessage(err));
  }
}

function handle(msg: BridgeRequest): void {
  if (msg?.type !== "request") return;
  if (typeof msg.id !== "number" || typeof msg.method !== "string") {
    safeReply(typeof msg.id === "number" ? msg.id : -1, false, null, "bad request: expected numeric id and string method");
    return;
  }
  const id: number = msg.id;
  const method = msg.method;
  if (!Object.prototype.hasOwnProperty.call(METHODS, method)) {
    safeReply(id, false, null, `unknown method ${method}`);
    return;
  }
  const def = METHODS[method];

  let replied = false;
  const finish = (ok: boolean, result: unknown, error: string | null) => {
    if (replied) return;
    replied = true;
    safeReply(id, ok, result, error);
  };

  try {
    const parsed = def.schema.safeParse(msg.params ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues.map((i: { path: string; message: string }) => `${i.path}: ${i.message}`).join("; ");
      finish(false, null, `bad params for ${method}: ${issue}`);
      return;
    }
    // Promise.resolve().then(...) turns a synchronous throw inside `run` into
    // a rejection so it always flows through the single reply path.
    Promise.resolve()
      .then(() => def.run(parsed.data))
      .then(
        (result) => finish(true, result, null),
        (err) => finish(false, null, errorMessage(err)),
      );
  } catch (err) {
    finish(false, null, errorMessage(err));
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function safeReply(id: number, ok: boolean, result: unknown, error: string | null) {
  try {
    figma.ui.postMessage({ source: "figma-bridge", type: "response", id, ok, result, error });
  } catch (err) {
    try {
      console.warn("[figma-bridge] failed to post reply", id, err);
    } catch {}
  }
}

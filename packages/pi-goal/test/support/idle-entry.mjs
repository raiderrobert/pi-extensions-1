import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(name, context, next) {
    assert.ok(!name.startsWith("@earendil-works/pi-") && !name.startsWith("@narumitw/pi-tui-kit"), name);
    return next(name, context);
  },
});
const { default: goal } = await import("../../dist/index.ts");
const handlers = new Map();
const tools = [];
let command;
goal({
  on: (name, handler) => handlers.set(name, handler),
  events: { on() {} },
  registerCommand: (name, definition) => {
    assert.equal(name, "goal");
    command = definition;
  },
  registerTool: (tool) => tools.push(tool.name),
});
assert.deepEqual(tools, ["goal_complete", "goal_blocked", "goal_wait"]);
assert.ok(command.getArgumentCompletions("pa").length);
const previous = { type: "custom", customType: "goal-state", data: { goal: { status: "active" } } };
for (const branch of [
  [],
  [previous, { type: "custom", customType: "goal-state", data: { goal: null } }],
  [{ type: "custom", customType: "goals-state", data: { goals: [{ status: "complete" }] } }],
]) {
  const ctx = { sessionManager: { getBranch: () => branch }, ui: { setStatus() {} } };
  await handlers.get("session_start")({}, ctx);
  const { messages } = await handlers.get("context")(
    { messages: [{ role: "custom", customType: "goal-contract", content: "Old active goal" }] },
    ctx,
  );
  assert.match(messages.at(-1).content, /Goal mode is inactive/);
  await handlers.get("before_agent_start")?.({}, ctx);
  await handlers.get("session_shutdown")({}, ctx);
}

import type { ExtensionAPI, ExtensionContext, SessionStartEvent } from "@earendil-works/pi-coding-agent";
import type { Component } from "@earendil-works/pi-tui";
import { goalCommandSpec } from "./command.js";
import { hasGoalContextContractHistory, reconcileInactiveGoalContextContract } from "./goal-contract.js";
import { blocked, complete, wait } from "./tool-specs.js";

type Goal = ReturnType<typeof import("./goal.js").activate>;
type Session = { event: SessionStartEvent; ctx: ExtensionContext };

function needsRestore(entries: ReturnType<ExtensionContext["sessionManager"]["getBranch"]>) {
  const checkpoint = entries.findLast((entry) => entry.type === "custom" && entry.customType === "goal-state");
  if (checkpoint?.type === "custom") {
    const data = checkpoint.data as { goal?: { status?: string } } | undefined;
    return !!data?.goal && data.goal.status !== "complete";
  }
  const legacy = entries.findLast((entry) => entry.type === "custom" && entry.customType === "goals-state");
  if (legacy?.type !== "custom") return false;
  const data = legacy.data as { goal?: { status?: string }; goals?: { status?: string }[] } | undefined;
  const goals = Array.isArray(data?.goals) ? data.goals : [data?.goal];
  return goals.some((goal) => goal && goal.status !== "complete");
}

function lazyRenderer<T>(load: () => Promise<T>) {
  let loaded: T | undefined;
  return (render: (module: T) => Component, invalidate: () => void): Component => {
    if (loaded) return render(loaded);
    const pending = load().then((module) => {
      loaded = module;
      return render(module);
    });
    let component: Component | undefined;
    void pending.then(
      (value) => {
        component = value;
        invalidate();
      },
      () => {},
    );
    return { render: (width) => component?.render(width) ?? [], invalidate: () => component?.invalidate() };
  };
}

const renderWait = lazyRenderer(() => import("./wait-renderer.js"));
const renderCompletion = lazyRenderer(() => import("./completion-renderer.js"));

export default function goal(pi: ExtensionAPI, options: { settingsPath?: string } = {}) {
  let active: Goal | undefined;
  let session: Session | undefined;
  let generation = 0;
  let contractHistory = false;
  async function activate() {
    if (active) return active;
    const owner = generation;
    const module = await import("./goal.js");
    if (owner !== generation) throw new Error("Goal session changed during activation.");
    if (!active) {
      active = module.activate(pi, options);
      if (session) active.start(session.event, session.ctx);
      if (owner !== generation) throw new Error("Goal session changed during activation.");
    }
    return active;
  }
  pi.on("session_start", (event, ctx) => {
    generation++;
    session = { event, ctx };
    if (active) return active.start(event, ctx);
    const manager = ctx.sessionManager;
    const entries = manager?.getBranch?.() ?? manager?.getEntries?.() ?? [];
    if (needsRestore(entries)) return activate().then(() => {});
    contractHistory = hasGoalContextContractHistory(entries);
  });
  pi.on("session_shutdown", (event, ctx) => {
    generation++;
    session = undefined;
    return active?.shutdown(event, ctx);
  });
  pi.on("context", (event) => {
    if (active || !session || (!contractHistory && !hasGoalContextContractHistory(event.messages))) return;
    const messages = reconcileInactiveGoalContextContract(event.messages);
    if (messages !== event.messages) return { messages: messages as typeof event.messages };
  });
  pi.events.on("pi-goal:start", async (data) => (active ?? (await activate())).runController.handleStart(data));
  pi.events.on("pi-goal:cancel", async (data) => (active ?? (await activate())).runController.handleCancel(data));
  pi.registerCommand("goal", {
    ...goalCommandSpec,
    handler: async (args, ctx) => (active ?? (await activate())).command(args, ctx),
  });
  pi.registerTool({
    ...complete,
    execute: async (...args) => (active ?? (await activate())).tools.goalCompleteTool.execute(...args),
    renderResult(result, options, theme, ctx) {
      if (active?.tools.goalCompleteTool.renderResult)
        return active.tools.goalCompleteTool.renderResult(result, options, theme, ctx);
      return renderCompletion((m) => m.renderGoalCompletion(result), ctx.invalidate);
    },
  });
  pi.registerTool({
    ...blocked,
    execute: async (...args) => (active ?? (await activate())).tools.goalBlockedTool.execute(...args),
  });
  pi.registerTool({
    ...wait,
    execute: async (...args) => (active ?? (await activate())).tools.goalWaitTool.execute(...args),
    renderCall(args, theme, ctx) {
      if (active?.tools.goalWaitTool.renderCall) return active.tools.goalWaitTool.renderCall(args, theme, ctx);
      return renderWait((m) => m.renderGoalWaitCall(args, theme), ctx.invalidate);
    },
    renderResult(result, options, theme, ctx) {
      if (active?.tools.goalWaitTool.renderResult)
        return active.tools.goalWaitTool.renderResult(result, options, theme, ctx);
      return renderWait((m) => m.renderGoalWaitResult(result, options, theme, ctx), ctx.invalidate);
    },
  });
}

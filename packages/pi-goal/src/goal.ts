import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createGoalHandler, registerGoalCommand } from "./command-registration.js";
import { GoalCommandController } from "./commands.js";
import { createGoalLifecycle, registerGoalLifecycle } from "./lifecycle.js";
import { GoalRunController } from "./run-protocol.js";
import { GoalRuntime } from "./runtime.js";
import { createGoalTools, registerGoalTools } from "./tools.js";

interface GoalOptions {
  settingsPath?: string;
}

function createControllers(pi: ExtensionAPI) {
  const runtime = new GoalRuntime(pi);
  const commands = new GoalCommandController(runtime);
  const runController = new GoalRunController(runtime, commands);

  return { runtime, commands, runController };
}

export function activate(pi: ExtensionAPI, options: GoalOptions = {}) {
  const { runtime, commands, runController } = createControllers(pi);
  return {
    ...createGoalLifecycle(pi, runtime, runController, options),
    tools: createGoalTools(runtime),
    command: createGoalHandler(pi, runtime, commands, options),
    runController,
  };
}

export default function goal(pi: ExtensionAPI, options: GoalOptions = {}) {
  const { runtime, commands, runController } = createControllers(pi);
  runController.register(pi);
  registerGoalTools(pi, runtime);
  registerGoalCommand(pi, runtime, commands, options);
  registerGoalLifecycle(pi, runtime, runController, options);
}

export {
  assistantUsageTokens,
  cumulativeAssistantTokens,
  formatDuration,
  formatTokenCount,
} from "./accounting.js";

export {
  completeGoalArguments,
  parseCommand,
  parseTokenBudget,
  validateObjective,
} from "./command.js";

export { buildGoalSystemPrompt } from "./prompts.js";

export {
  findFinalAssistantMessage,
  formatStatus,
  isContradictoryCompletionSummary,
  isRetryableGoalInterruption,
  isUsageLimitedGoalInterruption,
} from "./runtime.js";

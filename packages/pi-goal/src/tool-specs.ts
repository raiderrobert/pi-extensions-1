import { Type } from "typebox";
import { GOAL_BLOCKED_TOOL, GOAL_COMPLETE_TOOL, GOAL_WAIT_TOOL } from "./tool-policy.js";
import { MAX_GOAL_WAIT_DELAY_MS, MAX_GOAL_WAIT_REASON_LENGTH, MIN_GOAL_WAIT_DELAY_MS } from "./wait.js";

export const MAX_GOAL_ID_LENGTH = 128;
export const MAX_COMPLETION_SUMMARY_LENGTH = 4_000;
export const MAX_BLOCKER_REASON_LENGTH = 1_000;
export const MAX_BLOCKER_EVIDENCE_LENGTH = 4_000;

export const complete = {
  name: GOAL_COMPLETE_TOOL,
  exposure: "model-only",
  label: "Goal Complete",
  description:
    "Mark an active goal complete only when the latest effective Goal contract explicitly says Goal mode is active, supplies the matching current goal_id, and every requirement is verified. Tool visibility alone does not activate Goal mode. Never call for ordinary work, partial progress, blockers, failures, or unverified work.",
  parameters: Type.Object({
    goal_id: Type.String({
      minLength: 1,
      maxLength: MAX_GOAL_ID_LENGTH,
      description:
        "The exact goal_id shown in the current active goal prompt. Used only to reject stale completion calls from older turns.",
    }),
    summary: Type.String({
      minLength: 1,
      maxLength: MAX_COMPLETION_SUMMARY_LENGTH,
      description:
        "State what was completed and what evidence verified it. Do not use this tool to report partial progress, blockers, failures, or remaining work.",
    }),
  }),
} as const;
export const blocked = {
  name: GOAL_BLOCKED_TOOL,
  exposure: "model-only",
  label: "Goal Blocked",
  description:
    "Stop an active goal only when the latest effective Goal contract explicitly says Goal mode is active, supplies the matching current goal_id, and the same evidenced external blocker recurred for at least three consecutive Goal turns. Tool visibility alone does not activate Goal mode. Never call for ordinary clarification, uncertainty, incomplete work, or recoverable failures.",
  parameters: Type.Object({
    goal_id: Type.String({
      minLength: 1,
      maxLength: MAX_GOAL_ID_LENGTH,
      description: "The exact goal_id shown in the current active goal prompt.",
    }),
    reason: Type.String({
      minLength: 1,
      maxLength: MAX_BLOCKER_REASON_LENGTH,
      description: "The specific user or external action required to unblock the goal.",
    }),
    evidence: Type.String({
      minLength: 1,
      maxLength: MAX_BLOCKER_EVIDENCE_LENGTH,
      description: "Concrete evidence from the repeated attempts that proves the impasse.",
    }),
    repeated_turns: Type.Integer({
      minimum: 3,
      description: "Number of separate turns spent trying to resolve this same blocker.",
    }),
  }),
} as const;
export const wait = {
  name: GOAL_WAIT_TOOL,
  exposure: "model-only",
  label: "Goal Wait",
  description: `Keep an active goal quiet only when the latest effective Goal contract explicitly says Goal mode is active, supplies the matching current goal_id, and progress depends on an arranged external wake event or one safety deadline. Tool visibility alone does not activate Goal mode. Call goal_wait alone. Omit resume_after_ms to use the configured default (five minutes unless changed; no deadline if Off). Requests below ${MIN_GOAL_WAIT_DELAY_MS}ms are clamped to ${MIN_GOAL_WAIT_DELAY_MS}ms. Never call for ordinary unfinished work.`,
  parameters: Type.Object({
    goal_id: Type.String({
      minLength: 1,
      maxLength: MAX_GOAL_ID_LENGTH,
      description: "The exact goal_id shown in the current active goal prompt.",
    }),
    reason: Type.String({
      minLength: 1,
      maxLength: MAX_GOAL_WAIT_REASON_LENGTH,
      description: "Why the goal is waiting and which external event should wake it.",
    }),
    resume_after_ms: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: MAX_GOAL_WAIT_DELAY_MS,
        description: `Optional safety deadline in milliseconds that requests one continuation if no wake message arrives. If omitted, use the configured default. Values below ${MIN_GOAL_WAIT_DELAY_MS} are accepted but clamped to ${MIN_GOAL_WAIT_DELAY_MS}.`,
      }),
    ),
  }),
} as const;

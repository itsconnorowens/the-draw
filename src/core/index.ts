/**
 * The core's public surface. FROZEN: see SPEC.md. `satisfies Core` keeps every implementation
 * file's signatures in line with `contract.ts`.
 */
import type { Core } from "./contract";
import { validateBudget } from "./budget";
import {
  canDraw,
  canJoin,
  canNudge,
  canRedraw,
  keepCheckCloseAt,
  keepCheckSendAt,
  reminderAt,
  validateSchedule,
} from "./schedule";
import { isComplete, recordCompletion } from "./completion";
import { giverView, keepTotals, organizerView, participantView } from "./views";
import { draw } from "./draw";

export const core = {
  validateBudget,
  validateSchedule,
  canDraw,
  canJoin,
  canRedraw,
  canNudge,
  reminderAt,
  keepCheckSendAt,
  keepCheckCloseAt,
  isComplete,
  recordCompletion,
  giverView,
  organizerView,
  participantView,
  keepTotals,
  draw,
} satisfies Core;

export {
  validateBudget,
  validateSchedule,
  canDraw,
  canJoin,
  canRedraw,
  canNudge,
  reminderAt,
  keepCheckSendAt,
  keepCheckCloseAt,
  isComplete,
  recordCompletion,
  giverView,
  organizerView,
  participantView,
  keepTotals,
  draw,
};

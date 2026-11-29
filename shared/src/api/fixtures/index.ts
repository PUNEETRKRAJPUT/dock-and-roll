/**
 * Recorded examples of every shape in the contract. Tests parse each with its schema; the mock
 * engine serves and replays them; the page's tests draw from them.
 */
export { FIXTURE_T0 } from "./build.js";
export {
  GAME_STATE_FRESH,
  GAME_STATE_NEW,
  GAME_STATE_PLAYING,
  IDEAL_FIXTURE,
  LEVEL_VIEW_FIXTURES,
  LEVEL_VIEW_IN_PROGRESS,
} from "./recorded.js";
export { buildEventScript, EVENT_SCRIPTS } from "./scripts.js";
export {
  API_ERROR_FIXTURES,
  HEALTH_OK,
  HEALTH_YARD_DOWN,
  RESET_DONE,
  RESET_PLAN,
  START_RESULT_FILE,
  START_RESULT_TERMINAL,
} from "./small.js";
export {
  VERDICT_FIXTURES,
  VERDICT_RIGHT,
  VERDICT_WORKS_BUT_WRONG,
  VERDICT_WRONG,
} from "./verdicts.js";
export { WORLD_BUSY } from "./world.js";

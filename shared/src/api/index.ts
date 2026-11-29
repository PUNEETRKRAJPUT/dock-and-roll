/**
 * The API contract between the engine and the browser page: every shape that crosses, as a zod
 * schema and its type, the table of routes, and recorded examples of each shape.
 *
 * For the page: `API_PATHS`, `apiPath` and the word lists of constants.ts import nothing, and
 * every type is erased when it is built, so using those costs the bundle nothing. Importing a
 * schema (or `API_ROUTES`, which holds them all) brings zod with it. The fixtures are plain
 * data for tests and for the mock engine; a build that does not use them drops them.
 */
export * from "./constants.js";
export { apiError, apiErrorSchema, type ApiError } from "./errors.js";
export { dockerEventSchema, type DockerEvent } from "./events.js";
export { healthSchema, type Health } from "./health.js";
export { idealSchema, type Ideal } from "./ideal.js";
export {
  brainstormGuessSchema,
  levelViewSchema,
  type BrainstormGuess,
  type LevelView,
  type QuizView,
} from "./level-view.js";
export {
  dockerMessageSchema,
  helloMessageSchema,
  progressMessageSchema,
  pullMessageSchema,
  serverMessageSchema,
  worldMessageSchema,
  type DockerMessage,
  type HelloMessage,
  type ProgressMessage,
  type PullMessage,
  type ServerMessage,
  type WorldMessage,
} from "./messages.js";
export {
  API_PATHS,
  apiPath,
  type ApiMethod,
  type ApiPathParams,
  type ApiRouteName,
} from "./paths.js";
export {
  dockerActionText,
  isIdealUnlocked,
  levelStatuses,
  NO_PROGRESS,
  toGameState,
  toLevelView,
  type GameProgress,
  type LevelProgress,
  type LevelViewInput,
} from "./render.js";
export {
  brainstormRequestSchema,
  emptyRequestSchema,
  levelParamsSchema,
  playerRequestSchema,
  resetRequestSchema,
  verifyRequestSchema,
  worldQuerySchema,
  wsQuerySchema,
  type BrainstormRequest,
  type PlayerRequest,
  type ResetRequest,
  type VerifyRequest,
  type WorldQuery,
  type WsQuery,
} from "./requests.js";
export { resetPlanSchema, type ResetPlan } from "./reset.js";
export {
  API_ROUTES,
  type ApiBody,
  type ApiQuery,
  type ApiResponse,
  type ApiRoute,
} from "./routes.js";
export { eventScriptSchema, type EventScript, type EventScriptStep } from "./script.js";
export { startResultSchema, type StartResult } from "./start.js";
export {
  chapterSummarySchema,
  checklistLineSchema,
  gameStateSchema,
  impactRowSchema,
  levelSummarySchema,
  playerNameSchema,
  playerSchema,
  type ChapterSummary,
  type ChecklistLine,
  type GameState,
  type ImpactRow,
  type LevelSummary,
  type Player,
} from "./state.js";
export {
  firedAntipatternSchema,
  proofStepSchema,
  verdictCheckSchema,
  verdictSchema,
  type FiredAntipattern,
  type ProofStep,
  type Verdict,
  type VerdictCheck,
} from "./verdict.js";
export {
  worldContainerSchema,
  worldEndpointSchema,
  worldImageSchema,
  worldMountSchema,
  worldNetworkSchema,
  worldPortSchema,
  worldSnapshotSchema,
  worldVolumeSchema,
  type WorldContainer,
  type WorldEndpoint,
  type WorldImage,
  type WorldMount,
  type WorldNetwork,
  type WorldPort,
  type WorldSnapshot,
  type WorldVolume,
} from "./world.js";
export { eventTimeSchema, timeSchema, yardIdSchema } from "./common.js";
export * from "./fixtures/index.js";

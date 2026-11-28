/**
 * The level format: schemas, types, the loader, the validator's issues and the template
 * renderer. Everything here except the loader is free of Node APIs, so the UI can import it.
 */
export { formatIssue, type LevelIssue } from "./issues.js";
export {
  LevelLoadError,
  loadLevels,
  loadLevelsOrThrow,
  type LevelSet,
  type LoadOptions,
  type LoadResult,
} from "./load.js";
export {
  parseDataPath,
  parseImageRef,
  parseLevelId,
  parseMemory,
  parsePortMapping,
  parseTarget,
  PORT_FIRST,
  PORT_LAST,
  type DataPath,
  type ImageRef,
  type PortMapping,
  type Target,
  type TargetKind,
} from "./names.js";
export { CHANNELS, CHAPTER_IDS, ROUTE, stationOf, type Channel, type ChapterId } from "./route.js";
export type { Question } from "./quiz.js";
export type { RunSpec } from "./run-spec.js";
export {
  castSchema,
  chapterSchema,
  DAEMONS,
  IMPACT_METRICS,
  levelSchema,
  MODES,
  SHOW_ME,
  type Antipattern,
  type Brainstorm,
  type CastMember,
  type Chapter,
  type ChatMessage,
  type ChatThread,
  type DaemonId,
  type ImpactMetric,
  type Interview,
  type Level,
  type Mode,
  type ShowMe,
  type Solutions,
} from "./schema.js";
export { SETUP_ACTIONS, type SetupAction, type SetupActionName } from "./setup.js";
export {
  renderDeep,
  renderTemplate,
  TemplateError,
  templateUses,
  type TemplateContext,
  type TemplateUse,
} from "./template.js";
export {
  DETECTOR_TYPES,
  DOCKERFILE_INSTRUCTIONS,
  DRILL_ACTIONS,
  VERIFIER_TYPES,
  type BuildVerifier,
  type Detector,
  type DrillVerifier,
  type EventVerifier,
  type FileVerifier,
  type FlagVerifier,
  type ImageVerifier,
  type ProbeVerifier,
  type Proof,
  type QuizVerifier,
  type StateVerifier,
  type TrafficVerifier,
  type Verifier,
  type VerifierType,
} from "./verify.js";

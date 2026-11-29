/**
 * The game's own id. It is the Compose project of the game and the prefix of every object the
 * game owns ("dnr-*"), as opposed to what the learner makes ("sp-*"). See CLAUDE.md, Names.
 */
export const GAME_ID = "dnr";

export * from "./level/index.js";
export * from "./api/index.js";

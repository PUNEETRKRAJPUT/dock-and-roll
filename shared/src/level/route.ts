/**
 * The fixed parts of the story world that a level file must agree with: the route map and the
 * chat channels. Both are copied from docs/fiction.md (sections 5 and 7); if that file changes,
 * change them here in the same commit.
 */

/** The chapters in route order, each with its station. `chf` is the finale. */
export const ROUTE = [
  { chapter: "ch0", station: "Gorakhpur Junction" },
  { chapter: "ch1", station: "Gonda Junction" },
  { chapter: "ch2", station: "Lucknow Charbagh" },
  { chapter: "ch3", station: "Kanpur Central" },
  { chapter: "ch4", station: "Tundla Junction" },
  { chapter: "ch5", station: "Aligarh Junction" },
  { chapter: "ch6", station: "Ghaziabad Junction" },
  { chapter: "ch7", station: "New Delhi" },
  { chapter: "ch8", station: "Panipat Junction" },
  { chapter: "ch9", station: "Kurukshetra Junction" },
  { chapter: "ch10", station: "Ambala Cantt" },
  { chapter: "ch11", station: "Chandigarh" },
  { chapter: "ch12", station: "Kalka" },
  { chapter: "ch13", station: "Barog" },
  { chapter: "ch14", station: "Solan" },
  { chapter: "chf", station: "Shimla" },
] as const;

export type ChapterId = (typeof ROUTE)[number]["chapter"];

export const CHAPTER_IDS: readonly ChapterId[] = ROUTE.map((stop) => stop.chapter);

export function isChapterId(value: string): value is ChapterId {
  return CHAPTER_IDS.some((id) => id === value);
}

export function stationOf(chapter: string): string | undefined {
  return ROUTE.find((stop) => stop.chapter === chapter)?.station;
}

/** Where a chapter sits on the route, for sorting; -1 for an id that is not on it. */
export function routeIndex(chapter: string): number {
  return ROUTE.findIndex((stop) => stop.chapter === chapter);
}

export const CHANNELS = [
  "#platform",
  "#oncall",
  "#support-escalations",
  "#operators",
  "#paisa",
  "#general",
] as const;

export type Channel = (typeof CHANNELS)[number];

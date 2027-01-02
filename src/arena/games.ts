/** The Arena's games, in the order the search lists them. */
export const ARENA_GAMES = ["live", "auction", "life", "window", "league", "grid", "sheet", "quiz", "scout"] as const;
export type ArenaGame = (typeof ARENA_GAMES)[number];
export type ArenaScreen = { id: "live"; a?: string; b?: string } | { id: "league"; code?: string; open?: string } | { id: "scout"; q?: string } | { id: Exclude<ArenaGame, "live" | "league" | "scout"> };
export const isArena = (id: string): id is ArenaGame => (ARENA_GAMES as readonly string[]).includes(id);

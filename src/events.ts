// Dependency-free so UI components can import it without pulling in the
// entity graph (which has import cycles sensitive to load order).
export const GAME_OVER_EVENT = "circloid:gameover";
export type GameOverDetail = { score: number; best: number; isNewBest: boolean };

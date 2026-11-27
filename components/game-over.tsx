"use client";

import { Button } from "@/components/ui/button";
import global from "@/src/core/global";
import { GAME_OVER_EVENT, type GameOverDetail } from "@/src/events";
import { useEffect, useRef, useState } from "react";

const NAME_KEY = "circloid-name";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export default function GameOver() {
  const [score, setScore] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(readStorage(NAME_KEY) ?? "");

    const onGameOver = (e: Event) => {
      const { score, best, isNewBest } = (e as CustomEvent<GameOverDetail>)
        .detail;
      setBest(best);
      setIsNewBest(isNewBest);
      setError(null);
      setScore(score);
    };
    window.addEventListener(GAME_OVER_EVENT, onGameOver);
    return () => window.removeEventListener(GAME_OVER_EVENT, onGameOver);
  }, []);

  useEffect(() => {
    if (score !== null) inputRef.current?.focus();
  }, [score]);

  if (score === null) return null;

  const restart = () => {
    setScore(null);
    global.use("player")?.restart();
  };

  const saveAndRestart = async () => {
    const player = global.use("player");
    if (!player || saving) return;
    if (!name.trim()) return restart();
    setSaving(true);
    writeStorage(NAME_KEY, name.trim());
    try {
      await player.submitScore(name);
      restart();
    } catch {
      setError("Couldn't save your score. Try again or just play.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
      // Keep typed keys away from the game's window-level key handlers.
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      <form
        className="w-full max-w-sm rounded-lg border bg-background p-6 shadow-lg font-mono"
        onSubmit={(e) => {
          e.preventDefault();
          saveAndRestart();
        }}
      >
        <h2 id="game-over-title" className="text-2xl font-bold text-center">
          Game over
        </h2>
        <div className="mt-4 text-center">
          <div className="text-5xl font-bold tabular-nums">{score}</div>
          <div className="mt-1 text-sm text-muted-foreground">
            {isNewBest ? "New personal best!" : `Best: ${best}`}
          </div>
        </div>

        <label className="mt-6 block text-sm font-medium" htmlFor="go-name">
          Name for the leaderboard
        </label>
        <input
          id="go-name"
          ref={inputRef}
          value={name}
          maxLength={20}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          placeholder="Your name"
        />
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

        <div className="mt-6 flex gap-2">
          <Button type="submit" className="flex-1" disabled={saving}>
            {saving ? "Saving…" : "Save & play again"}
          </Button>
          <Button type="button" variant="secondary" onClick={restart}>
            Skip
          </Button>
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Enter to save · empty name skips saving
        </p>
      </form>
    </div>
  );
}

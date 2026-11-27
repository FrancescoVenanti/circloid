"use server";

import { supabase } from "@/lib/supabase";
import { createHmac, timingSafeEqual } from "crypto";

// Score is 1 point per second of play (see the loop in app/page.tsx), so a
// legit score can never exceed the wall-clock time since the run started.
// Small slack covers timer jitter and network latency.
const POINTS_PER_SECOND = 1.05;
const SCORE_SLACK = 5;
const MAX_NAME_LENGTH = 20;

function secret() {
  // SCORE_SECRET is preferred; fall back to the server-only DB key so this
  // works without extra deployment config.
  const s = process.env.SCORE_SECRET || process.env.DATABASE_KEY;
  if (!s) throw new Error("Missing SCORE_SECRET");
  return s;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export async function getTopScores() {
  const { data, error } = await supabase
    .from("score")
    .select()
    .order("score", { ascending: false })
    .limit(10);

  if (error) throw new Error(error.message);
  return data;
}

/** Called when a run starts; the token proves when that was. */
export async function startRun(): Promise<string> {
  const startedAt = Date.now().toString();
  return `${startedAt}.${sign(startedAt)}`;
}

function runDurationSeconds(token: string): number | null {
  const [startedAt, signature] = token.split(".");
  if (!startedAt || !signature) return null;
  const expected = Buffer.from(sign(startedAt), "hex");
  const given = Buffer.from(signature, "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return null;
  const elapsed = (Date.now() - Number(startedAt)) / 1000;
  return Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null;
}

export async function addScore(body: {
  name: string;
  score: number;
  token: string;
}) {
  const score = body.score;
  if (!Number.isInteger(score) || score < 0) throw new Error("Invalid score");

  const duration = runDurationSeconds(String(body.token ?? ""));
  if (duration === null) throw new Error("Invalid run token");
  if (score > duration * POINTS_PER_SECOND + SCORE_SLACK)
    throw new Error("Score not plausible for run length");

  const name =
    String(body.name ?? "")
      .trim()
      .slice(0, MAX_NAME_LENGTH) || "Unknown";

  const { data, error } = await supabase.from("score").insert([{ name, score }]);

  if (error) throw new Error(error.message);
  return data;
}

// deleteScore was removed: it was an unauthenticated server action, so anyone
// could call it from the browser and wipe leaderboard rows.

export async function getSponsor(): Promise<any[]> {
  try {
    const data = await fetch(
      "https://developers.buymeacoffee.com/api/v1/supporters",
      {
        headers: {
          Authorization: `Bearer ${process.env.COFFEE_TOKEN}`,
        },
      }
    );
    const result = await data.json();
    return result.data;
  } catch (e) {
    console.log(e);
    return [];
  }
}

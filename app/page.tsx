"use client";

import BuyMeACoffee from "@/components/buymeacoffee";
import { CommandPalette } from "@/components/command-palette";
import GameOver from "@/components/game-over";
import GithubButton from "@/components/github";
import SponsorCarousel from "@/components/sponsor-carusel";
// import ProxyComponent from "@/components/proxy-component";
import canvas from "@/src/core/canvas";
import Animation from "@/src/core/entity/animate";
import global from "@/src/core/global";
import Constraint from "@/src/entities/characters/constraint";
import spawner from "@/src/entities/characters/enemy/enemy-spawner";
import Player from "@/src/entities/characters/player";
import Environment from "@/src/entities/environment";
import Highscore from "@/src/entities/highscore";
import { useEffect } from "react";

let beforeDelay = 0;
let scoreClock = 0;

export default function Home() {
  useEffect(() => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true })
    );
    canvas.init();

    const highscore = new Highscore(1);
    highscore.store();
    global.use("buttonPosition", canvas.shape.bottomLeft.clone().addY(-100));
    global.use(
      "player",
      new Player({
        vect: canvas.shape.center,
        angle: 0,
        speed: 2,
        lives: 3,
        zIndex: 10000,
      })
    );
    global.use(
      "constraint",
      new Constraint({ vect: canvas.shape.center, radius: 140 })
    );
    const animation = new Animation();
    animation.store();

    global.use("environment", new Environment(150));
    global.use("environment")?.store();
    loop(0);
  }, []);
  return (
    <div id="app" className="relative">
      <SponsorCarousel />
      <CommandPalette />
      <GameOver />
      <div className="absolute bottom-0 right-0 p-6 flex gap-2">
        <GithubButton />
        <BuyMeACoffee />
      </div>
    </div>
  );
}

function loop(delay: number) {
  const player = global.use("player");
  if (!global.use("running") || !player) {
    // Keep the clock in sync while paused so the first frame after resuming
    // doesn't get a huge time step (enemies teleporting, free points).
    beforeDelay = delay;
    requestAnimationFrame(loop);
    return;
  }

  // Clamp to 100ms so tab switches / hiccups can't cause huge jumps.
  const elapsed = Math.min(delay - beforeDelay, 100);
  beforeDelay = delay;

  spawner.spawn(player.points / 20);

  // One point per second of real time, independent of the refresh rate
  // (previously it was one point per 60 frames, so 120Hz scored double).
  scoreClock += elapsed;
  while (scoreClock >= 1000) {
    scoreClock -= 1000;
    player.setScore();
  }
  global.use("fps", (elapsed * 60) / 1000 || 1);
  canvas.render();

  requestAnimationFrame(loop);
}

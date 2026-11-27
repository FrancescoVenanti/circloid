"use client";
import { addScore, startRun } from "@/lib/actions";
import canvas from "@/src/core/canvas";
import GlobalMixin from "@/src/mixins/global";
import { GAME_OVER_EVENT, type GameOverDetail } from "@/src/events";
import { ROUND } from "@/src/utils";
import { KeyboardMixin } from "@/src/mixins/keyboard";
import MovingEntity, { IMovingEntity } from "../../core/moving-entity";
import Circle from "../../core/shape/circle";
import Vector from "../../core/vector";
import FloatingText from "../effects/floating-text";
import Highscore from "../highscore";
import Enemy from "./enemy/enemy";
import WarningLine from "./enemy/warning-line";
import CycloneUpgrade from "../upgrades/cyclone-upgrade";
import LifeUpgrade from "../upgrades/life-upgrade";
import ShieldUpgrade from "../upgrades/shield.upgrade";
import SpeedUpgrade from "../upgrades/speed-upgrade";

interface IPlayer extends Omit<IMovingEntity<Circle>, "shape" | "key"> {
  lives: number;
  points?: number;
  credits?: number;
  vect: Vector;
}

const DASH_FRAMES = 10; // how long the burst lasts
const DASH_SPEED_MULTIPLIER = 3.5;
const DASH_IFRAMES = 18; // invulnerable for the dash plus a short grace period
const DASH_COOLDOWN = 90; // ~1.5s at 60fps
const TRAIL_LENGTH = 6;
const NEAR_MISS_CREDITS = 2;
const BEST_KEY = "circloid-best";

function readBest(): number {
  try {
    return parseInt(localStorage.getItem(BEST_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

class Player extends GlobalMixin(KeyboardMixin(MovingEntity<Circle>)) {
  public livesUpgrade: LifeUpgrade;
  public speedUpgrade: SpeedUpgrade;
  public cyclone: CycloneUpgrade;
  public shield: ShieldUpgrade;
  public points: number;
  public credits: number;

  private dashFrames = 0;
  private dashCooldown = 0;
  private invulnerableFrames = 0;
  private dashRequested = false;
  private dashAngle = 0;
  private trail: Vector[] = [];
  private runToken: Promise<string | null> = Promise.resolve(null);
  public best = 0;

  public get invulnerable() {
    return this.invulnerableFrames > 0;
  }

  constructor({ vect, angle, speed, lives, points, credits }: IPlayer) {
    const shape = new Circle({ vect: vect, radius: 35 });
    super({ shape, key: "player", angle, speed });
    this.speedUpgrade = new SpeedUpgrade({
      maxLevel: 10,
      cost: 3,
      vector: this.global("buttonPosition").clone(),
      initialValue: speed,
      costMultiplier: 2,
      label: "Speed",
      keyPress: "1",
    });
    this.zIndex = 1000;

    this.livesUpgrade = new LifeUpgrade({
      maxLevel: 5,
      cost: 5,
      vector: this.global("buttonPosition").clone().addX(200),
      initialValue: lives,
      label: "Life",
      keyPress: "3",
      // color: "red",
    });
    this.cyclone = new CycloneUpgrade({
      maxLevel: 5,
      cost: 5,
      vector: this.global("buttonPosition").clone().addX(400),
      initialValue: 0,
      label: "Cyclone",
      keyPress: "5",
      costMultiplier: 2,
      rotationSpeed: 3,
      radius: 12,
      padding: 24,
      // color: "violet",
    });
    this.shield = new ShieldUpgrade({
      maxLevel: 5,
      cost: 5,
      costMultiplier: 2,
      vector: this.global("buttonPosition").clone().addX(500),
      initialValue: 0,
      label: "Shield",
      keyPress: "6",
      // costMultiplier: 2,
    });

    this.points = points || 0;
    this.credits = credits || 0;
    this.store();
    this.speedUpgrade.store();
    this.livesUpgrade.store();
    this.cyclone.store();
    this.shield.store();
    this.animate().after(() => console.log("player animation"), 1000);
    if (typeof window !== "undefined") {
      this.best = readBest();
      this.beginRun();
    }
  }

  /** Ask the server for a signed "run started at" token (score validation). */
  private beginRun() {
    this.runToken = startRun().catch((e) => {
      console.log(e);
      return null;
    });
  }

  public reset() {
    this.points = 0;
    this.livesUpgrade.reset();
    this.credits = 0;
    this.speedUpgrade.reset();
    this.shield.reset();
    this.speed = this.speedUpgrade.value;
    this.cyclone.reset();
    this.shape.vector = this.canvasShape.center.clone();
    this.keyPressed.clear();
    this.dashFrames = 0;
    this.dashCooldown = 0;
    this.invulnerableFrames = 0;
    this.dashRequested = false;
    this.trail = [];

    const constraints = this.global("constraint")!;

    constraints.reset();
  }

  public setScore() {
    this.points++;
    this.credits++;
  }

  private inputDirection(): Vector {
    const directions: Record<string, Vector> = {
      a: new Vector(-1, 0),
      ArrowLeft: new Vector(-1, 0),
      d: new Vector(1, 0),
      ArrowRight: new Vector(1, 0),
      w: new Vector(0, -1),
      ArrowUp: new Vector(0, -1),
      s: new Vector(0, 1),
      ArrowDown: new Vector(0, 1),
    };

    return Object.keys(directions)
      .filter((key) => this.keyPressed.has(key))
      .reduce((acc, key) => acc.add(directions[key]), new Vector(0, 0));
  }

  private move() {
    const newDirection = this.inputDirection();
    if (newDirection.isZero()) return;

    this.angle = newDirection.atan2();

    const vector = Vector.fromAngle(this.angle);
    vector.mulScalar(this.speed);

    this.shape.vector.add(vector);
    this.preventEscape(newDirection);
  }

  private preventEscape(direction: Vector) {
    const constraint = this.global("constraint");
    if (!constraint) return;
    const center = constraint.shape.vector;
    const distance = center.distance(this.shape.vector);
    const maxDistance = constraint.shape.radius - this.shape.radius;

    if (distance + direction.distance(new Vector(0, 0)) <= maxDistance) {
      return false;
    }

    const vector = center.angle(this.shape.vector);

    const newPosition = center.clone();

    vector.mulScalar(maxDistance);

    newPosition.add(vector);

    this.shape.vector.set(newPosition);
    return true;
  }

  protected override onKeyDown(e: KeyboardEvent): void {
    super.onKeyDown(e);
    if (e.code !== "Space") return;
    // Only grab Space during play, so menus/inputs can still type spaces.
    if (this.global("gameOver") || !this.global("running")) return;
    e.preventDefault(); // don't scroll / press focused buttons
    if (e.repeat) return;
    this.dashRequested = true;
  }

  private tickDash() {
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.invulnerableFrames > 0) this.invulnerableFrames--;

    if (this.dashRequested && this.dashCooldown === 0) {
      const input = this.inputDirection();
      this.dashAngle = input.isZero() ? this.angle : input.atan2();
      this.angle = this.dashAngle;
      this.dashFrames = DASH_FRAMES;
      this.invulnerableFrames = DASH_IFRAMES;
      this.dashCooldown = DASH_COOLDOWN;
      this.sound.play("laser");
    }
    this.dashRequested = false;

    if (this.dashFrames > 0) {
      this.dashFrames--;
      this.trail.push(this.shape.vector.clone());
      const step = Vector.fromAngle(this.dashAngle).mulScalar(
        this.speed * DASH_SPEED_MULTIPLIER
      );
      this.shape.vector.add(step);
      this.preventEscape(step);
    }
    if (this.dashFrames === 0 && this.trail.length) this.trail.shift();
    if (this.trail.length > TRAIL_LENGTH) this.trail.shift();
  }

  public rewardNearMiss(at: Vector) {
    this.credits += NEAR_MISS_CREDITS;
    new FloatingText(`+${NEAR_MISS_CREDITS}`, at).store();
  }

  private death() {
    this.sound.play("death");
    this.keyPressed.clear();
    canvas.stopShake(); // the loop stops, so don't freeze mid-shake
    const isNewBest = this.points > this.best;
    if (isNewBest) {
      this.best = this.points;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {}
    }
    // Note: global.use ignores falsy values, so booleans go through a function.
    this.global("gameOver", () => true);
    this.global("running", () => false);
    window.dispatchEvent(
      new CustomEvent<GameOverDetail>(GAME_OVER_EVENT, {
        detail: { score: this.points, best: this.best, isNewBest },
      })
    );
  }

  /** Start a fresh run after the game-over screen. */
  public restart() {
    this.reset();
    this.beginRun();
    for (const e of canvas.getByConstructor<Enemy<any>>(Enemy)) e.destroy();
    for (const e of canvas.getByConstructor(WarningLine)) e.destroy();
    this.global("gameOver", () => false);
    this.global("running", () => true);
  }

  public async submitScore(name: string) {
    const token = await this.runToken;
    if (!token) throw new Error("No run token");
    await addScore({ name, score: this.points, token });
    const highscore = canvas.get("highscore");
    if (highscore instanceof Highscore) await highscore.loadScores();
  }

  public update(): void {
    if (this.global("gameOver")) return;
    if (this.livesUpgrade.value < 1) {
      this.death();
      return;
    }
    this.tickDash();
    if (this.dashFrames === 0) this.move();
  }

  public decreaseLife() {
    this.livesUpgrade.value--;
    canvas.shake(12);
    canvas.flash("255, 0, 0", 0.3);
  }

  public override draw(): void {
    this.drawTrail();
    this.with(() => this.shape.draw(), {
      ...this.style,
      // Blink while invulnerable.
      globalAlpha:
        this.invulnerable && Math.floor(this.invulnerableFrames / 3) % 2
          ? 0.4
          : 1,
    });
    this.drawDashCooldown();
    // this.with(
    //   () => this.drawer.sketchy.circle(this.shape.vector, this.shape.radius),
    //   this.style
    // );
    this.drawCredits();
    this.drawPoints();
    this.drawLives();
  }

  private drawTrail() {
    this.trail.forEach((v, i) => {
      this.with(() => this.arc(v, this.shape.radius), {
        ...this.style,
        globalAlpha: ((i + 1) / (this.trail.length + 1)) * 0.35,
      });
    });
  }

  private drawDashCooldown() {
    if (this.dashCooldown === 0) return;
    const progress = 1 - this.dashCooldown / DASH_COOLDOWN;
    const start = -Math.PI / 2;
    const credits = this.getCurrentStyle()["credits"] || {};
    this.with(
      () =>
        this.drawer.arc(this.shape.vector, this.shape.radius + 6, {
          start,
          end: start + progress * ROUND,
        }),
      {
        fill: false,
        lineWidth: 3,
        globalAlpha: 0.5,
        strokeStyle: credits.fillStyle || "black",
      }
    );
  }

  private drawPoints() {
    this.with(
      () =>
        this.text(
          "POINTS:" + this.points.toString(),
          this.canvasShape.topLeft.clone().addScalar(120).addX(60),
          {
            font: "50px monospace",
            textAlign: "center",
          }
        ),
      this.getCurrentStyle()["credits"] || {}
    );
    this.with(
      () =>
        this.text(
          "BEST:" + Math.max(this.best, this.points).toString(),
          this.canvasShape.topLeft.clone().addScalar(120).addX(60).addY(50),
          { font: "24px monospace", textAlign: "center" }
        ),
      { ...(this.getCurrentStyle()["credits"] || {}), globalAlpha: 0.6 }
    );
  }

  private drawCredits() {
    this.with(
      () =>
        this.text(
          this.credits.toString(),
          this.shape.vector.clone().addY(-12.5),
          {
            font: "25px monospace",
            textAlign: "center",
          }
        ),
      this.getCurrentStyle()["credits"] || {}
    );
  }

  private drawLives() {
    for (let i = 0; i < this.livesUpgrade.value; i++) {
      this.with(() => this.drawLife(i), this.getCurrentStyle()["lifes"] || {});
    }
  }
  private drawLife(index: number) {
    this.drawer.drawHeart(
      this.canvasShape.topRight
        .clone()
        .addX(-60 * (index + 1))
        .addY(60),
      30
    );
  }
}

export default Player;

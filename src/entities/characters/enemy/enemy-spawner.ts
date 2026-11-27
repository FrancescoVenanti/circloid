import SEntity from "@/src/core/entity/sentity";
import Vector from "@/src/core/vector";
import CanvasMixin from "@/src/mixins/canvas";
import GlobalMixin from "@/src/mixins/global";
import BallEnemy from "./ball-enemy";
import HexEnemy from "./hex-enemy";
import HomingEnemy from "./homing-enemy";
import SquareEnemy from "./square-enemy";
import UpgradePickup from "./upgrade-pickup";
import WarningLine from "./warning-line";

type SpawnFunc = (
  speedMultiplier: number,
  vect: Vector,
  angle: number
) => SEntity<any> | null;

class EnemySpawner extends CanvasMixin(GlobalMixin(class {})) {
  public static instance = new EnemySpawner();

  private options: Record<number, [SpawnFunc, number]> = {
    0: [BallEnemy.spawn, 6],
    30: [SquareEnemy.spawn, 3],
    60: [WarningLine.spawn, 1],
    90: [HexEnemy.spawn, 2],
    120: [HomingEnemy.spawn, 2],
  };

  private counter = 0;
  // Upgrade pickups run on their own timer (in 60fps-frames) so they stay
  // occasional instead of scaling with the enemy spawn rate.
  private static readonly PICKUP_MIN_POINTS = 15;
  private pickupCountdown = EnemySpawner.nextPickupDelay();
  private static nextPickupDelay() {
    return 600 + Math.random() * 300; // 10-15s
  }
  private constructor() {
    super();
  }
  public spawn(speedMultiplier: number) {
    const player = this.global("player")!;
    this.tickPickup(player.points, speedMultiplier);
    this.counter++;
    const amount = Math.ceil(player.points / 30);
    const fps = (60 / this.global("fps")) * 2;
    let delay = 1;
    if (player.points == 0) return;
    if (amount > 0) {
      delay = parseInt((fps / amount).toString());
    }

    if (delay - this.counter > 1) return;
    this.storeEnemy(speedMultiplier);
    this.counter = 0;
  }
  private tickPickup(points: number, speedMultiplier: number) {
    if (points < EnemySpawner.PICKUP_MIN_POINTS) return;
    this.pickupCountdown -= this.global("fps");
    if (this.pickupCountdown > 0) return;
    this.pickupCountdown = EnemySpawner.nextPickupDelay();
    this.spawnWith(UpgradePickup.spawn, speedMultiplier);
  }

  private getEnemies(): [SpawnFunc, number][] {
    const result: [SpawnFunc, number][] = [];
    const points = this.global("player")?.points || 0;
    for (const key in this.options) {
      const value = parseInt(key);
      if (points >= value) {
        result.push(this.options[key]);
      }
    }
    return result;
  }
  private storeEnemy(speedMultiplier: number) {
    const enemies = this.getEnemies();
    let amount = enemies.reduce((acc, [_, p]) => acc + p, 0);
    const rand = Math.floor(Math.random() * amount);
    const func = this.getEnemyFunc(rand, enemies);
    if (func) this.spawnWith(func, speedMultiplier);
  }

  /** Spawn at a random screen edge, aimed somewhere across the constraint. */
  private spawnWith(func: SpawnFunc, speedMultiplier: number) {
    const constraint = this.global("constraint");
    if (!constraint) return null;

    const vect = this.canvas.shape.randomPointFromBorder();
    const [min, max] = constraint.shape.tangentsFromVector(vect, 50);

    if (!min) return null;

    let angle = min;
    if (max) {
      angle = Math.random() * (max - min) + min;
    }

    let entity = func(speedMultiplier, vect, angle);
    if (entity) entity.store();
  }
  private getEnemyFunc(
    rand: number,
    enemies: [SpawnFunc, number][]
  ): SpawnFunc | null {
    let cumulative = 0;
    for (const [f, p] of enemies) {
      cumulative += p;
      if (rand < cumulative) return f;
    }
    if (enemies.length === 0) return null;
    return enemies[enemies.length - 1][0];
  }
}

export default EnemySpawner.instance;

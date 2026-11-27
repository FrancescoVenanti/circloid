import MovingEntity, { IMovingEntity } from "@/src/core/moving-entity";
import Shape from "@/src/core/shape/shape";
import Vector from "@/src/core/vector";
import Explosion from "../../effects/explosion";

export interface IEnemy<T extends Shape> extends IMovingEntity<T> {}

// Gap (between edges, in px) that counts as a near miss.
const NEAR_MISS_GAP = 16;

abstract class Enemy<T extends Shape> extends MovingEntity<T> {
  // "far" -> "close" (inside the near-miss zone) -> "done" (rewarded or hit)
  private nearMiss: "far" | "close" | "done" = "far";

  constructor(props: IEnemy<T>) {
    super(props);
  }

  public update(): void {
    if (!this.canvasShape.containsVector(this.shape.vector, -10)) {
      return this.destroy();
    }

    const direction = Vector.fromAngle(this.angle);

    direction.mulScalar(this.speed * this.global("fps"));

    this.shape.vector.add(direction);

    this.checkCollisions();
    this.checkNearMiss();
  }

  /** Reward the player once for letting this enemy pass very close by. */
  protected checkNearMiss() {
    if (this.nearMiss === "done" || !this.active) return;
    const player = this.global("player");
    const radius = (this.shape as unknown as { radius?: number }).radius;
    if (!player || typeof radius !== "number") return;

    const gap =
      player.shape.vector.distance(this.shape.vector) -
      player.shape.radius -
      radius;
    if (gap <= 0) {
      // Overlapped (e.g. dashed through it): no reward for that.
      this.nearMiss = "done";
    } else if (gap < NEAR_MISS_GAP) {
      this.nearMiss = "close";
    } else if (this.nearMiss === "close") {
      this.nearMiss = "done";
      player.rewardNearMiss(this.shape.vector);
    }
  }

  protected checkCollisions() {
    const player = this.global("player");
    const constraint = this.global("constraint");
    if (this.checkShieldCollisions()) {
      this.remove(player?.shield.color || "");
      this.sound.play("hitShield");
    } else if (this.checkConstraintCollision()) {
      this.sound.play("hitShield");
      this.remove(constraint?.wall.style.strokeStyle || "");
    } else if (this.checkCyclonCollisions()) {
      this.sound.play("hitShield");
      this.remove(player?.cyclone.style.fillStyle || "");
    } else if (!player?.invulnerable && this.checkPlayerCollision()) {
      this.sound.play("hit");
      player?.decreaseLife();
      this.remove(player?.style.fillStyle || "");
    }
  }

  protected abstract checkPlayerCollision(): boolean;
  protected abstract checkConstraintCollision(): boolean;
  protected abstract checkShieldCollisions(): boolean;
  protected abstract checkCyclonCollisions(): boolean;

  protected remove(...extraColors: string[]) {
    this.explode(this.shape.vector, ...extraColors);
    this.destroy();
  }
  public explode(vect: Vector, ...extraColors: string[]) {
    new Explosion(vect, [
      this.style.fillStyle || this.style.strokeStyle || "",
      ...extraColors,
    ]).store();
  }
}

export default Enemy;

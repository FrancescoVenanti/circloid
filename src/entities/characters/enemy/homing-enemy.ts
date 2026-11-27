import { IMovingEntity } from "@/src/core/moving-entity";
import Circle from "@/src/core/shape/circle";
import Vector from "@/src/core/vector";
import { DEGREE, ROUND } from "@/src/utils";
import CircleEnemy from "./circle-enemy";

interface IHomingEnemy extends Omit<IMovingEntity<Circle>, "shape" | "key"> {
  vect: Vector;
  radius: number;
}

const TURN_RATE = DEGREE * 1.6; // max steering per frame
const HOMING_FRAMES = 90; // steers for ~1.5s, then flies straight

// Small seeker that curves toward the player for a short while.
// Reuses the "ballenemy" style key so every theme colors it automatically.
class HomingEnemy extends CircleEnemy {
  private homingFrames = HOMING_FRAMES;

  constructor({ vect, radius, ...props }: IHomingEnemy) {
    super({ ...props, shape: new Circle({ vect, radius }), key: "ballenemy" });
  }

  public static spawn(speedMultiplier: number, vect: Vector, angle: number) {
    return new HomingEnemy({
      vect,
      angle,
      radius: 6,
      speed: 2.5 + speedMultiplier / 2,
    });
  }

  public update(): void {
    this.steer();
    super.update();
  }

  private steer() {
    if (this.homingFrames <= 0) return;
    this.homingFrames--;
    const player = this.global("player");
    if (!player) return;

    const target = this.shape.vector.angleFromVect(player.shape.vector);
    let diff = (target - this.angle) % ROUND;
    if (diff > Math.PI) diff -= ROUND;
    if (diff < -Math.PI) diff += ROUND;
    this.angle += Math.max(-TURN_RATE, Math.min(TURN_RATE, diff));
  }

  public override draw(): void {
    this.with(() => this.shape.draw(), this.style);
    // Outer ring so seekers are distinguishable from plain balls.
    this.with(() => this.arc(this.shape.vector, this.shape.radius + 5), {
      fill: false,
      lineWidth: 2,
      strokeStyle: this.style.fillStyle,
      globalAlpha: this.homingFrames > 0 ? 0.9 : 0.3,
    });
  }
}

export default HomingEnemy;

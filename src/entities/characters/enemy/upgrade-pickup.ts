import { IMovingEntity } from "@/src/core/moving-entity";
import Circle from "@/src/core/shape/circle";
import Vector from "@/src/core/vector";
import { getUpgrades } from "@/src/utils";
import FloatingText from "../../effects/floating-text";
import Upgrade from "../../upgrades/upgrades";
import CircleEnemy from "./circle-enemy";

interface IUpgradePickup extends Omit<IMovingEntity<Circle>, "shape" | "key"> {
  vect: Vector;
  upgrade: Upgrade<any>;
}

const RADIUS = 12;

/**
 * A friendly "enemy": it flies in like the others, but touching it grants a
 * free level of the upgrade whose color it carries.
 */
class UpgradePickup extends CircleEnemy {
  private upgrade: Upgrade<any>;
  private age = 0;

  constructor({ vect, upgrade, ...props }: IUpgradePickup) {
    super({
      ...props,
      shape: new Circle({ vect, radius: RADIUS }),
      key: "upgradePickup",
    });
    this.upgrade = upgrade;
  }

  /** Returns null when every upgrade is already maxed. */
  public static spawn(_speedMultiplier: number, vect: Vector, angle: number) {
    const available = getUpgrades().filter((u) => !u.isMaxLevel);
    if (available.length === 0) return null;
    const upgrade = available[Math.floor(Math.random() * available.length)];
    return new UpgradePickup({ vect, angle, speed: 2, upgrade });
  }

  public update(): void {
    this.age++;
    super.update();
  }

  // Only the player interacts with pickups: shields, cyclones and walls let
  // them through, and touching one (even mid-dash) collects it.
  protected override checkCollisions() {
    if (!this.checkPlayerCollision()) return;
    const player = this.global("player");
    if (!player) return;

    this.explode(this.shape.vector, this.upgrade.color);
    this.destroy();
    if (this.upgrade.grant()) {
      new FloatingText(`+${this.upgrade.title}`, this.shape.vector).store();
    } else {
      // Maxed out since it spawned: pay out credits instead.
      player.credits += 5;
      new FloatingText("+5", this.shape.vector).store();
    }
  }

  // No near-miss reward for dodging a pickup.
  protected override checkNearMiss() {}

  public override draw(): void {
    const color = this.upgrade.color;
    const pulse = 4 + Math.sin(this.age / 6) * 3;
    this.with(() => this.arc(this.shape.vector, RADIUS + pulse), {
      fill: false,
      lineWidth: 2,
      strokeStyle: color,
      globalAlpha: 0.6,
    });
    this.with(() => this.shape.draw(), { fill: true, fillStyle: color });
    // Hotkey number, matching the upgrade buttons at the bottom.
    this.with(
      () =>
        this.text(this.upgrade.hotkey, this.shape.vector.clone().addY(-7), {
          font: "bold 14px monospace",
          textAlign: "center",
        }),
      { fill: true, fillStyle: "white" }
    );
  }
}

export default UpgradePickup;

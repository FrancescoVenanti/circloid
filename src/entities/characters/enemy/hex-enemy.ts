import { IMovingEntity } from "@/src/core/moving-entity";
import Polygon from "@/src/core/shape/polygon";
import Vector from "@/src/core/vector";
import PolygonEnemy from "./polygon-enemy";

// Big, slow, rotating hexagon: hard to slip past, easy to see coming.
// Reuses the "squareEnemy" style key so every theme colors it automatically.
class HexEnemy extends PolygonEnemy {
  constructor(props: IMovingEntity<Polygon>) {
    super({ ...props, key: "squareEnemy" });
  }

  public static spawn(speedMultiplier: number, vect: Vector, angle: number) {
    return new HexEnemy({
      angle,
      speed: 1.2 + speedMultiplier / 10,
      shape: new Polygon({ angles: 6, radius: 34, vect }),
    });
  }

  public draw(): void {
    this.with(() => this.shape.draw(), this.style);
  }
}

export default HexEnemy;

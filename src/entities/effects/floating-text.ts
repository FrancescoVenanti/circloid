import SEntity from "../../core/entity/sentity";
import EmptyShape from "../../core/shape/empty";
import Vector from "../../core/vector";
import { currentStyle } from "../../utils";

const LIFETIME = 45; // frames

/** Short-lived label that drifts up and fades, e.g. "+2" on a near miss. */
class FloatingText extends SEntity<EmptyShape> {
  private frames = LIFETIME;
  private position: Vector;

  constructor(private label: string, vect: Vector) {
    super({ shape: EmptyShape.instance, key: "floatingText", zIndex: 20000 });
    this.position = vect.clone();
  }

  public update(): void {
    if (--this.frames <= 0) return this.destroy();
    this.position.addY(-1);
  }

  public draw(): void {
    const color = currentStyle().player?.credits?.fillStyle || "black";
    this.with(
      () =>
        this.text(this.label, this.position, {
          font: "bold 22px monospace",
          textAlign: "center",
        }),
      { fillStyle: color, fill: true, globalAlpha: this.frames / LIFETIME }
    );
  }
}

export default FloatingText;

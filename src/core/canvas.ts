"use client";
import DrawerMixin from "../mixins/drawer";
import GlobalMixin from "../mixins/global";
import { KeyboardMixin } from "../mixins/keyboard";
import { currentStyle } from "../utils";
import Entity from "./entity/entity";
import SEntity from "./entity/sentity";
import Rect from "./shape/rect";
import Vector from "./vector";

class Canvas extends DrawerMixin(KeyboardMixin(GlobalMixin(class {}))) {
  public onPlay?: () => void;
  public onPause?: () => void;
  public onToggle?: (v: boolean) => void;
  public static instance: Canvas = new Canvas();
  private sortedEntities: string[] = [];
  private entities: Map<string, SEntity<any>> = new Map();
  private canvas: HTMLCanvasElement | null = null;
  private shakeIntensity = 0;
  private flashAmount = 0;
  private flashColor = "255, 0, 0";

  public shape: Rect = Rect.zero;

  private constructor() {
    super();
  }

  public init() {
    this.canvas = document.createElement("canvas");
    document.getElementById("app")?.appendChild(this.canvas);
    this.drawer.init(this.canvas);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private resize() {
    // this.togglePause();
    this.canvas!.width = window.innerWidth;
    this.canvas!.height = window.innerHeight;
    this.shape.width = this.canvas!.width;
    this.shape.height = this.canvas!.height;

    const constraint = this.global("constraint");
    const player = this.global("player");
    if (!constraint || !player) return;
    constraint.shape.vector = this.shape.center;
    player.shape.vector = this.shape.center;

    if (
      window.innerWidth < constraint.shape.radius * 4 ||
      window.innerHeight < constraint.shape.radius * 4
    ) {
    }
  }

  public add(entity: Entity): void {
    this.entities.set(entity.key, entity as SEntity<any>);
    this.sortEntities(entity);
  }

  public destroy(entity: Entity): void {
    this.entities.delete(entity.key);
    const delIndex = this.sortedEntities.indexOf(entity.key);
    if (delIndex === -1) return;
    this.sortedEntities.splice(delIndex, 1);
  }

  public sortEntities(entity: Entity) {
    this.sortedEntities.push(entity.key);
    this.sortedEntities.sort((a, b) => {
      const zA = this.entities.get(a)?.zIndex || 0;
      const zB = this.entities.get(b)?.zIndex || 0;
      return zA - zB;
    });
  }

  public render(): void {
    this.fillRect(
      new Rect({
        vect: new Vector(0, 0),
        width: this.canvas?.width || 0,
        height: this.canvas?.height || 0,
      }),
      currentStyle().canvas.fillStyle
    );
    this.sortedEntities.forEach((e) => {
      const entity = this.entities.get(e);
      if (!entity) return;
      entity.update();
      entity.draw();
    });
    this.applyEffects();
  }

  /** Kick the screen; intensity is in pixels and decays each frame. */
  public shake(intensity: number) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  public stopShake() {
    this.shakeIntensity = 0;
    if (this.canvas) this.canvas.style.transform = "";
  }

  /** Brief full-screen tint, e.g. when the player gets hit. */
  public flash(rgb = "255, 0, 0", amount = 0.3) {
    this.flashColor = rgb;
    this.flashAmount = Math.max(this.flashAmount, amount);
  }

  private applyEffects() {
    if (!this.canvas) return;
    if (this.shakeIntensity > 0.5) {
      const dx = (Math.random() * 2 - 1) * this.shakeIntensity;
      const dy = (Math.random() * 2 - 1) * this.shakeIntensity;
      // CSS transform instead of ctx.translate: the drawer resets the
      // context transform after every draw call.
      this.canvas.style.transform = `translate(${dx}px, ${dy}px)`;
      this.shakeIntensity *= 0.85;
    } else if (this.shakeIntensity !== 0) {
      this.shakeIntensity = 0;
      this.canvas.style.transform = "";
    }

    if (this.flashAmount > 0.01) {
      this.fillRect(
        new Rect({
          vect: new Vector(0, 0),
          width: this.canvas.width,
          height: this.canvas.height,
        }),
        `rgba(${this.flashColor}, ${this.flashAmount})`
      );
      this.flashAmount *= 0.88;
    } else {
      this.flashAmount = 0;
    }
  }

  public reset() {
    this.entities.clear();
  }

  public get(key: string): Entity | undefined {
    return this.startsWith(key)[0];
  }

  public getByConstructor<T extends SEntity<any>>(base: Constructor<T>): T[] {
    return Array.from(this.entities.values()).filter(
      (e): e is T => e instanceof base
    );
  }

  public has(entity: Entity) {
    return this.entities.has(entity.key);
  }

  public startsWith(key: string) {
    const entities: Entity[] = [];
    this.entities.forEach((e) => {
      if (e.key.toLowerCase().startsWith(key.toLowerCase())) {
        entities.push(e);
      }
    });
    return entities;
  }

  public play(): void {
    this.global("running", true);
    if (!this.onPlay) return;
    this.onPlay();
  }

  public pause(): void {
    this.global("running", false);
    if (!this.onPause) return;
    this.onPause();
  }

  public togglePause(): void {
    this.global("running", (prev) => !prev);
    if (!this.onToggle) return;
    this.onToggle(this.global("running"));
  }

  public override onKeyDown(e: KeyboardEvent): void {
    // The game-over screen owns the keyboard until the next run starts.
    if (this.global("gameOver")) return;
    if (e.key == "Escape") {
      this.togglePause();
    }
  }
}

export default Canvas.instance;

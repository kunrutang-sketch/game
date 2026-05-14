declare namespace Phaser {
  const AUTO: number;

  class Game {
    constructor(config: Types.Core.GameConfig);
    scene: SceneManager;
    events: Events.EventEmitter;
  }

  interface SceneManager {
    getScene(key: string): Scene;
  }

  class Scene {
    constructor(config?: string | object);
    add: GameObjects.GameObjectFactory;
    anims: Animations.AnimationManager;
    cache: Cache.CacheManager;
    cameras: Cameras.Scene2D.CameraManager;
    events: Events.EventEmitter;
    game: Game;
    input: Input.InputPlugin;
    load: Loader.LoaderPlugin;
    make: GameObjects.GameObjectCreator;
    physics: Physics.Arcade.ArcadePhysics;
    registry: Data.DataManager;
    scale: Scale.ScaleManager;
    scene: Scenes.ScenePlugin;
    textures: Textures.TextureManager;
    time: Time.Clock;
    tweens: Tweens.TweenManager;
  }

  namespace Events {
    class EventEmitter {
      on<T extends (...args: never[]) => unknown>(event: string | symbol, fn: T, context?: unknown): this;
      once<T extends (...args: never[]) => unknown>(event: string | symbol, fn: T, context?: unknown): this;
      off<T extends (...args: never[]) => unknown>(event: string | symbol, fn?: T, context?: unknown): this;
      emit(event: string | symbol, ...args: unknown[]): boolean;
    }
  }

  namespace Scenes {
    namespace Events {
      const SHUTDOWN: string;
    }

    class ScenePlugin {
      start(key: string): void;
      launch(key: string): void;
      restart(): void;
      isActive(key?: string): boolean;
    }
  }

  namespace Scale {
    const RESIZE: number;
    const CENTER_BOTH: number;

    class ScaleManager {
      width: number;
      height: number;
      on(event: "resize", fn: () => void, context?: unknown): this;
      off(event: "resize", fn?: () => void, context?: unknown): this;
    }
  }

  namespace Types {
    namespace Core {
      interface GameConfig {
        type: number;
        parent: string;
        backgroundColor?: string;
        render?: {
          preserveDrawingBuffer?: boolean;
        };
        scale?: {
          mode?: number;
          autoCenter?: number;
          width?: number;
          height?: number;
        };
        physics?: {
          default?: string;
          arcade?: {
            debug?: boolean;
            gravity?: { x: number; y: number };
          };
        };
        scene?: Array<typeof Scene>;
      }
    }

    namespace GameObjects {
      namespace Text {
        interface TextStyle {
          fontFamily?: string;
          fontSize?: string;
          color?: string;
          align?: string;
          stroke?: string;
          strokeThickness?: number;
          backgroundColor?: string;
          padding?: { x?: number; y?: number };
          lineSpacing?: number;
          wordWrap?: { width?: number };
        }
      }
    }
  }

  namespace GameObjects {
    class GameObject {
      active: boolean;
      alpha: number;
      visible: boolean;
      x: number;
      y: number;
      scaleX: number;
      scaleY: number;
      alpha: number;
      setActive(value: boolean): this;
      setVisible(value: boolean): this;
      setDepth(value: number): this;
      setAlpha(value: number): this;
      setBlendMode(value: number): this;
      setScale(x: number, y?: number): this;
      setRotation(value: number): this;
      setPosition(x: number, y?: number): this;
      setX(value: number): this;
      setY(value: number): this;
      setScrollFactor(value: number): this;
      setTint(value: number): this;
      clearTint(): this;
      destroy(): void;
    }

    class Shape extends GameObject {
      setFillStyle(color: number, alpha?: number): this;
      setStrokeStyle(width: number, color: number, alpha?: number): this;
    }

    class Rectangle extends Shape {
      width: number;
      height: number;
      setOrigin(x: number, y?: number): this;
      setInteractive(config?: object): this;
      setSize(width: number, height: number): this;
      on(event: string, fn: (...args: unknown[]) => void): this;
    }

    class Ellipse extends Shape {
      setX(value: number): this;
      setY(value: number): this;
    }

    class Circle extends Shape {}

    class Arc extends Shape {}

    class Image extends GameObject {
      displayWidth: number;
      displayHeight: number;
      setDisplaySize(width: number, height: number): this;
      setInteractive(config?: object): this;
      setOrigin(x: number, y?: number): this;
      setTexture(key: string, frame?: string | number): this;
      on(event: string, fn: (...args: unknown[]) => void): this;
    }

    class Sprite extends GameObject {
      play(key: string, ignoreIfPlaying?: boolean): this;
      setFrame(frame: string | number): this;
      setOrigin(x: number, y?: number): this;
      setTexture(key: string, frame?: string | number): this;
      setTint(value: number): this;
      clearTint(): this;
      stop(): this;
    }

    class TileSprite extends GameObject {
      setTint(value: number): this;
    }

    class Text extends GameObject {
      setOrigin(x: number, y?: number): this;
      setText(value: string): this;
      setFontSize(size: string | number): this;
      setStyle(style: Types.GameObjects.Text.TextStyle): this;
      setWordWrapWidth(width: number): this;
      setInteractive(config?: object): this;
      on(event: string, fn: (...args: unknown[]) => void): this;
    }

    class Graphics extends GameObject {
      clear(): this;
      fillStyle(color: number, alpha?: number): this;
      fillRect(x: number, y: number, width: number, height: number): this;
      fillCircle(x: number, y: number, radius: number): this;
      lineStyle(width: number, color: number, alpha?: number): this;
      strokeRect(x: number, y: number, width: number, height: number): this;
      strokeCircle(x: number, y: number, radius: number): this;
      lineBetween(x1: number, y1: number, x2: number, y2: number): this;
    }

    class Container extends GameObject {
      body?: Physics.Arcade.Body;
      list: GameObject[];
      add(child: GameObject | GameObject[]): this;
      moveTo(child: GameObject, index: number): this;
      sendToBack(child: GameObject): this;
    }

    class GameObjectFactory {
      arc(
        x: number,
        y: number,
        radius: number,
        startAngle: number,
        endAngle: number,
        anticlockwise: boolean,
        fillColor?: number,
        fillAlpha?: number,
      ): Arc;
      circle(x: number, y: number, radius: number, fillColor?: number, fillAlpha?: number): Circle;
      container(x: number, y: number, children?: GameObject[]): Container;
      ellipse(x: number, y: number, width: number, height: number, fillColor?: number, fillAlpha?: number): Ellipse;
      graphics(): Graphics;
      image(x: number, y: number, texture: string): Image;
      rectangle(x: number, y: number, width: number, height: number, fillColor?: number, fillAlpha?: number): Rectangle;
      sprite(x: number, y: number, texture: string, frame?: string | number): Sprite;
      text(x: number, y: number, text: string, style?: Types.GameObjects.Text.TextStyle): Text;
      tileSprite(x: number, y: number, width: number, height: number, texture: string): TileSprite;
    }

    class GameObjectCreator {
      tilemap(config: Tilemaps.TilemapConfig): Tilemaps.Tilemap;
    }
  }

  namespace Animations {
    interface AnimationFrameConfig {
      key: string;
      frame?: string | number;
    }

    interface GenerateFrameNumbersConfig {
      start?: number;
      end?: number;
    }

    interface AnimationConfig {
      key: string;
      frames: AnimationFrameConfig[];
      frameRate?: number;
      repeat?: number;
    }

    class AnimationManager {
      create(config: AnimationConfig): unknown;
      exists(key: string): boolean;
      generateFrameNumbers(key: string, config?: GenerateFrameNumbersConfig): AnimationFrameConfig[];
    }
  }

  namespace Loader {
    interface SpriteSheetConfig {
      frameWidth: number;
      frameHeight: number;
    }

    class LoaderPlugin {
      image(key: string, url: string): this;
      json(key: string, url: string): this;
      once(event: "complete", fn: () => void): this;
      once(event: string, fn: (...args: unknown[]) => void): this;
      on(event: "progress", fn: (progress: number) => void): this;
      on(event: "loaderror", fn: (file: unknown) => void): this;
      on(event: string, fn: (...args: unknown[]) => void): this;
      off(event: "progress", fn?: (progress: number) => void): this;
      off(event: "loaderror", fn?: (file: unknown) => void): this;
      off(event: string, fn?: (...args: unknown[]) => void): this;
      spritesheet(key: string, url: string, config: SpriteSheetConfig): this;
      tilemapTiledJSON(key: string, url: string): this;
      start(): void;
    }
  }

  namespace Tilemaps {
    interface TilemapConfig {
      key: string;
    }

    interface ObjectLayer {
      objects: Array<{
        name?: string;
        type?: string;
        x?: number;
        y?: number;
        width?: number;
        height?: number;
      }>;
    }

    class Tileset {}

    class Tilemap {
      widthInPixels: number;
      heightInPixels: number;
      tileWidth: number;
      tileHeight: number;
      addTilesetImage(
        tilesetName: string,
        key?: string,
        tileWidth?: number,
        tileHeight?: number,
        tileMargin?: number,
        tileSpacing?: number,
        gid?: number,
      ): Tileset | null;
      createLayer(layerName: string, tilesets: Tileset | Tileset[], x?: number, y?: number): TilemapLayer | null;
      getObjectLayer(layerName: string): ObjectLayer | null;
    }

    class Tile {
      collides: boolean;
    }

    class TilemapLayer extends GameObjects.GameObject {
      getTileAtWorldXY(x: number, y: number): Tile | null;
      setCollisionByProperty(properties: Record<string, unknown>): this;
    }
  }

  namespace Cache {
    class CacheManager {
      json: {
        get(key: string): unknown;
      };
    }
  }

  namespace Physics {
    namespace Arcade {
      type ColliderTarget = GameObjects.GameObject | Group | Tilemaps.TilemapLayer;

      class Body {
        velocity: { x: number; y: number };
        setCircle(radius: number, offsetX?: number, offsetY?: number): this;
        setCollideWorldBounds(value: boolean): this;
        setVelocity(x: number, y: number): this;
      }

      class Group {
        add(child: GameObjects.GameObject): this;
        remove(child: GameObjects.GameObject): this;
        clear(removeFromScene?: boolean, destroyChild?: boolean): this;
      }

      class Factory {
        collider(object1: ColliderTarget, object2: ColliderTarget): void;
        existing(object: GameObjects.GameObject): void;
        group(): Group;
      }

      class World {
        setBounds(x: number, y: number, width: number, height: number): void;
      }

      class ArcadePhysics {
        add: Factory;
        world: World;
      }
    }
  }

  namespace Cameras {
    namespace Scene2D {
      class Camera {
        width: number;
        height: number;
        scrollX: number;
        scrollY: number;
        worldView: { x: number; y: number; width: number; height: number };
        flash(duration: number, red?: number, green?: number, blue?: number, force?: boolean): void;
        fadeOut(duration: number, red?: number, green?: number, blue?: number): void;
        getWorldPoint(x: number, y: number): { x: number; y: number };
        setBackgroundColor(color?: string): void;
        setBounds(x: number, y: number, width: number, height: number): void;
        setPostPipeline?(pipeline: string): void;
        setZoom(value: number): void;
        shake(duration: number, intensity: number): void;
        startFollow(target: GameObjects.GameObject, roundPixels?: boolean, lerpX?: number, lerpY?: number): void;
      }

      class CameraManager {
        main: Camera;
      }
    }
  }

  namespace Input {
    interface Pointer {
      x: number;
      y: number;
      leftButtonDown(): boolean;
      rightButtonDown(): boolean;
    }

    class InputPlugin {
      activePointer: Pointer;
      gamepad?: Gamepad.GamepadPlugin;
      keyboard?: Keyboard.KeyboardPlugin;
      mouse?: {
        disableContextMenu(): void;
      };
      once(event: string, fn: (...args: unknown[]) => void): this;
    }

    namespace Keyboard {
      class Key {
        isDown: boolean;
        getDuration(): number;
      }

      class KeyboardPlugin {
        addKeys(keys: Record<string, number>): Record<string, Key>;
      }

      const KeyCodes: Record<string, number> & {
        W: number;
        A: number;
        S: number;
        D: number;
        SPACE: number;
        SHIFT: number;
        Q: number;
        R: number;
        E: number;
        ONE: number;
        TWO: number;
        THREE: number;
        FOUR: number;
        FIVE: number;
        SIX: number;
        F1: number;
        F2: number;
        F3: number;
        F4: number;
        F5: number;
        F6: number;
      };

      function JustDown(key: Key): boolean;
    }

    namespace Gamepad {
      class Button {
        pressed: boolean;
      }

      interface Stick {
        x: number;
        y: number;
      }

      class Gamepad {
        A?: Button;
        B?: Button;
        X?: Button;
        Y?: Button;
        leftStick?: Stick;
        rightStick?: Stick;
      }

      class GamepadPlugin {
        total: number;
        getPad(index: number): Gamepad | null;
        on(event: "connected", fn: (pad: Gamepad) => void): this;
        on(event: "disconnected", fn: () => void): this;
        off(event: "connected", fn?: (pad: Gamepad) => void): this;
        off(event: "disconnected", fn?: () => void): this;
      }
    }
  }

  namespace Time {
    class TimerEvent {
      timeScale: number;
      remove(dispatchCallback?: boolean): void;
    }

    class Clock {
      now: number;
      timeScale: number;
      delayedCall(delay: number, callback: () => void): TimerEvent;
    }
  }

  namespace Tweens {
    interface TweenConfig {
      targets: unknown;
      alpha?: number;
      scale?: number;
      scaleX?: number;
      scaleY?: number;
      radius?: number;
      x?: number;
      y?: number;
      yoyo?: boolean;
      duration?: number;
      delay?: number;
      hold?: number;
      repeat?: number;
      angle?: number;
      onComplete?: () => void;
    }

    class TweenManager {
      add(config: TweenConfig): unknown;
    }
  }

  namespace Textures {
    class CanvasTexture {
      getContext(): CanvasRenderingContext2D;
      refresh(): void;
    }

    class TextureManager {
      createCanvas(key: string, width: number, height: number): CanvasTexture | null;
      exists(key: string): boolean;
    }
  }

  namespace Data {
    class DataManager {
      get(key: string): unknown;
      set(key: string, value: unknown): void;
    }
  }

  namespace Geom {
    class Rectangle {
      constructor(x: number, y: number, width: number, height: number);
      x: number;
      y: number;
      width: number;
      height: number;
      left: number;
      right: number;
      top: number;
      bottom: number;
    }
  }

  namespace Math {
    function Between(min: number, max: number): number;
    function Clamp(value: number, min: number, max: number): number;
    function DegToRad(degrees: number): number;
    function FloatBetween(min: number, max: number): number;

    class Vector2 {
      constructor(x?: number, y?: number);
      x: number;
      y: number;
      clone(): Vector2;
      lengthSq(): number;
      normalize(): Vector2;
    }

    namespace Angle {
      function Between(x1: number, y1: number, x2: number, y2: number): number;
      function Wrap(angle: number): number;
    }

    namespace Distance {
      function Between(x1: number, y1: number, x2: number, y2: number): number;
    }
  }

  namespace BlendModes {
    const ADD: number;
    const MULTIPLY: number;
    const NORMAL: number;
  }

  namespace Display {
    namespace Color {
      function HexStringToColor(color: string): { color: number };
    }
  }

  namespace Utils {
    namespace Array {
      function GetRandom<T>(items: readonly T[]): T;
    }
  }
}

declare module "phaser" {
  export default Phaser;
}

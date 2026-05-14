/**
 * 通用对象池 — 复用 GameObject 避免 GC 卡顿
 *
 * 用法:
 *   const pool = new GameObjectPool(scene, () => scene.add.image(0, 0, "ink-dot"), 20);
 *   const obj = pool.acquire(x, y);   // 取出并定位
 *   pool.release(obj);                 // 归还（通常在 tween onComplete 中调用）
 */

type PoolableGameObject = Phaser.GameObjects.GameObject & {
  setVisible(visible: boolean): Phaser.GameObjects.GameObject;
  setPosition(x: number, y: number): Phaser.GameObjects.GameObject;
  setAlpha(alpha: number): Phaser.GameObjects.GameObject;
  setScale(scale: number): Phaser.GameObjects.GameObject;
  setRotation(rotation: number): Phaser.GameObjects.GameObject;
};

export class GameObjectPool<T extends PoolableGameObject> {
  private readonly _pool: T[] = [];
  private readonly _active: Set<T> = new Set();

  constructor(
    private scene: Phaser.Scene,
    private factory: () => T,
    initialSize: number = 0,
  ) {
    for (let i = 0; i < initialSize; i++) {
      const obj = this.factory();
      obj.setActive(false).setVisible(false);
      this._pool.push(obj);
    }
  }

  /** 从池中取出一个对象，若池空则新建 */
  acquire(x?: number, y?: number): T {
    let obj: T;
    if (this._pool.length > 0) {
      obj = this._pool.pop()!;
    } else {
      obj = this.factory();
    }
    obj.setActive(true).setVisible(true);
    if (x !== undefined) obj.setPosition(x, y ?? 0);
    this._active.add(obj);
    return obj;
  }

  /** 归还对象到池中 */
  release(obj: T): void {
    if (!this._active.has(obj)) return;
    this._active.delete(obj);
    obj.setActive(false).setVisible(false);
    obj.setAlpha(1);
    obj.setScale(1);
    obj.setRotation(0);
    this._pool.push(obj);
  }

  /** 当前活跃对象数 */
  get activeCount(): number {
    return this._active.size;
  }

  /** 池中空闲对象数 */
  get idleCount(): number {
    return this._pool.length;
  }

  /** 销毁池中所有对象 */
  destroy(): void {
    for (const obj of this._pool) obj.destroy();
    for (const obj of this._active) obj.destroy();
    this._pool.length = 0;
    this._active.clear();
  }
}

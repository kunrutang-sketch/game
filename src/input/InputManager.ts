/**
 * 输入管理器 — 统一管理键盘、手柄输入，支持键位自定义
 */
import Phaser from "phaser";

/** 输入动作枚举 */
export type InputAction =
  | "moveUp"
  | "moveDown"
  | "moveLeft"
  | "moveRight"
  | "lightAttack"
  | "heavyAttack"
  | "dash"
  | "guard"
  | "qiBurst"
  | "ultimate"
  | "skill1"
  | "skill2"
  | "skill3"
  | "skill4"
  | "skill5"
  | "skill6"
  | "item1"
  | "item2"
  | "item3"
  | "item4"
  | "item5"
  | "item6";

export interface InputBindingStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type InputBindingRow = {
  action: InputAction;
  label: string;
  keyCode: number;
  keyLabel: string;
  alternateKeyLabels: string[];
  editable: boolean;
};

/** 默认键位映射 */
export const DefaultKeyBindings: Readonly<Record<InputAction, number>> = {
  moveUp: Phaser.Input.Keyboard.KeyCodes.W,
  moveDown: Phaser.Input.Keyboard.KeyCodes.S,
  moveLeft: Phaser.Input.Keyboard.KeyCodes.A,
  moveRight: Phaser.Input.Keyboard.KeyCodes.D,
  lightAttack: -1, // 鼠标左键
  heavyAttack: Phaser.Input.Keyboard.KeyCodes.F,
  dash: Phaser.Input.Keyboard.KeyCodes.SPACE,
  guard: Phaser.Input.Keyboard.KeyCodes.SHIFT,
  qiBurst: Phaser.Input.Keyboard.KeyCodes.Q,
  ultimate: Phaser.Input.Keyboard.KeyCodes.R,
  // 技能快捷键 1-6
  skill1: Phaser.Input.Keyboard.KeyCodes.ONE,
  skill2: Phaser.Input.Keyboard.KeyCodes.TWO,
  skill3: Phaser.Input.Keyboard.KeyCodes.THREE,
  skill4: Phaser.Input.Keyboard.KeyCodes.FOUR,
  skill5: Phaser.Input.Keyboard.KeyCodes.FIVE,
  skill6: Phaser.Input.Keyboard.KeyCodes.SIX,
  // 物品栏改为鼠标点击使用，键盘入口保留为空。
  item1: 0,
  item2: 0,
  item3: 0,
  item4: 0,
  item5: 0,
  item6: 0,
};

const DefaultAlternateKeyBindings: Partial<Record<InputAction, number[]>> = {
  moveUp: [Phaser.Input.Keyboard.KeyCodes.UP],
  moveDown: [Phaser.Input.Keyboard.KeyCodes.DOWN],
  moveLeft: [Phaser.Input.Keyboard.KeyCodes.LEFT],
  moveRight: [Phaser.Input.Keyboard.KeyCodes.RIGHT],
};

const DisabledKeyboardActions = new Set<InputAction>(["item1", "item2", "item3", "item4", "item5", "item6"]);

export const InputBindingStorageKey = "ink-wuxia-keybindings";

const InputActionLabels: Record<InputAction, string> = {
  moveUp: "上行",
  moveDown: "下行",
  moveLeft: "左行",
  moveRight: "右行",
  lightAttack: "轻击",
  heavyAttack: "重击",
  dash: "闪避",
  guard: "格挡",
  qiBurst: "内力技",
  ultimate: "绝学",
  skill1: "技能一",
  skill2: "技能二",
  skill3: "技能三",
  skill4: "技能四",
  skill5: "技能五",
  skill6: "技能六",
  item1: "物品一",
  item2: "物品二",
  item3: "物品三",
  item4: "物品四",
  item5: "物品五",
  item6: "物品六",
};

const KeyCodeLabels = new Map<number, string>([
  [Phaser.Input.Keyboard.KeyCodes.SPACE, "Space"],
  [Phaser.Input.Keyboard.KeyCodes.SHIFT, "Shift"],
  [Phaser.Input.Keyboard.KeyCodes.UP, "↑"],
  [Phaser.Input.Keyboard.KeyCodes.DOWN, "↓"],
  [Phaser.Input.Keyboard.KeyCodes.LEFT, "←"],
  [Phaser.Input.Keyboard.KeyCodes.RIGHT, "→"],
  [Phaser.Input.Keyboard.KeyCodes.ESC, "Esc"],
  [Phaser.Input.Keyboard.KeyCodes.TAB, "Tab"],
  [Phaser.Input.Keyboard.KeyCodes.ENTER, "Enter"],
  [Phaser.Input.Keyboard.KeyCodes.BACKSPACE, "Backspace"],
]);

export const PlayerFacingKeybindingActions: readonly InputAction[] = [
  "moveUp",
  "moveDown",
  "moveLeft",
  "moveRight",
  "lightAttack",
  "heavyAttack",
  "dash",
  "guard",
  "qiBurst",
  "ultimate",
  "skill1",
  "skill2",
  "skill3",
];

export function getDefaultInputHintLines(): string[] {
  return [
    "移动：WASD / 方向键",
    "攻击：左键轻击，F 重击",
    "身法：Space 闪避，Shift 格挡",
    "技能：1-6 预览并释放，R 绝学",
    "手柄：左摇杆移动，A 攻击，X 闪避，Y 格挡",
  ];
}

export function getGamepadHintLines(connectedCount = 0): string[] {
  const status = connectedCount > 0 ? `已检测到 ${connectedCount} 个手柄` : "未检测到手柄，插入后会自动接入";
  return [
    `状态：${status}`,
    "左摇杆移动，右摇杆瞄准方向",
    "A 轻击，B 重击，X 闪避，Y 格挡",
    "LB/RB 释放内力技，R 键绝学暂以键盘入口保留",
  ];
}

export function getInputActionLabel(action: InputAction): string {
  return InputActionLabels[action];
}

export function getInputKeyLabel(keyCode: number): string {
  if (keyCode === -1) return "鼠标左键";
  if (keyCode === -2) return "鼠标右键";
  if (keyCode <= 0) return "未绑定";
  const mapped = KeyCodeLabels.get(keyCode);
  if (mapped) return mapped;
  if (keyCode >= 48 && keyCode <= 57) return String.fromCharCode(keyCode);
  if (keyCode >= 65 && keyCode <= 90) return String.fromCharCode(keyCode);
  if (keyCode >= 96 && keyCode <= 105) return `Num ${keyCode - 96}`;
  if (keyCode >= 112 && keyCode <= 123) return `F${keyCode - 111}`;
  return `Key ${keyCode}`;
}

export function getInputBindingRows(
  actions: readonly InputAction[] = PlayerFacingKeybindingActions,
  storage = getInputBindingStorage(),
): InputBindingRow[] {
  const bindings = getStoredInputBindings(storage);
  return actions.map((action) => ({
    action,
    label: getInputActionLabel(action),
    keyCode: bindings[action],
    keyLabel: getInputKeyLabel(bindings[action]),
    alternateKeyLabels: (DefaultAlternateKeyBindings[action] ?? []).map(getInputKeyLabel),
    editable: !DisabledKeyboardActions.has(action) && action !== "lightAttack",
  }));
}

export function getStoredInputBindings(storage = getInputBindingStorage()): Record<InputAction, number> {
  try {
    const saved = storage?.getItem(InputBindingStorageKey);
    if (saved) return normalizeInputBindings(JSON.parse(saved));
  } catch {
    /* ignore */
  }
  return { ...DefaultKeyBindings };
}

export function setStoredInputBinding(
  action: InputAction,
  keyCode: number,
  storage = getInputBindingStorage(),
): Record<InputAction, number> {
  const current = getStoredInputBindings(storage);
  if (!isValidInputBindingForAction(action, keyCode)) return current;
  const next = normalizeInputBindings({ ...current, [action]: keyCode });
  saveInputBindings(next, storage);
  return next;
}

export function resetStoredInputBindings(storage = getInputBindingStorage()): Record<InputAction, number> {
  try {
    storage?.removeItem?.(InputBindingStorageKey);
  } catch {
    /* ignore */
  }
  return { ...DefaultKeyBindings };
}

export function normalizeInputBindings(value: unknown): Record<InputAction, number> {
  const bindings = { ...DefaultKeyBindings };
  if (!value || typeof value !== "object" || Array.isArray(value)) return bindings;

  const saved = value as Partial<Record<InputAction, unknown>>;
  for (const action of Object.keys(DefaultKeyBindings) as InputAction[]) {
    const keyCode = saved[action];
    if (isValidInputBindingForAction(action, keyCode)) {
      bindings[action] = keyCode;
    }
  }
  return bindings;
}

export function isValidInputBindingForAction(action: InputAction, value: unknown): value is number {
  return isValidInputKeyCode(value) && !(action === "heavyAttack" && value < 0);
}

function saveInputBindings(bindings: Record<InputAction, number>, storage = getInputBindingStorage()) {
  try {
    storage?.setItem(InputBindingStorageKey, JSON.stringify(normalizeInputBindings(bindings)));
  } catch {
    /* ignore */
  }
}

function isValidInputKeyCode(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= -2 && value <= 255;
}

function getInputBindingStorage(): InputBindingStorage | null {
  return typeof localStorage === "undefined" ? null : localStorage;
}

export class InputManager {
  private scene: Phaser.Scene;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private keyBindings: Record<InputAction, number>;
  private gamepad: Phaser.Input.Gamepad.Gamepad | null = null;
  private gamepadDashWasPressed = false;
  private readonly handleGamepadConnected = (pad: Phaser.Input.Gamepad.Gamepad) => {
    this.gamepad = pad;
    this.gamepadDashWasPressed = false;
  };
  private readonly handleGamepadDisconnected = () => {
    this.gamepad = null;
    this.gamepadDashWasPressed = false;
  };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.keyBindings = getStoredInputBindings();

    // 注册键盘
    this.registerKeyboardKeys();

    // 监听手柄连接
    if (scene.input.gamepad) {
      scene.input.gamepad.on("connected", this.handleGamepadConnected);
      scene.input.gamepad.on("disconnected", this.handleGamepadDisconnected);
      // 检查已连接的手柄
      if (scene.input.gamepad.total > 0) {
        this.gamepad = scene.input.gamepad.getPad(0) as Phaser.Input.Gamepad.Gamepad;
      }
    }
  }

  /** 获取移动轴向量（键盘 + 手柄） */
  getMoveAxis(): { x: number; y: number } {
    let x = 0,
      y = 0;

    // 键盘
    if (this.isDown("moveRight")) x += 1;
    if (this.isDown("moveLeft")) x -= 1;
    if (this.isDown("moveDown")) y += 1;
    if (this.isDown("moveUp")) y -= 1;

    // 手柄左摇杆
    if (this.gamepad) {
      const leftStick = this.gamepad.leftStick;
      if (leftStick) {
        x += leftStick.x;
        y += leftStick.y;
      }
    }

    // 归一化
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  /** 获取朝向角度（手柄右摇杆，或 null 表示使用鼠标） */
  getAimAngle(): number | null {
    if (this.gamepad) {
      const rightStick = this.gamepad.rightStick;
      if (rightStick && Math.hypot(rightStick.x, rightStick.y) > 0.3) {
        return Math.atan2(rightStick.y, rightStick.x);
      }
    }
    return null;
  }

  /** 判断动作是否按住 */
  isDown(action: InputAction): boolean {
    return this.getActionCodes(action).some((code) => this.keys[`k${code}`]?.isDown ?? false);
  }

  /** 判断动作是否刚按下 */
  justDown(action: InputAction): boolean {
    return this.getActionCodes(action).some((code) => {
      const key = this.keys[`k${code}`];
      return key ? Phaser.Input.Keyboard.JustDown(key) : false;
    });
  }

  /** 获取按键按住时长 */
  getDuration(action: InputAction): number {
    return Math.max(...this.getActionCodes(action).map((code) => this.keys[`k${code}`]?.getDuration() ?? 0), 0);
  }

  /** 鼠标左键是否按下 */
  isLightAttack(): boolean {
    if (this.gamepad) {
      if (this.gamepad.A) return true;
    }
    return this.scene.input.activePointer.leftButtonDown();
  }

  /** Heavy attack input. Right mouse is intentionally ignored in browser play. */
  isHeavyAttack(): boolean {
    if (this.isDown("heavyAttack")) return true;
    if (this.gamepad) {
      if (this.gamepad.B) return true;
    }
    return false;
  }

  /** 手柄 X 按钮 = 闪避 */
  isGamepadDash(): boolean {
    if (!this.gamepad) {
      this.gamepadDashWasPressed = false;
      return false;
    }
    const pressed = this.gamepad.X;
    const justPressed = pressed && !this.gamepadDashWasPressed;
    this.gamepadDashWasPressed = pressed;
    return justPressed;
  }

  /** 手柄 Y 按钮 = 格挡 */
  isGamepadGuard(): boolean {
    if (!this.gamepad) return false;
    return this.gamepad.Y;
  }

  /** 手柄 LB/RB = 内力技 */
  isGamepadQi(): boolean {
    if (!this.gamepad) return false;
    return this.gamepad.L1 > 0 || this.gamepad.R1 > 0;
  }

  /** 自定义键位 */
  setBinding(action: InputAction, keyCode: number) {
    if (!isValidInputBindingForAction(action, keyCode)) return;
    this.keyBindings = setStoredInputBinding(action, keyCode);
    this.registerKeyboardKeys();
  }

  /** 获取当前键位配置 */
  getBindings(): Record<InputAction, number> {
    return { ...this.keyBindings };
  }

  private registerKeyboardKeys() {
    if (!this.scene.input.keyboard) return;
    const alternateCodes = Object.values(DefaultAlternateKeyBindings).flatMap((codes) => codes ?? []);
    const uniqueCodes = new Set([...Object.values(this.keyBindings), ...alternateCodes].filter((c) => c > 0));
    const keyMap: Record<string, number> = {};
    for (const code of uniqueCodes) {
      keyMap[`k${code}`] = code;
    }
    this.keys = this.scene.input.keyboard.addKeys(keyMap) as Record<string, Phaser.Input.Keyboard.Key>;
  }

  private getActionCodes(action: InputAction): number[] {
    if (DisabledKeyboardActions.has(action)) return [];
    return [this.keyBindings[action], ...(DefaultAlternateKeyBindings[action] ?? [])].filter((code) => code > 0);
  }

  destroy() {
    if (this.scene.input.gamepad) {
      this.scene.input.gamepad.off("connected", this.handleGamepadConnected);
      this.scene.input.gamepad.off("disconnected", this.handleGamepadDisconnected);
    }
  }
}

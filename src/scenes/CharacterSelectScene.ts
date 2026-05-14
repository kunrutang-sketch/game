import Phaser from "phaser";
import {
  PlayerArtVariants,
  PlayerFrameSize,
  getExplicitPlayerArtVariantId,
  getSelectedPlayerArtVariantId,
  getStoredPlayerArtVariantId,
  setStoredPlayerArtVariantId,
  type PlayerArtVariantId,
} from "../assets/PlayerArt";
import { audio } from "../audio/AudioManager";
import { EncounterNodes } from "../game/EncounterConfig";
import { computeAsyncSocialStats, loadRunHistory, type LocalRunRecord } from "../game/AsyncSocial";
import { getCharacterIdentity, getCharacterSelectionSummary } from "../game/CharacterIdentity";
import {
  createDailyChallengeHudState,
  getTodaysDailyChallenge,
  loadDailyChallengeStatus,
} from "../game/DailyChallenge";
import { hideDocumentLoadingOverlay, showDocumentLoadingOverlay } from "../game/DocumentLoadingOverlay";
import { isExplicitDebugMode } from "../game/RuntimeFlags";
import {
  getGamepadHintLines,
  getInputActionLabel,
  getInputBindingRows,
  resetStoredInputBindings,
  setStoredInputBinding,
  type InputAction,
} from "../input/InputManager";
import {
  RelicConfigs,
  RelicStorageKey,
  RelicUnlockOrder,
  getRelicSlotCount,
  parseRelicSave,
} from "../progression/Relics";
import { SectBuildStorageKey } from "../progression/SectBuilds";

const TitleText = "\u9009\u62e9\u89d2\u8272";
const SubtitleText = "\u6c5f\u6e56\u8def\u8fdc\uff0c\u5148\u5b9a\u8eab\u5f71";
const StartText = "\u5f00\u59cb\u95ef\u8361";
const SelectedText = "\u5df2\u9009";
const CharacterTraitText = "\u4eba\u7269\u7279\u8d28";
const RandomManualText = "\u968f\u673a\u79d8\u7c4d\u504f\u5411";
const GameTitleText = "墨影江湖";
const GameSubtitleText = "一夜远征，择路、成型、追猎夜主";
const ContinueText = "继续远征";
const NewRunText = "新开远征";
const DailyChallengeText = "今日挑战";
const SettingsText = "设置";
const ProgressText = "进度";
const BackText = "返回";

type ShellView = "main" | "character" | "settings" | "progress";

type ShellButtonId =
  | "continue"
  | "newRun"
  | "dailyChallenge"
  | "settings"
  | "progress"
  | "back"
  | "sfxDown"
  | "sfxUp"
  | "musicDown"
  | "musicUp"
  | "screenScaleDown"
  | "screenScaleUp"
  | "fullscreen"
  | "rebindDash"
  | "rebindHeavyAttack"
  | "rebindGuard"
  | "resetKeybinds";

type ShellButton = {
  id: ShellButtonId;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
};

interface CharacterBuildPreview {
  tags: readonly string[];
  focus: string;
  randomFocus: string;
}

const ShellScreenScaleStorageKey = "ink-wuxia-screen-scale-v1";
const ShellScreenScaleSteps = [0.9, 1, 1.1, 1.2] as const;
const RebindButtonActions: Partial<Record<ShellButtonId, InputAction>> = {
  rebindDash: "dash",
  rebindHeavyAttack: "heavyAttack",
  rebindGuard: "guard",
};
const SettingsKeybindingActions: readonly InputAction[] = [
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

const CharacterBuildPreviews: Record<PlayerArtVariantId, CharacterBuildPreview> = {
  default: {
    tags: ["\u5747\u8861", "\u7206\u53d1", "\u6e05\u573a"],
    focus:
      "\u653b\u5b88\u5747\u8861\uff0c\u968f\u673a\u79d8\u7c4d\u66f4\u5bb9\u6613\u8d70\u6e05\u573a\u548c\u7206\u53d1\u8def\u7ebf",
    randomFocus: "\u653b\u51fb\u3001\u5947\u672f\u3001\u9632\u5fa1",
  },
  female: {
    tags: ["\u8eab\u6cd5", "\u8fde\u51fb", "\u7206\u53d1"],
    focus:
      "\u8eab\u6cd5\u7075\u52a8\uff0c\u66f4\u5bb9\u6613\u56f4\u7ed5\u62c9\u626f\u3001\u8fde\u51fb\u548c\u7206\u53d1\u7a97\u53e3\u6210\u578b",
    randomFocus: "\u8eab\u6cd5\u3001\u653b\u51fb\u3001\u5438\u8840",
  },
  monk: {
    tags: ["\u63a7\u5236", "\u9632\u5fa1", "\u7834\u52bf"],
    focus:
      "\u66f4\u5bb9\u6613\u5f62\u6210\u63a7\u5236\u3001\u9632\u5fa1\u3001\u7834\u52bf\u8def\u7ebf\uff0c\u9002\u5408\u9876\u538b\u6253\u7cbe\u82f1",
    randomFocus: "\u63a7\u5236\u3001\u9632\u5fa1\u3001\u8fd1\u8eab\u6e05\u573a",
  },
  nun: {
    tags: ["\u7eed\u822a", "\u5c01\u8109", "\u5b88\u52bf"],
    focus:
      "\u66f4\u5bb9\u6613\u62ff\u5230\u7eed\u822a\u3001\u9632\u5fa1\u548c\u63a7\u573a\u79d8\u7c4d\uff0c\u957f\u6218\u5bb9\u9519\u66f4\u9ad8",
    randomFocus: "\u7eed\u822a\u3001\u9632\u5fa1\u3001\u63a7\u5236",
  },
  tangmen: {
    tags: ["\u8fdc\u7a0b", "\u63a7\u5236", "\u673a\u52a8"],
    focus:
      "\u66f4\u5bb9\u6613\u5237\u51fa\u8fdc\u7a0b\u3001\u63a7\u5236\u3001\u673a\u52a8\u79d8\u7c4d\uff0c\u9002\u5408\u98ce\u7b5d\u548c\u5e03\u63a7",
    randomFocus: "\u8fdc\u7a0b\u3001\u63a7\u5236\u3001\u8eab\u6cd5",
  },
  wudu: {
    tags: ["\u5f02\u5e38", "\u7eed\u822a", "\u5f15\u7206"],
    focus:
      "\u66f4\u5bb9\u6613\u5f62\u6210\u5f02\u5e38\u3001\u5438\u8840\u3001\u63a7\u5236\u8def\u7ebf\uff0c\u9760\u6301\u7eed\u538b\u529b\u6eda\u8d77\u6765",
    randomFocus: "\u5947\u672f\u3001\u5438\u8840\u3001\u63a7\u5236",
  },
};

export class CharacterSelectScene extends Phaser.Scene {
  private selectedId: PlayerArtVariantId = getSelectedPlayerArtVariantId();
  private nodes: Phaser.GameObjects.GameObject[] = [];
  private shellView: ShellView = "main";
  private shellButtons: ShellButton[] = [];
  private pendingKeybindAction: InputAction | null = null;
  private screenScale = readShellScreenScale();
  private readonly handleWindowKeyDown = (event: KeyboardEvent) => this.capturePendingKeybind(event);
  private readonly handleFullscreenChange = () => {
    if (this.shellView === "settings") this.renderShell();
  };

  constructor() {
    super("CharacterSelectScene");
  }

  preload() {
    for (const variant of PlayerArtVariants) {
      this.load.spritesheet(getPreviewTextureKey(variant.id), variant.previewUrl, {
        frameWidth: PlayerFrameSize,
        frameHeight: PlayerFrameSize,
      });
    }
  }

  create() {
    const explicitVariantId = getExplicitPlayerArtVariantId();
    if (explicitVariantId) {
      this.selectedId = explicitVariantId;
      this.scene.start("BootScene");
      return;
    }

    hideDocumentLoadingOverlay();
    this.selectedId = getSelectedPlayerArtVariantId();
    this.shellView = "main";
    this.applyScreenScale();
    window.addEventListener("keydown", this.handleWindowKeyDown, { capture: true });
    document.addEventListener("fullscreenchange", this.handleFullscreenChange);
    this.createPreviewAnimations();
    this.scale.on("resize", this.renderShell, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.renderShell();
  }

  private shutdown() {
    window.removeEventListener("keydown", this.handleWindowKeyDown, { capture: true });
    document.removeEventListener("fullscreenchange", this.handleFullscreenChange);
    this.scale.off("resize", this.renderShell, this);
    this.clearNodes();
  }

  private createPreviewAnimations() {
    for (const variant of PlayerArtVariants) {
      const animationKey = getPreviewAnimationKey(variant.id);
      if (this.anims.exists(animationKey)) continue;
      this.anims.create({
        key: animationKey,
        frames: this.anims.generateFrameNumbers(getPreviewTextureKey(variant.id), { start: 0, end: 7 }),
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  private renderShell() {
    if (this.shellView === "character") {
      this.renderSelection();
      return;
    }
    if (this.shellView === "settings") {
      this.renderSettings();
      return;
    }
    if (this.shellView === "progress") {
      this.renderProgress();
      return;
    }
    this.renderMainMenu();
  }

  private renderMainMenu() {
    this.clearNodes();
    this.shellButtons = [];

    const width = this.scale.width;
    const height = this.scale.height;
    const compact = height < 680 || width < 720;
    const storedId = getStoredPlayerArtVariantId();
    const selectedVariant = PlayerArtVariants.find((variant) => variant.id === (storedId ?? this.selectedId));
    const menuX = Math.max(46, width * (compact ? 0.12 : 0.1));
    const titleY = compact ? 54 : Math.max(74, height * 0.14);
    const buttonWidth = compact ? Math.min(260, width - 92) : 286;
    const buttonHeight = compact ? 42 : 48;
    const buttonGap = compact ? 10 : 14;
    const firstButtonY = titleY + (compact ? 118 : 150);
    const dailyChallenge = getTodaysDailyChallenge();
    const dailyStatus = loadDailyChallengeStatus(dailyChallenge);

    this.drawBackground(width, height);
    this.drawMainMenuBackdrop(width, height);
    this.addNode(
      this.add
        .text(menuX, titleY, GameTitleText, {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: compact ? "40px" : "58px",
          color: "#211d18",
          align: "left",
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(menuX + 3, titleY + (compact ? 38 : 54), GameSubtitleText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compact ? "14px" : "17px",
          color: "#5a4e40",
          align: "left",
        })
        .setOrigin(0, 0.5),
    );

    const continueDetail = storedId && selectedVariant ? `${selectedVariant.label} · 本地进度` : "尚无本地角色";
    this.drawShellButton(
      "continue",
      ContinueText,
      continueDetail,
      menuX,
      firstButtonY,
      buttonWidth,
      buttonHeight,
      true,
    );
    this.drawShellButton(
      "newRun",
      NewRunText,
      "选择角色与门派后出发",
      menuX,
      firstButtonY + (buttonHeight + buttonGap),
      buttonWidth,
      buttonHeight,
      true,
    );
    this.drawShellButton(
      "dailyChallenge",
      DailyChallengeText,
      `${dailyChallenge.modifierLabel} · 路线种子 ${dailyChallenge.routeSeed} · ${
        dailyStatus.completed ? "已完成" : "未完成"
      }`,
      menuX,
      firstButtonY + (buttonHeight + buttonGap) * 2,
      buttonWidth,
      buttonHeight,
      true,
    );
    this.drawShellButton(
      "settings",
      SettingsText,
      "音量、全屏与输入提示",
      menuX,
      firstButtonY + (buttonHeight + buttonGap) * 3,
      buttonWidth,
      buttonHeight,
      true,
    );
    this.drawShellButton(
      "progress",
      ProgressText,
      "信物、残页与下一解锁",
      menuX,
      firstButtonY + (buttonHeight + buttonGap) * 4,
      buttonWidth,
      buttonHeight,
      true,
    );

    this.drawMainMenuProgressPreview(width, height, compact);
    if (isExplicitDebugMode()) {
      this.addNode(
        this.add
          .text(width - 18, height - 18, "调试工具已启用", {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: "12px",
            color: "#5f211d",
            align: "right",
          })
          .setOrigin(1, 1),
      );
    }
  }

  private renderSettings() {
    this.clearNodes();
    this.shellButtons = [];
    const width = this.scale.width;
    const height = this.scale.height;
    const compact = height < 680 || width < 720;
    const panelWidth = Math.min(860, width - 40);
    const panelHeight = compact ? 548 : 560;
    const left = width / 2 - panelWidth / 2;
    const top = compact ? 34 : Math.max(64, height * 0.09);
    const settingsState = this.getShellSettingsState();
    const settings = settingsState.audio;
    const rowFor = (action: InputAction) => settingsState.keybinds.rows.find((row) => row.action === action);
    const keyLabel = (action: InputAction) => rowFor(action)?.keyLabel ?? "";
    const alternateLabel = (action: InputAction) => {
      const alternates = rowFor(action)?.alternateKeyLabels ?? [];
      return alternates.length > 0 ? ` / ${alternates.join("/")}` : "";
    };
    const keybindSummary = [
      `移动：${keyLabel("moveUp")}/${keyLabel("moveLeft")}/${keyLabel("moveDown")}/${keyLabel("moveRight")}${alternateLabel("moveUp")}`,
      `轻击：${keyLabel("lightAttack")}    重击：${keyLabel("heavyAttack")}`,
      `闪避：${keyLabel("dash")}    格挡：${keyLabel("guard")}`,
      `内力技：${keyLabel("qiBurst")}    绝学：${keyLabel("ultimate")}`,
      `技能：${keyLabel("skill1")} / ${keyLabel("skill2")} / ${keyLabel("skill3")}`,
    ];
    const dashRow = settingsState.keybinds.rows.find((row) => row.action === "dash");
    const heavyRow = settingsState.keybinds.rows.find((row) => row.action === "heavyAttack");
    const guardRow = settingsState.keybinds.rows.find((row) => row.action === "guard");
    const captureHint = this.pendingKeybindAction
      ? `正在改 ${getInputActionLabel(this.pendingKeybindAction)}：按新键，Esc 取消`
      : "改键会立即保存，新远征沿用该键位";

    this.drawBackground(width, height);
    this.addNode(
      this.add
        .rectangle(width / 2, top + panelHeight / 2, panelWidth, panelHeight, 0xefe6d4, 0.92)
        .setStrokeStyle(1, 0x6c5f4d, 0.28),
    );
    this.addNode(
      this.add
        .text(left + 24, top + 28, "设置", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: compact ? "30px" : "38px",
          color: "#211d18",
        })
        .setOrigin(0, 0.5),
    );

    this.drawSettingsSliderRow("音效", "sfxDown", "sfxUp", settings.sfxVolume, left + 28, top + 86, panelWidth - 56);
    this.drawSettingsSliderRow(
      "音乐",
      "musicDown",
      "musicUp",
      settings.musicVolume,
      left + 28,
      top + 142,
      panelWidth - 56,
    );

    this.addNode(
      this.add
        .text(left + 28, top + 192, "画面", {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "14px",
          color: "#5f211d",
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(
          left + 28,
          top + 224,
          `界面比例 ${settingsState.screen.scalePercent}% · ${
            settingsState.screen.fullscreen ? "全屏中" : "窗口模式"
          } · ${settingsState.screen.fullscreenAvailable ? "可切换全屏" : "浏览器未开放全屏"}`,
          {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: compact ? "13px" : "15px",
            color: "#3f362d",
            wordWrap: { width: panelWidth - 308 },
          },
        )
        .setOrigin(0, 0.5),
    );
    this.drawShellButton("screenScaleDown", "-", "缩小界面", left + panelWidth - 246, top + 224, 42, 32, true);
    this.drawShellButton("screenScaleUp", "+", "放大界面", left + panelWidth - 198, top + 224, 42, 32, true);
    this.drawShellButton(
      "fullscreen",
      settingsState.screen.fullscreen ? "退出全屏" : "进入全屏",
      "浏览器全屏显示",
      left + panelWidth - 146,
      top + 224,
      118,
      32,
      settingsState.screen.fullscreenAvailable,
    );

    this.addNode(
      this.add
        .text(left + 28, top + 270, "键位", {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "14px",
          color: "#5f211d",
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(left + 28, top + 300, [captureHint, ...keybindSummary].join("\n"), {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compact ? "12px" : "13px",
          color: "#3f362d",
          lineSpacing: compact ? 4 : 6,
          wordWrap: { width: Math.max(280, panelWidth - 316) },
        })
        .setOrigin(0, 0),
    );
    const keyButtonLeft = left + panelWidth - 246;
    this.drawShellButton(
      "rebindDash",
      "改闪避",
      dashRow ? `当前 ${dashRow.keyLabel}` : "Space",
      keyButtonLeft,
      top + 300,
      218,
      38,
      true,
    );
    this.drawShellButton(
      "rebindHeavyAttack",
      "改重击",
      heavyRow ? `当前 ${heavyRow.keyLabel}` : "F",
      keyButtonLeft,
      top + 344,
      218,
      38,
      true,
    );
    this.drawShellButton(
      "rebindGuard",
      "改格挡",
      guardRow ? `当前 ${guardRow.keyLabel}` : "Shift",
      keyButtonLeft,
      top + 388,
      218,
      38,
      true,
    );
    this.drawShellButton("resetKeybinds", "重置键位", "恢复默认", keyButtonLeft, top + 432, 218, 38, true);

    this.addNode(
      this.add
        .text(left + 28, top + 438, ["手柄提示", ...settingsState.gamepad.hints].join("\n"), {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compact ? "11px" : "12px",
          color: "#3f362d",
          lineSpacing: 3,
          wordWrap: { width: Math.max(280, panelWidth - 316) },
        })
        .setOrigin(0, 0),
    );
    this.drawShellButton("back", BackText, "回到主菜单", keyButtonLeft, top + panelHeight - 34, 218, 40, true);
  }

  private renderProgress() {
    this.clearNodes();
    this.shellButtons = [];
    const width = this.scale.width;
    const height = this.scale.height;
    const compact = height < 680 || width < 720;
    const panelWidth = Math.min(900, width - 40);
    const panelHeight = compact ? 548 : 560;
    const left = width / 2 - panelWidth / 2;
    const top = compact ? 34 : Math.max(64, height * 0.09);
    const progressState = this.getShellProgressState();
    const leftColumnWidth = Math.min(380, panelWidth * 0.43);
    const rightColumnX = left + leftColumnWidth + 52;
    const rightColumnWidth = panelWidth - leftColumnWidth - 80;
    const historyLines =
      progressState.runHistory.recent.length > 0
        ? progressState.runHistory.recent.map((run) => run.summary)
        : ["还没有远征履历，完成或失败一局后会记录在这里。"];
    const unlockLines = [
      progressState.unlockPreview.nextRelicLabel
        ? `下一信物：${progressState.unlockPreview.nextRelicLabel} · ${progressState.unlockPreview.nextRelicDescription}`
        : "下一信物：已全部解锁",
      progressState.unlockPreview.nextRelicQueue.length > 0
        ? `后续预览：${progressState.unlockPreview.nextRelicQueue.join(" / ")}`
        : "后续预览：信物图鉴已完整",
      `槽位：${progressState.unlockPreview.slotPreview}`,
      progressState.unlockPreview.weeklyChallengeLine,
      progressState.dailyChallenge.status?.statusLine ?? progressState.dailyChallenge.summaryLine,
      progressState.dailyChallenge.rewardPreviewLabel,
    ];

    this.drawBackground(width, height);
    this.addNode(
      this.add
        .rectangle(width / 2, top + panelHeight / 2, panelWidth, panelHeight, 0xefe6d4, 0.92)
        .setStrokeStyle(1, 0x6c5f4d, 0.28),
    );
    this.addNode(
      this.add
        .text(left + 24, top + 28, "进度", {
          fontFamily: "KaiTi, STKaiti, serif",
          fontSize: compact ? "30px" : "38px",
          color: "#211d18",
        })
        .setOrigin(0, 0.5),
    );

    this.addNode(
      this.add
        .text(
          left + 28,
          top + 82,
          [
            progressState.saveSlot.label,
            `角色：${progressState.saveSlot.characterLabel} · ${progressState.saveSlot.sectLabel}`,
            `当前远征：${progressState.currentExpedition.summary}`,
            progressState.currentExpedition.objective,
          ].join("\n"),
          {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: compact ? "13px" : "15px",
            color: "#3f362d",
            lineSpacing: 6,
            wordWrap: { width: leftColumnWidth },
          },
        )
        .setOrigin(0, 0),
    );
    this.addNode(
      this.add
        .text(
          left + 28,
          top + 230,
          [
            "信物与局外成长",
            `残页 ${progressState.relicSummary.fragments} · 玄尘 ${progressState.relicSummary.legacyDust}`,
            `信物 ${progressState.relicSummary.unlockedCount}/${progressState.relicSummary.totalCount} · 槽位 ${progressState.relicSummary.equippedCount}/${progressState.relicSummary.slotCount}`,
            `已装备：${progressState.relicSummary.equippedLabels.join(" / ")}`,
            `传承藏品：${progressState.relicSummary.legacyTreasureCount} 件`,
          ].join("\n"),
          {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: compact ? "13px" : "15px",
            color: "#3f362d",
            lineSpacing: 7,
            wordWrap: { width: leftColumnWidth },
          },
        )
        .setOrigin(0, 0),
    );
    this.addNode(
      this.add
        .text(
          rightColumnX,
          top + 82,
          [
            "远征履历",
            `${progressState.runHistory.summaryLine} · 通关率 ${progressState.runHistory.localClearRate}`,
            ...historyLines,
          ].join("\n"),
          {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: compact ? "12px" : "14px",
            color: "#3f362d",
            lineSpacing: 6,
            wordWrap: { width: rightColumnWidth },
          },
        )
        .setOrigin(0, 0),
    );
    this.addNode(
      this.add
        .text(rightColumnX, top + (compact ? 300 : 318), ["解锁预览", ...unlockLines].join("\n"), {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compact ? "12px" : "14px",
          color: "#3f362d",
          lineSpacing: 6,
          wordWrap: { width: rightColumnWidth },
        })
        .setOrigin(0, 0),
    );
    this.drawShellButton("back", BackText, "回到主菜单", left + 28, top + panelHeight - 34, 150, 40, true);
  }

  private renderSelection() {
    this.clearNodes();
    this.shellButtons = [];

    const width = this.scale.width;
    const height = this.scale.height;
    const compactHeight = height < 680;
    const narrow = width < 720;
    const showDetail = !narrow && !compactHeight;
    const columns = narrow ? 2 : 3;
    const gap = width < 540 ? 10 : 16;
    const sidePadding = Math.max(16, Math.min(56, width * 0.06));
    const cardWidth = Math.min(narrow ? 224 : 316, (width - sidePadding * 2 - gap * (columns - 1)) / columns);
    const rows = Math.ceil(PlayerArtVariants.length / columns);
    const titleY = compactHeight ? 32 : Math.max(42, height * 0.075);
    const gridTop = titleY + (compactHeight ? 50 : 68);
    const detailHeight = showDetail ? 104 : 0;
    const footerSpace = (compactHeight ? 72 : 88) + (detailHeight > 0 ? detailHeight + 12 : 0);
    const naturalCardHeight = narrow ? (compactHeight ? 154 : 184) : compactHeight ? 188 : 232;
    const maxGridHeight = Math.max(120, height - gridTop - footerSpace);
    const cardHeight = Math.max(144, Math.min(naturalCardHeight, (maxGridHeight - gap * (rows - 1)) / rows));
    const gridHeight = rows * cardHeight + (rows - 1) * gap;
    const gridWidth = columns * cardWidth + (columns - 1) * gap;
    const gridLeft = width / 2 - gridWidth / 2;
    const detailY = gridTop + gridHeight + 12 + detailHeight / 2;
    const buttonY = Math.min(
      height - 32,
      detailHeight > 0 ? detailY + detailHeight / 2 + 38 : gridTop + gridHeight + (compactHeight ? 44 : 54),
    );

    this.drawBackground(width, height);
    this.addNode(
      this.add
        .text(width / 2, titleY, TitleText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compactHeight ? "24px" : "34px",
          color: "#231f1a",
          align: "center",
        })
        .setOrigin(0.5),
    );
    this.addNode(
      this.add
        .text(width / 2, titleY + (compactHeight ? 26 : 36), SubtitleText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compactHeight ? "13px" : "16px",
          color: "#675b4b",
          align: "center",
        })
        .setOrigin(0.5),
    );

    PlayerArtVariants.forEach((variant, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const x = gridLeft + col * (cardWidth + gap) + cardWidth / 2;
      const y = gridTop + row * (cardHeight + gap) + cardHeight / 2;
      this.drawVariantCard(variant.id, x, y, cardWidth, cardHeight, compactHeight);
    });

    if (showDetail) {
      this.drawSelectedBuildDetail(width / 2, detailY, Math.min(gridWidth, width - sidePadding * 2), detailHeight);
    }

    this.drawStartButton(width / 2, buttonY, Math.min(250, width - 64), compactHeight ? 44 : 50);
    this.drawShellButton("back", BackText, "回到主菜单", 24, Math.max(34, titleY), 126, compactHeight ? 34 : 38, true);
  }

  private drawBackground(width: number, height: number) {
    const graphics = this.add.graphics();
    graphics.fillStyle(0xd8cfb9, 1).fillRect(0, 0, width, height);
    graphics.lineStyle(1, 0x5c5145, 0.12);
    for (let i = 0; i < 22; i++) {
      const y = ((i * 73) % Math.max(1, height)) - 22;
      graphics.lineBetween(0, y, width, y + 36);
    }
    graphics.lineStyle(2, 0x231f1a, 0.08).strokeRect(18, 18, Math.max(0, width - 36), Math.max(0, height - 36));
    this.addNode(graphics);
  }

  private drawVariantCard(
    id: PlayerArtVariantId,
    x: number,
    y: number,
    width: number,
    height: number,
    compactHeight: boolean,
  ) {
    const variant = PlayerArtVariants.find((item) => item.id === id) ?? PlayerArtVariants[0];
    const preview = CharacterBuildPreviews[id];
    const identity = getCharacterIdentity(id);
    const identitySummary = getCharacterSelectionSummary(id);
    const selected = this.selectedId === id;
    const top = y - height / 2;
    const left = x - width / 2;
    const dense = width < 225;
    const shortWideCard = compactHeight && !dense;
    const background = this.add
      .rectangle(x, y, width, height, selected ? 0xf3eee2 : 0xe7deca, selected ? 0.96 : 0.88)
      .setStrokeStyle(selected ? 4 : 1, selected ? variant.accentColor : 0x6c5f4d, selected ? 0.95 : 0.34)
      .setInteractive({ useHandCursor: true });
    background.on("pointerdown", () => this.selectVariant(id));
    this.addNode(background);

    const spriteX = dense ? x : left + 58;
    const spriteY = top + (dense ? 36 : 64);
    const sprite = this.add.sprite(spriteX, spriteY, getPreviewTextureKey(id), 0);
    sprite.setScale(dense ? 0.58 : 0.84).play(getPreviewAnimationKey(id));
    this.addNode(sprite);

    const textX = dense ? x : left + 124;
    const textOriginX = dense ? 0.5 : 0;
    const textWidth = dense ? width - 18 : width - 142;
    const focusX = dense ? x : left + 18;
    const focusWidth = dense ? width - 20 : width - 36;
    const summaryText = wrapCardText(
      `${identitySummary.roleLine} \u00b7 ${identitySummary.startingKitLine}`,
      dense ? Math.max(8, Math.floor(textWidth / 10)) : Math.max(8, Math.floor(textWidth / 14)),
      2,
    );
    const focusText = wrapCardText(
      `${preview.focus} 起手 ${identitySummary.fixedSkillLine}`,
      dense
        ? Math.max(8, Math.floor(focusWidth / 13))
        : Math.max(11, Math.floor(focusWidth / (shortWideCard ? 17 : 18))),
      dense ? 3 : 4,
    );
    const tagY = top + (dense ? 108 : 82);
    const focusY = top + (dense ? Math.min(124, height - 40) : shortWideCard ? 104 : Math.max(118, height - 94));
    this.addNode(
      this.add
        .text(textX, top + (dense ? 70 : 30), variant.label, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: dense ? "15px" : "22px",
          color: "#211d18",
          align: dense ? "center" : "left",
          wordWrap: { width: textWidth },
        })
        .setOrigin(textOriginX, 0.5),
    );
    this.addNode(
      this.add
        .text(textX, top + (dense ? 91 : 56), summaryText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: dense ? "12px" : "15px",
          color: "#675b4b",
          align: dense ? "center" : "left",
          wordWrap: { width: textWidth },
        })
        .setOrigin(textOriginX, 0.5),
    );

    this.drawRouteTags(
      [...preview.tags.slice(0, 2), identity.difficultyLabel],
      dense ? x : textX,
      tagY,
      dense ? width - 18 : textWidth,
      dense,
    );
    this.addNode(
      this.add
        .text(focusX, focusY, focusText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: dense ? "12px" : shortWideCard ? "16px" : "17px",
          color: "#4a4034",
          align: dense ? "center" : "left",
          wordWrap: { width: focusWidth },
        })
        .setOrigin(dense ? 0.5 : 0, 0),
    );

    if (!selected) return;
    this.addNode(
      this.add
        .text(x + width / 2 - 34, top + 18, SelectedText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "13px",
          color: "#f5efe4",
          align: "center",
          backgroundColor: "#5f211d",
          padding: { x: 8, y: 3 },
        })
        .setOrigin(0.5),
    );
  }

  private drawRouteTags(tags: readonly string[], x: number, y: number, maxWidth: number, centered: boolean) {
    const chipGap = centered ? 5 : 7;
    const chipHeight = centered ? 19 : 24;
    const chipFontSize = centered ? "11px" : "13px";
    const chipWidths = tags.map((tag) => Math.max(centered ? 38 : 48, tag.length * (centered ? 13 : 16) + 16));
    const totalWidth = chipWidths.reduce((sum, chipWidth) => sum + chipWidth, 0) + chipGap * (tags.length - 1);
    let cursor = centered ? x - Math.min(totalWidth, maxWidth) / 2 : x;

    for (let i = 0; i < tags.length; i++) {
      const chipWidth = Math.min(chipWidths[i], Math.max(32, maxWidth / tags.length - chipGap));
      const centerX = cursor + chipWidth / 2;
      this.addNode(
        this.add.rectangle(centerX, y, chipWidth, chipHeight, 0x2f2922, 0.12).setStrokeStyle(1, 0x241f1a, 0.12),
      );
      this.addNode(
        this.add
          .text(centerX, y, tags[i], {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: chipFontSize,
            color: "#463d32",
            align: "center",
          })
          .setOrigin(0.5),
      );
      cursor += chipWidth + chipGap;
    }
  }

  private drawSelectedBuildDetail(x: number, y: number, width: number, height: number) {
    const preview = CharacterBuildPreviews[this.selectedId];
    const identitySummary = getCharacterSelectionSummary(this.selectedId);
    const left = x - width / 2;
    const top = y - height / 2;
    const panel = this.add.rectangle(x, y, width, height, 0xefe6d4, 0.9).setStrokeStyle(1, 0x6c5f4d, 0.26);
    this.addNode(panel);

    this.addNode(
      this.add
        .text(left + 18, top + 18, CharacterTraitText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "13px",
          color: "#5f211d",
          align: "left",
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(left + 18, top + 45, preview.tags.join(" / "), {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "16px",
          color: "#3a332b",
          align: "left",
          wordWrap: { width: width * 0.34 },
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(left + width * 0.38, top + 30, identitySummary.startingKitLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "15px",
          color: "#3a332b",
          align: "left",
          wordWrap: { width: width * 0.34 },
        })
        .setOrigin(0, 0.5),
    );
    this.addNode(
      this.add
        .text(left + width * 0.38, top + 62, identitySummary.fixedSkillLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "14px",
          color: "#3a332b",
          align: "left",
          wordWrap: { width: width * 0.34 },
        })
        .setOrigin(0, 0.5),
    );

    this.addNode(
      this.add
        .text(left + width - 18, top + 20, RandomManualText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "13px",
          color: "#5f211d",
          align: "right",
        })
        .setOrigin(1, 0.5),
    );
    this.addNode(
      this.add
        .text(left + width - 18, top + 45, identitySummary.fantasyLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "15px",
          color: "#3a332b",
          align: "right",
          wordWrap: { width: width * 0.24 },
        })
        .setOrigin(1, 0.5),
    );
    this.addNode(
      this.add
        .text(left + width - 18, top + 76, preview.randomFocus, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "12px",
          color: "#675b4b",
          align: "right",
          wordWrap: { width: width * 0.3 },
        })
        .setOrigin(1, 0.5),
    );
    this.addNode(
      this.add
        .text(left + width * 0.38, top + 88, identitySummary.passiveLine, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "12px",
          color: "#675b4b",
          align: "left",
          wordWrap: { width: width * 0.52 },
        })
        .setOrigin(0, 0.5),
    );
  }

  private drawStartButton(x: number, y: number, width: number, height: number) {
    const button = this.add
      .rectangle(x, y, width, height, 0x241f1a, 0.94)
      .setStrokeStyle(2, 0xd8c79d, 0.72)
      .setInteractive({ useHandCursor: true });
    button.on("pointerdown", () => this.startGame());
    this.addNode(button);
    this.addNode(
      this.add
        .text(x, y, StartText, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "18px",
          color: "#f3ead6",
          align: "center",
        })
        .setOrigin(0.5),
    );
  }

  private drawShellButton(
    id: ShellButtonId,
    label: string,
    detail: string,
    x: number,
    y: number,
    width: number,
    height: number,
    enabled: boolean,
  ) {
    const bg = this.add
      .rectangle(x, y, width, height, enabled ? 0x241f1a : 0x6c5f4d, enabled ? 0.94 : 0.42)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, enabled ? 0xd8c79d : 0x6c5f4d, enabled ? 0.72 : 0.28)
      .setInteractive({ useHandCursor: enabled });
    bg.on("pointerdown", () => {
      if (enabled) this.handleShellButton(id);
    });
    this.addNode(bg);
    const compactButton = width < 80;
    this.addNode(
      this.add
        .text(compactButton ? x + width / 2 : x + 18, compactButton ? y : y - 7, label, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compactButton ? "18px" : "17px",
          color: enabled ? "#f3ead6" : "#c8bda8",
          align: compactButton ? "center" : "left",
        })
        .setOrigin(compactButton ? 0.5 : 0, 0.5),
    );
    if (!compactButton) {
      this.addNode(
        this.add
          .text(x + 18, y + 12, detail, {
            fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
            fontSize: "11px",
            color: enabled ? "#c7b895" : "#9b907e",
            align: "left",
          })
          .setOrigin(0, 0.5),
      );
    }
    this.shellButtons.push({ id, label, x, y, width, height, enabled });
  }

  private drawMainMenuBackdrop(width: number, height: number) {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x241f1a, 0.08).fillRect(width * 0.58, 0, width * 0.42, height);
    graphics.lineStyle(2, 0x5f211d, 0.16);
    graphics.beginPath();
    graphics.moveTo(width * 0.52, height * 0.18);
    graphics.lineTo(width * 0.78, height * 0.12);
    graphics.lineTo(width * 0.88, height * 0.34);
    graphics.lineTo(width * 0.72, height * 0.56);
    graphics.lineTo(width * 0.9, height * 0.8);
    graphics.strokePath();
    graphics.lineStyle(1, 0x2b6d78, 0.2);
    graphics.strokeCircle(width * 0.78, height * 0.32, Math.min(96, width * 0.08));
    graphics.strokeCircle(width * 0.72, height * 0.56, Math.min(72, width * 0.06));
    this.addNode(graphics);
  }

  private drawMainMenuProgressPreview(width: number, height: number, compact: boolean) {
    const save = this.readRelicSave();
    const storedId = getStoredPlayerArtVariantId() ?? this.selectedId;
    const variant = PlayerArtVariants.find((item) => item.id === storedId) ?? PlayerArtVariants[0];
    const nextRelicId = RelicUnlockOrder.find((id) => !save.unlocked.includes(id));
    const nextRelic = nextRelicId ? RelicConfigs[nextRelicId] : null;
    const dailyChallenge = getTodaysDailyChallenge();
    const panelWidth = compact ? Math.min(width - 92, 300) : Math.min(360, width * 0.3);
    const x = compact ? Math.max(46, width * 0.12) : width - panelWidth - Math.max(46, width * 0.08);
    const y = compact ? height - 142 : Math.max(150, height * 0.28);
    const panelHeight = compact ? 96 : 168;

    this.addNode(
      this.add
        .rectangle(x, y, panelWidth, panelHeight, 0xefe6d4, 0.78)
        .setOrigin(0, 0)
        .setStrokeStyle(1, 0x6c5f4d, 0.24),
    );
    const lines = compact
      ? [
          `${variant.label} · 残页 ${save.fragments}`,
          nextRelic ? `下一信物 ${nextRelic.label}` : "信物已全解锁",
          `今日 ${dailyChallenge.modifierLabel}`,
        ]
      : [
          "本地进度",
          `${variant.label} · 最高通关 ${save.highestClear}`,
          `残页 ${save.fragments} · 玄尘 ${save.legacyDust}`,
          `已解锁 ${save.unlocked.length}/${RelicUnlockOrder.length}`,
          nextRelic ? `下一信物：${nextRelic.label}` : "信物已全部解锁",
          `今日挑战：${dailyChallenge.modifierLabel} · 路线种子 ${dailyChallenge.routeSeed}`,
        ];
    this.addNode(
      this.add
        .text(x + 16, y + 16, lines.join("\n"), {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: compact ? "13px" : "15px",
          color: "#3f362d",
          lineSpacing: 5,
          wordWrap: { width: panelWidth - 32 },
        })
        .setOrigin(0, 0),
    );
  }

  private drawSettingsSliderRow(
    label: string,
    downId: ShellButtonId,
    upId: ShellButtonId,
    value: number,
    x: number,
    y: number,
    width: number,
  ) {
    this.addNode(
      this.add
        .text(x, y, `${label} ${Math.round(value * 100)}`, {
          fontFamily: "Microsoft YaHei, PingFang SC, system-ui, sans-serif",
          fontSize: "15px",
          color: "#3f362d",
        })
        .setOrigin(0, 0.5),
    );
    const barX = x + 92;
    const barWidth = Math.max(120, width - 206);
    this.addNode(this.add.rectangle(barX, y, barWidth, 8, 0x6c5f4d, 0.18).setOrigin(0, 0.5));
    this.addNode(this.add.rectangle(barX, y, barWidth * value, 8, 0x2b6d78, 0.72).setOrigin(0, 0.5));
    this.drawShellButton(downId, "-", "降低", x + width - 96, y, 42, 32, true);
    this.drawShellButton(upId, "+", "提高", x + width - 48, y, 42, 32, true);
  }

  private handleShellButton(id: ShellButtonId) {
    switch (id) {
      case "continue": {
        const storedId = getStoredPlayerArtVariantId();
        if (storedId) {
          this.selectedId = storedId;
          this.startGame();
        } else {
          this.shellView = "character";
          this.renderShell();
        }
        break;
      }
      case "newRun":
        this.shellView = "character";
        this.renderShell();
        break;
      case "dailyChallenge":
        this.startDailyChallenge();
        break;
      case "settings":
        this.shellView = "settings";
        this.renderShell();
        break;
      case "progress":
        this.shellView = "progress";
        this.renderShell();
        break;
      case "back":
        this.shellView = "main";
        this.renderShell();
        break;
      case "sfxDown":
        this.adjustVolume("sfx", -0.1);
        break;
      case "sfxUp":
        this.adjustVolume("sfx", 0.1);
        break;
      case "musicDown":
        this.adjustVolume("music", -0.1);
        break;
      case "musicUp":
        this.adjustVolume("music", 0.1);
        break;
      case "screenScaleDown":
        this.adjustScreenScale(-1);
        break;
      case "screenScaleUp":
        this.adjustScreenScale(1);
        break;
      case "fullscreen":
        this.toggleFullscreen();
        break;
      case "rebindDash":
      case "rebindHeavyAttack":
      case "rebindGuard":
        this.beginKeybindCapture(RebindButtonActions[id] ?? "dash");
        break;
      case "resetKeybinds":
        this.pendingKeybindAction = null;
        resetStoredInputBindings();
        audio.play("ui-confirm", { volume: 0.45, ignoreThrottle: true });
        this.renderShell();
        break;
    }
  }

  private adjustVolume(kind: "sfx" | "music", delta: number) {
    const settings = audio.getSettings();
    const nextValue = Phaser.Math.Clamp((kind === "sfx" ? settings.sfxVolume : settings.musicVolume) + delta, 0, 1);
    if (kind === "sfx") {
      audio.setSfxVolume(nextValue);
      audio.play("ui-confirm", { volume: 0.5, ignoreThrottle: true });
    } else {
      audio.setMusicVolume(nextValue);
    }
    this.renderShell();
  }

  private adjustScreenScale(direction: -1 | 1) {
    const currentIndex = Math.max(
      0,
      ShellScreenScaleSteps.findIndex((value) => Math.abs(value - this.screenScale) < 0.001),
    );
    const nextIndex = Phaser.Math.Clamp(currentIndex + direction, 0, ShellScreenScaleSteps.length - 1);
    this.screenScale = ShellScreenScaleSteps[nextIndex];
    writeShellScreenScale(this.screenScale);
    this.applyScreenScale();
    audio.play("ui-confirm", { volume: 0.35, ignoreThrottle: true });
    this.renderShell();
  }

  private applyScreenScale() {
    document.documentElement.style.setProperty("--ink-wuxia-screen-scale", String(this.screenScale));
  }

  private beginKeybindCapture(action: InputAction) {
    this.pendingKeybindAction = action;
    this.renderShell();
  }

  private capturePendingKeybind(event: KeyboardEvent) {
    if (!this.pendingKeybindAction) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      this.pendingKeybindAction = null;
      this.renderShell();
      return;
    }
    if (event.repeat) return;
    const keyCode = event.keyCode || event.which;
    setStoredInputBinding(this.pendingKeybindAction, keyCode);
    this.pendingKeybindAction = null;
    audio.play("ui-confirm", { volume: 0.45, ignoreThrottle: true });
    this.renderShell();
  }

  private toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser fullscreen can fail outside direct user gestures.
    }
    this.time.delayedCall(140, () => {
      if (this.shellView === "settings") this.renderShell();
    });
  }

  private readRelicSave() {
    try {
      return parseRelicSave(window.localStorage.getItem(RelicStorageKey));
    } catch {
      return parseRelicSave(null);
    }
  }

  private getShellSettingsState() {
    const audioSettings = audio.getSettings();
    const connectedGamepads = this.input.gamepad?.total ?? 0;
    const rows = getInputBindingRows(SettingsKeybindingActions);
    return {
      audio: {
        muted: audioSettings.muted,
        masterVolume: audioSettings.masterVolume,
        sfxVolume: audioSettings.sfxVolume,
        musicVolume: audioSettings.musicVolume,
      },
      screen: {
        scale: this.screenScale,
        scalePercent: Math.round(this.screenScale * 100),
        fullscreen: Boolean(document.fullscreenElement),
        fullscreenAvailable: Boolean(document.fullscreenEnabled),
      },
      keybinds: {
        pendingAction: this.pendingKeybindAction,
        rows,
      },
      gamepad: {
        connectedCount: connectedGamepads,
        connected: connectedGamepads > 0,
        hints: getGamepadHintLines(connectedGamepads),
      },
    };
  }

  private getShellProgressState() {
    const save = this.readRelicSave();
    const history = this.readRunHistory();
    const stats = computeAsyncSocialStats();
    const storedId = getStoredPlayerArtVariantId() ?? this.selectedId;
    const variant = PlayerArtVariants.find((item) => item.id === storedId) ?? PlayerArtVariants[0];
    const identity = getCharacterIdentity(variant.id);
    const identitySummary = getCharacterSelectionSummary(variant.id);
    const nextRelics = RelicUnlockOrder.filter((id) => !save.unlocked.includes(id));
    const nextRelic = nextRelics[0] ? RelicConfigs[nextRelics[0]] : null;
    const slotCount = getRelicSlotCount(save);
    const equippedLabels = save.equipped.map((id) => RelicConfigs[id]?.label ?? id);
    const dailyChallenge = getTodaysDailyChallenge();
    const dailyChallengeStatus = loadDailyChallengeStatus(dailyChallenge);
    const recent = history.slice(0, 4).map((run, index) => ({
      index,
      cleared: run.cleared,
      grade: run.grade,
      depthTier: run.depthTier,
      dateLabel: run.dateLabel,
      routeLabels: run.routeIds.map((id) => EncounterNodes[id]?.label ?? id),
      summary: formatShellRunHistoryRecord(run),
    }));
    const clearCount = history.filter((run) => run.cleared).length;
    return {
      saveSlot: {
        id: "slot-1",
        label: `存档槽 1 · ${getStoredPlayerArtVariantId() ? "已有角色" : "新档可用"}`,
        characterId: variant.id,
        characterLabel: variant.label,
        sectLabel: identitySummary.startingKitLine,
      },
      currentExpedition: {
        summary: `${variant.role} · ${identity.roleLabel} · ${identitySummary.fantasyLine}`,
        objective: "标准远征：四段路线积累构筑，终局挑战夜主。",
      },
      relicSummary: {
        fragments: save.fragments,
        legacyDust: save.legacyDust,
        highestClear: save.highestClear,
        unlockedCount: save.unlocked.length,
        totalCount: RelicUnlockOrder.length,
        equippedCount: save.equipped.length,
        slotCount,
        equippedLabels: equippedLabels.length > 0 ? equippedLabels : ["老药葫芦"],
        legacyTreasureCount: save.legacyTreasures.length,
      },
      runHistory: {
        count: history.length,
        clearCount,
        localClearRate: stats.localClearRate,
        summaryLine: stats.historyDigest.summaryLine,
        recent,
      },
      unlockPreview: {
        nextRelicId: nextRelic?.id ?? null,
        nextRelicLabel: nextRelic?.label ?? null,
        nextRelicDescription: nextRelic?.description ?? "",
        nextRelicQueue: nextRelics.slice(1, 4).map((id) => RelicConfigs[id].label),
        slotPreview: slotCount >= 2 ? "第二信物槽已开放" : "首次通关后开放第二信物槽",
        weeklyChallengeLine: stats.weeklyStatusLine,
      },
      dailyChallenge: {
        ...createDailyChallengeHudState(dailyChallenge),
        status: dailyChallengeStatus,
      },
    };
  }

  private readRunHistory(): LocalRunRecord[] {
    try {
      return loadRunHistory();
    } catch {
      return [];
    }
  }

  renderGameToText(): string {
    const selectedVariant = PlayerArtVariants.find((variant) => variant.id === this.selectedId) ?? PlayerArtVariants[0];
    const progressState = this.getShellProgressState();
    return JSON.stringify({
      mode:
        this.shellView === "main" ? "main_menu" : this.shellView === "character" ? "character_select" : this.shellView,
      cleanFlow: true,
      debugMode: isExplicitDebugMode(),
      settings: this.getShellSettingsState(),
      selectedCharacter: {
        id: selectedVariant.id,
        label: selectedVariant.label,
      },
      entries: this.shellButtons.map((button) => ({
        id: button.id,
        label: button.label,
        enabled: button.enabled,
        x: Math.round(button.x),
        y: Math.round(button.y),
        width: Math.round(button.width),
        height: Math.round(button.height),
      })),
      progression: {
        highestClear: progressState.relicSummary.highestClear,
        fragments: progressState.relicSummary.fragments,
        legacyDust: progressState.relicSummary.legacyDust,
        unlockedRelics: this.readRelicSave().unlocked,
        saveSlot: progressState.saveSlot,
        currentExpedition: progressState.currentExpedition,
        relicSummary: progressState.relicSummary,
        runHistory: progressState.runHistory,
        unlockPreview: progressState.unlockPreview,
        dailyChallenge: progressState.dailyChallenge,
      },
    });
  }

  private selectVariant(id: PlayerArtVariantId) {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.renderShell();
  }

  private startDailyChallenge() {
    const storedId = getStoredPlayerArtVariantId();
    if (storedId) this.selectedId = storedId;
    this.startGame("dailyChallenge");
  }

  private startGame(mode: "standard" | "dailyChallenge" = "standard") {
    setStoredPlayerArtVariantId(this.selectedId);
    try {
      window.localStorage.setItem(SectBuildStorageKey, getCharacterIdentity(this.selectedId).sectId);
    } catch {
      // Storage can be unavailable in hardened browser contexts.
    }
    const url = new URL(window.location.href);
    url.searchParams.set("player", this.selectedId);
    if (mode === "dailyChallenge") {
      url.searchParams.set("challenge", "daily");
      url.searchParams.delete("challengeSeed");
      url.searchParams.delete("seededChallenge");
    } else {
      url.searchParams.delete("challenge");
      url.searchParams.delete("dailyChallenge");
      url.searchParams.delete("challengeSeed");
      url.searchParams.delete("seededChallenge");
      url.searchParams.delete("challengeDate");
      url.searchParams.delete("dailyDate");
    }
    window.history.replaceState({}, "", url.toString());
    showDocumentLoadingOverlay("\u6b63\u5728\u88c5\u8f7d\u95e8\u6d3e\u4e0e\u6218\u6597\u8d44\u6e90", 0.04);
    this.scene.start("BootScene");
  }

  private addNode<T extends Phaser.GameObjects.GameObject>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  private clearNodes() {
    for (const node of this.nodes) {
      node.destroy();
    }
    this.nodes = [];
  }
}

function readShellScreenScale(): number {
  try {
    const raw = window.localStorage.getItem(ShellScreenScaleStorageKey);
    const parsed = raw ? Number(raw) : 1;
    return getClosestShellScreenScale(parsed);
  } catch {
    return 1;
  }
}

function writeShellScreenScale(scale: number) {
  try {
    window.localStorage.setItem(ShellScreenScaleStorageKey, String(getClosestShellScreenScale(scale)));
  } catch {
    // Storage can be unavailable in hardened browser contexts.
  }
}

function getClosestShellScreenScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return ShellScreenScaleSteps.reduce((closest, option) =>
    Math.abs(option - value) < Math.abs(closest - value) ? option : closest,
  );
}

function formatShellRunHistoryRecord(run: LocalRunRecord): string {
  const routeLabels = run.routeIds.map((id) => EncounterNodes[id]?.label ?? id).slice(0, 2);
  const routeLine = routeLabels.length > 0 ? ` · ${routeLabels.join("/")}` : "";
  return `${run.dateLabel} · ${run.cleared ? "通关" : "未通关"} · ${run.grade} · 深度${run.depthTier}${routeLine}`;
}

function getPreviewTextureKey(id: PlayerArtVariantId): string {
  return `player_select_${id}`;
}

function getPreviewAnimationKey(id: PlayerArtVariantId): string {
  return `${getPreviewTextureKey(id)}_anim`;
}

function wrapCardText(text: string, maxCharsPerLine: number, maxLines: number): string {
  const normalized = text.trim();
  if (normalized.length <= maxCharsPerLine) return normalized;

  const lines: string[] = [];
  let current = "";
  for (const char of normalized) {
    current += char;
    if (current.length >= maxCharsPerLine || "，。、；：,.;:".includes(char)) {
      lines.push(current);
      current = "";
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);

  if (lines.join("").length < normalized.length && lines.length > 0) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[，。、；：,.;:]$/, "")}...`;
  }

  return lines.join("\n");
}

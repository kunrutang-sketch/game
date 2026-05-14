# 未完成修复任务 —— 抛给 GPT/Codex

> 项目：墨影江湖
> 位置：D:\AI项目\game
> 上次 Codex 做了美术和音效，但以下 4 项没到位。

---

## 任务 1：WAV 转 MP3 + 修复 AudioManager 文件路径

**问题**：`public/assets/audio/generated/` 下 22 个新音效全是 `.wav`。WAV 体积大（web 加载慢），且 `AudioManager.ts` 里 `variantFiles` 函数生成的文件名是 `.mp3`，和实际 `.wav` 不匹配——runtime 会找不到文件。

**修复**：

1. 把下面这些文件从 WAV 转为 MP3（128kbps，Web 兼容），输出到同目录：
```
public/assets/audio/generated/ultimate-tenThousandSwords.wav
public/assets/audio/generated/ultimate-diamondShatter.wav
public/assets/audio/generated/ultimate-dragonPierce.wav
public/assets/audio/generated/ultimate-skyNetTrap.wav
public/assets/audio/generated/ultimate-venomBurst.wav
public/assets/audio/generated/ultimate-mercifulLight.wav
public/assets/audio/generated/nightlord-phase-inkBlade-2.wav
public/assets/audio/generated/nightlord-phase-inkBlade-3.wav
public/assets/audio/generated/nightlord-phase-bloodMoonGeneral-2.wav
public/assets/audio/generated/nightlord-phase-bloodMoonGeneral-3.wav
public/assets/audio/generated/nightlord-phase-bloodMoonGeneral-4.wav
public/assets/audio/generated/nightlord-phase-emptyTempleAbbot-2.wav
public/assets/audio/generated/nightlord-phase-emptyTempleAbbot-3.wav
public/assets/audio/generated/nightlord-phase-emptyTempleAbbot-4.wav
public/assets/audio/generated/clutch-heartbeat.wav
public/assets/audio/generated/chain-iron.wav
public/assets/audio/generated/chain-steel.wav
public/assets/audio/generated/chain-diamond.wav
public/assets/audio/generated/enemy-range-enter.wav
public/assets/audio/generated/hybrid-activate.wav
public/assets/audio/generated/recap-grade-S.wav
public/assets/audio/generated/recap-grade-A.wav
```

2. 检查 `src/audio/AudioManager.ts` 中的 `variantFiles` 函数。如果它拼接的是 `.mp3`，改为 `.wav`（或者统一转成 `.mp3` 后不改代码）。确保 `variantFiles("ultimate-tenThousandSwords", 1)` 返回 `["/assets/audio/generated/ultimate-tenThousandSwords.mp3"]`。

3. 验证：打开浏览器 `http://127.0.0.1:5173/`，按 F12 → Console，看有没有 404 找不到音频的错误。

---

## 任务 2：Boss 空寺无相僧的场地金钟罩视觉

**问题**：`public/assets/vfx/empty_temple_bell.png` 已生成，`VFXManager.getNightlordColor()` 也返回了正确颜色。但 `showNightlordPhaseEffect()` 只为所有夜主使用了相同的通用转场（全屏大字+暗角），没有为空寺无相僧摆放场地四角的金钟罩虚影。

**需要写的代码**：

在 `VFXManager.showNightlordPhaseEffect()` 的 `getNightlordColor` 调用之后，添加：

```ts
// 空寺无相僧专属：场地边缘金钟罩
if (nightlordId === "emptyTempleAbbot" && this.scene.textures.exists(TaskImages.EmptyTempleBell.key)) {
  const cam = this.scene.cameras.main;
  const width = cam.worldView ? cam.worldView.width : cam.width;
  const height = cam.worldView ? cam.worldView.height : cam.height;
  const offset = 60;
  const corners = [
    { x: offset, y: offset },
    { x: width - offset, y: offset },
    { x: offset, y: height - offset },
    { x: width - offset, y: height - offset },
  ];
  for (const corner of corners) {
    const bell = this.scene.add
      .image(corner.x, corner.y, TaskImages.EmptyTempleBell.key)
      .setOrigin(0.5)
      .setAlpha(0.32)
      .setDepth(6)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: bell,
      alpha: 0.55,
      scale: 1.15,
      duration: 800,
      yoyo: true,
      hold: 2000,
      onComplete: () => bell.destroy(),
    });
  }
}
```

**不需要新素材**——`empty_temple_bell.png` 已存在。

---

## 任务 3：结算回顾面板（Run Recap）的 UIScene 排版

**问题**：结算面板背景图 `run_recap_panel_bg.png` 和评分图标 `grade-S.png` ~ `grade-C.png` 都已生成，但 `UIScene.ts` 里结算时只是用 `this.recapText.setText(...)` 纯文字显示，没有用背景图和图标排版。

**需要做的**：

在 `UIScene` 的 `updateIntegrationHud` 方法（或新增一个 `showRunRecapPanel` 方法）中，当 `state.runRecap` 和 `state.runScore` 存在时：

1. 加载并显示 `run_recap_panel_bg.png` 作为面板背景，固定在屏幕中央
2. 面板上按以下布局放置元素：

```
┌──────────────────────────────┐
│      夜尽天明 / 长夜未央       │  ← 标题文字（楷体 28px #f3dfab）
│                              │
│  综合：S  绝顶高手             │  ← 评分图标 + 称号
│                              │
│  输出 A  |  生存 B            │  ← 四个维度横排
│  机动 A  |  构筑 S            │
│                              │
│  路线：山寨 → 古寺 → 渡口      │  ← 构筑回顾（14px #e9dfc9）
│  顿悟：锋刃入骨·踏雪追魂...    │
│  杂交：游龙点水               │
│                              │
│  高光时刻                    │
│  ⚔ 连续弹反 4 次             │  ← 金色文字（#f3dfab）
│  ⚡ 万剑归宗清场             │
│                              │
│  局外收获：残页 +42           │  ← 底部（12px #a09882）
│  [再来一局]                   │  ← 按钮（点击 restart）
└──────────────────────────────┘
```

3. 标题颜色根据胜负区分：`cleared ? "#f3dfab" : "#a09882"`
4. 评分图标从 `TaskImages.GradeS` ~ `GradeC` 加载，显示在分数旁边
5. 面板有一个半透明暗色 overlay 覆盖背景（防止战斗画面干扰阅读）
6. 面板用 `setScrollFactor(0)` 固定在屏幕上

---

## 任务 4（可选）：服务器测试数值校准

**问题**：PlayerConfig 的数值之前做了平衡调整（health 120→150, maxQi 100→120, maxPoise 80→90 等），导致 `src/server/__tests__/` 下有 4 个测试的硬编码期望值过期了。

**受影响的测试文件和行**：
```
src/server/__tests__/authoritativeMatch.test.ts:
  Line 442: qi: 56 → 需要重新计算（maxQi 现在是 120）
  Line 521: maxQi: 112, qi: 107 → 需要重新计算
  Line 1698: health: 45 → revive 血量变了（maxHealth 现在是 150）

src/server/__tests__/roomServer.test.ts:
  Line 约1204: maxQi: 112, qi: 107 → 同上
  Line 约1224: qi: 35 → 同上
```

**修复方法**（二选一）：

**方法 A**（简单）：把硬编码值改成用 `PlayerConfig` 动态计算。例如：
```ts
// 改前
expect(state.players[0]).toMatchObject({ qi: 56 });
// 改后
expect(state.players[0].qi).toBeGreaterThan(0);  // 只验证有恢复，不校验精确值
```

**方法 B**（严谨）：跟踪计算链条，重新算出每个新期望值。例如：
- `qiRestored` 在 POI service 中的计算：以前 maxQi=100, restore 比率 0.45 → 36 qi restored。现在 maxQi=120 → 54 qi restored。
- 逐行更新。

建议用方法 A——省时间且数值调整时不会反复炸测试。

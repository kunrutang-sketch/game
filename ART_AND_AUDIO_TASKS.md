# 美术 & 音频任务清单 —— 抛给 GPT/Codex 用

> 项目：墨影江湖 (Ink-Wuxia)
> 位置：D:\AI项目\game
> 技术栈：Vite + TypeScript + Phaser 3
> 我已经把所有逻辑代码写完了。下面是我做不到的多模态任务——美术资源、视觉特效、音效。你逐个完成。

---

## 任务 1：敌人脚下范围光环（高优先级）

**触发逻辑已写**：`VFXManager.showEnemyRangeGlow()` 和 `GameScene.updateCombatClarity()` 已经在每帧更新。当敌人进入武器范围时，代码会调用 `showEnemyRangeGlow(enemy, true, true/false)`。

**需要你做的美术**：

1. 在 `public/assets/vfx/` 下新增一张精灵表（spritesheet）`enemy_range_ring.png`：
   - 尺寸：64×64 像素
   - 内容：一个圆环，外径 28px，内径 22px，颜色 `#f3dfab`（金色，表示在攻击范围内）或 `#9a9489`（灰色，在范围外）
   - 带轻微水墨扩散效果（边缘不是纯色，有墨迹渗透感）
   - 支持 2 帧动画：第 1 帧正常，第 2 帧稍微放大（1.1x）+ 透明度降低，循环播放形成呼吸感

2. 替换 `VFXManager.showEnemyRangeGlow()` 中的 `this.scene.add.circle()` 为加载精灵表并播放动画。

**当前丑陋实现**（你可以改进）：
```ts
// 现在是一个纯色小圆点，很丑
const r = this.scene.add.circle(enemy.body.x, enemy.body.y - 6, 18, glowColor, glowAlpha);
```

---

## 任务 2：攻击弧线特效（高优先级）

**触发逻辑已写**：`VFXManager.showAttackArc()` 在每次轻击/重击时调用，传入位置、朝向、范围、弧度、颜色。

**需要你做的美术**：

1. 新增精灵表 `attack_arc_slash.png`（128×128）：
   - 一个水墨风格的扇形弧线，外边缘锋利（细墨线），内边缘扩散（淡墨）
   - 2 帧：第 1 帧墨迹刚成形（alpha 高），第 2 帧墨迹扩散淡化
   - 轻击用浅墨色（`#f3eee2`），重击用浓墨色（`#e8874b`）

2. 替换 `showAttackArc()` 中 `this.scene.add.graphics()` 的临时线条：
   - 加载精灵表，设定 scale = `range / 64`，rotation = `facing`
   - 播放 2 帧后自动销毁

**当前丑陋实现**：
```ts
// 现在是纯线条画的扇形，没有水墨感
graphics.lineStyle(3, color, alpha * 1.4);
// ... 画弧线 ...
graphics.fillCircle(x, y, 6);  // 中心小点
```

---

## 任务 3：技能范围预览指示器（高优先级）

**触发逻辑已写**：按住技能键时，`showSkillPreviewOverlay()` 调用 `VFXManager.showSkillPreviewArc()` 创建一组圆点和线条组成的扇形+范围圈。

**需要你做的美术**：

1. 新增精灵表 `skill_range_preview.png`（128×128）：
   - 一个虚线圆形边框（半径 ≈ 60px），浅绿色（`#a8d8bd`）或红色（`#d44a2e`，表示超出范围）
   - 扇区（弧线部分）用更亮的颜色
   - 带墨迹风格的虚线（不是均匀的虚线，是水墨笔触的断续）

2. 替换 `showSkillPreviewArc()` 中的 `graphics.fillCircle()` + `graphics.lineBetween()` 画法：
   - 加载精灵表，scale = range / 64
   - 跟随玩家位置实时移动（已有 `updateSkillPreviewPosition()` 每帧更新位置）

**当前丑陋实现**：
```ts
// 现在是用大量 fillCircle 小圆点拼成的弧线，性能和美观都差
for (let i = 0; i <= dotCount; i++) {
  graphics.fillStyle(color, dotAlpha);
  graphics.fillCircle(x + Math.cos(a) * range, y + Math.sin(a) * range, 4);
}
```

---

## 任务 4：绝学大招视觉特效（中优先级）

**逻辑已写**：6 个流派的绝学在 `UltimateSkills.ts` 中定义。释放时 `GameScene.tryCastUltimate()` 会执行对应逻辑（伤害、治疗、控制等）。但视觉特效目前是空的。

**每个绝学需要专属的视觉资源**：

| 绝学 | 视觉需求 |
|------|----------|
| **万剑归宗**（游侠剑路） | 多个剑气投射物从玩家向四周扇形发射。需要剑气 sprite：细长剑形墨迹，半透明，32×96px |
| **金刚碎岳**（铁寺刀路） | 地面裂开 + 冲击波扩散。需要地面裂纹 sprite（256×256）+ 冲击波圆环 sprite |
| **龙穿七星**（云步枪路） | 一道粗直线贯穿（类似 Dragon Piercer），命中后产生 7 颗星芒。需要贯穿墨线 + 星芒粒子 |
| **天罗地网**（唐门暗器） | 全场机关陷阱网，从天而降的暗器雨 + 地面蛛网。需要暗器雨粒子 + 蛛网 overlay（512×512） |
| **万蛊噬心**（五毒蛊术） | 中毒敌人身上爆出紫绿色蛊虫群。需要蛊虫粒子 sprite（16×16） + 爆炸扩散圈 |
| **普度慈航**（慈航医宗） | 金色光柱从天而降 + 治愈粒子环绕。需要光柱 sprite（64×256） + 金色粒子 |

3. 在 `VFXManager` 中添加 `showUltimateEffect(ultimateId)` 方法，根据不同类型的 ultimateId 加载并播放对应的精灵动画。

4. 绝学释放时还需要一个**全屏文字浮现**：
   - 绝学名称（如"万剑归宗"）在屏幕中央大字浮现
   - 字体：楷体，72px，金色（#f3dfab）到白色渐变
   - 从 alpha=0 到 1（0.2s），停留 1s，然后 alpha 到 0（0.3s）
   - 同时有一个墨染扩散 overlay（全屏黑色半透明，从中心扩散到边缘）

---

## 任务 5：Boss 转阶段演出美术（中优先级）

**逻辑已写**：`NightlordMechanics.ts` 中的 `NightlordPhaseTransitions` 定义了每个 Boss 的转阶段演出数据。`GameScene.applyNightlordMechanicCue()` 在转阶段时触发。

**需要的视觉**：

1. **转阶段全屏大字标题**：同任务 4 的全屏文字浮现，但用 Boss 专属颜色：
   - 墨刃夜枭：紫色 `#6f5fd6`
   - 血月刀魁：红色 `#b94a3d`
   - 空寺无相僧：金色 `#d8bd83`

2. **Boss 专属滤镜或背景变化**：
   - 墨刃夜枭 P2 → 屏幕边缘出现墨色暗角（vignette）
   - 血月刀魁 P2 → 红色滤镜渐入
   - 空寺无相僧 P2 → 场地边缘出现金钟罩虚影（4 个半透明钟形 sprite 在四角）

3. **Boss 分身视觉**（墨刃夜枭 P2）：
   - Boss 的 clone 需要半透明化（alpha 0.6）+ 紫色 tint（0x6f5fd6）
   - 分身和真身之间有一条微弱的墨线连接（用于识别）

4. **血旗护卫视觉**（血月刀魁 P2）：
   - 护卫需要红色 tint（0xb94a3d）+ 脚下的血纹光环
   - Boss 减伤时身上有红色护盾闪烁效果

5. **技能封印视觉**（空寺无相僧 P2）：
   - 被封印的技能槽上覆盖一个金钟图标（32×32）
   - 封印突破时金钟碎裂（2 帧破裂动画）

---

## 任务 6：残血反馈视觉（中优先级）

**逻辑已写**：`ClutchFeedback.ts` 和 `GameScene.updateClutchIntegration()` 每帧更新。当血量低于 25% 时，`clutchState.isActive=true`。

**需要的美术**：

1. **屏幕边缘红色脉动 vignette**：
   - 一张 1024×1024 的暗角贴图（`clutch_vignette.png`）
   - 中心透明，四角暗红（`#7d1717`），带水墨渗透纹理
   - 每帧根据 `clutchState.healthPulseIntensity` 调整 alpha（0~0.28）
   - 脉动频率：约 480ms 一个周期（心跳节奏）

2. **心跳音效**（见任务 9）

3. 替换 `UIScene` 中的 `this.clutchOverlay` 半透明红色方块为这个 vignette sprite：
```ts
// UIScene.ts 当前丑陋实现
this.clutchOverlay = this.add.rectangle(0, 0, 1, 1, 0x7d1717, 0)  // 纯色方块
```

---

## 任务 7：结算回顾面板 UI（低优先级）

**逻辑已写**：`RunRecap.ts` 生成完整的结算数据，`RunScoring.ts` 计算评分。`GameScene.finalizeRunEnd()` 把数据传给 `UIScene`。

**需要的美术**：

1. 一个结算面板背景（`run_recap_panel_bg.png`，600×800）：
   - 水墨宣纸风格的半透明面板
   - 四角有卷轴装饰
   - 顶部标题区（"夜尽天明"或"长夜未央"）
   - 中间构筑回顾区（路线、顿悟、杂交词条图标排列）
   - 下方评分区（输出/生存/机动/构筑 四个维度 + 总分 S~C）
   - 底部高光时刻列表 + 局外收获

2. 评分等级图标（S/A/B/C）各一个 48×48 图标

---

## 任务 8：连击链视觉（低优先级）

**逻辑已写**：`PerfectChainRewards.ts` 追踪弹反/闪避连击。`UIScene.updateIntegrationHud()` 显示连击文本。

**需要的美术**：

1. 连击链指示器图标（32×32 各一个）：
   - 铁壁连防（iron tier, 3+）：浅铜色盾牌图标
   - 无隙通明（steel tier, 5+）：银色翅膀图标
   - 天衣无缝（diamond tier, 7+）：金色光环图标

2. 在 HUD 血量条上方显示连击数 + 图标（替代当前纯文字）

---

## 任务 9：音频资源（中优先级）

所有音效触发点已经在代码中（`audio.play("soundId", ...)`）。需要你制作/收集对应的音频文件，放入 `public/assets/audio/`：

### 需要的新音效

| soundId | 触发时机 | 风格参考 |
|---------|----------|----------|
| `ultimate-tenThousandSwords` | 万剑归宗释放 | 多道剑气破空声，尖锐 + 回响 |
| `ultimate-diamondShatter` | 金刚碎岳释放 | 地面碎裂 + 低沉轰鸣 |
| `ultimate-dragonPierce` | 龙穿七星释放 | 贯穿风声 + 7 次短促命中音 |
| `ultimate-skyNetTrap` | 天罗地网释放 | 暗器破空 + 网收紧声 |
| `ultimate-venomBurst` | 万蛊噬心释放 | 虫群嗡鸣 + 爆裂声 |
| `ultimate-mercifulLight` | 普度慈航释放 | 钟声 + 治愈风铃声 |
| `nightlord-phase-inkBlade-2` | 墨刃夜枭 P2 转阶段 | 墨滴声 + 分身出现的回声 |
| `nightlord-phase-inkBlade-3` | 墨刃夜枭 P3 转阶段 | 同上但更激烈 |
| `nightlord-phase-bloodMoonGeneral-2` | 血月刀魁 P2 转阶段 | 战鼓 + 旗幡猎猎声 |
| `nightlord-phase-bloodMoonGeneral-3` | 血月刀魁 P3 转阶段 | 同上加重 |
| `nightlord-phase-bloodMoonGeneral-4` | 血月刀魁 P4 转阶段 | 同上+ 心脏跳动低频 |
| `nightlord-phase-emptyTempleAbbot-2` | 空寺无相僧 P2 转阶段 | 钟声 + 经文低吟 |
| `nightlord-phase-emptyTempleAbbot-3` | 空寺无相僧 P3 转阶段 | 钟声倒转 + 内力嗡鸣 |
| `nightlord-phase-emptyTempleAbbot-4` | 空寺无相僧 P4 转阶段 | 寂静 + 突然的金钟碎裂 |
| `clutch-heartbeat` | 残血时的心跳声 | 低沉心跳，约 480ms 间隔 |
| `chain-iron` | 弹反 3 连 | 金属碰撞递增音 |
| `chain-steel` | 弹反 5 连 | 同上更亮 + 短促回响 |
| `chain-diamond` | 弹反 7 连 | 天音 + 时间减缓感（低频拉伸） |
| `enemy-range-enter` | 敌人进入攻击范围 | 极轻的提示音（可选，避免太频繁） |
| `hybrid-activate` | 流派杂交词条激活 | 墨水滴落 + 兵器出鞘 |
| `recap-grade-S` | 结算 S 评级 | 激昂短乐句 |
| `recap-grade-A` | 结算 A 评级 | 同上稍轻 |

### 音效制作要求

- 格式：MP3 或 OGG（Web 兼容），44.1kHz，128-192kbps
- 短音效（打击、UI）：0.3~1.5 秒
- 中音效（技能释放）：1~3 秒
- 长音效（Boss 转阶段）：2~5 秒
- 所有音效需要有水墨/武侠风格的混响处理
- 文件命名：`{soundId}.mp3`（如 `ultimate-tenThousandSwords.mp3`）

---

## 任务 10：粒子系统统一（低优先级）

目前游戏中的 VFX 使用独立的 sprite 和 graphics 绘制。建议统一为粒子发射器：

1. 创建 `src/vfx/ParticlePresets.ts`，定义常用粒子预设：
   - 墨滴粒子（所有攻击命中时）
   - 剑气粒子（剑系技能）
   - 火花粒子（重击命中）
   - 治愈粒子（治疗技能）
   - 毒雾粒子（毒系技能）

2. 每种粒子预设包含：发射速率、生命周期、速度范围、alpha 渐变、缩放渐变、颜色

3. 在 `VFXManager` 中创建一个通用的 `emitParticles(preset, x, y, count)` 方法

---

## 验证方式

每完成一个任务，运行以下命令确认没有破坏代码：

```bash
npm run typecheck   # 类型检查
npm run build       # 生产构建
```

然后在浏览器中打开 `http://127.0.0.1:5173/` 手动验证视觉效果。

---

## 优先级建议

按对玩家体验的影响排序：

1. **任务 1（敌人范围光环）** — 最大影响，解决"不知道能不能打到"
2. **任务 2（攻击弧线）** — 大影响，解决"打了多大范围"
3. **任务 3（技能预览）** — 大影响，解决"技能能不能命中"
4. **任务 9（音效）** — 中影响，解决"打击感空洞"
5. **任务 4（绝学特效）** — 中影响，高光时刻需要
6. **任务 5（Boss 演出）** — 中影响，终战高潮需要
7. **任务 6（残血反馈）** — 小影响，紧张感
8. **任务 7-8-10** — 锦上添花，不紧急

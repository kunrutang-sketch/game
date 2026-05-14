# 集成提示词——抛给 GPT/Codex 用

> 项目：墨影江湖 (Ink-Wuxia Roguelite)
> 位置：D:\AI项目\game
> 技术栈：Vite + TypeScript + Phaser 3
> 先跑通这些命令确认环境正常：`npm run typecheck` / `npm test` / `npm run build`

---

## 背景

我已经把 6 个上瘾系统的**纯逻辑代码**写完了（都在 `src/` 下），每个系统都有对应的测试文件。你现在要做的是**把这些逻辑接入主游戏循环**，让它们真正跑起来。

核心原则：
- 尽量不改 `src/entities/Player.ts` 的核心物理移动
- 尽量不改 `src/scenes/GameScene.ts` 的主循环结构，只在现有钩子点插入调用
- 不改 `src/server/AuthoritativeMatch.ts`
- 不改任何美术资源目录 (`public/assets/`)

---

## 第一步：接入触发型武学顿悟 (TriggerInsights)

**文件位置**：`src/combat/TriggerInsights.ts`

这个系统定义了 12 个"触发型顿悟"，它们不是纯数值加成，而是改变行为。每个触发型顿悟依赖一个基础顿悟被选中后才生效。

**需要在 GameScene 里做的事：**

1. 导入：
```ts
import { isTriggerInsightBase, getTriggerInsightForBase, resolveTriggerInsightParams } from "../combat/TriggerInsights";
```

2. 在玩家选择顿悟后（`applyMartialInsightState` 调用附近），记录激活的触发型顿悟列表。存到 `this.player` 或一个新字段里，比如：
```ts
this.activeTriggers: TriggerInsightConfig[] = [];
// 每次选完顿悟后刷新：
this.activeTriggers = this.player.martialInsights
  .filter(isTriggerInsightBase)
  .map(id => getTriggerInsightForBase(id))
  .filter(Boolean) as TriggerInsightConfig[];
```

3. 在对应的战斗事件处检查触发：

- **轻击第三段**（`onLightCombo3`）：找到轻击 combo 计数 ≥3 的地方，检查 `activeTriggers` 里有没有 `triggerType === "onLightCombo3"` 的（`bladeWave`），如果有则额外生成一个剑气投射物
- **闪避后**（`onDodgeWindow`）：在闪避逻辑完成后，检查 `snowStep`，如果有则给玩家一个 1.5 秒的重击前摇减半 buff
- **完美弹反后**（`onPerfectParry`）：检查 `returningWind`，有则下次轻击 arc 设为 360
- **影步穿过敌人**（`onShadowStepTrail`）：检查 `shadowTrail`，有则在穿过位置生成持续伤害区域
- **连续命中 4 次**（`onConsecutiveHit`）：检查 `shatterCombo`，有则第 5 次攻击暴击率 = 100%
- **残血格挡**（`onLowHealthBlock`）：检查 `bloodStand`，有且血量 <30%，格挡不消耗架势
- **异常状态结束**（`onStatusSpread`）：检查 `venomChain`，有则在异常结束时传染最近敌人
- **铁壁反击**（`onGuardCounter`）：检查 `ironThorns`，有则铁壁期间被击中自动反伤
- **反击命中**（`onRiposteKill`）：检查 `dragonTail`，有则闪避冷却退款 3 秒
- **弹反窗口**（`onCounterWindow`）：检查 `flawlessRiposte`，有则完美弹反窗口 +160ms
- **敌人硬直**（`onEnemyStagger`）：检查 `predatorPounce`，有则对硬直敌人伤害 ×1.45
- **释放技能后**（`onSkillCast`）：检查 `inkEcho`，有则短暂获得内力技伤害加成

每个触发器的参数在 `resolveTriggerInsightParams(config)` 里拿，不要硬编码数值。

---

## 第二步：接入流派杂交奖励 (HybridInsights)

**文件位置**：`src/combat/HybridInsights.ts`

当玩家顿悟跨越两个流派时，自动激活杂交词条。纯计算系统，接入最简单：

1. 导入：
```ts
import { detectActiveHybrids, getActiveHybridEffects, getHybridHints } from "../combat/HybridInsights";
```

2. 在选完顿悟后调用 `detectActiveHybrids(this.player.martialInsights)`，把激活的杂交词条存起来。

3. 杂交词条的特殊效果 `hybridSpecial` 需要在战斗中实现：
   - `dodgeAttackRangeDouble`：闪避后首次轻击范围翻倍
   - `heavyQiDrainBonus`：重击消耗内力造成等额额外伤害
   - `poiseRegenRangeBonus`：架势恢复期间枪击范围 +40%
   - `guardHealOnBlock`：格挡成功回复少量生命
   - `backstabPoison`：从敌人背后攻击附加中毒
   - `healSlowField`：使用药品时释放减速力场

4. 在路线选择 UI 中显示 `getHybridHints` 返回的提示（如"再选身法系可触发「游龙点水」"）。

---

## 第三步：接入绝学系统 (UltimateSkills)

**文件位置**：`src/combat/UltimateSkills.ts`

每个流派有一个绝学大招，需要充能后才能释放。

**需要做的：**

1. 在 Player 状态里加一个 `ultimateState: UltimateState` 字段。初始化用 `createUltimateState(maxCharge)`，其中 maxCharge 从 `getUltimateForSect(player.sectId)!.maxCharge` 获取。

2. 在对应事件触发充能：
   - **游侠剑路** (wanderingSword)：弹反成功 → `addUltimateCharge`
   - **铁寺刀路** (ironTemple)：累计受伤达 60% 最大血量 → `addUltimateCharge`（需要追踪累计受伤量）
   - **云步枪路** (cloudStep)：闪避穿过敌人 → `addUltimateCharge`
   - **唐门暗器** (tangMechanism)：保持 4 秒不受伤害 → 需要一个计时器
   - **五毒蛊术** (fiveVenom)：施加异常状态 → `addUltimateCharge`
   - **慈航医宗** (lotusHealer)：使用药品或治疗队友 → `addUltimateCharge`

3. 绑定一个输入键（建议键盘 R 键或手柄特殊键）来释放绝学。释放时：
   - 检查 `isUltimateOnCooldown`，在冷却中不能放
   - 调用 `consumeUltimate(state, nowMs)`
   - 根据 `getUltimateForSect(sectId)` 的 config 执行对应效果：
     - `tenThousandSwords`：在玩家面前扇形区域生成多道剑气投射物
     - `diamondShatter`：给玩家霸体 buff + 重击范围×3，持续 2.4s
     - `dragonPierce`：沿朝向发射贯穿投射物，命中后追击一段
     - `skyNetTrap`：全场范围减速 + 中毒效果
     - `venomBurst`：引爆所有敌方异常状态，每层额外伤害
     - `mercifulLight`：大范围治疗 + 清除玩家异常 + 短暂无敌

4. **HUD 显示**：在 UIScene 的 `HudState` 里增加：
   - 绝学图标（根据 sect 不同）
   - 充能进度条 (`getUltimateChargeRatio`)
   - 冷却倒计时 (`isUltimateOnCooldown`)
   - 充能条件文字提示

5. **绝学释放时的视觉事件**（你需要在 GameScene 里触发，实际视觉效果你自己做）：
   - 屏幕短暂墨染（0.3-0.5s 黑色半透明 overlay）
   - 绝学名称大字浮现在屏幕中央（如"万剑归宗"）
   - 专属音效（soundId 用 `ultimate-{ultimateId}`）
   - 释放期间时间减缓到 0.3x（单机模式）

---

## 第四步：接入残血反馈 (ClutchFeedback)

**文件位置**：`src/combat/ClutchFeedback.ts`

最轻量的改动。

1. 在 GameScene 的 update 循环里（每帧）调用：
```ts
this.clutchState = updateClutchState(this.clutchState, this.player.health / this.player.maxHealth, this.time.now);
```

2. 当 `isClutchActive(this.clutchState)` 为 true 时：
   - 叠加红色脉动到屏幕边缘（用 `this.clutchState.healthPulseIntensity` 控制透明度）
   - 播放心跳音效（间隔约 480ms，用心跳相位控制）
   - 将 `getClutchBonuses` 里的加成应用到战斗计算（移速+5%、伤害+10%、弹反窗口+33ms）

3. 心血回流到正常时需要平滑过渡（不要突然消失）。

---

## 第五步：接入完美连击链 (PerfectChainRewards)

**文件位置**：`src/combat/PerfectChainRewards.ts`

1. 在完美弹反成功时调用 `recordPerfectParry(this.chainState, this.time.now)`
2. 在完美闪避成功时调用 `recordPerfectDodge(this.chainState, this.time.now)`
3. 每帧调用 `decayChains(this.chainState, this.time.now)` 让超时的链断掉

4. 当 `isChainSpecialActive` 返回 true 时：
   - Steel 层（5 连）：下一次重击不消耗架势
   - Diamond 层（7 连）：触发 2 秒时间减缓

5. HUD 显示：
   - 当前连击数和层级标签（铁壁连防 / 无隙通明 / 天衣无缝）
   - 连击链快断时有视觉警告

---

## 第六步：接入夜主机制 (NightlordMechanics)

**文件位置**：`src/game/NightlordMechanics.ts`

1. 在夜主战开始时（进入 nightlord phase），根据 `nightlordId` 获取对应的 `NightlordMechanicConfig`：
```ts
const mechanic = getNightlordMechanic(nightlordId);
```

2. 实现三个机制：

**墨刃夜枭 - 墨影分身 (shadowClone)**：
- Boss 进入 P2 时生成一个分身（clone），位置在玩家背后 200px
- 分身使用相同的 Boss 精灵但半透明（alpha 0.6）
- 分身和真身共享血条（伤害其中任何一个都扣 Boss 血量）
- 分身释放剑气（远程投射物），真身突进攻击（近战）
- 分身有独立血量（Boss 血量的 35%），被击杀后 P2 结束进入 P3

**血月刀魁 - 血祭军旗 (bloodSacrifice)**：
- Boss 进入 P2 时召唤 3 个血旗护卫（使用 brute 的精灵，红色 tint）
- 护卫存活期间 Boss 获得 65% 减伤（`sacrificeDamageReduction`）
- 击杀所有护卫后，Boss 进入破绽状态 10 秒（受伤 ×1.5、架势伤害 ×1.5）
- P3/P4 继续此机制，但护卫数量和强度递增

**空寺无相僧 - 空禅封脉 (skillSeal)**：
- Boss 进入 P2 时随机封印玩家 1 个技能槽
- 被封印的技能槽变灰不可用，HUD 显示"封印"图标
- 玩家需要完成 2 次完美弹反或完美闪避来突破封印
- 破封后 Boss 进入长破绽 6 秒，被封印的技能冷却重置
- P3/P4 继续此机制，可能封印更多槽位

3. **转阶段演出**：每次夜主转阶段时：
   - 使用 `getNightlordPhaseTransition(nightlordId, phase)` 获取演出配置
   - 显示 `transitionLabel` 大字标题在画面中央（如"墨影乍现"、"血旗招展"）
   - 显示 `transitionSubtitle` 副标题
   - 持续 `durationMs` 毫秒，期间 Boss 无敌、画面有对应滤镜
   - 播放转阶段音效（soundId 用 `nightlord-phase-{nightlordId}-{phase}`）

---

## 第七步：接入结算系统 (RunRecap + RunScoring)

**文件位置**：`src/game/RunRecap.ts`、`src/game/RunScoring.ts`

1. 在每局结束时（`checkWaveClear` 触发 cleared 或 `endRunDefeated` 触发 defeated），收集以下数据：
```ts
const scoreInput: RunScoreInput = {
  totalDamageDealt: this.nightlordCombatStats.totalDamageDealt,
  criticalHitCount: /* 从战斗统计中获取 */,
  skillHitRate: /* 技能命中次数 / 技能使用次数 */,
  damageTaken: /* 累计受伤量 */,
  nearDeathCount: /* 血量低于 25% 的次数 */,
  effectiveBlockRate: /* 有效格挡次数 / 格挡尝试次数 */,
  perfectDodgeCount: /* 完美闪避次数 */,
  dodgeSuccessRate: /* 成功闪避次数 / 闪避尝试次数 */,
  distanceMoved: /* 累计移动距离 */,
  insightSynergyCount: this.player.martialInsights.length,
  hybridActiveCount: this.activeHybrids.length,
  routeCompletionCount: this.runState.encounterIndex,
  totalRoutes: RunEncounterCount,
  nightlordDefeated: cleared,
  totalTimeMs: this.time.now,
};
```

2. 调用 `computeRunScore(scoreInput)` 获得 S/A/B/C 评分。

3. 调用 `buildRunRecapData(...)` 生成本局回顾数据。

4. **结算 UI**（需要在 UIScene 里新增或替换现有结算显示）：
   - 显示构筑回顾图（参考 `ADDICTION_LOOP_PLAN.md` 里的 ASCII 布局）
   - 显示评分：输出/生存/机动/构筑 四个维度 + 总分 S~C
   - 如果是失败局，显示失败叙事的叙事文本（`deathNarrative`）
   - 显示下一局建议（`nextRunSuggestion`）
   - 显示局外收获（`relicProgress` + `earnedRelics`）
   - 显示高光时刻列表
   - 显示"再来一局"按钮（点击直接重启）

5. 调用 `recordRunToHistory(...)` 记录本局（异步社交数据）。

---

## 第八步：接入异步社交 + 协同奖励

**文件位置**：`src/game/AsyncSocial.ts`、`src/game/CoopSynergyRewards.ts`

**异步社交**：
1. 每局结束后调用 `recordRunToHistory(localRunRecord)`
2. 在角色选择界面或标题界面调用 `computeAsyncSocialStats()` 显示：
   - 本地通关率
   - 最常用顿悟
   - 最常用路线
   - 通关流派偏好
   - 本周挑战和完成状态
   - 本地通关排名（前 10）

**协同奖励**（仅联机模式）：
1. 检测协同事件：
   - `protectAlly`：队友残血时你挡下攻击（在伤害计算处判断）
   - `simultaneousHit`：两人同时命中同一敌人（时间窗口 ±200ms）
   - `ultimateNearby`：队友放绝学时你在 400px 范围内
   - `reviveAlly`：你扶起倒地队友
2. 触发时调用 `recordCoopEvent`，并给双方施加对应 buff（`getCoopAllyReward` / `getCoopSelfReward`）
3. 结算时显示协同总分和最佳搭档动作

---

## 第九步：HUD 整体调整 (UIScene.ts)

需要在现有 HUD 基础上新增以下 UI 元素：

1. **绝学栏**：左下角，充能进度条 + 图标 + 快捷键提示
2. **连击链指示器**：在血量条上方，显示当前弹反/闪避连击数和层级
3. **残血脉动覆盖层**：全屏半透明红色 overlay，透明度随 `clutchState.healthPulseIntensity` 变化
4. **夜主机制指示器**：Boss 战期间显示当前机制说明（如"血旗护卫 x3：Boss 减伤 65%"/"技能封印中：完美弹反 ×2 破封"）
5. **转阶段标题**：Boss 转阶段时的大字浮现动画
6. **周挑战标记**：在结算界面显示本周挑战是否完成

---

## 验证清单

每做完一步，跑这些命令确认：

```bash
npm run typecheck     # 类型检查通过
npm test              # 所有测试通过（当前基线 621 tests）
npm run build         # 生产构建通过
```

跑完后打开浏览器 `http://127.0.0.1:5173/` 手动验证：
1. 选顿悟时能看到触发型顿悟的提示
2. 触发型顿悟效果能在战斗中看到
3. 流派杂交词条激活时 HUD 有提示
4. 绝学充能条在战斗中变化
5. 释放绝学有视觉效果
6. 残血时有红色脉动边缘
7. 连续弹反/闪避有连击显示
8. 夜主转阶段有标题动画
9. 结算有评分、回顾、失败叙事
10. 失败后想再开一局

---

## 注意事项

- 所有新文件的位置保持不变，不要移动
- 如果需要新增 Player 字段，放在一个新 interface 里而不是改 Player 类
- 战斗中的性能敏感操作（如每帧检查触发器）尽量用简单的布尔/数字判断，避免每帧查数组
- 联机相关的协同检测只在 `this.isNetworkPlaytestMode()` 为 true 时执行
- 本地存储相关操作（AsyncSocial）需要 try-catch 包裹，防止 localStorage 不可用时报错

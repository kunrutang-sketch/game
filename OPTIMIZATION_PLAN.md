# 墨影江湖 — 优化与发展计划

## 项目概述

- **项目名**: ink-wuxia-brawler (墨影江湖)
- **类型**: 武侠水墨风格动作格斗游戏
- **技术栈**: TypeScript + Phaser 3 + Vite
- **当前版本**: 0.1.0 (早期原型)

---

## P0 — 必须立即完成

### 1. 音效系统

**问题**: 游戏完全没有声音，这是最大的体验短板。

**实施方案**:
- [ ] 1.1 安装 Howler.js 音频库 (`npm install howler`)
- [ ] 1.2 创建 `src/audio/AudioManager.ts` 统一管理音效
- [ ] 1.3 程序化生成音效（使用 Web Audio API 合成，保持零外部资源理念）
  - 挥剑破风声 (whoosh)
  - 命中闷响 (impact)
  - 格挡金属声 (parry)
  - 闪避衣袂声 (dash)
  - 墨点飞溅声 (ink-drop)
  - 内力爆发低频轰鸣 (qi-burst)
  - 架势破碎声 (poise-break)
  - 敌人死亡声 (enemy-death)
  - 玩家受伤声 (player-hurt)
- [ ] 1.4 在 GameScene 各动作点接入音效调用
- [ ] 1.5 添加背景音乐（古琴/箫风格，程序化生成或使用免费素材）
- [ ] 1.6 在 UIScene 添加音量控制按钮

**涉及文件**:
- 新增: `src/audio/AudioManager.ts`
- 修改: `src/scenes/GameScene.ts`, `src/scenes/UIScene.ts`, `src/main.ts`

---

### 2. 对象池优化

**问题**: 墨点、斩痕、残影等特效每次 new + destroy，频繁 GC 造成卡顿。

**实施方案**:
- [ ] 2.1 创建 `src/utils/GameObjectPool.ts` 通用对象池
- [ ] 2.2 对以下高频特效使用对象池:
  - `ink-dot` (墨点飞溅，内力技一次产生16个)
  - `ink-slash` (斩击痕迹，每次攻击1个)
  - 残影 (afterimage，每次闪避1个)
  - 格挡墨迹弧 (guard ink，持续格挡时高频产生)
  - 浮动文字标记 (stagger mark, counter text)
- [ ] 2.3 在 BootScene 中预创建池对象
- [ ] 2.4 替换 GameScene 中所有 `this.add.xxx() + tween + destroy` 模式为 `pool.acquire() + tween + pool.release()`

**涉及文件**:
- 新增: `src/utils/GameObjectPool.ts`
- 修改: `src/scenes/BootScene.ts`, `src/scenes/GameScene.ts`

---

## P1 — 核心体验提升

### 3. 连招系统

**问题**: 轻击/重击是独立动作，缺乏连招衔接，操作深度不足。

**实施方案**:
- [ ] 3.1 定义连招树数据结构:
  ```
  轻击 → 轻击 → 轻击 (三连斩, 伤害递增 15/18/22)
  轻击 → 重击 (挑斩, 伤害32, 击飞效果)
  重击 → 轻击 (劈斩, 伤害28, 范围更大)
  ```
- [ ] 3.2 在 Player 中添加 `comboCount` 和 `comboWindow` 字段
- [ ] 3.3 攻击结束后开启连招窗口 (~300ms)，窗口内输入自动衔接下一招
- [ ] 3.4 连招窗口外输入重置 comboCount
- [ ] 3.5 连招越高，伤害加成越大 (1.0 → 1.1 → 1.2)
- [ ] 3.6 在 UIScene 显示连招计数器
- [ ] 3.7 连招切换时产生不同水墨特效（第三击特效更华丽）

**涉及文件**:
- 修改: `src/scenes/GameScene.ts` (Player类, playerAttack方法)
- 修改: `src/scenes/UIScene.ts` (连招计数器UI)

---

### 4. 完善玩家架势系统

**问题**: 玩家架势归零后直接判定死亡 (poise <= -24)，机制不公平且不有趣。

**实施方案**:
- [ ] 4.1 玩家架势归零时进入"破"状态（类似敌人 stagger）:
  - 短暂眩晕 600ms，无法操作
  - 头顶浮现"破"字标记
  - 画面微震
- [ ] 4.2 "破"状态结束后架势恢复到 30%
- [ ] 4.3 移除 `poise <= -24` 的直接死亡判定
- [ ] 4.4 架势条在低于 30% 时闪烁预警（UIScene 中添加 tween）
- [ ] 4.5 玩家在"破"状态下受到攻击伤害 +30%

**涉及文件**:
- 修改: `src/scenes/GameScene.ts` (resolveEnemyHit方法, Player类添加stagger状态)
- 修改: `src/scenes/UIScene.ts` (架势条闪烁)

---

### 5. 代码架构重构

**问题**: GameScene.ts 单文件 510 行承担所有逻辑，难以维护和扩展。

**实施方案**:
- [ ] 5.1 提取游戏配置 `src/config/GameConfig.ts`:
  - 玩家属性 (health, qi, poise, speed)
  - 攻击参数 (lightAttack, heavyAttack, qiAttack)
  - 敌人配置 (raider, brute 属性)
  - 波次配置 (waves 数组)
  - 竞技场配置 (尺寸)
- [ ] 5.2 提取战斗解析器 `src/combat/CombatResolver.ts`:
  - resolvePlayerHit()
  - resolveEnemyHit()
  - damageEnemy()
  - 格挡/弹反判定逻辑
- [ ] 5.3 提取特效管理器 `src/vfx/VFXManager.ts`:
  - showSlash()
  - addInkDrop()
  - addInkBurst()
  - addAfterImage()
  - addGuardInk()
  - addStaggerMark()
  - showCounterText()
- [ ] 5.4 提取敌人 AI `src/ai/EnemyAI.ts`:
  - updateEnemies()
  - 各状态行为 (chase, windup, strike, recover, stagger)
- [ ] 5.5 Player 和 Enemy 类移至 `src/entities/` 目录
- [ ] 5.6 GameScene 瘦身为场景编排器，调用各模块

**涉及文件**:
- 新增: `src/config/GameConfig.ts`, `src/combat/CombatResolver.ts`, `src/vfx/VFXManager.ts`, `src/ai/EnemyAI.ts`
- 新增: `src/entities/Player.ts`, `src/entities/Enemy.ts`
- 修改: `src/scenes/GameScene.ts` (大幅精简)

---

## P2 — 内容与体验扩展

### 6. 敌人 AI 多样化

**问题**: 所有敌人都是相同的 chase→windup→strike→recover 循环。

**实施方案**:
- [ ] 6.1 raider (轻装贼) 增强:
  - 侧翼包抄: 不直线追踪，而是绕到玩家侧/后方
  - 假动作: 偶尔 windup 后取消攻击，重新 chase
  - 被击中后快速后撤
- [ ] 6.2 brute (重装力士) 增强:
  - 蓄力重砸: 更长 windup (1200ms) 但更大范围和伤害
  - 霸体状态: 攻击中不会被轻击打断（仅重击/内力技可打断）
  - 跺地冲击波: 近距离范围攻击
- [ ] 6.3 新增 archer (弓手) 敌人类型:
  - 保持距离，远程射箭攻击
  - 箭矢为飞行物体，可被格挡/闪避
  - 近身时后撤
- [ ] 6.4 新增 assassin (刺客) 敌人类型:
  - 隐身接近（alpha 渐变）
  - 突然现身偷袭（短 windup + 快 strike）
  - 攻击后立即后撤隐身

**涉及文件**:
- 修改: `src/entities/Enemy.ts`, `src/ai/EnemyAI.ts`
- 新增: `src/entities/Archer.ts`, `src/entities/Assassin.ts`

---

### 7. 更多波次与 Boss 战

**问题**: 3 波内容偏少，通关时间短，缺乏高潮。

**实施方案**:
- [ ] 7.1 扩展到 6 波:
  - 第1波: 3 raider (教学)
  - 第2波: 2 raider + 1 brute
  - 第3波: 2 raider + 2 brute
  - 第4波: 4 raider + 1 brute + 1 archer
  - 第5波: 2 brute + 2 archer + 1 assassin
  - 第6波: Boss 战
- [ ] 7.2 Boss 敌人类型:
  - 大型容器 (scale 1.8x)
  - HP 300, 架势 150
  - 多阶段: HP>60% 阶段1, HP>30% 阶段2, HP<=30% 狂暴
  - 阶段1: 普通攻击 + 偶尔冲击波
  - 阶段2: 攻击加速 + 召唤1个 raider
  - 狂暴: 全属性提升 + 红色闪烁 + 连续攻击
- [ ] 7.3 Boss 血条在屏幕顶部显示

**涉及文件**:
- 修改: `src/config/GameConfig.ts`, `src/scenes/GameScene.ts`
- 新增: `src/entities/Boss.ts`

---

### 8. 屏幕特效增强

**问题**: 缺乏打击感和战斗氛围的视觉表现。

**实施方案**:
- [ ] 8.1 Hit Stop (时间减速):
  - 重击命中时短暂时间减速 (80ms, timeScale=0.2)
  - 击杀敌人时更长减速 (150ms, timeScale=0.1)
- [ ] 8.2 墨色溢出:
  - 重击命中时画面轻微偏色 (后处理 shader 或 camera tint)
  - 持续 200ms 后恢复
- [ ] 8.3 低血量警告:
  - HP < 30% 时画面边缘渐晕变红
  - 使用 Graphics 绘制边缘渐变遮罩
  - HP 越低红色越深
- [ ] 8.4 内力技黑白化:
  - 释放内力技时短暂 (300ms) 画面去饱和
  - 使用 camera tint 实现近似效果
- [ ] 8.5 刀刃拖尾:
  - 攻击时刀刃留下弧形光尾
  - 使用 Graphics 绘制渐变弧线

**涉及文件**:
- 修改: `src/vfx/VFXManager.ts`, `src/scenes/GameScene.ts`

---

## P3 — 长期发展

### 9. 多场景/关卡系统

**实施方案**:
- [ ] 9.1 创建场景管理器 `src/scenes/SceneManager.ts`
- [ ] 9.2 竹林场景 (当前): 基础关卡
- [ ] 9.3 寒潭月夜: 冰面场景，移动有惯性滑行
- [ ] 9.4 烈焰熔炉: 场景中有火焰陷阱区域
- [ ] 9.5 云海剑阁: 多层平台，有高低差
- [ ] 9.6 每个场景有独特的环境交互机制和视觉风格
- [ ] 9.7 场景间过渡动画 (水墨晕染转场)

---

### 10. 移除 ts-nocheck，恢复类型安全

**实施方案**:
- [ ] 10.1 移除所有文件头部的 `// @ts-nocheck`
- [ ] 10.2 为 Player/Enemy 提取正式接口定义
- [ ] 10.3 修复 Phaser 类型引用，使用官方 @types/phaser 或 phaser 自带类型
- [ ] 10.4 移除自定义 `phaser-shim.d.ts`
- [ ] 10.5 修复所有类型错误
- [ ] 10.6 启用严格模式下的 noUnusedLocals/noUnusedParameters

---

### 11. 输入系统改进

**实施方案**:
- [ ] 11.1 支持手柄/控制器输入 (Phaser Gamepad API)
- [ ] 11.2 键位自定义设置 (localStorage 持久化)
- [ ] 11.3 移动端触控适配: 虚拟摇杆 + 攻击/闪避按钮
- [ ] 11.4 创建 `src/input/InputManager.ts` 统一管理

---

### 12. 成长系统

**实施方案**:
- [ ] 12.1 波次间休息阶段: 恢复部分气血
- [ ] 12.2 选择强化: +攻击 / +架势 / +内力恢复速度 (三选一)
- [ ] 12.3 简单 Rogue-like 元素: 每局随机获得一个"墨印"被动增益
- [ ] 12.4 localStorage 存储最高通关波次

---

## 实施顺序

```
Phase 1 (P0): 音效系统 → 对象池
Phase 2 (P1): 代码重构 → 连招系统 → 玩家架势完善
Phase 3 (P2): 敌人AI → 更多波次/Boss → 屏幕特效
Phase 4 (P3): 多场景 → 类型安全 → 输入系统 → 成长系统
```

> 重构优先于新功能：先完成代码架构重构 (5)，再实施连招 (3) 和架势 (4)，
> 这样新功能在清晰的架构上开发，避免在混乱代码上堆叠。

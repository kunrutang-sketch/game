# 商业级打磨一次性补强计划

目标：把当前“能玩、能复盘”的版本继续推向“每局有差异、终战有高潮、打完想再开”的状态。本轮不使用图片生成，不使用 `OPENAI_API_KEY`，不创建 `.env.local`，不调用 OpenAI API，不安装 OpenAI SDK。

## 1. 路线战斗变体

- 同一条路线在不同 seed / 更次中出现不同阵型变体。
- 变体必须影响实际敌人站位，而不是只改文案。
- 路线选择预览、HUD、`render_game_to_text` 都能读到变体标签。

## 2. 夜主高潮阶梯

- 夜主转阶段从“提示”升级为“阶段高潮卡”：标题、规则变化、下一拍行动。
- 维持当前 HUD 清爽度，减少调试感，让玩家一眼知道该躲、该清场还是该抢破绽。

## 3. 长期追求回流

- 长期目标不只显示进度，还要说明下一把为什么值得开。
- 结算面板继续承接长期追求、奖励预期和本地履历。

## 4. 奖励与路线承诺更清楚

- 路线预览和奖励选择突出“选它会改变什么、放弃什么”。
- 下一局建议结合门派契合、路线压力、夜主增援，形成更明确回流理由。

## 5. 验证闭环

- 为路线变体、长期追求、下一局建议补单测。
- 跑 `typecheck`、目标测试、`build`。
- 用 `develop-web-game` Playwright 跑实际画面烟测并检查截图。
## 2026-05-04 完成记录

- 路线战斗变体、夜主转阶段细节、长期追求提示、路线/奖励承诺展示已接入。
- 追加商业级 UI 收尾：
  - 门派选择页隐藏战斗资源 HUD。
  - 整装出发面板在 720p 不再裁掉标题和出发按钮。
  - 紧凑 HUD 下缩短身份、打法、长期目标文字。
  - 待机/整装阶段隐藏本地模拟和地图线索调试感文本，只在路线/战斗阶段显示。
- 验证通过：`npm.cmd run typecheck`、目标单测 4 files / 19 tests、`npx.cmd prettier --check src\scenes\UIScene.ts src\combat\WaveManager.ts`、`npm.cmd run build`。
- develop-web-game Playwright 实机截图：
  - `output/commercial-polish-client-after-hud-fix/shot-9.png`
  - `output/commercial-polish-enter-run-after-panel-trim/shot-0.png`
  - `output/commercial-polish-start-run-after-compact-hud/shot-0.png`
- 本轮没有用图片生成，也没有使用 `OPENAI_API_KEY`、`.env.local`、OpenAI API 或 OpenAI SDK。

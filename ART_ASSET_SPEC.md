# 美术资源规范

## 角色序列图

- 目录：`public/assets/characters/player/`
- 单帧：`128x128`
- 背景：透明
- 方向：`down`、`downRight`、`right`、`upRight`、`up`、`upLeft`、`left`、`downLeft`
- 动作：`idle`、`run`、`lightAttack`、`heavyAttack`、`hurt`、`death`
- 命名：`player_<action>_<direction>.png`
- 示例：`player_light_attack_down_right.png`

## 帧数

- `idle`: 4
- `run`: 8
- `lightAttack`: 6
- `heavyAttack`: 8
- `hurt`: 3
- `death`: 8

## 角色变体

每个角色需要独立 manifest，`variant` 字段必须等于角色 id。当前固定 6 个角色：

- `default`
- `female`
- `monk`
- `nun`
- `tangmen`
- `wudu`

## 接入校验

开发环境控制台可用：

```js
window.__inkWuxiaLab.getArtAssetSpecSummary();
window.__inkWuxiaLab.copyArtAssetSpec();
```

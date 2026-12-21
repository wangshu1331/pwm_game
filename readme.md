# 星穹突围 · Skybound Arcade

一款原创竖版像素街机飞行射击小游戏。纯静态网页，零依赖、零构建、离线可玩。

**在线试玩**：https://wbapp-jt1xkobngvc5qqikci3jn4.apps.workbuddy.host/?sharecode=SLHHIIGBKA

## 玩法

- **三架战机**：游隼（均衡）、闪刃（高速）、磐石（重装），速度、弹道与受击体积各不相同
- **四段空域**：晨曦外环 → 紫雾云廊 → 琥珀陨带 → 赤曜核心，每段有独立波次编排与 Boss
- **Boss 二阶段**：血量过半后弹幕加密并召唤护卫
- **蓄力追踪弹**：按住主炮蓄力，松开释放追踪弹
- **超载冲击**：清空敌弹并对范围内敌人造成伤害
- **擦弹**：贴近敌弹获得额外分数
- **连击倍率**：连续击坠提升得分倍率，最高 ×2
- **掉落道具**：火力强化 / 护盾脉冲 / 机体修复 / 星尘

## 操作

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | `WASD` / 方向键 | 按住画面拖动 |
| 射击 / 蓄力 | `J` / `Space` | 按住「主炮」按钮 |
| 超载冲击 | `K` / `Shift` | 点「超载冲击」 |
| 暂停 | `P` / `Esc` | — |
| 音效开关 | `M` | 右上角喇叭按钮 |

## 本地运行

直接双击 `index.html` 即可，无需安装任何东西。

也可以用本地服务器：

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

## 项目结构

```
index.html   页面结构、菜单、HUD、飞行手册
style.css    响应式布局（桌面三栏 / 手机单栏）、触屏按钮
game.js      全部游戏逻辑：渲染、音效合成、敌机 AI、弹幕、碰撞、存档
```

## 技术说明

- 美术全部由 Canvas 2D 程序化绘制（多边形 + 硬边像素色块），无任何图片素材
- 音效与 BGM 由 WebAudio 实时合成，无任何音频文件
- 最高分、选机、连击记录保存在 localStorage
- 坐标系统固定 540×900，Canvas 按 devicePixelRatio 缩放，CSS 用 `aspect-ratio` 适配

## 兼容性

桌面端（Windows / macOS / Linux）与移动端（iOS Safari、Android Chrome）均可运行。
需要支持 `CanvasRenderingContext2D.roundRect()` 的浏览器（Chrome 99+ / Safari 16+ / Firefox 112+）。

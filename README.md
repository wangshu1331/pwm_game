# pwm_game · 小游戏合集

一些纯静态、可离线打开的小游戏。每个游戏一个子目录，互不干扰。

**合集首页（一个入口玩全部）**：[进入 pwm_game 小游戏合集](https://wbapp-trttr1eckgurdtoa1wzi5c.app.workbuddy.cc/?sharecode=MUXZPGR2JC)（也可直接双击根目录 `index.html` 离线打开）

## 游戏列表

| 游戏 | 目录 | 简介 | 在线试玩 |
| --- | --- | --- | --- |
| 星穹突围 · Skybound | [`skybound/`](skybound/) | 竖版像素街机飞行射击：三架战机、四段空域、Boss 战、自动开火、八种数字道具武器（脉冲/散弹/激光/追踪导弹/旋转弹/火焰弹/冰冻弹/雷电弹，各自独立等级，每吃一个升一级） | [点此试玩](https://wbapp-jt1xkobngvc5qqikci3jn4.apps.workbuddy.host/?sharecode=SLHHIIGBKA) |
| 猫猫连连看 · Meow Link | [`meowlink/`](meowlink/) | 国内猫种主题连连看：寻找中华田园猫、橘猫、狸花猫等相同图案，在不超过两次转弯的路线中消除牌面，填写昵称后挑战八关并记录本机最高分 | [开始游戏](meowlink/) |
| 猫猫喂食站 · Meow Meal Station | [`emberwatch/`](emberwatch/) | 猫猫主题肉鸽塔防：用粮碗、冻干、鱼干、鸡胸肉投喂猫猫和偶尔来蹭饭的奇怪小动物，守护四处喂食站共二十波，并挑选随机零食强化 | [开饭啦](https://app.example/) |
| 霓虹贪吃蛇 · Neon Snake | [`snake/`](snake/) | Phaser 网格贪吃蛇，支持方向键、WASD、手机滑动和本机最高分 | [开始游戏](snake/) |

## 怎么玩

每个游戏都可以直接双击该目录下的 `index.html` 打开，不需要安装、不需要联网。

也可以起一个本地服务器，在根目录运行：

```bash
python3 -m http.server 8000
# 然后访问 http://localhost:8000/ 查看合集首页
```

## 目录结构

```text
pwm_game/
├── index.html         合集首页（四个游戏入口）
├── README.md          本文件与游戏入口索引
├── skybound/          星穹突围 · 竖版像素街机飞行射击
│   ├── index.html
│   ├── style.css
│   ├── game.js
│   └── readme.md
├── emberwatch/        猫猫喂食站 · 肉鸽塔防
│   ├── index.html
│   ├── style.css
│   ├── game.js
│   └── readme.md
├── meowlink/          猫猫连连看 · Meow Link
└── snake/             霓虹贪吃蛇 · Phaser
    ├── index.html
    ├── style.css
    ├── game.js
    └── vendor/        Phaser 与许可证
```

## 新增游戏约定

- 在根目录新建一个游戏子目录，例如 `snake/`、`tetris/`
- 目录内放 `index.html`（入口）、`readme.md`（玩法说明），以及需要的脚本和样式
- 在本文档的「游戏列表」表格里加一行

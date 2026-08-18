# 《第101种理由》—— 七夕献礼 · 2.5D 恋爱叙事游戏

一个数据驱动的网页叙事游戏。玩家点击推进剧情，部分节点出现双选项，**人物以 AI 生成立绘呈现，部分场景用 CSS 3D 做"半立体叙述"**。剧情改编自同名的 9 段爱情故事（青春暗恋 / 重逢 / 牺牲 / 执念 / 坚守 / 真实 / 圆满），面向 **七夕（农历七月初七）** 上线。

- 类型：2.5D 叙事视觉游戏
- 预计时长：20–30 分钟
- 运行平台：**安卓浏览器 + Windows 浏览器**（响应式，跨双端）
- 完全离线，双击即玩

---

## 一、如何运行

### 方式 A（推荐）：单文件直接玩

`dist/game.html` 是把所有 CSS、剧本、引擎、背景图、AI 立绘、配音**全部内联进一个文件**的成品。直接双击用浏览器打开即可，无需服务器、无需联网。

### 方式 B：本地静态服务器（开发用，可热改剧本）

```bash
cd love101
python -m http.server 8080
# 浏览器打开 http://localhost:8080
```

也可以直接双击 `index.html`（脚本为经典 `<script>`，无需构建，需保持 `assets/` 与 `js/` 相对结构完整）。

**操作：**
- 点击 / 轻触屏幕：推进剧情、跳过打字机、确认选项
- 选项按钮：双选一（只影响细微文本，不改变结局）
- 标题页：**开始游戏** / **游戏介绍**
- 右上角 ☰：菜单（继续 / 从头开始 / 音乐 / 配音 / 游戏介绍）
- 进度自动保存在浏览器 `localStorage`（通关进度只增不减：重玩已通关章节不会丢失解锁状态，全部通关后随时可回看任意章节/终章，无需重新通关）

---

## 二、目录结构

```
love101/
├── index.html            # 页面骨架（介绍页/标题按钮/粒子层/转场容器）
├── styles.css            # 设计令牌 + 动效库 + 七夕主题
├── js/
│   ├── data.js           # 剧本 STORY + 人物 CHARACTERS(含 voice) + 背景/立绘/UI 图映射
│   ├── voice.js          # 配音引擎（AI 文件优先 → Web Speech 兜底 + ducking）
│   ├── fx.js             # Canvas 粒子系统（按 mood 主题）
│   └── engine.js         # 状态机 / charSVG / 转场 / Ken Burns / Audio 合成
├── assets/
│   ├── bg/               # 13 张 AI 章节背景
│   ├── char/             # AI 生成人物立绘（透明 PNG）
│   ├── ui/               # 七夕标题主视觉
│   └── voice/            # edge-tts 配音 *.mp3 + manifest.json
├── dist/
│   ├── game.html         # ★ 单文件成品（全资源内联，双击即玩）
│   └── _charsheet.html   # 人物立绘自检页
├── tools/                # Python 构建/生成管线（见下）
└── tests/                # Playwright 全流程视觉走查
```

---

## 三、资源与版权

| 类别 | 来源 | 说明 |
| --- | --- | --- |
| 背景插画 | AI 生成（MiniMax/千问，Qwen-VL 审核） | 13 张，存放于 `assets/bg/`；已去水印重绘 |
| 人物立绘 | AI 生成（千问 wanx2.1 优先）+ rembg 去背景 | 透明 PNG，`assets/char/`；含表情变体与 Q 版；无图时回退 `charSVG` 参数化 SVG |
| 标题主视觉 | AI 生成（MiniMax） | `assets/ui/title.jpg` |
| 游戏标志 | AI 生成（MiniMax，Qwen-VL 审核） | `assets/ui/logo.png` + `favicon.ico`（浏览器图标） |
| 配音 | **MiniMax speech-02-hd**（自然语音，按角色音色） | `assets/voice/*.mp3`；`--engine edge` 可回退 edge-tts |
| BGM | **用户提供曲目**（《特别的人》《静音恋人》）全局顺序播放 | `assets/music/*.mp3`（构建期内联）；无曲目时回退 Web Audio 合成 |
| 音效 | 代码合成（Web Audio） | 按情绪分轨，零版权风险 |

> 人物立绘、标题图、配音均为**构建期联网生成、运行期完全离线**；BGM 为 Web Audio 实时合成。

---

## 四、构建 / 生成管线（Python）

> 无需 node/npm。开发态直接双击 `index.html` 即可；以下脚本用于生成配音/立绘和出单文件。

| 命令 | 作用 |
| --- | --- |
| `python tools/check_syntax.py` | esprima 校验全部 `js/*.js` 语法 |
| `python tools/story_parser.py` | 解析 `data.js` → `_story.json` + `_lines.json`（配音清单） |
| `python tools/validate_data.py` | 数据层结构校验（voiceId 唯一 / 背景存在 / 音色齐全 / mood 覆盖） |
| `python tools/tts.py` | MiniMax speech-02-hd 批量生成配音 → `assets/voice/`（`--engine edge` 回退 edge-tts；`--force` 重生成；`--lines id1,id2` 局部生成） |
| `python tools/mm_chars.py` | 生成 AI 立绘 + rembg 去背景 → `assets/char/`，并写回 `data.js` 的 `CHAR_IMAGES` |
| `python tools/mm_image.py` | 单张 AI 文生图（`--prompt --out --ratio`） |
| `python tools/regen_bg.py` | 重绘背景插画（去水印/修内容）+ Qwen-VL 审核 → `assets/bg/`（`--keys a,b,c` 局部） |
| `python tools/regen_char.py` | 重新生成阿宝/表情变体/Q 版立绘 + Qwen-VL 审核 → `assets/char/` |
| `python tools/gen_logo.py` | 生成游戏标志 → `assets/ui/logo.png` + `favicon.ico` |
| `python tools/prep_music.py` | 用户 FLAC → 128kbps MP3 → `assets/music/`（全局 BGM 用） |
| `python tools/audit_images.py` | Qwen-VL 审核全部背景/立绘/主视觉 → `tools/_audit.json` |
| `python tools/build.py` | 内联全部资源 → `dist/game.html`（自检：无外链/计数/语法） |
| `python tools/build.py --no-voice` | 轻量单文件（跳过配音，运行时走 TTS 兜底） |
| `python tests/visual_test.py` | Playwright 双形态全流程走查 + 截屏 + console 断言 |

> 生成类脚本从 `love101/.env` 读取 `MM_API_KEY` / `QWEN_API_KEY`（已 gitignore，勿提交）。`python -m playwright install chromium` 用于视觉走查。

---

## 五、如何扩展 / 修改

### 1) 改动或新增剧情
编辑 `js/data.js` 的 `STORY.chapters`：
- 每个 `chapter` = `{ id, title, mood, bgm, scenes:[...], transition:{ narration } }`
- 每个 `scene` 支持字段（按插入顺序被引擎消费）：
  - `bg` / `sfx` / `parallax` / `semi3d` / `mood`（粒子/Ken Burns 主题）
  - `actors`：`[{ char, side:'left|center|right', far, expr }]`
  - `lines` / `lines2` / `lines3`：`{ speaker, text, mono }`（台词按 `lines→lines2→lines3` 扁平编号配音）
  - `note` / `extras` / `extras2` / `choice` / `endCard`

### 2) 新增人物
在 `CHARACTERS` 增加配置（含 `voice:{id, rate, pitch}`，音色用 edge-tts zh-CN：`XiaoxiaoNeural / XiaoyiNeural / YunxiNeural / YunjianNeural / YunyangNeural`）。非角色说话者音色见 `VOICE_BY_NAME`。

### 3) 配音 id 规范
`opening_0` / `prologue` / `ch<ci>_s<sj>_l<k>` / `ch<ci>_trans` / `finale_<i>` / `finale2_<i>` / `thanks_0`（与 `story_parser.py` 走查一致）。

---

## 六、已知边界
- iOS Safari 的 Web Speech 支持较弱（配音兜底在 iOS 上可能缺失）；目标平台为安卓 + Windows，影响小。
- 单文件体积约 40–45MB（配音为主）；`--no-voice` 可出轻量版。
- 浏览器自动播放策略：音频在首次点击后启动。

---

**感谢你，在这 9 个故事里，看见了爱的 9 种模样。**

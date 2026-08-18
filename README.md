# 第101种理由

一个数据驱动的 2.5D 恋爱叙事游戏。玩家点击推进剧情，部分节点出现双选项，人物以 AI 生成立绘呈现，部分场景用 CSS 3D 做半立体叙述。剧情改编自 9 段爱情故事，面向七夕上线，完全离线可玩。

- 类型：2.5D 叙事视觉游戏
- 预计时长：20-30 分钟
- 运行平台：安卓浏览器 + Windows 浏览器（响应式）

## 运行

直接双击 `index.html` 即可游玩（保持 `assets/` 与 `js/` 相对结构完整）。

也可以使用本地静态服务器：

```bash
python -m http.server 8080
```

然后浏览器打开 `http://localhost:8080`。

## 操作

- 点击 / 轻触屏幕：推进剧情、跳过打字机、确认选项
- 选项按钮：双选一，影响细微文本，不改变结局
- 进度自动保存在浏览器 localStorage

## 目录结构

```
index.html        页面骨架
styles.css        样式与动效
js/               剧本数据与游戏引擎
assets/           背景、立绘、音乐、配音等资源
tools/            构建与生成脚本（Python）
tests/            自动化测试
```

## 技术栈

纯前端 HTML / CSS / JavaScript，无运行时依赖；剧本以数据驱动方式组织在 `js/data.js` 中，便于扩展。打包壳位于 `android/`（Capacitor）与 `src-tauri/`（Tauri）。

## 开源协议

MIT License，详见 [LICENSE](LICENSE)。

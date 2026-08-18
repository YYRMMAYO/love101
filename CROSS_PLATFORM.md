# 《第101种理由》跨平台交付说明（HTML / 安卓 APK / Windows exe）

> 架构原则：**单一 HTML 内核，多端外壳**。游戏本体是纯前端（`index.html` + `js/` + `assets/`，
> 或内联成单文件 `dist/game.html`），不依赖任何服务端。各端只是用不同“壳”承载同一内核，
> 因此**剧情/配音/立绘改动只改一份**，三端同步生效。

| 目标 | 方案 | 本机依赖 | 产物 | 状态 |
| --- | --- | --- | --- | --- |
| HTML（优先） | 双击 `index.html` / `dist/game.html` | 无 | 网页 | ✅ 即用 |
| 可安装 Web App | PWA（`manifest.webmanifest` + `sw.js`） | 无 | 安卓/Windows 可“添加到主屏幕”，离线可玩 | ✅ 即用 |
| Windows exe | Tauri v2（Rust） | rustc/cargo（已装） | `src-tauri/target/release/love101.exe` | ⚙️ 脚手架就绪 |
| 安卓 APK | Capacitor（Ionic） | Node.js + Android Studio | `app-debug.apk` | ⚙️ 脚手架就绪 |

---

## 一、HTML（优先交付，双击即玩）

- 开发态：`python -m http.server 8080` 后打开 `http://localhost:8080`，或直接双击 `index.html`。
- 成品：`python tools/build.py` 产出 `dist/game.html`（全部资源内联，双击即玩，含配音）。

## 二、PWA（无需任何工具链，安卓/Windows 均可“装成 App”）

直接部署 `love101/` 到任意静态站点（或本机 `python -m http.server`）后：
- **安卓 Chrome**：菜单 → “添加到主屏幕 / 安装应用”。
- **Windows Chrome/Edge**：地址栏右侧安装图标 → “安装”。
- 首次联网打开后，`sw.js` 会缓存核心资源；之后离线也能玩。

> 说明：PWA 需 **HTTPS 或 localhost** 才能注册 Service Worker（`file://` 下 SW 不生效，仅单文件双击场景不受影响）。

## 三、Windows exe（Tauri v2）

前端为静态目录，运行时**零 Node 依赖**（打包期需要 Rust 工具链）。

```powershell
cd love101
python tools/build_desktop.py
```

脚本自动：内联单文件 → 生成 `desktop_dist/index.html` → 生成图标 → 编译。
- 若已安装 `cargo install tauri-cli`：产出安装包 `src-tauri/target/release/bundle/nsis/*.exe`。
- 否则回退 `cargo build --release`：产出裸 exe `src-tauri/target/release/love101.exe`（前端已编译期内嵌，可直接运行分发）。

关键文件：`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`（`frontendDist` 指向 `../desktop_dist`）、
`src-tauri/src/{main.rs,lib.rs}`、`src-tauri/capabilities/default.json`、`src-tauri/icons/`（由 `tools/make_icons.py` 生成）。

## 四、安卓 APK（Capacitor）

需手动安装 **Node.js** 与 **Android Studio**（含 Android SDK/JDK/Gradle，本机暂无）：

```powershell
cd love101
python tools/build_apk.py     # 生成 apk_dist/index.html（单文件内核）
npm install                   # 安装 @capacitor/core/cli/android
npx cap add android           # 生成 android/ 原生工程
npx cap sync android          # 同步 web 资源 + 配置
cd android; gradlew assembleDebug   # 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

关键文件：`capacitor.config.json`（`webDir` 指向 `apk_dist`，`androidScheme=https`）、`package.json`、`tools/build_apk.py`。

---

## 五、安卓体验优化（已内建，勿删）

- **viewport**：`viewport-fit=cover` + 安全区 `env(safe-area-inset-*)`，适配刘海屏/全面屏/底部手势条。
- **触控**：`touch-action: manipulation` 消除 300ms 延迟；选项/菜单按钮最小高度 ≥48px、菜单键 ≥44px。
- **字体与布局**：全程 `clamp()` 流式字号 + `dvh` 高度；窄屏（≤560px）专属媒体查询。
- **性能**：粒子数量随屏幕面积自适应；`prefers-reduced-motion` 关闭动画；页面隐藏自动暂停粒子循环。
- **离线**：PWA Service Worker 缓存核心 + 运行时资源，弱网/离线可续玩。
- **音频**：自动播放策略已在“首次点击”后启动，符合安卓 WebView 手势要求。

> 移动端勿塞入过多 UI：对话区/选项区按屏宽自适应，立绘与背景分离视差，确保小屏不溢出。

## 六、一致性提醒

- 改剧情只改 `js/data.js`，然后**整链重跑**（见 README §四）：`story_parser.py → tts.py（增量）→ validate_data.py → build.py`，
  三端外壳（HTML/PWA/exe/apk）读取的是同一份内核，无需分别修改。
- `desktop_dist/`、`apk_dist/`、`src-tauri/target/` 为生成物，已 gitignore。

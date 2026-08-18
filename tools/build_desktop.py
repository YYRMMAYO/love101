# -*- coding: utf-8 -*-
"""build_desktop.py —— 生成 Windows 桌面版（Tauri v2）产物。

步骤：
  1. 运行 build.py 生成单文件 dist/game.html（含配音）
  2. 复制为 desktop_dist/index.html（Tauri frontendDist 入口，仅含单文件，避免冗余内嵌）
  3. 生成应用图标（make_icons.py）
  4. 编译：优先 `cargo tauri build`（需 tauri-cli，产出安装包）；否则 `cargo build --release`
     （产出裸 exe，前端资源已编译期内嵌，可独立运行）

前置：Rust 工具链（rustc/cargo）。`cargo tauri build` 需 `cargo install tauri-cli`。
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, 'dist')
DESKTOP_DIST = os.path.join(ROOT, 'desktop_dist')
SRC_TAURI = os.path.join(ROOT, 'src-tauri')


def run(cmd, cwd, check=True):
    print('> ' + ' '.join(cmd))
    return subprocess.run(cmd, cwd=cwd, check=check)


def main():
    # 1. 单文件（含配音）
    run([sys.executable, os.path.join('tools', 'build.py')], cwd=ROOT)

    # 2. 前端资源目录（仅 index.html 一个文件，避免 Tauri 重复内嵌 dist/game.html）
    os.makedirs(DESKTOP_DIST, exist_ok=True)
    shutil.copy(os.path.join(DIST, 'game.html'), os.path.join(DESKTOP_DIST, 'index.html'))
    print('desktop_dist/index.html 已就绪（%.1f MB）' % (os.path.getsize(os.path.join(DESKTOP_DIST, 'index.html')) / 1024 / 1024))

    # 3. 图标
    run([sys.executable, os.path.join('tools', 'make_icons.py')], cwd=ROOT)

    # 4. Tauri 编译
    try:
        run(['cargo', 'tauri', 'build'], cwd=SRC_TAURI)
    except (FileNotFoundError, subprocess.CalledProcessError) as e:
        print('[warn] cargo tauri build 不可用（%s），改用 cargo build --release 生成裸 exe' % e)
        run(['cargo', 'build', '--release'], cwd=SRC_TAURI)
        exe = os.path.join(SRC_TAURI, 'target', 'release', 'love101.exe')
        print('产物：%s（前端已内嵌，可独立运行）' % exe)


if __name__ == '__main__':
    main()

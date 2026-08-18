# -*- coding: utf-8 -*-
"""build_apk.py —— 准备安卓 APK 的 Web 资源（Capacitor 打包壳）。

步骤：
  1. 运行 build.py 生成单文件 dist/game.html（含配音）
  2. 复制为 apk_dist/index.html（Capacitor webDir 入口）

前置（本机需手动安装，脚本只负责准备 Web 资源）：
  - Node.js + npm
  - Android Studio（含 Android SDK / JDK / Gradle）
随后执行（见 CROSS_PLATFORM.md）：
  npm install
  npx cap add android
  npx cap sync android
  cd android && gradlew assembleDebug   # 产物 android/app/build/outputs/apk/debug/app-debug.apk
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, 'dist')
APK_DIST = os.path.join(ROOT, 'apk_dist')


def main():
    subprocess.run([sys.executable, os.path.join('tools', 'build.py')], cwd=ROOT, check=True)
    os.makedirs(APK_DIST, exist_ok=True)
    shutil.copy(os.path.join(DIST, 'game.html'), os.path.join(APK_DIST, 'index.html'))
    print('apk_dist/index.html 已就绪（%.1f MB）' % (os.path.getsize(os.path.join(APK_DIST, 'index.html')) / 1024 / 1024))
    print('下一步：npm install && npx cap add android && npx cap sync android')


if __name__ == '__main__':
    main()

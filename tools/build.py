# -*- coding: utf-8 -*-
"""build.py —— 把源码目录内联成单文件 dist/game.html（双击即玩）。

用法:
  python tools/build.py            # 含配音（约 40MB）
  python tools/build.py --no-voice # 轻量版（配音走浏览器 TTS 兜底）

自检（不过则非零退出）:
  1. 无 <script src>/<link href>/外链 src=href=
  2. 内联背景图 == assets/bg 下 jpg 数；内联配音 == manifest 条数
  3. 拼接后 JS 块（base64 替换为占位符后）esprima 语法通过
"""
import base64
import json
import os
import re
import sys

import esprima

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INDEX = os.path.join(ROOT, 'index.html')
STYLES = os.path.join(ROOT, 'styles.css')
JS_DIR = os.path.join(ROOT, 'js')
BG_DIR = os.path.join(ROOT, 'assets', 'bg')
UI_DIR = os.path.join(ROOT, 'assets', 'ui')
CHAR_DIR = os.path.join(ROOT, 'assets', 'char')
VOICE_MANIFEST = os.path.join(ROOT, 'assets', 'voice', 'manifest.json')
MUSIC_DIR = os.path.join(ROOT, 'assets', 'music')
MUSIC_MANIFEST = os.path.join(MUSIC_DIR, 'manifest.json')
DIST_DIR = os.path.join(ROOT, 'dist')
OUT = os.path.join(DIST_DIR, 'game.html')

JS_ORDER = ['data.js', 'voice.js', 'fx.js', 'engine.js']
EXPECTED_BG = 18


def read(path):
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()


def b64(path, mime):
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (mime, base64.b64encode(f.read()).decode('ascii'))


def main():
    include_voice = '--no-voice' not in sys.argv

    # favicon：单独内联（index.html 里用 BUILD:ICON 占位，构建时替换）
    favicon_data = None
    favicon_path = os.path.join(UI_DIR, 'favicon.ico')
    if os.path.exists(favicon_path):
        favicon_data = b64(favicon_path, 'image/x-icon')

    html = read(INDEX)
    css = read(STYLES)

    # favicon 替换（folder 形态用文件路径，单文件用 data URI）
    if favicon_data:
        html = re.sub(r'<!--\s*BUILD:ICON\s*-->.*?<!--\s*/BUILD:ICON\s*-->',
                      '<link rel="icon" type="image/x-icon" href="%s" />' % favicon_data,
                      html, flags=re.S)

    # 1) CSS 内联
    css_block = '<style>\n' + css + '\n</style>'
    html = re.sub(r'<!--\s*BUILD:CSS\s*-->.*?<!--\s*/BUILD:CSS\s*-->',
                  lambda m: css_block, html, flags=re.S)

    # 2) 背景图 → base64，并替换 data.js 里的 BG_IMAGES 常量（消除相对路径字符串）
    bg_assign = {}
    for key in sorted(os.listdir(BG_DIR)):
        if not key.endswith('.jpg'):
            continue
        name = key[:-4]
        bg_assign[name] = b64(os.path.join(BG_DIR, key), 'image/jpeg')

    # UI 主视觉 → base64（仅 title，logo/favicon 单独处理）
    ui_assign = {}
    if os.path.isdir(UI_DIR):
        for key in sorted(os.listdir(UI_DIR)):
            if key.startswith(('title', 'logo', 'favicon')):
                continue
            if key.endswith(('.jpg', '.jpeg', '.png')):
                name = os.path.splitext(key)[0]
                mime = 'image/png' if key.endswith('.png') else 'image/jpeg'
                ui_assign[name] = b64(os.path.join(UI_DIR, key), mime)

    data_src = read(os.path.join(JS_DIR, 'data.js'))
    data_src = re.sub(r'const BG_IMAGES\s*=\s*\{.*?\};',
                      'const BG_IMAGES = {};', data_src, flags=re.S)
    data_src = re.sub(r'const UI_IMAGES\s*=\s*\{.*?\};',
                      'const UI_IMAGES = {};', data_src, flags=re.S)
    data_src = re.sub(r'const CHAR_IMAGES\s*=\s*\{.*?\};',
                      'const CHAR_IMAGES = {};', data_src, flags=re.S)
    data_src = re.sub(r'const CHAR_EXPR_IMAGES\s*=\s*\{.*?\};',
                      'const CHAR_EXPR_IMAGES = {};', data_src, flags=re.S)

    # 人物立绘 → base64（透明 PNG；单文件形态全部进 CHAR_IMAGES，含表情/Q版）
    char_assign = {}
    if os.path.isdir(CHAR_DIR):
        for key in sorted(os.listdir(CHAR_DIR)):
            if key.endswith('.png') and not key.startswith('_'):
                char_assign[key[:-4]] = b64(os.path.join(CHAR_DIR, key), 'image/png')

    # 表情/Q版：单文件形态已全部内联进 CHAR_IMAGES，CHAR_EXPR_IMAGES 不再重复内联
    expr_assign = {}

    # 3) 配音 → base64（可选）
    voice_assign = {}
    if include_voice and os.path.exists(VOICE_MANIFEST):
        with open(VOICE_MANIFEST, 'r', encoding='utf-8') as f:
            manifest = json.load(f)
        for pid, meta in manifest.items():
            mp3 = os.path.join(os.path.dirname(VOICE_MANIFEST), meta['file'])
            if os.path.exists(mp3):
                voice_assign[pid] = b64(mp3, 'audio/mp3')

    # 3.5) 背景音乐 → base64（两首全局曲目，顺序播放）
    music_assign = {}
    music_meta = {}
    if os.path.exists(MUSIC_MANIFEST):
        with open(MUSIC_MANIFEST, 'r', encoding='utf-8') as f:
            mm = json.load(f)
        for key, meta in mm.items():
            mp3 = os.path.join(MUSIC_DIR, meta['file'])
            if os.path.exists(mp3):
                music_assign[key] = b64(mp3, 'audio/mp3')
                music_meta[key] = {'title': meta['title'], 'duration': meta.get('duration', 0)}

    # 4) 拼接 JS
    js_parts = []
    js_parts.append('window.SINGLE_FILE = true;')
    js_parts.append('window.VOICE_DATA = %s;' % json.dumps(voice_assign))
    js_parts.append('window.MUSIC_DATA = %s;' % json.dumps(music_assign))
    js_parts.append('window.MUSIC_META = %s;' % json.dumps(music_meta))
    js_parts.append('/* ===== data.js ===== */\n' + data_src)
    js_parts.append('Object.assign(BG_IMAGES, %s);' % json.dumps(bg_assign))
    js_parts.append('Object.assign(UI_IMAGES, %s);' % json.dumps(ui_assign))
    js_parts.append('Object.assign(CHAR_IMAGES, %s);' % json.dumps(char_assign))
    js_parts.append('Object.assign(CHAR_EXPR_IMAGES, %s);' % json.dumps(expr_assign))
    for name in JS_ORDER[1:]:
        js_parts.append('/* ===== %s ===== */\n' % name + read(os.path.join(JS_DIR, name)))
    combined_js = '\n;\n'.join(js_parts)

    js_block = '<script>\n' + combined_js + '\n</script>'
    html = re.sub(r'<!--\s*BUILD:JS\s*-->.*?<!--\s*/BUILD:JS\s*-->',
                  lambda m: js_block, html, flags=re.S)

    # ---------- 自检 ----------
    errors = []

    # 1) 外部引用（跳过内联 script/style 内容，避免误报 JS 模板字符串）
    html_attrs = re.sub(r'<script\b.*?</script>', '', html, flags=re.S | re.I)
    html_attrs = re.sub(r'<style\b.*?</style>', '', html_attrs, flags=re.S | re.I)
    if re.search(r'<script\s+[^>]*src\s*=', html_attrs, flags=re.I):
        errors.append('存在 <script src=> 外链')
    if re.search(r'<link\s+[^>]*rel=["\']?stylesheet', html_attrs, flags=re.I):
        errors.append('存在 <link> 样式外链')
    for m in re.finditer(r'\b(src|href)\s*=\s*["\']([^"\']+)["\']', html_attrs, flags=re.I):
        val = m.group(2)
        if not (val.startswith('data:') or val.startswith('#')):
            errors.append('外部引用 %s=%s' % (m.group(1), val))

    # 2) 计数
    n_bg = len(re.findall(r'data:image/jpeg;base64,', html))
    n_char = len(re.findall(r'data:image/png;base64,', html))
    n_voice = len(re.findall(r'data:audio/mp3;base64,', html))
    if n_bg != EXPECTED_BG + len(ui_assign):
        errors.append('JPEG 内联 %d != 背景%d + UI%d' % (n_bg, EXPECTED_BG, len(ui_assign)))
    if n_char != len(char_assign):
        errors.append('立绘 PNG 内联 %d != %d' % (n_char, len(char_assign)))
    if include_voice:
        if n_voice != len(voice_assign) + len(music_assign):
            errors.append('配音内联 %d != manifest %d + 音乐 %d' % (n_voice, len(voice_assign), len(music_assign)))

    # 3) 语法（base64 替换为占位符后校验）
    check_js = re.sub(r'data:[a-z]+/[a-z0-9+.\-]+;base64,[A-Za-z0-9+/=]+', 'x', combined_js)
    try:
        esprima.parseScript(check_js)
    except Exception as e:
        errors.append('JS 语法错误: %s' % e)

    if errors:
        for e in errors:
            print('BUILD ERROR:', e)
        sys.exit(1)

    os.makedirs(DIST_DIR, exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)

    size_mb = os.path.getsize(OUT) / 1024 / 1024
    print('=' * 40)
    print('构建成功: %s' % os.path.relpath(OUT, ROOT))
    print('体积: %.1f MB' % size_mb)
    print('内联图像: %d，内联立绘: %d，内联配音: %d' % (n_bg, n_char, n_voice))
    sys.exit(0)


if __name__ == '__main__':
    main()

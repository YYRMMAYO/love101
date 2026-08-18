# -*- coding: utf-8 -*-
"""make_icons.py —— 从 assets/ui/logo.png（512x512）生成 Tauri/PWA 所需图标。

产出（src-tauri/icons/）：
  icon.png(512) / 32x32.png / 128x128.png / 128x128@2x.png(256) / icon.ico

依赖 Pillow（可选）：有则多尺寸缩放 + 多尺寸 ICO；无则用 PNG-in-ICO 兜底（256 尺寸）。
"""
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LOGO = os.path.join(ROOT, 'assets', 'ui', 'logo.png')
ICON_DIR = os.path.join(ROOT, 'src-tauri', 'icons')


def read_png(path):
    with open(path, 'rb') as f:
        return f.read()


def png_size(data):
    # IHDR: width 在字节 16..19，height 在 20..23（大端）
    w = struct.unpack('>I', data[16:20])[0]
    h = struct.unpack('>I', data[20:24])[0]
    return w, h


def write_png_ico(path, png_bytes):
    """把单张 PNG 作为 ICO 的 256x256 PNG-compressed 条目（Windows Vista+ 支持）。"""
    w, h = png_size(png_bytes)
    if w > 256:
        # ICO PNG 条目标准上限 256；超限仍可写但部分系统不识别，这里只写入 <=256 的 PNG
        print('  [warn] %s 尺寸 %dx%d 超过 256，ICO 将跳过（需 Pillow 缩放）' % (path, w, h))
        return False
    header = struct.pack('<HHH', 0, 1, 1)  # reserved, type=icon, count=1
    # 目录项：宽/高（0 表示 256）、调色板 0、保留 0、色平面 1、位深 32、数据长度、偏移 22
    entry = struct.pack('<BBBBHHII', (w % 256), (h % 256), 0, 0, 1, 32, len(png_bytes), 22)
    with open(path, 'wb') as f:
        f.write(header + entry + png_bytes)
    return True


def main():
    if not os.path.exists(LOGO):
        print('缺少 %s，无法生成图标' % LOGO)
        sys.exit(1)
    os.makedirs(ICON_DIR, exist_ok=True)
    src = read_png(LOGO)
    w, h = png_size(src)
    print('源图标: %dx%d' % (w, h))

    has_pil = True
    try:
        from PIL import Image
        import io
    except Exception:
        has_pil = False

    if has_pil:
        img = Image.open(io.BytesIO(src))
        # PNG 多尺寸
        sizes = {'32x32.png': 32, '128x128.png': 128, '128x128@2x.png': 256, '192x192.png': 192, 'icon.png': 512}
        for name, s in sizes.items():
            img.resize((s, s), Image.LANCZOS).save(os.path.join(ICON_DIR, name), 'PNG')
            print('  写出 %s (%d)' % (name, s))
        # ICO 多尺寸
        ico_path = os.path.join(ICON_DIR, 'icon.ico')
        img.save(ico_path, sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
        print('  写出 icon.ico (多尺寸)')
        # PWA 图标（192px，供 manifest.webmanifest 使用；logo- 前缀避免被 build.py 内联进单文件）
        ui_dir = os.path.join(ROOT, 'assets', 'ui')
        img.resize((192, 192), Image.LANCZOS).save(os.path.join(ui_dir, 'logo-192.png'), 'PNG')
        print('  写出 assets/ui/logo-192.png (192)')
    else:
        print('  [warn] 未安装 Pillow，使用 PNG-in-ICO 兜底（建议 pip install pillow 得到多尺寸）')
        with open(os.path.join(ICON_DIR, 'icon.png'), 'wb') as f:
            f.write(src)
        print('  写出 icon.png (512)')
        ok = write_png_ico(os.path.join(ICON_DIR, 'icon.ico'), src)
        print('  写出 icon.ico: %s' % ('OK' if ok else 'SKIPPED'))
        # 32/128 尺寸缺失时用原图占位，避免 tauri.conf.json 图标缺失报错
        for name in ('32x32.png', '128x128.png', '128x128@2x.png'):
            with open(os.path.join(ICON_DIR, name), 'wb') as f:
                f.write(src)
            print('  写出 %s (占位 512)' % name)

    print('图标生成完成 →', ICON_DIR)


if __name__ == '__main__':
    main()

# -*- coding: utf-8 -*-
"""gen_logo.py —— 生成游戏标志（favicon 图标 + 标题页角标图）。

用 MiniMax image-01 生成 1:1 七夕主题 logo，Qwen-VL 审核（无文字水印/畸形），
产物写到 assets/ui/logo.png（PNG，同时输出 assets/ui/favicon.ico 由构建脚本转换）。
"""
import base64
import io
import json
import os
import sys
import urllib.request
import urllib.error

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')
UI_DIR = os.path.join(ROOT, 'assets', 'ui')
OUT_PNG = os.path.join(UI_DIR, 'logo.png')
OUT_ICO = os.path.join(UI_DIR, 'favicon.ico')
VL_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

PROMPT = ('Minimal flat vector logo emblem for a Chinese Qixi (Valentine\'s) romance visual novel game '
          'titled "第101种理由" (not in text). Round badge, two silhouettes (a magpie and a heart) entwined, '
          'deep indigo night background with gold stars and a red love heart, elegant, high contrast, '
          'clean bold shapes, no text, no letters, no watermark, no border, solid flat colors, centered')

NEG = ('text, letters, watermark, border, frame, realistic, photo, 3D render, noise, low quality, distortion')


def load_key(prefix):
    for line in open(ENV, encoding='utf-8'):
        if line.startswith(prefix + '='):
            return line.split('=', 1)[1].strip()
    return None


def http_json(url, payload=None, headers=None, timeout=180):
    req = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8') if payload else None,
                                 headers=headers or {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


def mm_gen():
    key = load_key('MM_API_KEY')
    resp = http_json('https://api.minimax.chat/v1/image_generation',
                     {'model': 'image-01', 'prompt': PROMPT, 'aspect_ratio': '1:1',
                      'response_format': 'url', 'n': 1},
                     {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    base = resp.get('base_resp') or {}
    if base.get('status_code') not in (0, '0'):
        print('MM fail', base)
        return None
    urls = (resp.get('data') or {}).get('image_urls') or []
    return urls[0] if urls else None


def qwen_gen():
    key = load_key('QWEN_API_KEY')
    h = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json',
         'X-DashScope-Async': 'enable'}
    resp = http_json('https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
                     {'model': 'wanx2.1-t2i-turbo', 'input': {'prompt': PROMPT},
                      'parameters': {'size': '1024*1024', 'n': 1, 'style': '<auto>',
                                     'negative_prompt': NEG}}, h)
    task_id = (resp.get('output') or {}).get('task_id')
    if not task_id:
        return None
    import time
    for _ in range(90):
        r = http_json('https://dashscope.aliyuncs.com/api/v1/tasks/' + task_id,
                      headers={'Authorization': 'Bearer ' + key})
        st = (r.get('output') or {}).get('task_status')
        if st == 'SUCCEEDED':
            urls = [x.get('url') for x in (r.get('output') or {}).get('results', [])]
            return urls[0] if urls else None
        if st in ('FAILED', 'CANCELED', 'UNKNOWN'):
            return None
        time.sleep(2)
    return None


def audit(path):
    key = load_key('QWEN_API_KEY')
    b64 = base64.b64encode(open(path, 'rb').read()).decode('ascii')
    prompt = ('这是游戏图标。请检查：1)是否像"七夕/爱情主题的圆形徽章标志"（鹊鸟/爱心/星空元素）；'
              '2)有无文字/字母/水印（必须明确回答）；3)有无畸形/扭曲；4)形状是否简洁适合做小图标。'
              '5)最后一行只写"可用"或"需重绘"。')
    payload = {'model': 'qwen-vl-max', 'messages': [{'role': 'user', 'content': [
        {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,' + b64}},
        {'type': 'text', 'text': prompt}]}], 'max_tokens': 400}
    resp = http_json(VL_URL, payload, {'Authorization': 'Bearer ' + key,
                                       'Content-Type': 'application/json'}, timeout=180)
    return resp['choices'][0]['message']['content']


def main():
    os.makedirs(UI_DIR, exist_ok=True)
    raw_path = os.path.join(UI_DIR, '_logo_raw.png')
    url = None
    src = None
    for name, fn in (('minimax', mm_gen), ('qwen', qwen_gen)):
        try:
            url = fn()
        except Exception as e:
            print(name, 'error', e)
        if url:
            src = name
            break
    if not url:
        print('FAIL 无图')
        sys.exit(1)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=180) as r, open(raw_path, 'wb') as f:
        f.write(r.read())
    v = audit(raw_path)
    print('审核:', v[-200:])
    if '可用' not in v or '需重绘' in v:
        print('FAIL 审核不过')
        sys.exit(2)

    # 转 PNG（如果源是 jpg 也统一转），并生成 ico
    try:
        from PIL import Image
        img = Image.open(raw_path).convert('RGBA')
        # 裁剪为正方形并缩到 512
        w, h = img.size
        s = min(w, h)
        img = img.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2))
        img = img.resize((512, 512), Image.LANCZOS)
        img.save(OUT_PNG, 'PNG')
        # 生成多尺寸 ico
        img.resize((32, 32), Image.LANCZOS).save(OUT_ICO, format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
        os.remove(raw_path)
        print('OK %s (%.0f KB) / %s' % (os.path.relpath(OUT_PNG, ROOT), os.path.getsize(OUT_PNG) / 1024,
                                         os.path.relpath(OUT_ICO, ROOT)))
    except Exception as e:
        print('FAIL 转换', e)
        sys.exit(3)


if __name__ == '__main__':
    main()

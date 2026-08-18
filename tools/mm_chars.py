# -*- coding: utf-8 -*-
"""mm_chars.py —— 生成人物立绘（千问 wanx 优先，MiniMax 兜底）+ rembg 去背景 → assets/char/<id>.png

成本控制：每角色 1 张（768*1152 竖版）。生成完成后自动把 CHAR_IMAGES 映射写回 js/data.js。
"""
import json
import os
import sys
import time
import urllib.request
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')
CHAR_DIR = os.path.join(ROOT, 'assets', 'char')
DATA_JS = os.path.join(ROOT, 'js', 'data.js')

QWEN_BASE = 'https://dashscope.aliyuncs.com/api/v1'
MM_BASE = 'https://api.minimax.chat/v1'

NEGATIVE = ('低分辨率，低画质，肢体畸形，手指畸形，画面过饱和，蜡像感，人脸无细节，过度光滑，'
            '画面具有AI感，构图混乱，文字模糊，扭曲，水印，边框，3D渲染，写实，真人')

CHARS = [
    ('mudan', 'a gentle Chinese woman in her forties, long dark hair tied simply, warm kind face, wearing a simple red-brown apron over casual clothes, fruit vendor'),
    ('abao', 'a sturdy Chinese man in his forties, short black hair, honest warm smile, wearing a simple dark blue work jacket, breakfast vendor'),
    ('shi_lihua', 'a 90-year-old Chinese man, silver white hair, deep gentle wrinkled face, wearing a simple dark blue cadre jacket, sitting calmly'),
    ('zhang_meilan', 'a 90-year-old Chinese woman, silver white hair, kind wrinkled face with warm smile, wearing a plain warm-colored cardigan'),
    ('ji_guanbing', 'a middle-aged Chinese man, short black hair with a little gray, sincere earnest face, plain shirt'),
    ('dong_deguo', 'a 78-year-old Chinese man, white hair, weathered gentle face, simple rural clothes, standing quietly'),
    ('liu_young', 'a young Chinese man in his twenties, short black hair, earnest determined eyes, simple 1950s rural clothes, mountain villager'),
    ('liu_old', 'an elderly Chinese man with white hair, deeply wrinkled kind face, simple rural clothes, calm warm gaze'),
    ('xu_young', 'a young Chinese woman in her twenties, hair in a simple bun, gentle sad eyes, simple 1950s rural clothes, quiet dignity'),
    ('xu_old', 'an elderly Chinese woman with white hair in a bun, kind wrinkled face, simple rural clothes, gentle smile'),
    ('li_juxin', 'a middle-aged Chinese man, short black hair, steady warm face, wearing a simple work jacket, auto repair shop owner'),
    ('zhang_xiying', 'a middle-aged Chinese woman, long dark hair, gentle calm face with serene expression, plain warm clothes'),
    ('wang_cong', 'a Chinese man in his sixties, gray-white hair, weathered warm honest face, simple dark jacket, farmer'),
    ('li_cuihua', 'a Chinese woman in her sixties, gray hair, kind weathered face, simple warm clothes, hardworking farmer'),
    ('lin_xiao', 'a young Chinese woman in her twenties, long black hair, bright warm smile, simple teacher clothes, rural teacher'),
    ('chen_mo', 'a young Chinese man in his twenties, short black hair, quiet gentle expression, simple rural clothes, rural teacher'),
    ('driver', 'a middle-aged Chinese man, short black hair, calm kind face, wearing a dark jacket, taxi driver'),
    ('me', 'a young Chinese woman, long black hair, worried gentle face, wearing a light blue jacket'),
]

STYLE_PROMPT = ('2D anime style illustration, Japanese anime aesthetic, visual novel character sprite, '
                'half-body portrait, front-facing, big expressive anime eyes, flat cel shading, '
                'clean bold line art, vibrant colors, soft rim light, high detail, '
                'solid pure white background, no text, no watermark, no logo, no border, no 3D, no realism')


def load_key(prefix):
    if not os.path.exists(ENV):
        return None
    for line in open(ENV, encoding='utf-8'):
        if line.startswith(prefix + '='):
            return line.split('=', 1)[1].strip()
    return None


def http_json(url, data=None, headers=None, timeout=180):
    req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8') if data is not None else None, headers=headers or {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


def download(url, out):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=180) as r, open(out, 'wb') as f:
        f.write(r.read())


def qwen_gen(prompt):
    key = load_key('QWEN_API_KEY')
    if not key:
        return None
    h = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable'}
    resp = http_json(QWEN_BASE + '/services/aigc/text2image/image-synthesis',
                     {'model': 'wanx2.1-t2i-turbo',
                      'input': {'prompt': prompt},
                      'parameters': {'size': '768*1152', 'n': 1, 'style': '<anime>',
                                     'negative_prompt': NEGATIVE}}, h)
    task_id = (resp.get('output') or {}).get('task_id')
    if not task_id:
        return None
    for _ in range(60):
        r = http_json(QWEN_BASE + '/tasks/' + task_id, headers={'Authorization': 'Bearer ' + key})
        status = (r.get('output') or {}).get('task_status')
        if status == 'SUCCEEDED':
            urls = [x.get('url') for x in (r.get('output') or {}).get('results', [])]
            return urls[0] if urls else None
        if status in ('FAILED', 'CANCELED', 'UNKNOWN'):
            return None
        time.sleep(2)
    return None


def mm_gen(prompt):
    key = load_key('MM_API_KEY')
    if not key:
        return None
    resp = http_json(MM_BASE + '/image_generation',
                     {'model': 'image-01', 'prompt': prompt, 'aspect_ratio': '3:4',
                      'response_format': 'url', 'n': 1},
                     {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    base = resp.get('base_resp') or {}
    if base.get('status_code') not in (0, '0'):
        return None
    urls = (resp.get('data') or {}).get('image_urls') or []
    return urls[0] if urls else None


def main():
    os.makedirs(CHAR_DIR, exist_ok=True)
    try:
        from rembg import remove
        from PIL import Image
        HAVE_REMBG = True
    except Exception as e:
        print('rembg 不可用:', e)
        HAVE_REMBG = False

    results = {}
    for cid, desc in CHARS:
        out = os.path.join(CHAR_DIR, cid + '.png')
        if os.path.exists(out) and os.path.getsize(out) > 0:
            print('SKIP:', cid)
            results[cid] = 'assets/char/%s.png' % cid
            continue
        prompt = '%s. %s.' % (STYLE_PROMPT, desc)
        print('GEN:', cid)
        url = None
        for provider, fn in (('qwen', qwen_gen), ('minimax', mm_gen)):
            try:
                url = fn(prompt)
            except Exception as e:
                print('  %s error: %s' % (provider, e))
            if url:
                print('  via', provider)
                break
        if not url:
            print('  FAIL: 两个 provider 都未返回图片')
            continue
        try:
            raw = os.path.join(CHAR_DIR, '_raw_' + cid + '.png')
            download(url, raw)
            if HAVE_REMBG:
                img = Image.open(raw).convert('RGBA')
                img = remove(img)
                img.save(out)
                os.remove(raw)
            else:
                os.rename(raw, out)
            results[cid] = 'assets/char/%s.png' % cid
            print('  OK: %s (%d KB)' % (os.path.relpath(out, ROOT), os.path.getsize(out) // 1024))
        except Exception as e:
            print('  ERROR:', cid, e)
        time.sleep(0.5)

    # 写回 CHAR_IMAGES
    with open(DATA_JS, 'r', encoding='utf-8') as f:
        data = f.read()
    import re
    data = re.sub(r'const CHAR_IMAGES\s*=\s*\{.*?\};',
                  'const CHAR_IMAGES = {\n' +
                  '\n'.join('  %s: \'%s\',' % (k, v) for k, v in sorted(results.items())) +
                  '\n};', data, flags=re.S)
    with open(DATA_JS, 'w', encoding='utf-8') as f:
        f.write(data)
    print('写入 CHAR_IMAGES: %d 个' % len(results))
    print('完成: %d/%d 个角色' % (len(results), len(CHARS)))


if __name__ == '__main__':
    main()

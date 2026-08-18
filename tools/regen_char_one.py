# -*- coding: utf-8 -*-
"""regen_char_one.py —— 重新生成单个角色立绘（千问 wanx2.1 优先，MiniMax 兜底）。

用法：
  python tools/regen_char_one.py --id shi_lihua --desc "a 92-year-old Chinese grandfather, ..."
  python tools/regen_char_one.py --id abao --desc "..." --style "2D anime style ..." --attempts 3

流程：文生图 → 下载候选图 → Qwen-VL 审核（硬伤/需重绘则重试）→ rembg 去背景
      → 备份旧图到 tools/_char_backup/ → 覆盖 assets/char/<id>.png
结果写入 tools/_regen_one.json，可断点续跑（已成功生成并审核通过的 id 直接跳过）。
"""
import argparse
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding='utf-8')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')
CHAR_DIR = os.path.join(ROOT, 'assets', 'char')
BACKUP = os.path.join(HERE, '_char_backup')
OUT = os.path.join(HERE, '_regen_one.json')
MODEL = 'qwen-vl-max'
VL_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

DEFAULT_STYLE = ('2D anime style illustration, warm painterly anime aesthetic, visual novel character sprite, '
                 'half-body portrait, front-facing, soft gentle eyes, mature character, soft cel shading, '
                 'clean bold line art, muted natural colors, soft warm rim light, high detail, '
                 'solid pure white background, no text, no watermark, no logo, no border, no 3D, no realism')

NEGATIVE = ('低分辨率，低画质，肢体畸形，手指畸形，画面过饱和，蜡像感，人脸无细节，过度光滑，'
            '画面具有AI感，构图混乱，文字模糊，扭曲，水印，边框，3D渲染，写实，真人，'
            '卡通大眼，夸张瞪视，瞪眼，惊愕，愤怒，脸红，腮红，红晕，诡异感，恐怖谷')


def load_key(prefix):
    if not os.path.exists(ENV):
        return None
    for line in open(ENV, encoding='utf-8'):
        if line.startswith(prefix + '='):
            return line.split('=', 1)[1].strip()
    return None


def http_json(url, payload=None, headers=None, timeout=180):
    req = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8') if payload else None,
                                 headers=headers or {})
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
    h = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json',
         'X-DashScope-Async': 'enable'}
    resp = http_json('https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
                     {'model': 'wanx2.1-t2i-turbo', 'input': {'prompt': prompt},
                      'parameters': {'size': '768*1152', 'n': 1, 'style': '<anime>',
                                     'negative_prompt': NEGATIVE}}, h)
    task_id = (resp.get('output') or {}).get('task_id')
    if not task_id:
        return None
    for _ in range(90):
        r = http_json('https://dashscope.aliyuncs.com/api/v1/tasks/' + task_id,
                      headers={'Authorization': 'Bearer ' + load_key('QWEN_API_KEY')})
        st = (r.get('output') or {}).get('task_status')
        if st == 'SUCCEEDED':
            urls = [x.get('url') for x in (r.get('output') or {}).get('results', [])]
            return urls[0] if urls else None
        if st in ('FAILED', 'CANCELED', 'UNKNOWN'):
            return None
        time.sleep(2)
    return None


def mm_gen(prompt):
    key = load_key('MM_API_KEY')
    if not key:
        return None
    resp = http_json('https://api.minimax.chat/v1/image_generation',
                     {'model': 'image-01', 'prompt': prompt, 'aspect_ratio': '3:4',
                      'response_format': 'url', 'n': 1},
                     {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    base = resp.get('base_resp') or {}
    if base.get('status_code') not in (0, '0'):
        return None
    urls = (resp.get('data') or {}).get('image_urls') or []
    return urls[0] if urls else None


def audit(path, expect, key):
    b64 = base64.b64encode(open(path, 'rb').read()).decode('ascii')
    prompt = ('这是恋爱叙事游戏的人物立绘。请检查：1)是否为"%(e)s"，性别年龄服饰是否符合；'
              '2)五官/手指/肢体有无畸形、多指、扭曲；表情是否自然温和（是否瞪眼、表情怪异、'
              '脸红发红、恐怖谷感）；3)有无水印/logo/乱码文字；'
              '4)画质与动漫风格是否统一好看。'
              '5)最后一行结论只写"可用"或"需重绘"。' % {'e': expect})
    payload = {'model': MODEL, 'messages': [{'role': 'user', 'content': [
        {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,' + b64}},
        {'type': 'text', 'text': prompt}]}], 'max_tokens': 500}
    resp = http_json(VL_URL, payload, {'Authorization': 'Bearer ' + key,
                                       'Content-Type': 'application/json'}, timeout=180)
    return resp['choices'][0]['message']['content']


def is_accepted(verdict):
    """严格审核：有硬伤（水印/畸形/乱码）或结论为"需重绘"都拒绝。"""
    if not verdict:
        return False
    if '需重绘' in verdict or '重绘' in verdict:
        return False
    DEFECTS = ['水印', 'logo', '签名', '多指', '缺手指', '畸形', '扭曲', '乱码', '错位']
    for w in DEFECTS:
        for m in re.finditer(re.escape(w), verdict):
            ctx = verdict[max(0, m.start() - 8):m.end() + 8]
            if re.search(r'(无|没|不|未|非|没有|不存在|无明显|没有明显|未发现|无任何)', ctx):
                continue
            if re.search(r'(有|存在|出现|发现|带|含)', ctx[:8]):
                return False
    return True


def main():
    ap = argparse.ArgumentParser(description='重新生成单个角色立绘（Qwen wanx2.1 → MiniMax → 审核 → rembg）')
    ap.add_argument('--id', required=True, help='角色 id，如 shi_lihua')
    ap.add_argument('--desc', required=True, help='英文人物描述')
    ap.add_argument('--style', default=DEFAULT_STYLE, help='画风提示词（默认温和动漫风）')
    ap.add_argument('--attempts', type=int, default=3, help='审核不通过时的最大重试次数')
    args = ap.parse_args()

    cid = args.id.strip()
    out = os.path.join(CHAR_DIR, cid + '.png')
    os.makedirs(BACKUP, exist_ok=True)
    results = {}
    if os.path.exists(OUT):
        results = json.load(open(OUT, encoding='utf-8'))
    if results.get(cid, {}).get('accepted'):
        print('SKIP: %s 已成功生成过（tools/_regen_one.json）' % cid)
        return

    try:
        from rembg import remove
        from PIL import Image
        HAVE_REMBG = True
    except Exception:
        HAVE_REMBG = False

    prompt = '%s. %s.' % (args.style, args.desc)
    last_verdict = ''
    for attempt in range(1, args.attempts + 1):
        print('[%d/%d] 生成 %s ...' % (attempt, args.attempts, cid))
        url, provider = None, None
        for pname, fn in (('qwen', qwen_gen), ('minimax', mm_gen)):
            try:
                url = fn(prompt)
            except Exception as e:
                print('  gen error', cid, pname, e)
            if url:
                provider = pname
                break
        if not url:
            print('  FAIL 无图')
            last_verdict = 'gen failed'
            continue
        tmp = os.path.join(BACKUP, '_cand_%s.png' % cid)
        try:
            download(url, tmp)
        except Exception as e:
            print('  FAIL 下载', e)
            last_verdict = 'download failed'
            continue
        v = audit(tmp, args.desc, load_key('QWEN_API_KEY')) if load_key('QWEN_API_KEY') else ''
        print('  审核: %s' % (v[-120:].replace('\n', ' ') if v else '（无审核key，直接放行）'))
        if v and not is_accepted(v):
            print('  不合格(%s)，重试' % provider)
            last_verdict = v
            try:
                os.remove(tmp)
            except OSError:
                pass
            continue

        # 备份旧图（仅首次）
        if os.path.exists(out) and not os.path.exists(os.path.join(BACKUP, cid + '.png')):
            os.replace(out, os.path.join(BACKUP, cid + '.png'))
        try:
            if HAVE_REMBG:
                img = Image.open(tmp).convert('RGBA')
                img = remove(img)
                img.save(out)
                os.remove(tmp)
            else:
                os.rename(tmp, out)
            results[cid] = {'desc': args.desc, 'provider': provider, 'verdict': v, 'accepted': True}
            print('OK: %s (%s, %.0f KB)' % (out, provider, os.path.getsize(out) / 1024))
            with open(OUT, 'w', encoding='utf-8') as f:
                json.dump(results, f, ensure_ascii=False, indent=1)
            return
        except Exception as e:
            print('  保存失败', e)
            last_verdict = 'save failed: %s' % e

    results[cid] = {'desc': args.desc, 'verdict': last_verdict, 'accepted': False}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(results, f, ensure_ascii=False, indent=1)
    sys.exit('FAIL: %s 生成未通过审核' % cid)


if __name__ == '__main__':
    main()

# -*- coding: utf-8 -*-
"""regen_bg.py —— 重新生成背景插画（去水印 + 修内容），并 Qwen-VL 验收。

- 对每个 bg 用 MiniMax image-01 生成 1 张 16:9 候选，Qwen-VL 审核，
  不合格则用千问 wanx2.1 再试，最多 N 轮；全部失败保留原图并记录。
- 新图直接覆盖 assets/bg/<key>.jpg（原图先备份到 tools/_bg_backup/）。
- 结果写入 tools/_regen_bg.json（每张：accept / candidates / verdict）。
"""
import base64
import json
import os
import re
import sys
import time
import urllib.request
import urllib.error

sys.stdout.reconfigure(encoding='utf-8')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')
BG_DIR = os.path.join(ROOT, 'assets', 'bg')
BACKUP = os.path.join(HERE, '_bg_backup')
OUT = os.path.join(HERE, '_regen_bg.json')
MODEL = 'qwen-vl-max'
VL_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

STYLE = ('2D anime illustration, romantic Chinese visual novel background, '
         'soft cinematic lighting, high detail, clean composition, no people unless stated, '
         'absolutely no text, no watermark, no logo, no border, no signature, no artist name, '
         'no caption, no frame')

# key -> 场景描述（生成 prompt 用）+ 审核期望
BGS = {
    'citynight': 'night city street at a subway station entrance in China, warm neon signs, metro entrance with stairs and station sign, light rain reflections, cozy street vendors in distance',
    'classroom': 'humble rural village primary school classroom, wooden desks, worn green walls, blackboard without text, sunlight through windows, simple and rough but warm',
    'hospital': 'clean hospital ward room, single bed, bedside table, big window with ordinary city view and sunlight, quiet and calm, no people',
    'park': 'romantic couple holding hands walking in a spring park, cherry blossom trees, warm golden sunlight, from behind, tender atmosphere',
    'airport': 'airport departure hall with large glass windows, airplanes on tarmac, soft morning light, few blurred passenger silhouettes, spacious',
    'cafe': 'cozy cafe corner with wooden tables and coffee cups, big window with warm sunlight, green plants, quiet and warm, no close-up people',
    'courtyard': 'old Chinese courtyard house, stone slabs, wooden beams, potted plants, afternoon light, peaceful old house',
    'forest': 'dense deep mountain forest, ancient trees, mist, mossy stones, faint trail, mysterious and green',
    'graveyard': 'quiet hillside cemetery, stone monuments, cypress trees, soft cloudy light, solemn and peaceful, no people',
    'kitchen': 'simple rural kitchen, wood-fired stove, vegetables and pots, warm steam, homely and warm, no people',
    'livingroom': 'old rural living room, wooden furniture, sofa with knitted blanket, family photos on wall, warm lamp light',
    'market': 'morning street market with fruit stalls, wooden crates of oranges and peaches, string lights, lively but no close-up faces',
    'rainstreet': 'rainy night city street, a taxi stopping at the roadside, neon reflections on wet asphalt, a mother holding a child in the distance, cinematic',
    'room': 'old study room with bookshelves, desk with letters and reading lamp, bed with quilt, warm nostalgic light, 1950s Chinese style',
    'staircase': 'stone stairs carved into a steep green mountain cliff, moss on steps, morning mist, dramatic and touching',
    'summit': 'mountain summit at sunset, two elderly figures sitting close holding hands from behind, golden sky, cliff and valley below',
    'village': 'remote mountain village in China, terraced fields, low tile-roof houses, morning mist, peaceful pastoral',
    'wedding': 'simple rural wedding on a school playground, red festive decorations, children with paper flowers, bride in red qipao, joyful and warm',
}
# 排除项：与人物立绘冲突/难以生成且审核严苛的（保留原图）暂不重绘
SKIP = set()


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


def download(url, out):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=180) as r, open(out, 'wb') as f:
        f.write(r.read())


def mm_gen(prompt, key):
    resp = http_json('https://api.minimax.chat/v1/image_generation',
                     {'model': 'image-01', 'prompt': prompt, 'aspect_ratio': '16:9',
                      'response_format': 'url', 'n': 1},
                     {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    base = resp.get('base_resp') or {}
    if base.get('status_code') not in (0, '0'):
        return None
    urls = (resp.get('data') or {}).get('image_urls') or []
    return urls[0] if urls else None


def qwen_gen(prompt, key):
    headers = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json',
               'X-DashScope-Async': 'enable'}
    resp = http_json('https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
                     {'model': 'wanx2.1-t2i-turbo', 'input': {'prompt': prompt},
                      'parameters': {'size': '1280*720', 'n': 1, 'style': '<anime>',
                                     'negative_prompt': ('低分辨率,低画质,肢体畸形,手指畸形,文字,水印,边框,'
                                                         'logo,签名,3D渲染,写实,真人,构图混乱')}},
                     headers)
    task_id = (resp.get('output') or {}).get('task_id')
    if not task_id:
        return None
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


def audit(path, expect, key):
    b64 = base64.b64encode(open(path, 'rb').read()).decode('ascii')
    prompt = ('这是恋爱叙事游戏的背景插画。请检查：1)画面内容是否符合"%(e)s"；'
              '2)有无文字水印/logo/签名/乱码文字（必须明确回答有或没有，位置在哪）；'
              '3)人物（如有）有无畸形/多指/扭曲；4)画质与风格是否统一可用。'
              '5)最后一行结论必须只写"可用"或"需重绘"，并给出原因。' % {'e': expect})
    payload = {'model': MODEL, 'messages': [{'role': 'user', 'content': [
        {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + b64}},
        {'type': 'text', 'text': prompt}]}], 'max_tokens': 600}
    resp = http_json(VL_URL, payload, {'Authorization': 'Bearer ' + KEY_QWEN,
                                       'Content-Type': 'application/json'}, timeout=180)
    return resp['choices'][0]['message']['content']


def is_accepted(verdict):
    """结论行须明确写“可用”，且不得提到需重绘/水印存在。"""
    m = re.search(r'[结论：:\s]*\n?\s*(可用|需重绘)', verdict)
    if not m:
        return False
    if m.group(1) == '需重绘':
        return False
    # 结论区（最后 120 字）出现水印字样则拒绝
    tail = verdict[-120:]
    if re.search(r'(有|存在|明显|右下角).{0,12}水印', tail):
        return False
    return True


def main():
    global KEY_QWEN
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--keys', default=None, help='只重绘指定 key（逗号分隔），默认全部')
    args = ap.parse_args()
    KEY_MM = load_key('MM_API_KEY')
    KEY_QWEN = load_key('QWEN_API_KEY')
    os.makedirs(BACKUP, exist_ok=True)
    results = {}
    if os.path.exists(OUT):
        results = json.load(open(OUT, encoding='utf-8'))

    jobs = [k for k in sorted(BGS) if k not in SKIP]
    if args.keys:
        want = set(x.strip() for x in args.keys.split(','))
        jobs = [k for k in jobs if k in want]
        results = {k: v for k, v in results.items() if k not in want}
    for i, key in enumerate(jobs):
        expect = BGS[key]
        prompt = '%s. %s.' % (STYLE, expect)
        cand = []
        verdict = ''
        accepted = False
        for round_idx in range(4):  # 最多 4 轮: 交替 MiniMax/Qwen
            url = None
            src = 'minimax'
            try:
                if round_idx % 2 == 0 and KEY_MM:
                    url = mm_gen(prompt, KEY_MM)
                if not url and KEY_QWEN:
                    url = qwen_gen(prompt, KEY_QWEN)
                    src = 'qwen'
            except Exception as e:
                print('  gen error', key, e)
                url = None
            if not url:
                print('  %s: 第%d轮无图' % (key, round_idx))
                continue
            tmp = os.path.join(BACKUP, '_cand_%s_%d.jpg' % (key, round_idx))
            try:
                download(url, tmp)
            except Exception as e:
                print('  download error', key, e)
                continue
            v = audit(tmp, expect, KEY_QWEN) if KEY_QWEN else ''
            cand.append({'provider': src, 'file': os.path.basename(tmp), 'verdict': v})
            if is_accepted(v):
                # 备份原图并采用
                old = os.path.join(BG_DIR, key + '.jpg')
                if os.path.exists(old) and not os.path.exists(os.path.join(BACKUP, key + '.jpg')):
                    os.replace(old, os.path.join(BACKUP, key + '.jpg'))
                os.replace(tmp, old)
                accepted = True
                verdict = v
                print('[%d/%d] %s -> 采用 (%s)' % (i + 1, len(jobs), key, src))
                break
            else:
                print('[%d/%d] %s -> 候选%d 不合格 (%s): %s' % (i + 1, len(jobs), key, round_idx, src, v[:80].replace('\n', ' ')))
                try:
                    os.remove(tmp)
                except OSError:
                    pass
        results[key] = {'expect': expect, 'accepted': accepted,
                        'candidates': cand, 'verdict': verdict}
        with open(OUT, 'w', encoding='utf-8') as f:
            json.dump(results, f, ensure_ascii=False, indent=1)
        time.sleep(0.5)

    print('=' * 40)
    for k, v in results.items():
        print('%-14s %s (%d candidates)' % (k, 'OK' if v['accepted'] else 'KEEP-OLD', len(v['candidates'])))


if __name__ == '__main__':
    main()

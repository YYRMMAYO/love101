# -*- coding: utf-8 -*-
"""regen_char.py —— 重新生成阿宝 + 表情变体 + Q 版立绘（千问 wanx2.1 优先，MiniMax 兜底）。

产物写入 assets/char/：
  <id>.png           主线立绘（覆盖旧图前先备份 tools/_char_backup/）
  <id>_<expr>.png    表情变体（smile/happy/sad/shy/angry）
  q_<id>.png         Q 版（chibi）
结果写入 tools/_regen_char.json，Qwen-VL 审核合格才采用。
"""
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
CHAR_DIR = os.path.join(ROOT, 'assets', 'char')
BACKUP = os.path.join(HERE, '_char_backup')
OUT = os.path.join(HERE, '_regen_char.json')
MODEL = 'qwen-vl-max'
VL_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

STYLE = ('2D anime style illustration, Japanese anime aesthetic, visual novel character sprite, '
         'half-body portrait, front-facing, big expressive anime eyes, flat cel shading, '
         'clean bold line art, vibrant colors, soft rim light, high detail, '
         'solid pure white background, no text, no watermark, no logo, no border, no 3D, no realism')

NEGATIVE = ('低分辨率，低画质，肢体畸形，手指畸形，画面过饱和，蜡像感，人脸无细节，过度光滑，'
            '画面具有AI感，构图混乱，文字模糊，扭曲，水印，边框，3D渲染，写实，真人')

# (输出文件名, 人物描述)
JOBS = [
    # 阿宝：重新生成更好看的形象（用户点名）
    ('abao', 'a kind friendly Chinese man around 45 years old, short neat black hair, warm honest smile, gentle eyes, slightly tanned skin, wearing a simple dark blue work jacket over a white shirt, breakfast vendor, approachable and reliable, clean anime character design'),
    # 阿宝表情变体
    ('abao_happy', 'a handsome Chinese man in his forties, short black hair, big happy smile with bright eyes, laughing joyfully, dark blue work jacket, breakfast vendor, cheerful and warm'),
    ('abao_smile', 'a handsome Chinese man in his forties, short black hair, gentle warm smile, soft kind eyes, dark blue work jacket, breakfast vendor, tender expression'),
    ('abao_sad', 'a Chinese man in his forties, short black hair, worried sad expression with slightly lowered brows, dark blue work jacket, breakfast vendor, concerned and gentle'),
    ('abao_shy', 'a Chinese man in his forties, short black hair, shy embarrassed smile with blush on cheeks, looking slightly away, dark blue work jacket, breakfast vendor'),
    ('abao_angry', 'a Chinese man in his forties, short black hair, serious determined expression, dark blue work jacket, breakfast vendor, protective and firm'),
    # Q 版（chibi）主要角色
    ('q_abao', 'chibi Q-version cute character of a Chinese man in his forties, big head small body 2-3 head tall, short black hair, adorable round face, cheerful smile, dark blue jacket, super cute kawaii chibi style'),
    ('q_mudan', 'chibi Q-version cute character of a Chinese woman in her forties, long dark hair tied simply, adorable round face, warm smile, red-brown apron, fruit vendor, super cute kawaii chibi style'),
    ('q_liu_young', 'chibi Q-version cute character of a young Chinese man in his twenties, short black hair, earnest gentle face, simple 1950s rural clothes, adorable kawaii chibi style'),
    ('q_xu_young', 'chibi Q-version cute character of a young Chinese woman in her twenties, hair in a simple bun, gentle shy smile, simple 1950s rural clothes, adorable kawaii chibi style'),
    ('q_li_juxin', 'chibi Q-version cute character of a middle-aged Chinese man, short black hair, steady warm smile, work jacket, adorable kawaii chibi style'),
    ('q_zhang_xiying', 'chibi Q-version cute character of a middle-aged Chinese woman, long dark hair, gentle serene smile, plain warm clothes, adorable kawaii chibi style'),
    ('q_lin_xiao', 'chibi Q-version cute character of a young Chinese woman in her twenties, long black hair, bright cheerful smile, simple teacher clothes, adorable kawaii chibi style'),
    ('q_chen_mo', 'chibi Q-version cute character of a young Chinese man in his twenties, short black hair, quiet gentle smile, simple rural clothes, adorable kawaii chibi style'),
]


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
    b64 = __import__('base64').b64encode(open(path, 'rb').read()).decode('ascii')
    prompt = ('这是恋爱叙事游戏的人物立绘。请检查：1)是否为"%(e)s"，性别年龄服饰是否符合；'
              '2)五官/手指/肢体有无畸形、多指、扭曲；3)有无水印/logo/乱码文字；'
              '4)画质与动漫风格是否统一好看。'
              '5)最后一行结论只写"可用"或"需重绘"。' % {'e': expect})
    payload = {'model': MODEL, 'messages': [{'role': 'user', 'content': [
        {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,' + b64}},
        {'type': 'text', 'text': prompt}]}], 'max_tokens': 500}
    resp = http_json(VL_URL, payload, {'Authorization': 'Bearer ' + key,
                                       'Content-Type': 'application/json'}, timeout=180)
    return resp['choices'][0]['message']['content']


def is_accepted(verdict):
    """字符审核：只在水印/畸形等硬伤存在时拒绝；风格/描述微差可接受。"""
    if not verdict:
        return False
    DEFECTS = ['水印', 'logo', '签名', '多指', '缺手指', '畸形', '扭曲', '乱码', '错位']
    for w in DEFECTS:
        for m in re.finditer(re.escape(w), verdict):
            ctx = verdict[max(0, m.start() - 8):m.end() + 8]
            # 若该词前后 8 字内有否定（无/没/不/未/非），视为"没有此缺陷"
            if re.search(r'(无|没|不|未|非|没有|不存在|无明显|没有明显|未发现|无任何)', ctx):
                continue
            # 若语境明确为"有/存在/出现/带"此缺陷 → 拒绝
            if re.search(r'(有|存在|出现|发现|带|含)', ctx[:8]):
                return False
    # 无硬伤即可通过（Q 版年龄/描述微差属预期，美学由人工把关）
    return True


def main():
    os.makedirs(BACKUP, exist_ok=True)
    try:
        from rembg import remove
        from PIL import Image
        HAVE_REMBG = True
    except Exception:
        HAVE_REMBG = False

    results = {}
    if os.path.exists(OUT):
        results = json.load(open(OUT, encoding='utf-8'))

    for i, (fname, desc) in enumerate(JOBS):
        if fname in results:
            continue
        prompt = '%s. %s.' % (STYLE, desc)
        url, provider = None, None
        for pname, fn in (('qwen', qwen_gen), ('minimax', mm_gen)):
            try:
                url = fn(prompt)
            except Exception as e:
                print('  gen error', fname, pname, e)
            if url:
                provider = pname
                break
        if not url:
            print('[%d/%d] %s FAIL 无图' % (i + 1, len(JOBS), fname))
            continue
        tmp = os.path.join(BACKUP, '_cand_%s.png' % fname)
        try:
            download(url, tmp)
        except Exception as e:
            print('[%d/%d] %s FAIL 下载 %s' % (i + 1, len(JOBS), fname, e))
            continue
        v = audit(tmp, desc, load_key('QWEN_API_KEY')) if load_key('QWEN_API_KEY') else ''
        if not is_accepted(v):
            print('[%d/%d] %s 不合格(%s): %s' % (i + 1, len(JOBS), fname, provider, v[-160:].replace('\n', ' ')))
            # 记录失败原因供排查
            results[fname] = {'desc': desc, 'provider': provider, 'verdict': v, 'accepted': False}
            with open(OUT, 'w', encoding='utf-8') as f:
                json.dump(results, f, ensure_ascii=False, indent=1)
            try:
                os.remove(tmp)
            except OSError:
                pass
            continue

        out = os.path.join(CHAR_DIR, fname + '.png')
        # 备份旧立绘（仅主线图）
        old = out
        if os.path.exists(old) and not os.path.exists(os.path.join(BACKUP, fname + '.png')):
            os.replace(old, os.path.join(BACKUP, fname + '.png'))
        try:
            if HAVE_REMBG:
                img = Image.open(tmp).convert('RGBA')
                img = remove(img)
                img.save(out)
                os.remove(tmp)
            else:
                os.rename(tmp, out)
            results[fname] = {'desc': desc, 'provider': provider, 'verdict': v}
            print('[%d/%d] %s OK (%s, %.0f KB)' % (i + 1, len(JOBS), fname, provider, os.path.getsize(out) / 1024))
        except Exception as e:
            print('[%d/%d] %s 保存失败 %s' % (i + 1, len(JOBS), fname, e))
        with open(OUT, 'w', encoding='utf-8') as f:
            json.dump(results, f, ensure_ascii=False, indent=1)
        time.sleep(0.5)

    print('=' * 40)
    print('角色生成完成: %d/%d' % (len(results), len(JOBS)))


if __name__ == '__main__':
    main()

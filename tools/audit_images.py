# -*- coding: utf-8 -*-
"""audit_images.py —— 用 Qwen-VL 审核背景插画 / 人物立绘 / 主视觉。

审核维度：内容是否符合场景、人物数量、是否有畸形/扭曲/AI 伪影（手指、五官、
肢体、文字乱码、比例失调）、整体画质。结果写入 tools/_audit.json，可断点续跑。
"""
import base64
import json
import os
import sys
import time
import urllib.request
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')
OUT = os.path.join(HERE, '_audit.json')

MODEL = 'qwen-vl-max'
API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

BG_DIR = os.path.join(ROOT, 'assets', 'bg')
CHAR_DIR = os.path.join(ROOT, 'assets', 'char')
UI_DIR = os.path.join(ROOT, 'assets', 'ui')

# 背景图的场景期望（用于判定内容是否符合）
BG_EXPECT = {
    'airport': '机场大厅', 'cafe': '咖啡馆', 'citynight': '夜晚城市街道/地铁站口',
    'classroom': '乡村教室', 'courtyard': '老宅院落', 'forest': '深山老林',
    'graveyard': '墓园', 'hospital': '医院病房', 'kitchen': '厨房', 'livingroom': '老屋客厅',
    'market': '水果摊/集市', 'park': '公园', 'rainstreet': '雨夜街道', 'room': '老宅书房/卧室',
    'staircase': '山间石阶', 'summit': '山顶', 'village': '山村', 'wedding': '乡村婚礼现场',
}

PROMPT = (
    '请以"审核者"身份检查这张图片，用中文分点输出：\n'
    '1) 画面内容：是什么场景？有没有人物？人物数量与姿态？\n'
    '2) 畸形检查：人物五官/手指/肢体是否有畸形、扭曲、错位、多余或缺失？'
    '物品透视是否错误？有无 AI 伪影（融合、溶解、异常接缝、乱码文字、水印）？\n'
    '3) 与预期场景"%(expect)s"是否匹配？\n'
    '4) 画质与整体观感（构图、光线、风格统一度、是否可用）。\n'
    '5) 结论：可用 / 需重绘，一句话说明原因。'
)


def load_key():
    for line in open(ENV, encoding='utf-8'):
        if line.startswith('QWEN_API_KEY='):
            return line.split('=', 1)[1].strip()
    return None


def audit_image(path, expect, key, model=MODEL, timeout=180):
    b64 = base64.b64encode(open(path, 'rb').read()).decode('ascii')
    prompt = PROMPT % {'expect': expect}
    payload = {'model': model, 'messages': [{'role': 'user', 'content': [
        {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + b64}},
        {'type': 'text', 'text': prompt}]}], 'max_tokens': 1200}
    req = urllib.request.Request(API_URL, data=json.dumps(payload).encode('utf-8'),
                                 headers={'Authorization': 'Bearer ' + key,
                                          'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = json.loads(r.read().decode('utf-8'))
    return body['choices'][0]['message']['content']


def main():
    key = load_key()
    if not key:
        sys.exit('no QWEN_API_KEY in love101/.env')
    results = {}
    if os.path.exists(OUT):
        results = json.load(open(OUT, encoding='utf-8'))

    jobs = []
    for name in sorted(os.listdir(BG_DIR)):
        if name.endswith('.jpg'):
            key_id = 'bg/' + name[:-4]
            jobs.append((key_id, os.path.join(BG_DIR, name), BG_EXPECT.get(name[:-4], '通用场景')))
    for name in sorted(os.listdir(CHAR_DIR)):
        if name.endswith('.png') and not name.startswith('_'):
            key_id = 'char/' + name[:-4]
            jobs.append((key_id, os.path.join(CHAR_DIR, name), '人物立绘（半身像，单人）'))
    for name in sorted(os.listdir(UI_DIR)):
        if name.endswith(('.jpg', '.png')):
            key_id = 'ui/' + name[:-4]
            jobs.append((key_id, os.path.join(UI_DIR, name), '七夕标题主视觉'))

    todo = [(k, p, e) for k, p, e in jobs if k not in results]
    print('总任务 %d，待审核 %d' % (len(jobs), len(todo)))
    for i, (kid, path, expect) in enumerate(todo):
        try:
            text = audit_image(path, expect, key)
            results[kid] = {'path': os.path.relpath(path, ROOT), 'expect': expect, 'verdict': text}
            print('[%d/%d] %s -> OK (%d chars)' % (i + 1, len(todo), kid, len(text)))
        except Exception as e:
            print('[%d/%d] %s -> ERROR %s' % (i + 1, len(todo), kid, e))
            results[kid] = {'path': os.path.relpath(path, ROOT), 'expect': expect, 'error': str(e)}
        with open(OUT, 'w', encoding='utf-8') as f:
            json.dump(results, f, ensure_ascii=False, indent=1)
        time.sleep(0.3)
    print('DONE, %d results' % len(results))


if __name__ == '__main__':
    main()

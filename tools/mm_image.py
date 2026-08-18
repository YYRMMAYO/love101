# -*- coding: utf-8 -*-
"""mm_image.py —— MiniMax 文生图（成本可控：单图、可指定比例/输出）。

用法:
  python tools/mm_image.py --prompt "..." --out assets/ui/title.jpg [--ratio 16:9]
"""
import argparse
import json
import os
import sys
import urllib.request
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV = os.path.join(ROOT, '.env')

BASE = 'https://api.minimax.chat/v1'


def load_key():
    if not os.path.exists(ENV):
        sys.exit('no .env')
    for line in open(ENV, encoding='utf-8'):
        if line.startswith('MM_API_KEY='):
            return line.split('=', 1)[1].strip()
    sys.exit('no key')


def gen_image(prompt, ratio='16:9', model='image-01'):
    payload = {
        'model': model,
        'prompt': prompt,
        'aspect_ratio': ratio,
        'response_format': 'url',
        'n': 1,
    }
    req = urllib.request.Request(
        BASE + '/image_generation',
        data=json.dumps(payload).encode('utf-8'),
        headers={'Authorization': 'Bearer ' + load_key(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        return {'http_error': e.code, 'body': e.read().decode('utf-8', 'replace')[:600]}
    except Exception as e:
        return {'error': str(e)}


def download(url, out):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=180) as r, open(out, 'wb') as f:
        f.write(r.read())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--prompt', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--ratio', default='16:9')
    ap.add_argument('--model', default='image-01')
    args = ap.parse_args()

    out = args.out if os.path.isabs(args.out) else os.path.join(ROOT, args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)

    resp = gen_image(args.prompt, args.ratio, args.model)
    if 'http_error' in resp or 'error' in resp:
        print('FAIL:', resp)
        sys.exit(1)

    base = resp.get('base_resp') or {}
    status = base.get('status_code', '?')
    if status not in (0, '0') and status != '?':
        print('FAIL status:', status, base.get('status_msg'))
        sys.exit(1)

    data = resp.get('data') or {}
    urls = data.get('image_urls') or []
    if not urls:
        print('FAIL: no image_urls', json.dumps(resp, ensure_ascii=False)[:400])
        sys.exit(1)

    download(urls[0], out)
    size = os.path.getsize(out)
    print('OK: %s (%.1f KB), ratio=%s' % (os.path.relpath(out, ROOT), size / 1024, args.ratio))
    # 打印可能的计费信息（如有）
    for k in ('used_amount', 'coin', 'price', 'usage'):
        if k in data:
            print('  cost-info %s=%s' % (k, data[k]))


if __name__ == '__main__':
    main()

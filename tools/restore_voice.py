# -*- coding: utf-8 -*-
"""restore_voice.py —— 把“文本未变”的台词配音回退到旧版（已验证的好音色），
只重生成新增/变更台词。

用法（在 love101/ 下）：
  python tools/story_parser.py               # 刷新 _lines.json
  python tools/restore_voice.py              # 从 _backup/ 复制旧 mp3 到匹配的新 id，打印需重生成 id 列表
  python tools/tts.py --engine minimax --lines <上面的列表> --force   # 重生成新增/变更行

匹配规则：同一说话者 + 同一净化文本 → 视为未变，复用旧版 mp3。
说明：manifest 由后续 `tts.py` 统一重写；由于 tts.py 已回退到与旧版一致的 speaker 名映射，
     复用旧音频行的 voice 配置与旧版一致，不会失真。
"""
import glob
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VOICE_DIR = os.path.join(ROOT, 'assets', 'voice')
LINES_JSON = os.path.join(HERE, '_lines.json')
BACKUP_ROOT = os.path.join(ROOT, '..', '_backup')


def find_backup():
    """定位最近一次 v3 基线备份目录（含 love101/tools/_lines.json 与 love101/assets/voice）。"""
    cands = sorted(glob.glob(os.path.join(BACKUP_ROOT, 'love101_v3_baseline_*', 'love101')))
    for c in reversed(cands):
        if os.path.exists(os.path.join(c, 'tools', '_lines.json')) and \
           os.path.exists(os.path.join(c, 'assets', 'voice')):
            return c
    return None


def load_json(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def main():
    backup = find_backup()
    if not backup:
        print('未找到备份目录（_backup/love101_v3_baseline_*），无法回退音频。')
        sys.exit(2)
    print('备份目录:', os.path.relpath(backup, ROOT))

    old_lines = load_json(os.path.join(backup, 'tools', '_lines.json'))
    new_lines = load_json(LINES_JSON)

    # 旧版映射：(speaker, clean) -> [old_id, ...]（按序取用，避免重复台词复用同一文件）
    old_map = {}
    for l in old_lines:
        if not l.get('clean'):
            continue
        key = (l.get('speaker') or '', l.get('clean'))
        old_map.setdefault(key, []).append(l['id'])

    used = {k: 0 for k in old_map}
    restored = 0
    to_regenerate = []

    for nl in new_lines:
        if not nl.get('clean'):
            continue
        key = (nl.get('speaker') or '', nl.get('clean'))
        pool = old_map.get(key, [])
        idx = used.get(key, 0)
        if idx < len(pool):
            old_id = pool[idx]
            used[key] = idx + 1
            src = os.path.join(backup, 'assets', 'voice', old_id + '.mp3')
            dst = os.path.join(VOICE_DIR, nl['id'] + '.mp3')
            if os.path.exists(src) and os.path.getsize(src) > 0:
                shutil.copy(src, dst)
                restored += 1
                continue
        to_regenerate.append(nl['id'])

    print('已回退（复用旧版音频）: %d 条' % restored)
    print('需重生成（新增/变更）: %d 条' % len(to_regenerate))
    if to_regenerate:
        print('REGEN_LINES=%s' % ','.join(to_regenerate))
        # 写出清单便于后续 tts.py 消费
        with open(os.path.join(HERE, '_regen.txt'), 'w', encoding='utf-8') as f:
            f.write(','.join(to_regenerate))
        print('已写出 tools/_regen.txt')


if __name__ == '__main__':
    main()

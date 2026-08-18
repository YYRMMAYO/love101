# -*- coding: utf-8 -*-
"""validate_data.py —— 数据层结构校验。

检查项：
  1. 台词 id 唯一（复用 story_parser 走查）
  2. BG_IMAGES 键对应的 assets/bg/<key>.jpg 文件存在
  3. 每个可朗读台词的 voice 映射齐全（id 非空）
  4. 每个 mood 都有粒子主题 / BGM 音阶（与 engine.js 的 FX_THEMES / Audio.SCALES 对齐）
"""
import json
import os
import sys

from story_parser import (collect_lines, extract_top_consts, DATA_JS,
                          OUT_LINES, OUT_STORY)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BG_DIR = os.path.join(ROOT, 'assets', 'bg')

MOODS = ['sweet', 'dark', 'reunion', 'pain', 'obsession', 'hope', 'real', 'complete']


def main():
    consts = extract_top_consts(DATA_JS)
    story = consts.get('STORY', {})
    characters = consts.get('CHARACTERS', {})
    voice_by_name = consts.get('VOICE_BY_NAME', {})
    bg_images = consts.get('BG_IMAGES', {})

    errors = []

    # 1. 台词 id 唯一
    lines = collect_lines(story, characters, voice_by_name)
    ids = [l['id'] for l in lines]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        errors.append('重复 voiceId: %s' % dup)

    # 2. 背景文件存在
    missing_bg = [k for k, v in bg_images.items()
                  if not os.path.exists(os.path.join(ROOT, v.replace('/', os.sep)))]
    if missing_bg:
        errors.append('背景文件缺失: %s' % missing_bg)

    # 3. 语音映射齐全
    missing_voice = [l['id'] for l in lines
                     if l['clean'] and not (l['voice'] and l['voice'].get('id'))]
    if missing_voice:
        errors.append('缺语音映射: %s' % missing_voice)

    # 4. mood 覆盖
    chapter_moods = {ch.get('mood') for ch in story.get('chapters', [])}
    unthemed = [m for m in chapter_moods if m not in MOODS]
    if unthemed:
        errors.append('mood 无粒子主题/BGM 覆盖: %s' % unthemed)

    # 5. CHARACTERS 引用的 char 都存在
    unknown_char = set()
    for ch in story.get('chapters', []):
        for scene in ch.get('scenes', []):
            for a in scene.get('actors', []):
                if a.get('char') not in characters:
                    unknown_char.add(a.get('char'))
    if unknown_char:
        errors.append('引用未知人物: %s' % sorted(unknown_char))

    # 6. manifest 与 _lines.json 对齐（id 集合一致、speaker 一致，§7.5）
    manifest_path = os.path.join(ROOT, 'assets', 'voice', 'manifest.json')
    if os.path.exists(manifest_path):
        with open(manifest_path, 'r', encoding='utf-8') as f:
            manifest = json.load(f)
        speakable_ids = {l['id'] for l in lines if l['clean']}
        manifest_ids = set(manifest.keys())
        missing_in_manifest = sorted(speakable_ids - manifest_ids)
        stale_in_manifest = sorted(manifest_ids - speakable_ids)
        if missing_in_manifest:
            errors.append('manifest 缺配音条目: %s' % missing_in_manifest[:20])
        if stale_in_manifest:
            errors.append('manifest 存在多余条目(无对应台词): %s' % stale_in_manifest[:20])
        speaker_mismatch = []
        for l in lines:
            if not l['clean'] or l['id'] not in manifest:
                continue
            m = manifest[l['id']]
            if (m.get('speaker') or '') != (l['speaker'] or ''):
                speaker_mismatch.append(l['id'])
        if speaker_mismatch:
            errors.append('manifest 与台词 speaker 不一致: %s' % speaker_mismatch[:20])

    print('台词: %d, 背景: %d, mood: %d, 人物: %d' % (
        len(lines), len(bg_images), len(chapter_moods), len(characters)))
    if errors:
        for e in errors:
            print('ERROR:', e)
        sys.exit(1)
    print('validate_data: 全部通过')
    sys.exit(0)


if __name__ == '__main__':
    main()

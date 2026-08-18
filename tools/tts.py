# -*- coding: utf-8 -*-
"""tts.py —— 批量生成配音。

默认引擎: MiniMax speech-02-hd（更自然、有情绪），可用 --engine edge 回退到 edge-tts。

输入: tools/_lines.json（由 story_parser.py 产出）
输出: assets/voice/<voiceId>.mp3 + assets/voice/manifest.json

特性: 增量生成（已存在且非空则跳过，--force 强制重生成）、失败重试、并发、
      空文本/纯标点跳过。manifest 记录引擎与音色。
"""
import argparse
import asyncio
import base64
import json
import os
import sys
import urllib.request
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LINES_JSON = os.path.join(HERE, '_lines.json')
VOICE_DIR = os.path.join(ROOT, 'assets', 'voice')
MANIFEST = os.path.join(VOICE_DIR, 'manifest.json')
ENV = os.path.join(ROOT, '.env')

CONCURRENCY = 2
RETRIES = 3

MM_BASE = 'https://api.minimax.chat/v1/t2a_v2'
MM_MODEL = 'speech-02-hd'

# ---------------------------------------------------------------
# MiniMax 音色映射（speaker 名 -> voice_id / speed / pitch）
# 覆盖 VOICE_BY_NAME 与 CHARACTERS.voice，让每个角色都有独立的自然音色。
# ---------------------------------------------------------------
MM_VOICES = {
    '':        {'voice_id': 'audiobook_female_1', 'speed': 0.95, 'pitch': 0},   # 旁白：温暖叙述女声
    '旁白':     {'voice_id': 'audiobook_female_1', 'speed': 0.95, 'pitch': 0},
    '牡丹':     {'voice_id': 'female-chengshu',    'speed': 0.98, 'pitch': 0},   # 中年水果摊大姐
    '阿宝':     {'voice_id': 'male-qn-jingying',   'speed': 0.98, 'pitch': 0},   # 中年早点摊大哥
    '石立华':   {'voice_id': 'audiobook_male_1',   'speed': 0.9,  'pitch': 0},   # 90 岁老人
    '张梅兰':   {'voice_id': 'female-yujie',       'speed': 0.88, 'pitch': -2},
    '吉官兵':   {'voice_id': 'male-qn-jingying',   'speed': 0.97, 'pitch': 0},
    '董德贵':   {'voice_id': 'audiobook_male_1',   'speed': 0.88, 'pitch': 0},   # 聋哑老人（无台词，占位）
    '刘国江':   {'voice_id': 'male-qn-qingse',     'speed': 0.96, 'pitch': 0},   # 青年
    '徐朝清':   {'voice_id': 'female-shaonv',      'speed': 0.94, 'pitch': 0},   # 青年
    '李居鑫':   {'voice_id': 'male-qn-jingying',   'speed': 0.96, 'pitch': 0},
    '张锡英':   {'voice_id': 'female-chengshu',    'speed': 0.95, 'pitch': 0},
    '王聪':     {'voice_id': 'audiobook_male_1',   'speed': 0.92, 'pitch': 0},
    '李翠花':   {'voice_id': 'female-yujie',       'speed': 0.9,  'pitch': -2},
    '林晓':     {'voice_id': 'female-tianmei',     'speed': 1.0,  'pitch': 0},
    '陈默':     {'voice_id': 'male-qn-qingse',     'speed': 0.97, 'pitch': 0},
    '黄达庆':   {'voice_id': 'audiobook_male_1',   'speed': 0.92, 'pitch': 0},   # 84 岁环卫工
    '柯美娥':   {'voice_id': 'female-yujie',       'speed': 0.9,  'pitch': -2},  # 72 岁妻子
    '女儿':     {'voice_id': 'female-shaonv',      'speed': 1.08, 'pitch': 0},
    '校长':     {'voice_id': 'presenter_male',     'speed': 0.98, 'pitch': 0},
    '村民':     {'voice_id': 'male-qn-jingying',   'speed': 0.96, 'pitch': 0},
}
MM_DEFAULT = {'voice_id': 'audiobook_female_1', 'speed': 1.0, 'pitch': 0}

# char_id → 音色：区分青年/老年等同一姓名的不同角色实例（P1 修复）。
# 命中优先级高于 MM_VOICES（按姓名），保证「老年徐朝清/刘国江」不再误用少女/青年音。
MM_CHAR_VOICES = {
    # 第一章 · 地铁站口
    'mudan':        {'voice_id': 'female-chengshu', 'speed': 0.97, 'pitch': 0},   # 中年水果摊大姐
    'abao':         {'voice_id': 'male-qn-jingying', 'speed': 0.98, 'pitch': 0},  # 中年早点摊大哥
    # 第二章 · 一封写进生命的信
    'shi_lihua':    {'voice_id': 'audiobook_male_1', 'speed': 0.88, 'pitch': -2}, # 90 岁老人
    'zhang_meilan': {'voice_id': 'female-yujie',     'speed': 0.86, 'pitch': -2}, # 老年女性
    # 第三章 · 你为我洗衣，我为你养老
    'ji_guanbing':  {'voice_id': 'male-qn-jingying', 'speed': 0.97, 'pitch': 0},
    'dong_deguo':   {'voice_id': 'audiobook_male_1', 'speed': 0.88, 'pitch': 0},  # 聋哑老人（无台词，占位）
    # 第四章 · 爱情天梯（青年/老年区分）
    'liu_young':    {'voice_id': 'male-qn-qingse',   'speed': 0.98, 'pitch': 0},  # 青年刘国江
    'liu_old':      {'voice_id': 'audiobook_male_1', 'speed': 0.85, 'pitch': -3}, # 老年刘国江
    'xu_young':     {'voice_id': 'female-shaonv',    'speed': 0.95, 'pitch': 0},  # 青年徐朝清
    'xu_old':       {'voice_id': 'female-chengshu',  'speed': 0.85, 'pitch': -3}, # 老年徐朝清
    # 第五章 · 你是我的眼睛
    'li_juxin':     {'voice_id': 'male-qn-jingying', 'speed': 0.96, 'pitch': 0},
    'zhang_xiying': {'voice_id': 'female-chengshu',  'speed': 0.94, 'pitch': 0},
    # 第六章 · 千里之外，我来娶你
    'wang_cong':    {'voice_id': 'audiobook_male_1', 'speed': 0.86, 'pitch': -2}, # 老年
    'li_cuihua':    {'voice_id': 'female-yujie',     'speed': 0.85, 'pitch': -2}, # 老年
    # 第七章 · 大山里的婚礼
    'lin_xiao':     {'voice_id': 'female-tianmei',   'speed': 1.0,  'pitch': 0},  # 青年女性
    'chen_mo':      {'voice_id': 'male-qn-qingse',   'speed': 0.98, 'pitch': 0},  # 青年男性
    # 第八章 · 我是他的脑，他是我的脚
    'huang_daqing': {'voice_id': 'audiobook_male_1', 'speed': 0.85, 'pitch': -3}, # 84 岁环卫工
    'ke_meie':      {'voice_id': 'female-yujie',     'speed': 0.85, 'pitch': -3}, # 72 岁妻子
}

# 旁白按类型分层（P3 修复）：统一温暖成熟女声，按开屏/序章/一般/过渡/终章区分语速，
# 用 female-chengshu（温暖自然）替换 audiobook_female_1（机械/平淡），消除开场机械音。
MM_NARRATION = {
    'opening':    {'voice_id': 'female-chengshu', 'speed': 0.90, 'pitch': 0},  # 开屏：温暖、稍慢
    'prologue':   {'voice_id': 'female-chengshu', 'speed': 0.93, 'pitch': 0},  # 序章
    'normal':     {'voice_id': 'female-chengshu', 'speed': 0.95, 'pitch': 0},  # 一般叙述
    'transition': {'voice_id': 'female-chengshu', 'speed': 0.88, 'pitch': 0},  # 章节过渡：更沉淀
    'finale':     {'voice_id': 'female-chengshu', 'speed': 0.85, 'pitch': 0},  # 终章/片尾：庄重
    'letter':     {'voice_id': 'audiobook_male_1', 'speed': 0.85, 'pitch': -2},# 信/碑文
}


def resolve_cfg(line):
    """按 char_id → 旁白类型 → 姓名 的优先级解析音色（与 story_parser 的 char_id/narration_kind 对齐）。"""
    speaker = line.get('speaker') or ''
    char_id = line.get('char_id')
    if char_id and char_id in MM_CHAR_VOICES:
        return dict(MM_CHAR_VOICES[char_id])
    if not speaker or speaker == '旁白':
        # 旁白：按类型分层（开屏/序章/一般/过渡/终章/信碑文）
        kind = line.get('narration_kind') or 'normal'
        return dict(MM_NARRATION.get(kind, MM_NARRATION['normal']))
    if speaker in MM_VOICES:
        return dict(MM_VOICES[speaker])
    return dict(MM_DEFAULT)

# 情绪 -> 轻微 speed/pitch 微调（在旧版已验证音色基础上做细微变化，保持自然，不做大幅降速/变调）
EMOTION_TUNE = {
    'cry':       {'speed': -0.04, 'pitch': -1},
    'sad':       {'speed': -0.03, 'pitch': -1},
    'grief':     {'speed': -0.04, 'pitch': -1},
    'tender':    {'speed': -0.02, 'pitch': 0},
    'love':      {'speed': -0.02, 'pitch': 0},
    'shy':       {'speed': -0.02, 'pitch': 0},
    'smile':     {'speed': +0.02, 'pitch': 0},
    'angry':     {'speed': +0.03, 'pitch': +1},
    'firm':      {'speed': +0.02, 'pitch': +1},
    'surprised': {'speed': +0.02, 'pitch': +1},
    'calm':      {'speed': -0.02, 'pitch': 0},
    'inner':     {'speed': -0.03, 'pitch': -1},  # 内心独白：略轻
    'fear':      {'speed': -0.02, 'pitch': -1},
}


# 情绪 → MiniMax voice_setting.emotion 枚举（speech-02-hd 支持，P2 情绪控制）。
# 未映射的情绪不传 emotion，由模型按文本自动匹配（更自然）。
MM_EMOTION_MAP = {
    'cry': 'sad', 'sad': 'sad', 'grief': 'sad',
    'tender': 'calm', 'love': 'calm', 'shy': 'calm', 'inner': 'calm',
    'smile': 'happy',
    'angry': 'angry',
    'firm': 'calm',
    'surprised': 'surprised',
    'calm': 'calm',
    'fear': 'fearful',
}


def tune_cfg(cfg, emotion):
    """在基础音色上叠加轻微情绪微调，钳制范围避免机械感。"""
    tune = EMOTION_TUNE.get(emotion)
    if not tune:
        return cfg
    out = dict(cfg)
    out['speed'] = round(min(1.1, max(0.80, cfg.get('speed', 1.0) + tune['speed'])), 3)
    out['pitch'] = round(max(-4, min(4, cfg.get('pitch', 0) + tune['pitch'])), 1)
    return out


def load_key():
    if not os.path.exists(ENV):
        return None
    for line in open(ENV, encoding='utf-8'):
        if line.startswith('MM_API_KEY='):
            return line.split('=', 1)[1].strip()
    return None


def load_lines():
    if not os.path.exists(LINES_JSON):
        print('缺少 %s，请先运行 python tools/story_parser.py' % LINES_JSON)
        sys.exit(2)
    with open(LINES_JSON, 'r', encoding='utf-8') as f:
        return json.load(f)


def mm_synth(text, cfg, key, emotion=None):
    """调用 MiniMax t2a_v2，返回 mp3 字节；失败抛异常。emotion 为 MiniMax 情绪枚举。"""
    vs = {
        'voice_id': cfg['voice_id'],
        'speed': cfg['speed'],
        'vol': 1.0,
        'pitch': cfg['pitch'],
    }
    if emotion:
        vs['emotion'] = emotion
    payload = {
        'model': MM_MODEL,
        'text': text,
        'voice_setting': vs,
        'audio_setting': {'sample_rate': 32000, 'bitrate': 128000, 'format': 'mp3', 'channel': 1},
    }
    req = urllib.request.Request(MM_BASE, data=json.dumps(payload).encode('utf-8'),
                                 headers={'Authorization': 'Bearer ' + key,
                                          'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        resp = json.loads(r.read().decode('utf-8'))
    base = resp.get('base_resp') or {}
    if base.get('status_code') not in (0, '0'):
        raise RuntimeError('MiniMax status %s: %s' % (base.get('status_code'), base.get('status_msg')))
    audio = (resp.get('data') or {}).get('audio')
    if not audio:
        raise RuntimeError('MiniMax 未返回 audio')
    try:
        raw = bytes.fromhex(audio)
        if raw[:3] == b'ID3' or raw[:2] == b'\xff\xfb':
            return raw
    except Exception:
        pass
    return base64.b64decode(audio)


async def gen_one_minimax(line, sem, stats, key, force=False):
    pid = line['id']
    clean = line['clean']
    if not clean:
        stats['skipped'] += 1
        return None
    out = os.path.join(VOICE_DIR, pid + '.mp3')
    if not force and os.path.exists(out) and os.path.getsize(out) > 0:
        stats['skipped'] += 1
        return pid
    cfg = tune_cfg(resolve_cfg(line), line.get('emotion'))
    emotion = MM_EMOTION_MAP.get(line.get('emotion'))
    async with sem:
        for attempt in range(RETRIES + 1):
            try:
                raw = await asyncio.to_thread(mm_synth, clean, cfg, key, emotion)
                with open(out, 'wb') as f:
                    f.write(raw)
                if os.path.getsize(out) > 0:
                    stats['ok'] += 1
                    return pid
            except Exception as e:
                is_rate = 'rate limit' in str(e) or '1002' in str(e)
                if attempt == RETRIES:
                    stats['failed'] += 1
                    print('FAIL %s: %s' % (pid, e))
                    return None
                # 限流退避更长，避免 RPM 惩罚
                await asyncio.sleep((8 if is_rate else 1.5) * (attempt + 1))
    return None


async def gen_one_edge(line, sem, stats, force=False):
    import edge_tts
    pid = line['id']
    clean = line['clean']
    if not clean:
        stats['skipped'] += 1
        return None
    out = os.path.join(VOICE_DIR, pid + '.mp3')
    if not force and os.path.exists(out) and os.path.getsize(out) > 0:
        stats['skipped'] += 1
        return pid
    v = line['voice'] or {}
    voice = v.get('id') or 'zh-CN-YunyangNeural'
    rate = v.get('rate') or '+0%'
    pitch = v.get('pitch') or '+0Hz'
    async with sem:
        for attempt in range(RETRIES + 1):
            try:
                comm = edge_tts.Communicate(clean, voice=voice, rate=rate, pitch=pitch)
                await comm.save(out)
                if os.path.exists(out) and os.path.getsize(out) > 0:
                    stats['ok'] += 1
                    return pid
            except Exception as e:
                if attempt == RETRIES:
                    stats['failed'] += 1
                    print('FAIL %s: %s' % (pid, e))
                    return None
                await asyncio.sleep(1.5 * (attempt + 1))
    return None


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--engine', choices=['minimax', 'edge'], default='minimax',
                    help='配音引擎（默认 minimax，更自然；edge 为 edge-tts 兜底）')
    ap.add_argument('--force', action='store_true', help='强制重新生成（默认跳过已存在文件）')
    ap.add_argument('--lines', default=None, help='可选：只生成指定 voiceId（逗号分隔）')
    args = ap.parse_args()

    os.makedirs(VOICE_DIR, exist_ok=True)
    all_lines = load_lines()
    lines = all_lines
    if args.lines:
        want = set(x.strip() for x in args.lines.split(','))
        lines = [l for l in all_lines if l['id'] in want]

    key = load_key() if args.engine == 'minimax' else None
    if args.engine == 'minimax' and not key:
        print('未找到 MM_API_KEY，改用 edge 引擎')
        args.engine = 'edge'

    stats = {'ok': 0, 'skipped': 0, 'failed': 0}
    sem = asyncio.Semaphore(CONCURRENCY)

    batch = 8
    for i in range(0, len(lines), batch):
        chunk = lines[i:i + batch]
        results = await asyncio.gather(*(
            (gen_one_minimax(l, sem, stats, key, args.force) if args.engine == 'minimax'
             else gen_one_edge(l, sem, stats, args.force))
            for l in chunk))
        print('进度 %d/%d（成功 %d，跳过 %d，失败 %d）' % (
            min(i + batch, len(lines)), len(lines),
            stats['ok'], stats['skipped'], stats['failed']))

    manifest = {}
    for line in all_lines:
        if line['clean']:
            cfg = tune_cfg(resolve_cfg(line), line.get('emotion'))
            entry = {
                'file': line['id'] + '.mp3',
                'speaker': line['speaker'],
                'text': line['text'],
                'engine': args.engine,
                'voice': cfg if args.engine == 'minimax' else line['voice'],
            }
            if line.get('emotion'):
                entry['emotion'] = line['emotion']
                if args.engine == 'minimax' and line.get('emotion') in MM_EMOTION_MAP:
                    entry['emotion_voice'] = MM_EMOTION_MAP[line.get('emotion')]
            if line.get('char_id'):
                entry['char_id'] = line['char_id']
            if line.get('narration_kind'):
                entry['narration_kind'] = line['narration_kind']
            manifest[line['id']] = entry
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print('=' * 40)
    print('配音生成完成 [%s]: 成功 %d / 跳过 %d / 失败 %d' % (args.engine, stats['ok'], stats['skipped'], stats['failed']))
    print('manifest: %s (%d 条)' % (os.path.relpath(MANIFEST, ROOT), len(manifest)))
    sys.exit(1 if stats['failed'] else 0)


if __name__ == '__main__':
    asyncio.run(main())

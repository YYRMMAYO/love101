# -*- coding: utf-8 -*-
"""story_parser.py —— 用 esprima 解析 js/data.js，产出结构化数据与台词清单。

产出：
  tools/_story.json   结构化剧本（CHARACTERS / STORY / BG_IMAGES）
  tools/_lines.json   台词清单 [{id, speaker, char_id, emotion, narration_kind, text, clean, voice:{id,rate,pitch}}]

台词 id 走查必须与 engine.js 完全一致（见 第三版工具与设计链.md §3.1）：
  opening_<i> / prologue / ch<ci>_s<sj>_l<k> / ch<ci>_trans /
  finale_<i> / finale2_<i> / thanks_<i>
"""
import json
import os
import re
import sys

import esprima

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA_JS = os.path.join(ROOT, 'js', 'data.js')
OUT_STORY = os.path.join(HERE, '_story.json')
OUT_LINES = os.path.join(HERE, '_lines.json')

DEFAULT_VOICE = {'id': 'zh-CN-YunyangNeural', 'rate': '-5%', 'pitch': '+0Hz'}


# ---------------- AST 字面量求值（data.js 为纯数据文件） ----------------
def eval_node(node):
    if node is None:
        return None
    t = node.get('type') if isinstance(node, dict) else None
    if t == 'Literal':
        return node.get('value')
    if t == 'ObjectExpression':
        out = {}
        for p in node.get('properties', []):
            key_node = p.get('key') or {}
            key = key_node.get('name') if key_node.get('type') == 'Identifier' else key_node.get('value')
            out[key] = eval_node(p.get('value'))
        return out
    if t == 'ArrayExpression':
        return [eval_node(e) for e in node.get('elements', []) if e is not None]
    if t == 'UnaryExpression' and node.get('operator') == '-':
        return -eval_node(node.get('argument'))
    if t == 'Identifier':
        return node.get('name')
    if t == 'TemplateLiteral':
        return ''.join(
            (e.get('value', {}).get('cooked') if e.get('type') == 'TemplateElement' else str(eval_node(e)))
            for e in node.get('quasis', [])
        ) or None
    # 未知节点：打印提示并返回 None（数据层应只含字面量）
    print('  [warn] unsupported node type: %r' % (t,), file=sys.stderr)
    return None


def extract_top_consts(path):
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    ast = esprima.parseScript(src)
    # esprima 返回 Node 对象树，转成纯 dict 便于遍历
    ast = esprima.toDict(ast) if hasattr(esprima, 'toDict') else ast
    result = {}
    for stmt in ast['body']:
        if stmt['type'] != 'VariableDeclaration':
            continue
        for decl in stmt['declarations']:
            if decl['id']['type'] == 'Identifier' and decl['id']['name'] in ('CHARACTERS', 'VOICE_BY_NAME', 'STORY', 'BG_IMAGES'):
                result[decl['id']['name']] = eval_node(decl['init'])
    return result


# ---------------- 朗读文本净化（与 js/voice.js 一致） ----------------
def clean_text(t):
    if t is None:
        return ''
    t = str(t)
    # 去掉行内舞台提示（全/半角括号）
    t = re.sub(r'[（(][^）)]*[）)]', '', t)
    # 破折号 → 停顿
    t = t.replace('——', '，').replace('―', '，').replace('—', '，').replace('――', '，')
    # 去掉引号（朗读用正文）
    t = t.replace('“', '').replace('”', '').replace('‘', '').replace('’', '').replace('"', '')
    # 折叠空白
    t = re.sub(r'\s+', ' ', t).strip()
    # 纯标点/空串 → 不朗读
    if not re.search(r'[\u4e00-\u9fffA-Za-z0-9]', t):
        return ''
    return t


# ---------------- 音色解析（与 js/voice.js 一致）+ char_id 区分角色实例 ----------------
def resolve_voice(speaker, scene_actors, characters, voice_by_name):
    """返回 (voice, char_id)。char_id 用于区分青年/老年等同一姓名的不同角色实例（P1 修复）。"""
    speaker = speaker or ''
    if speaker in voice_by_name:
        return voice_by_name[speaker], None
    if scene_actors:
        for a in scene_actors:
            cid = a.get('char')
            if cid in characters and characters[cid].get('name') == speaker:
                v = characters[cid].get('voice')
                if v:
                    return v, cid
    for cid, c in characters.items():
        if c.get('name') == speaker:
            v = c.get('voice')
            if v:
                return v, cid
    return voice_by_name.get('', DEFAULT_VOICE), None


# ---------------- 情绪解析（优先数据层 emotion 字段，其次括号内舞台提示） ----------------
EMOTION_KEYWORDS = (
    # (关键词, 规范情绪) 按顺序命中即返回
    ('哽咽', 'cry'), ('哭', 'cry'), ('泪', 'cry'), ('泣', 'cry'),
    ('悲伤', 'sad'), ('难过', 'sad'), ('伤心', 'sad'), ('低落', 'sad'), ('哀', 'sad'),
    ('怒', 'angry'), ('生气', 'angry'), ('急', 'angry'), ('吼', 'angry'),
    ('坚定', 'firm'), ('倔强', 'firm'), ('咬牙', 'firm'), ('郑重', 'firm'),
    ('温柔', 'tender'), ('温', 'tender'), ('轻', 'tender'), ('暖', 'tender'), ('软', 'tender'), ('柔和', 'tender'),
    ('开心', 'smile'), ('高兴', 'smile'), ('愉快', 'smile'), ('笑', 'smile'),
    ('俏皮', 'shy'), ('调皮', 'shy'), ('羞涩', 'shy'), ('害羞', 'shy'),
    ('惊讶', 'surprised'), ('惊', 'surprised'),
    ('平静', 'calm'), ('淡淡', 'calm'), ('缓缓', 'calm'),
    ('深情', 'love'), ('珍重', 'love'), ('爱', 'love'),
    ('内心', 'inner'), ('独白', 'inner'), ('心声', 'inner'), ('自忖', 'inner'),
)


def parse_emotion(text):
    """从文本括号提示（（哭了…））解析情绪；无则 None。"""
    if not text:
        return None
    for m in re.finditer(r'[（(]([^）)]{1,16})[）)]', str(text)):
        hint = m.group(1)
        for kw, emo in EMOTION_KEYWORDS:
            if kw in hint:
                return emo
    return None


# ---------------- 旁白类型分层（一般/过渡/终章/信碑文/开屏/序章） ----------------
def narration_kind(pid, line):
    k = (line or {}).get('kind')
    if k:
        return k
    if pid.startswith('opening'):
        return 'opening'
    if pid == 'prologue':
        return 'prologue'
    if pid.endswith('_trans'):
        return 'transition'
    if pid.startswith('finale') or pid.startswith('finale2') or pid.startswith('thanks'):
        return 'finale'
    return 'normal'


def collect_lines(story, characters, voice_by_name):
    lines = []

    def add(pid, speaker, text, scene_actors, line=None):
        line = line or {}
        voice, char_id = resolve_voice(speaker, scene_actors, characters, voice_by_name)
        emotion = line.get('emotion') or parse_emotion(text)
        kind = narration_kind(pid, line) if not (speaker or '').strip() else 'dialogue'
        lines.append({
            'id': pid,
            'speaker': speaker or '',
            'char_id': char_id,
            'emotion': emotion,
            'narration_kind': kind,
            'text': text or '',
            'clean': clean_text(text),
            'voice': voice,
        })

    # 开屏：整段作为一次旁白（engine.js 同步为单条 opening_0）
    opening_text = '\n'.join(story.get('opening', {}).get('lines', []))
    add('opening_0', '', opening_text, None)
    # 序章
    add('prologue', '', story.get('prologue', {}).get('narration', ''), None)
    # 章节
    for ci, ch in enumerate(story.get('chapters', [])):
        for sj, scene in enumerate(ch.get('scenes', [])):
            k = 0
            for key in ('lines', 'lines2', 'lines3'):
                for line in (scene.get(key) or []):
                    add('ch%d_s%d_l%d' % (ci, sj, k), line.get('speaker', ''), line.get('text', ''), scene.get('actors'), line)
                    k += 1
            # 分叉选项结果行：ch<ci>_s<sj>_c<o>_l<k>（与 engine.js 一致）
            choice = scene.get('choice')
            if choice:
                for o, opt in enumerate(choice.get('options') or []):
                    for kk, line in enumerate(opt.get('result') or []):
                        add('ch%d_s%d_c%d_l%d' % (ci, sj, o, kk), line.get('speaker', ''), line.get('text', ''), scene.get('actors'), line)
        add('ch%d_trans' % ci, '', ch.get('transition', {}).get('narration', ''), None)
    # 终章
    for i, t in enumerate(story.get('finale', {}).get('narration', [])):
        add('finale_%d' % i, '', t, None)
    for i, t in enumerate(story.get('finale', {}).get('second', [])):
        add('finale2_%d' % i, '', t, None)
    # 片尾致谢：整段作为一次旁白（engine.js 同步为单条 thanks_0）
    thanks_text = '，'.join([t for t in story.get('finale', {}).get('thanks', []) if (t or '').strip()])
    add('thanks_0', '', thanks_text, None)
    return lines


def main():
    consts = extract_top_consts(DATA_JS)
    story = consts.get('STORY', {})
    characters = consts.get('CHARACTERS', {})
    voice_by_name = consts.get('VOICE_BY_NAME', {})
    bg_images = consts.get('BG_IMAGES', {})

    lines = collect_lines(story, characters, voice_by_name)

    # 台词 id 唯一性校验
    ids = [l['id'] for l in lines]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        print('ERROR: duplicate voice ids: %s' % dup)
        sys.exit(2)

    story_out = {
        'title': story.get('title'),
        'subtitle': story.get('subtitle'),
        'qixiBadge': story.get('qixiBadge'),
        'intro': story.get('intro'),
        'opening_lines': len(story.get('opening', {}).get('lines', [])),
        'chapters': [],
        'bg_images': bg_images,
    }
    for ch in story.get('chapters', []):
        story_out['chapters'].append({
            'id': ch.get('id'),
            'title': ch.get('title'),
            'mood': ch.get('mood'),
            'scenes': len(ch.get('scenes', [])),
        })

    with open(OUT_STORY, 'w', encoding='utf-8') as f:
        json.dump(story_out, f, ensure_ascii=False, indent=2)
    with open(OUT_LINES, 'w', encoding='utf-8') as f:
        json.dump(lines, f, ensure_ascii=False, indent=2)

    speakable = [l for l in lines if l['clean']]
    print('台词总数: %d，可朗读: %d，跳过(空/纯标点): %d' % (len(lines), len(speakable), len(lines) - len(speakable)))
    print('背景图键: %d' % len(bg_images))
    print('写出: %s / %s' % (os.path.relpath(OUT_STORY, ROOT), os.path.relpath(OUT_LINES, ROOT)))


if __name__ == '__main__':
    main()

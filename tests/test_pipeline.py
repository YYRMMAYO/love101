# -*- coding: utf-8 -*-
"""test_pipeline.py —— 数据/工具链回归测试。

既兼容 `python -m unittest`（内置），也兼容 `pytest`（若已安装）。
覆盖：JS 语法 / story_parser 产出与 voiceId 唯一性 / 角色实例区分（P1）/
      validate_data（含 manifest 对齐）/ 单文件构建（--no-voice）/ tts.py 音色映射 / JSON 资源。
"""
import json
import os
import subprocess
import sys
import unittest

import esprima

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def _run(args, cwd=ROOT):
    return subprocess.run([sys.executable] + args, cwd=cwd, capture_output=True, text=True, errors='replace')


class TestPipeline(unittest.TestCase):

    def test_js_syntax(self):
        for name in ('data.js', 'voice.js', 'fx.js', 'engine.js'):
            with open(os.path.join(ROOT, 'js', name), encoding='utf-8') as f:
                esprima.parseScript(f.read())  # 抛异常即失败

    def test_story_parser_unique_ids_and_char_id(self):
        r = _run(['tools/story_parser.py'])
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with open(os.path.join(ROOT, 'tools', '_lines.json'), encoding='utf-8') as f:
            lines = json.load(f)
        ids = [l['id'] for l in lines]
        self.assertEqual(len(ids), len(set(ids)), 'voiceId 重复')
        by_id = {l['id']: l for l in lines}
        self.assertEqual(by_id['ch3_s2_l0']['char_id'], 'xu_old')  # P1 老年徐朝清
        self.assertEqual(by_id['ch3_s2_l1']['char_id'], 'liu_old')  # P1 老年刘国江
        ch7 = [l for l in lines if l['id'].startswith('ch7_s0_l')]
        char_ids = {l['char_id'] for l in ch7 if l['char_id']}
        self.assertTrue('huang_daqing' in char_ids and 'ke_meie' in char_ids)

    def test_tts_gender_voice_mapping(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location('tts_mod', os.path.join(ROOT, 'tools', 'tts.py'))
        tts = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(tts)
        # 女性角色必须映射女声（voice_id 含 female），男性角色必须映射男声
        female_voices = {tts.MM_VOICES[n]['voice_id'] for n in ('牡丹', '张梅兰', '李翠花', '林晓', '柯美娥', '徐朝清')}
        male_voices = {tts.MM_VOICES[n]['voice_id'] for n in ('阿宝', '刘国江', '吉官兵', '王聪', '黄达庆', '陈默')}
        for v in female_voices:
            self.assertTrue('female' in v, '女性角色误配男声: %s' % v)
        for v in male_voices:
            self.assertTrue(('male' in v) or v.startswith('audiobook_male'), '男性角色误配女声: %s' % v)
        self.assertTrue('female' in tts.MM_VOICES['']['voice_id'], '旁白应为女声')

    def test_validate_data(self):
        r = _run(['tools/validate_data.py'])
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_build_no_voice(self):
        r = _run(['tools/build.py', '--no-voice'])
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_json_assets(self):
        for rel in ('manifest.webmanifest', 'capacitor.config.json', 'package.json',
                    'src-tauri/tauri.conf.json', 'src-tauri/capabilities/default.json'):
            with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
                json.load(f)


if __name__ == '__main__':
    unittest.main()

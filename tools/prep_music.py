# -*- coding: utf-8 -*-
"""prep_music.py —— 把两首 FLAC 转成 128kbps 单声道 MP3 供浏览器内联，并生成 manifest。

输入: G:\\MAGEAM\\方大同 - 特别的人.flac
      G:\\MAGEAM\\礼越 - 静音恋人 (两颗缠绕的心).flac
输出: love101/assets/music/track1.mp3, track2.mp3, manifest.json
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
import lameenc

ROOT = r'G:\MAGEAM\love101'
SRC = [
    (r'G:\MAGEAM\方大同 - 特别的人.flac', 'track1', '特别的人'),
    (r'G:\MAGEAM\礼越 - 静音恋人 (两颗缠绕的心).flac', 'track2', '静音恋人'),
]
OUT_DIR = os.path.join(ROOT, 'assets', 'music')


def convert(src, out, label, bitrate=128, sample_rate=44100):
    data, sr = sf.read(src, dtype='float32', always_2d=True)
    if data.shape[1] > 1:
        data = data.mean(axis=1, keepdims=True)
    # 重采样到目标采样率（若不同）
    if sr != sample_rate:
        n = int(data.shape[0] * sample_rate / sr)
        idx = np.linspace(0, data.shape[0] - 1, n)
        data = np.interp(idx, np.arange(data.shape[0]), data[:, 0]).reshape(-1, 1).astype('float32')
    pcm = (np.clip(data, -1, 1) * 32767).astype('<i2').tobytes()
    enc = lameenc.Encoder()
    enc.set_bit_rate(bitrate)
    enc.set_in_sample_rate(sample_rate)
    enc.set_channels(1)
    enc.set_quality(5)
    mp3 = enc.encode(pcm) + enc.flush()
    with open(out, 'wb') as f:
        f.write(mp3)
    dur = data.shape[0] / sample_rate
    print('%s -> %s (%.1fs, %.2f MB)' % (label, os.path.relpath(out, ROOT), dur, len(mp3) / 1024 / 1024))
    return {'file': os.path.basename(out), 'title': label, 'duration': round(dur, 1)}


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest = {}
    for src, key, label in SRC:
        if not os.path.exists(src):
            print('缺少源文件:', src)
            continue
        out = os.path.join(OUT_DIR, key + '.mp3')
        manifest[key] = convert(src, out, label)
    with open(os.path.join(OUT_DIR, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('done, %d tracks' % len(manifest))


if __name__ == '__main__':
    main()

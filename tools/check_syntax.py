# -*- coding: utf-8 -*-
"""check_syntax.py —— 用 esprima 校验全部 js/*.js 语法。任一文件报错即非零退出。"""
import os
import sys

import esprima

HERE = os.path.dirname(os.path.abspath(__file__))
JS_DIR = os.path.join(os.path.dirname(HERE), 'js')

FILES = ['data.js', 'voice.js', 'fx.js', 'engine.js']


def main():
    bad = 0
    for name in FILES:
        path = os.path.join(JS_DIR, name)
        if not os.path.exists(path):
            print('SKIP (missing):', name)
            continue
        with open(path, 'r', encoding='utf-8') as f:
            src = f.read()
        try:
            esprima.parseScript(src)
            print('OK  :', name)
        except Exception as e:
            bad += 1
            print('FAIL:', name, '->', e)
    print('语法校验: %d 个文件失败' % bad)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()

# -*- coding: utf-8 -*-
"""环境自检：报告依赖安装情况。非零退出码表示缺少关键依赖。"""
import sys

missing = []
report = []

def probe(mod, label):
    try:
        __import__(mod)
        report.append(f"[OK]   {label}")
        return True
    except Exception as e:
        report.append(f"[MISS] {label}  ({e.__class__.__name__})")
        return False

ok = True
ok &= probe("edge_tts", "edge-tts (AI 配音生成)")
ok &= probe("esprima", "esprima (JS 语法/AST 校验)")

try:
    import playwright
    from playwright.sync_api import sync_playwright
    report.append("[OK]   playwright (视觉走查)")
except Exception:
    ok = False
    report.append("[MISS] playwright (视觉走查)")

print("\n".join(report))
print("sys.version:", sys.version.split()[0])
sys.exit(0 if ok else 1)

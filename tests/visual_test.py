# -*- coding: utf-8 -*-
"""visual_test.py —— Playwright 全流程走查：folder 形态 + 单文件形态。

断言：无 pageerror（JS 异常）；关键界面元素可见；全流程可通关。
产出截屏到 tests/artifacts/screens/<label>/。
"""
import os
import sys
import urllib.parse

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LOVE = ROOT  # tests/ 位于 love101/tests/，游戏文件在 love101/
ART = os.path.join(HERE, 'artifacts', 'screens')


def file_url(path):
    return 'file:///' + path.replace('\\', '/')


def drive(page, target_state, max_clicks=900):
    """点击推进直到到达目标状态；处理选项按钮。"""
    for _ in range(max_clicks):
        st = page.evaluate("window.Game ? Game.state : '?'")
        if st == target_state:
            return True, st
        has_choice = page.evaluate(
            "() => { const c = document.getElementById('choices');"
            " return c && !c.classList.contains('hidden') && c.querySelector('.choice-btn'); }")
        if has_choice:
            page.evaluate(
                "() => { const c = document.getElementById('choices');"
                " const b = c.querySelector('.choice-btn'); if (b) b.click(); }")
        else:
            page.evaluate("document.body.click()")
        page.wait_for_timeout(40)
    return False, page.evaluate("window.Game ? Game.state : '?'")


def run_flow(url, label, viewport):
    errors = []
    console_errors = []
    shots = os.path.join(ART, label)
    os.makedirs(shots, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport=viewport)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)

        page.goto(url, wait_until='load', timeout=120000)
        page.wait_for_function("window.Game && Game.state", timeout=30000)

        # 开屏
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(shots, '01_opening.png'))
        page.evaluate("document.body.click()")  # finish typing
        page.wait_for_timeout(200)
        page.evaluate("document.body.click()")  # -> title
        page.wait_for_function("Game.state === 'title'", timeout=10000)
        page.wait_for_timeout(900)
        assert page.is_visible('#titleBadge'), 'title badge 不可见'
        assert page.is_visible('#startBtn'), '开始按钮不可见'
        assert page.is_visible('#aboutBtn'), '介绍按钮不可见'
        page.screenshot(path=os.path.join(shots, '02_title.png'))

        # 介绍页
        page.click('#aboutBtn')
        page.wait_for_function("Game.state === 'intro'", timeout=10000)
        page.wait_for_timeout(400)
        assert page.is_visible('#introStories'), '介绍页故事列表不可见'
        page.screenshot(path=os.path.join(shots, '03_intro.png'))
        page.click('#introBackBtn')
        page.wait_for_function("Game.state === 'title'", timeout=10000)
        page.wait_for_timeout(300)

        # 进入 hub
        page.click('#startBtn')
        page.wait_for_function("Game.state === 'hub'", timeout=15000)
        page.wait_for_timeout(500)
        assert page.is_visible('#cardGrid'), '记忆卡片不可见'
        page.screenshot(path=os.path.join(shots, '04_hub.png'))

        # 逐章通关
        chapter_count = page.evaluate("STORY.chapters.length")
        for ci in range(chapter_count):
            # 点击当前激活卡片
            page.evaluate(
                "() => { const c = document.querySelector('.mem-card.active'); if (c) c.click(); }")
            page.wait_for_function("Game.state === 'scene'", timeout=10000)
            page.wait_for_timeout(500)
            if ci in (0, 3, 6):  # 关键章节截屏
                page.screenshot(path=os.path.join(shots, '05_ch%d.png' % (ci + 1)))
            # 推进到本章结束（transition）
            ok, st = drive(page, 'transition')
            if not ok:
                errors.append('第%d章未到达 transition，当前 state=%s' % (ci + 1, st))
                break
            # 过渡 → hub / finale（先跳过打字，再推进）
            for _ in range(3):
                page.evaluate("document.body.click()")
                page.wait_for_timeout(150)
                if page.evaluate("Game.state") != 'transition':
                    break
            target = 'finale' if ci == chapter_count - 1 else 'hub'
            page.wait_for_function("Game.state === '%s'" % target, timeout=10000)
            page.wait_for_timeout(200)

        # 终章 → 片尾 → 彩蛋
        if page.evaluate("Game.state") == 'finale':
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(shots, '06_finale.png'))
            # 终章文字逐句：点击 #finale 跳过
            for _ in range(40):
                if page.evaluate("Game.state") != 'finale':
                    break
                page.evaluate("document.getElementById('finale').click()")
                page.wait_for_timeout(120)
            page.wait_for_function("Game.state === 'credits'", timeout=10000)
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(shots, '07_credits.png'))
            page.evaluate("document.getElementById('credits').click()")  # 点击进入彩蛋
            page.wait_for_function("Game.state === 'egg'", timeout=10000)
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(shots, '08_egg.png'))

        # 配音来源采样（folder 形态应有 ai，单文件形态也有）
        sample = page.evaluate("window.Voice ? (Voice.source ? Voice.source('ch0_s0_l0') : 'noop') : 'no-voice'")
        # 背景音乐采样：单文件形态应有 MUSIC_DATA；folder 形态走相对路径（AudioCtl.playMusic 存在）
        music_ok = page.evaluate(
            "() => (typeof window.MUSIC_DATA !== 'undefined' && !!window.MUSIC_DATA.track1) "
            "|| (typeof window.AudioCtl !== 'undefined' && typeof window.AudioCtl.playMusic === 'function')")

        browser.close()

    print('=' * 50)
    print('[%s] pageerror: %d, console-error: %d, voice-source(ch0_s0_l0)=%s, music-wired=%s'
          % (label, len(errors), len(console_errors), sample, music_ok))
    for e in errors:
        print('  PAGEERROR:', e)
    for e in console_errors[:10]:
        print('  console.error:', e)
    print('  截图目录:', os.path.relpath(shots, HERE))
    return errors, console_errors


def main():
    index = file_url(os.path.join(LOVE, 'index.html'))
    game = file_url(os.path.join(LOVE, 'dist', 'game.html'))

    viewport = {'width': 900, 'height': 1600}  # 竖屏（安卓）

    total_err = 0
    e1, c1 = run_flow(index, 'folder', viewport)
    total_err += len(e1)

    if os.path.exists(os.path.join(LOVE, 'dist', 'game.html')):
        e2, c2 = run_flow(game, 'single', viewport)
        total_err += len(e2)
    else:
        print('dist/game.html 不存在，跳过单文件走查（先运行 build）')

    print('=' * 50)
    print('pageerror 总数:', total_err)
    sys.exit(1 if total_err else 0)


if __name__ == '__main__':
    main()

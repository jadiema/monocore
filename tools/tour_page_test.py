#!/usr/bin/env python3
"""Follows the guided tour of chapter 14 in the simulator page, with real keys and clicks, and checks that each
step shows what the manual says (manual/examples/14_asm_tour/tour.json, which the manual prints too).
usage: tour_page_test.py [folder for a screenshot of each step]      (Playwright/Chromium)"""
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
STEPS = json.loads((ROOT / 'manual/examples/14_asm_tour/tour.json').read_text(encoding='utf-8'))
sys.stdout.reconfigure(encoding='utf-8')
squeeze = lambda s: re.sub(r'\s+', ' ', s)
bad = 0
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1420, 'height': 1250}, locale='fr-FR')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((ROOT / 'dist/monocore.html').as_uri())
    page.select_option('#romSelect', 'asm_tour')
    page.click('#debugBtn')
    for n, step in enumerate(STEPS, 1):
        for what, arg in step['do']:
            if what == 'break':
                row = page.locator('.dbg-row', has=page.locator('.sr', has_text=re.compile(r'\s+'.join(map(re.escape, arg.split()))))).first
                row.locator('> :first-child').click()
            elif what == 'B1': page.wait_for_timeout(400); page.keyboard.press('KeyZ', delay=150); page.wait_for_timeout(400)
            else:
                for _ in range(arg): page.keyboard.press(what); page.wait_for_timeout(30)
        page.wait_for_timeout(250)
        wrong = []
        line = squeeze(page.locator('.dbg-row.pc .sr').inner_text())
        if step['line'] not in line: wrong.append('line: ' + line)
        for name, value in step['regs'].items():
            row = [r for r in page.locator('#dbgRegs div > div').all_inner_texts() if r.split()[0] == name][0]
            if int(row.split()[1], 16) != value: wrong.append(row)
        for name, value in step.get('vars', {}).items():
            row = [r for r in page.locator('#dbgVars > div').all_inner_texts() if r.split()[0] == name][0]
            if not re.search(r'(^|\s)%d($|\s)' % value, row): wrong.append(squeeze(row))
        said = squeeze(page.locator('#dbgTalk').inner_text())
        wrong += ['not said: ' + e for e in step['expect'] if e not in said]
        print('%2d %-14s %s' % (n, step['title'], 'ok' if not wrong else 'WRONG ' + ' | '.join(wrong)))
        bad += bool(wrong)
        if len(sys.argv) > 1: page.screenshot(path=str(pathlib.Path(sys.argv[1]) / ('tour%02d.png' % n)))
    browser.close()
print('guided tour: %s' % ('PASS' if not bad and not errors else 'FAIL %s' % errors))
sys.exit(bool(bad or errors))

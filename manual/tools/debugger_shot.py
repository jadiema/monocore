#!/usr/bin/env python3
"""Screenshot of the simulator's debugger for chapter 14: manual/images/debugger.png,
and of its comments during the guided tour: manual/images/debugger_tour.png.
Run it again after a change of the page (dist/monocore.html, tools/build_page.py)."""
import os, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(os.path.abspath(__file__)).parents[2]
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1420, 'height': 900}, device_scale_factor=1.5, locale='fr-FR')
    page.goto((ROOT / 'dist/monocore.html').as_uri())
    page.select_option('#romSelect', 'asm_registers')
    page.click('#debugBtn')
    for _ in range(12): page.keyboard.press('F7')      # in the loop, just after the third addition
    page.evaluate("document.activeElement.blur()")
    page.locator('.dbg-main').evaluate("e => { e.parentNode.style.background = 'var(--board)'; }")
    box, end = page.locator('#debugger').bounding_box(), page.locator('.dbg-main').bounding_box()
    page.screenshot(path=str(ROOT / 'manual/images/debugger.png'), full_page=True,
                    clip={'x': box['x'] - 6, 'y': box['y'] - 6, 'width': box['width'] + 12, 'height': end['y'] + end['height'] - box['y'] + 2})
    page.select_option('#romSelect', 'asm_tour')
    for _ in range(21): page.keyboard.press('F7')      # guided tour: the loop has just ended
    page.evaluate("document.activeElement.blur()")
    page.locator('#dbgTalk').screenshot(path=str(ROOT / 'manual/images/debugger_tour.png'))
    browser.close()

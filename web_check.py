#!/usr/bin/env python3
"""Strict offline browser smoke test for the public app and dashboard.

Pages are loaded from their real source with local CSS/JS inlined. This avoids
network use and the browser's restrictions on custom local hosts in CI containers.
"""
from __future__ import annotations

import re
import shutil
import sys
from pathlib import Path

try:
    from playwright.sync_api import Error, sync_playwright
except ImportError:
    print("ERROR: Playwright is not installed; browser validation cannot run.")
    raise SystemExit(2)

ROOT = Path.cwd().resolve()
PAGES = ("index.html", "dashboard.html")
VIEWPORTS = ((360, 800), (390, 844), (768, 1024))


def page_source(name: str) -> str:
    """Inline same-folder CSS and JavaScript without changing their contents."""
    path = (ROOT / name).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        raise FileNotFoundError(name)
    html = path.read_text(encoding="utf-8")
    for href in re.findall(r'<link\b[^>]*href=["\']([^"\']+)["\'][^>]*>', html, re.I):
        if "://" in href or href.startswith(("data:", "#", "/")):
            continue
        asset = (ROOT / href.split("?", 1)[0]).resolve()
        if not asset.is_relative_to(ROOT) or not asset.is_file():
            raise FileNotFoundError(f"{name} references missing stylesheet: {href}")
        css = asset.read_text(encoding="utf-8")
        tag = re.search(rf'<link\b(?=[^>]*href=["\']{re.escape(href)}["\'])[^>]*>', html, re.I)
        if tag:
            html = html[:tag.start()] + "<style>\n" + css + "\n</style>" + html[tag.end():]
    for src in re.findall(r'<script\b[^>]*src=["\']([^"\']+)["\'][^>]*>\s*</script>', html, re.I):
        if "://" in src or src.startswith(("data:", "#", "/")):
            continue
        asset = (ROOT / src.split("?", 1)[0]).resolve()
        if not asset.is_relative_to(ROOT) or not asset.is_file():
            raise FileNotFoundError(f"{name} references missing script: {src}")
        js = asset.read_text(encoding="utf-8")
        tag = re.search(rf'<script\b(?=[^>]*src=["\']{re.escape(src)}["\'])[^>]*>\s*</script>', html, re.I)
        if tag:
            html = html[:tag.start()] + "<script>\n" + js + "\n</script>" + html[tag.end():]
    return html


def main() -> int:
    problems: list[str] = []

    def add(message: str) -> None:
        if message not in problems:
            problems.append(message[:700])

    with sync_playwright() as playwright:
        try:
            system_chromium = shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome")
            launch_options = {"headless": True}
            if system_chromium:
                launch_options["executable_path"] = system_chromium
            browser = playwright.chromium.launch(**launch_options)
        except Error as error:
            print(f"ERROR: Chromium unavailable; browser test is required: {error}")
            return 2

        try:
            for page_name in PAGES:
                if not (ROOT / page_name).is_file():
                    if page_name == "dashboard.html":
                        continue
                    add(f"required page missing: {page_name}")
                    continue
                try:
                    source = page_source(page_name)
                except (OSError, ValueError) as error:
                    add(f"{page_name}: {error}")
                    continue
                for width, height in VIEWPORTS:
                    page = browser.new_page(viewport={"width": width, "height": height})
                    page.set_default_timeout(5000)
                    # dashboard uses localStorage during startup. Use an in-memory
                    # test double because about:blank has an opaque origin.
                    page.evaluate("""(() => {
                      const data = new Map();
                      Object.defineProperty(window, 'localStorage', { configurable: true, value: {
                        getItem: key => data.has(String(key)) ? data.get(String(key)) : null,
                        setItem: (key, value) => data.set(String(key), String(value)),
                        removeItem: key => data.delete(String(key)), clear: () => data.clear()
                      }});
                    })();""")
                    page.on("pageerror", lambda error: add(f"runtime error: {error.message}"))
                    page.on("console", lambda message: add(f"console error: {message.text}")
                            if message.type == "error" and "favicon" not in message.text.lower() else None)
                    try:
                        page.set_content(source, wait_until="load")
                        page.wait_for_timeout(150)
                        body_text = page.locator("body").inner_text(timeout=3000).strip()
                        has_canvas = page.locator("canvas").count() > 0
                        if not body_text and not has_canvas:
                            add(f"{page_name}: blank page at {width}px")
                        dimensions = page.evaluate("({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth})")
                        if dimensions["scroll"] > dimensions["client"] + 2:
                            add(f"{page_name}: horizontal overflow at {width}px ({dimensions['scroll']} > {dimensions['client']})")
                    except Error as error:
                        add(f"{page_name} at {width}px: {error.message}")
                    finally:
                        page.close()
        finally:
            browser.close()

    print("\n".join(problems[:30]) if problems else "Browser checks passed for all available pages and viewports.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())

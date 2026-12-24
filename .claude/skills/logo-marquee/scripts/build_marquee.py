#!/usr/bin/env python3
"""Build a logo marquee snippet (style + markup + script) for an Elementor HTML widget.

Usage:
  python3 build_marquee.py config.json out/snippet.html [--preview out/preview.html]

config.json:
{
  "id": "clients",                 # unique per page: used for the heading id
  "layout": "flat",                # flat | tilt | ring
  "theme": "dark",                 # dark | light
  "frame": "ornate",               # ornate (double rule + corner ticks) | simple
  "band": true,                    # outer double gold rule above and below the strip
  "bleed": true,                   # full width, breaks out of the theme container
  "tone": "mono",                  # mono (warm grey, colour on hover) | color
  "dir": "rtl",                    # rtl: plates travel right (Arabic pages) | ltr
  "speed": 32,                     # pixels per second
  "kicker": "ثقة مُثبتة",
  "title": "جهات وثقت في التدريب والاستشارات",
  "subtitle": "",
  "pause_label": "إيقاف الحركة",
  "play_label": "تشغيل الحركة",
  "logos": [
    {"src": "https://…/honda.webp", "alt": "شعار هوندا", "href": "", "caption": "", "width": 240, "height": 84}
  ]
}
The snippet is self-contained: its CSS is scoped under .mn-lm and its script handles every
.mn-lm on the page once, so two strips on one page are fine (give them different ids).
"""
import html
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets"

LAYOUTS = {"flat", "tilt", "ring"}
THEMES = {"dark", "light"}


def esc(s):
    return html.escape(str(s or ""), quote=True)


def build(cfg):
    layout = cfg.get("layout", "flat")
    theme = cfg.get("theme", "dark")
    if layout not in LAYOUTS:
        sys.exit(f"layout must be one of {sorted(LAYOUTS)}, got {layout!r}")
    if theme not in THEMES:
        sys.exit(f"theme must be one of {sorted(THEMES)}, got {theme!r}")
    logos = cfg.get("logos") or []
    if len(logos) < 3:
        sys.exit("give at least 3 logos")
    missing_alt = [l.get("src") for l in logos if not (l.get("alt") or "").strip()]
    if missing_alt:
        sys.exit("every logo needs an alt text (the client's name). Missing for: " + ", ".join(missing_alt))
    if layout == "ring" and not (6 <= len(logos) <= 18):
        print(f"warning: the ring reads best with 6 to 18 logos; you gave {len(logos)}", file=sys.stderr)

    uid = "".join(ch for ch in str(cfg.get("id", "clients")) if ch.isalnum() or ch in "-_") or "clients"
    classes = ["mn-lm", f"mn-lm--{layout}", f"mn-lm--{theme}"]
    if cfg.get("frame", "ornate") == "simple":
        classes.append("mn-lm--simple")
    if not cfg.get("band", True):
        classes.append("mn-lm--plain")
    if cfg.get("bleed", True):
        classes.append("mn-lm--bleed")

    tone = "color" if cfg.get("tone") == "color" else "mono"
    direction = "ltr" if cfg.get("dir") == "ltr" else "rtl"
    speed = float(cfg.get("speed", 32))

    items = []
    for i, l in enumerate(logos):
        w = int(l.get("width") or 240)
        h = int(l.get("height") or 84)
        loading = "eager" if i < 4 else "lazy"
        img = (f'<img src="{esc(l["src"])}" alt="{esc(l["alt"])}" width="{w}" height="{h}" '
               f'loading="{loading}" decoding="async">')
        cap = f'<figcaption class="mn-lm-caption">{esc(l["caption"])}</figcaption>' if l.get("caption") else ""
        plate = f'<figure class="mn-lm-plate">{img}{cap}</figure>'
        if l.get("href"):
            plate = f'<a href="{esc(l["href"])}" target="_blank" rel="noopener">{plate}</a>'
        items.append(f'        <li class="mn-lm-item">{plate}</li>')

    head = []
    if cfg.get("kicker"):
        head.append(f'    <p class="mn-lm-kicker">{esc(cfg["kicker"])}</p>')
    if cfg.get("title"):
        head.append(f'    <h2 class="mn-lm-title" id="mn-lm-{uid}-t">{esc(cfg["title"])}</h2>')
    if cfg.get("subtitle"):
        head.append(f'    <p class="mn-lm-sub">{esc(cfg["subtitle"])}</p>')
    labelled = f'aria-labelledby="mn-lm-{uid}-t"' if cfg.get("title") else f'aria-label="{esc(cfg.get("label", "شعارات العملاء"))}"'

    pause = esc(cfg.get("pause_label", "إيقاف الحركة"))
    play = esc(cfg.get("play_label", "تشغيل الحركة"))

    markup = "\n".join([
        f'<section class="{" ".join(classes)}" {labelled} data-dir="{direction}" data-tone="{tone}" data-speed="{speed:g}">',
        ('  <div class="mn-lm-head">\n' + "\n".join(head) + "\n  </div>") if head else "",
        '  <div class="mn-lm-stage">',
        '    <div class="mn-lm-track">',
        '      <ul class="mn-lm-list">',
        *items,
        '      </ul>',
        '    </div>',
        '  </div>',
        f'  <button class="mn-lm-toggle" type="button" aria-pressed="false" data-pause="{pause}" data-play="{play}">'
        f'<span class="mn-lm-toggle-tx">{pause}</span></button>',
        '</section>',
    ])
    css = (ASSETS / "marquee.css").read_text(encoding="utf-8")
    js = (ASSETS / "marquee.js").read_text(encoding="utf-8")
    return (f"<!-- logo marquee ({layout}, {theme}) -->\n<style id=\"mn-lm-css\">\n{css}\n</style>\n"
            f"{markup}\n<script id=\"mn-lm-js\">\n{js}\n</script>\n")


PREVIEW = """<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>معاينة شريط اللوجوهات</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amiri&family=Cairo:wght@400;500;600&display=swap" rel="stylesheet">
<style>body{{margin:0;background:#FAF5E5;font-family:Cairo,sans-serif}}.pv-note{{padding:28px 20px;text-align:center;color:#6B5240;font-size:.9rem}}</style>
</head><body>
<p class="pv-note">محتوى الصفحة قبل الشريط</p>
{snippet}
<p class="pv-note">محتوى الصفحة بعد الشريط</p>
</body></html>
"""


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        sys.exit(__doc__)
    cfg = json.loads(Path(args[0]).read_text(encoding="utf-8"))
    out = Path(args[1])
    snippet = build(cfg)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(snippet, encoding="utf-8")
    print(f"snippet: {out} ({len(snippet):,} bytes, {len(cfg['logos'])} logos)")
    if "--preview" in args:
        pv = Path(args[args.index("--preview") + 1])
        pv.parent.mkdir(parents=True, exist_ok=True)
        pv.write_text(PREVIEW.format(snippet=snippet), encoding="utf-8")
        print(f"preview: {pv}")


if __name__ == "__main__":
    main()

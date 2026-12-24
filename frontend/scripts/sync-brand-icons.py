#!/usr/bin/env python3
"""
Fetch and normalize genuine official brand icons for all 80 Fluxo products.
Sources:
  1. @lobehub/icons-static-svg (official color/brand AI SVGs)
  2. simple-icons (official brand SVGs colored with official brand hex)
  3. Apple iTunes App Store API (artworkUrl512 -> 96x96 rounded WebP)
  4. Official brand websites (apple-touch-icon / favicon -> 96x96 rounded WebP)

Preserves all 12 .svg files used by MorphingLogoCloud.tsx.
Updates frontend/data/products.ts brandLogoPath extensions where needed.
"""
from __future__ import annotations

import io
import json
import os
import re
import ssl
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BRANDS_DIR = ROOT / "public" / "brands"
PRODUCTS_TS = ROOT / "data" / "products.ts"

CTX = ssl.create_default_context()
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

LOBEHUB_BASE = "https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons/"
SIMPLE_ICONS_BASE = "https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/"

# Files required to remain .svg by MorphingLogoCloud.tsx
KEEP_SVG = {
    "openai", "spotify", "youtube", "netflix", "github", "canva",
    "figma", "adobe", "notion", "discord", "cursor", "google",
}

# Exact hand-curated source mapping for every unique brand basename in products.ts.
# Tuple formats:
#   ("keep",)                                -> keep existing verified SVG
#   ("lobehub", "<filename>")                 -> fetch from @lobehub/icons-static-svg
#   ("simple", "<slug>", "<hex_override?>")   -> fetch from simple-icons & apply official hex
#   ("custom_ms365",)                         -> official 4-color Microsoft 2x2 grid SVG
#   ("custom_drive",)                         -> official 4-color Google Drive triangle SVG
#   ("appstore", "<search_term>", ["must_contain_tokens"], ["prefer_seller_tokens"])
#   ("url", "<https_url>", "<fallback_appstore_term?>")
SOURCES: dict[str, tuple] = {
    # --- AI & LobeHub Official Vectors ---
    "openai": ("keep",),
    "anthropic": ("lobehub", "claude-color.svg"),
    "gemini": ("lobehub", "gemini-color.svg"),
    "gemma": ("lobehub", "gemma-color.svg"),
    "notebooklm": ("lobehub", "notebooklm.svg"),
    "grok": ("lobehub", "grok.svg"),
    "cursor": ("lobehub", "cursor.svg"),
    "suno": ("lobehub", "suno.svg"),
    "kimi": ("lobehub", "kimi-color.svg"),
    "runway": ("lobehub", "runway.svg"),
    "kling": ("lobehub", "kling-color.svg"),
    "copilot": ("lobehub", "copilot-color.svg"),
    "googlecolab": ("lobehub", "colab-color.svg"),
    "veo": ("lobehub", "deepmind-color.svg"),
    "monica": ("lobehub", "monica-color.svg"),
    "nano-banana": ("lobehub", "nanobanana-color.svg"),
    "midjourney": ("lobehub", "midjourney.svg"),

    # --- Major Global Brands (simple-icons official colored SVGs) ---
    "netflix": ("simple", "netflix", "#E50914"),
    "spotify": ("simple", "spotify", "#1DB954"),
    "youtube": ("simple", "youtube", "#FF0000"),
    "youtubemusic": ("simple", "youtubemusic", "#FF0000"),
    "telegram": ("simple", "telegram", "#26A5E4"),
    "tradingview": ("simple", "tradingview", "#131722"),
    "duolingo": ("simple", "duolingo", "#58CC02"),
    "grammarly": ("simple", "grammarly", "#027E6F"),
    "apple": ("simple", "apple", "#000000"),
    "applemusic": ("simple", "applemusic", "#FA243C"),
    "appletv": ("simple", "appletv", "#000000"),
    "icloud": ("simple", "icloud", "#3693F3"),
    "mega": ("simple", "mega", "#D9272E"),
    "crunchyroll": ("simple", "crunchyroll", "#F47521"),
    "soundcloud": ("simple", "soundcloud", "#FF5500"),
    "coursera": ("simple", "coursera", "#0056D2"),
    "chess": ("simple", "chessdotcom", "#81B64C"),
    "picsart": ("simple", "picsart", "#C209C1"),
    "freepik": ("simple", "freepik", "#1273EB"),
    "sololearn": ("simple", "sololearn", "#149EF2"),
    "castbox": ("simple", "castbox", "#F55B23"),
    "napster": ("simple", "napster", "#2259FF"),
    "microsoft365": ("custom_ms365",),
    "googledrive": ("custom_drive",),
    "canva": ("keep",),
    "adobe": ("keep",),

    # --- App-centric & specialized brands (official App Store artwork -> 96x96 WebP) ---
    "leonardo": ("appstore", "Leonardo.Ai Image Generator", ["leonardo"], ["leonardo"]),
    "davinci": ("appstore", "DaVinci AI Image Generator", ["davinci"], ["hubx"]),
    "higgsfield": ("url", "https://higgsfield.ai/favicon.ico", "https://higgsfield.ai/apple-touch-icon.png"),
    "capcut": ("appstore", "CapCut Video Editor", ["capcut"], ["bytedance", "chasing", "pte"]),
    "disneyplus": ("appstore", "Disney+", ["disney"], ["disney"]),
    "hulu": ("appstore", "Hulu Stream TV shows movies", ["hulu"], ["hulu"]),
    "lightroom": ("appstore", "Adobe Lightroom Photo Editor", ["lightroom"], ["adobe"]),
    "inshot": ("appstore", "InShot Video Editor", ["inshot"], ["inshot"]),
    "meitu": ("appstore", "Meitu Photo Video Editor", ["meitu"], ["meitu"]),
    "captions": ("appstore", "Captions For Talking Videos", ["captions"], ["captions", "mirage"]),
    "inmelo": ("appstore", "InMelo AI Video Editor", ["inmelo"], ["accordion", "inmelo"]),
    "reallife": ("appstore", "RealLife English", ["reallife"], ["reallife"]),
    "talkpal": ("appstore", "Talkpal AI Language Learning", ["talkpal"], ["talkpal"]),
    "learna": ("appstore", "Learna AI Language Tutor", ["learna"], ["codeway", "learna"]),
    "drops": ("appstore", "Drops Language Learning Games", ["drops"], ["drops", "kahoot", "planb"]),
    "lumosity": ("appstore", "Lumosity Brain Training", ["lumosity"], ["lumos"]),
    "ultimateguitar": ("appstore", "Ultimate Guitar Chords Tabs", ["ultimate guitar"], ["ultimate guitar"]),
    "goodnotes": ("appstore", "Goodnotes 6", ["goodnotes"], ["goodnotes", "time base"]),
    "procreate": ("appstore", "Procreate", ["procreate"], ["savage"]),
    "fotor": ("appstore", "Fotor AI Photo Editor", ["fotor"], ["everimaging", "fotor"]),
    "reface": ("appstore", "Reface Face Swap AI", ["reface"], ["neocortext", "reface"]),
    "beautyplus": ("appstore", "BeautyPlus", ["beautyplus"], ["pixocial", "meitu"]),
    "b612": ("appstore", "B612 AI Photo Video Editor", ["b612"], ["snow"]),
    "tezza": ("appstore", "Tezza Aesthetic Editor", ["tezza"], ["tezza"]),
    "persona": ("appstore", "Persona Beauty Camera", ["persona"], ["persona", "lym", "ai"]),
    "remini": ("appstore", "Remini AI Photo Enhancer", ["remini"], ["bending spoons"]),
    "yousician": ("appstore", "Yousician Learn Guitar Piano", ["yousician"], ["yousician"]),
    "uptodate": ("appstore", "UpToDate", ["uptodate"], ["uptodate", "wolters"]),
    "quillbot": ("appstore", "QuillBot AI Writing Keyboard", ["quillbot"], ["quillbot"]),
    "brilliant": ("appstore", "Brilliant Learn interactively", ["brilliant"], ["brilliant"]),
    "busuu": ("appstore", "Busuu Language Learning", ["busuu"], ["busuu"]),
    "chegg": ("appstore", "Chegg Study", ["chegg"], ["chegg"]),
    "appleone": ("appstore", "Apple One", ["apple"], ["apple"]),
    "epidemicsound": ("appstore", "Epidemic Sound", ["epidemic sound"], ["epidemic"]),
    "ginger": ("appstore", "Ginger Writer Keyboard", ["ginger"], ["ginger"]),
    "vecteezy": ("url", "https://www.vecteezy.com/apple-touch-icon.png", "https://static.vecteezy.com/system/resources/thumbnails/000/000/001/original/apple-touch-icon.png"),
    "tettra": ("url", "https://tettra.com/wp-content/uploads/2023/03/cropped-tettra-favicon-192x192.png", "https://tettra.com/favicon.ico"),
    "soundful": ("url", "https://soundful.com/apple-touch-icon.png", "https://soundful.com/favicon.ico"),
}

CUSTOM_MS365_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
    '<rect x="1" y="1" width="10.2" height="10.2" fill="#F25022"/>'
    '<rect x="12.8" y="1" width="10.2" height="10.2" fill="#7FBA00"/>'
    '<rect x="1" y="12.8" width="10.2" height="10.2" fill="#00A4EF"/>'
    '<rect x="12.8" y="12.8" width="10.2" height="10.2" fill="#FFB900"/>'
    '</svg>'
)

CUSTOM_DRIVE_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 87.3 78">'
    '<path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>'
    '<path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47"/>'
    '<path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.5l5.85 11.5z" fill="#ea4335"/>'
    '<path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/>'
    '<path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/>'
    '<path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/>'
    '</svg>'
)


def http_get(url: str, timeout: int = 15) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        return r.read()


def save_rounded_webp(raw_bytes: bytes, out_path: Path, size: int = 96, radius: int = 18) -> int:
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
    # Center-crop to square if needed
    w, h = img.size
    if w != h:
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        img = img.crop((left, top, left + side, top + side))
    img = img.resize((size, size), Image.Resampling.LANCZOS)

    # Anti-aliased rounded corners mask (4x supersampling)
    ss = 4
    mask = Image.new("L", (size * ss, size * ss), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size * ss - 1, size * ss - 1), radius=radius * ss, fill=255)
    mask = mask.resize((size, size), Image.Resampling.LANCZOS)

    # Composite with rounded alpha while preserving existing transparency
    alpha = img.split()[-1]
    combined = Image.composite(alpha, Image.new("L", (size, size), 0), mask)
    img.putalpha(combined)

    img.save(out_path, format="WEBP", quality=84, method=6)
    return out_path.stat().st_size


def clean_svg(svg_text: str, fill_hex: Optional[str] = None) -> str:
    txt = svg_text.strip()
    # Remove XML prolog / comments
    txt = re.sub(r"<\?xml[^>]*\?>", "", txt)
    txt = re.sub(r"<!--.*?-->", "", txt, flags=re.S)
    # Remove <title> for smaller clean icons
    txt = re.sub(r"<title>.*?</title>", "", txt, flags=re.S | re.I)
    if fill_hex:
        if 'fill="' in txt.split(">", 1)[0]:
            txt = re.sub(r'fill="[^"]*"', f'fill="{fill_hex}"', txt, count=1)
        else:
            txt = txt.replace("<svg ", f'<svg fill="{fill_hex}" ', 1)
    # Ensure white-tile friendly fill for pure black/currentColor icons
    txt = txt.replace('fill="currentColor"', 'fill="#111111"')
    txt = txt.replace('stroke="currentColor"', 'stroke="#111111"')
    txt = re.sub(r"\s+", " ", txt)
    txt = txt.replace("> <", "><").strip()
    return txt


def fetch_appstore_icon(term: str, must_tokens: list[str], seller_tokens: list[str]) -> tuple[bytes, str]:
    q = urllib.parse.urlencode({"term": term, "entity": "software", "limit": "8", "country": "us"})
    data = json.loads(http_get(f"https://itunes.apple.com/search?{q}"))
    results = data.get("results", [])
    if not results:
        raise RuntimeError(f"No App Store results for '{term}'")

    def score(item: dict) -> int:
        name = (item.get("trackName") or "").lower()
        seller = (item.get("sellerName") or "").lower()
        s = 0
        if any(tok.lower() in name for tok in must_tokens):
            s += 10
        if any(tok.lower() in seller for tok in seller_tokens):
            s += 20
        # Prefer exact prefix match
        if name.startswith(must_tokens[0].lower()):
            s += 8
        s += min(item.get("userRatingCount", 0) // 10000, 5)
        return s

    best = max(results, key=score)
    art_url = best.get("artworkUrl512") or best.get("artworkUrl100")
    if not art_url:
        raise RuntimeError(f"No artwork URL for {best.get('trackName')}")
    raw = http_get(art_url)
    return raw, f"{best.get('trackName')} ({best.get('sellerName')})"


def fetch_website_icon(urls: list[str]) -> tuple[bytes, str]:
    last_err = None
    for u in urls:
        try:
            raw = http_get(u, timeout=12)
            # Validate PIL can open it
            Image.open(io.BytesIO(raw)).verify()
            return raw, u
        except Exception as e:
            last_err = e
    raise RuntimeError(f"All site icon URLs failed: {last_err}")


def process_one(name: str, spec: tuple) -> tuple[str, str, str, int]:
    kind = spec[0]
    svg_out = BRANDS_DIR / f"{name}.svg"
    webp_out = BRANDS_DIR / f"{name}.webp"

    if kind == "keep":
        return name, f"{name}.svg", "kept-existing", svg_out.stat().st_size

    if kind == "custom_ms365":
        svg_out.write_text(CUSTOM_MS365_SVG, encoding="utf-8")
        return name, f"{name}.svg", "custom-official-ms365", svg_out.stat().st_size

    if kind == "custom_drive":
        svg_out.write_text(CUSTOM_DRIVE_SVG, encoding="utf-8")
        return name, f"{name}.svg", "custom-official-drive", svg_out.stat().st_size

    if kind == "lobehub":
        fname = spec[1]
        raw = http_get(LOBEHUB_BASE + fname).decode("utf-8", errors="ignore")
        cleaned = clean_svg(raw)
        if "<text" in cleaned.lower():
            raise RuntimeError(f"LobeHub SVG {fname} unexpectedly has <text>")
        svg_out.write_text(cleaned, encoding="utf-8")
        return name, f"{name}.svg", f"lobehub:{fname}", svg_out.stat().st_size

    if kind == "simple":
        slug, hex_color = spec[1], spec[2]
        raw = http_get(SIMPLE_ICONS_BASE + f"{slug}.svg").decode("utf-8", errors="ignore")
        cleaned = clean_svg(raw, fill_hex=hex_color)
        svg_out.write_text(cleaned, encoding="utf-8")
        return name, f"{name}.svg", f"simple:{slug}({hex_color})", svg_out.stat().st_size

    if kind == "appstore":
        term, must_toks, seller_toks = spec[1], spec[2], spec[3]
        raw, label = fetch_appstore_icon(term, must_toks, seller_toks)
        sz = save_rounded_webp(raw, webp_out)
        return name, f"{name}.webp", f"appstore:{label}", sz

    if kind == "url":
        urls = list(spec[1:])
        raw, used = fetch_website_icon(urls)
        sz = save_rounded_webp(raw, webp_out)
        return name, f"{name}.webp", f"site:{used}", sz

    raise ValueError(f"Unknown spec kind: {kind}")


def main() -> int:
    # Discover all basenames referenced in products.ts
    prod_txt = PRODUCTS_TS.read_text(encoding="utf-8")
    refs = sorted(set(re.findall(r"asset\('/brands/([^'.]+)\.(svg|webp|png)'\)", prod_txt)))
    ref_names = [n for n, _ in refs]
    print(f"Found {len(ref_names)} unique brand icons in products.ts")

    missing_specs = [n for n in ref_names if n not in SOURCES]
    if missing_specs:
        print("ERROR: Missing specs for:", missing_specs)
        return 1

    results: dict[str, str] = {}
    errors: list[tuple[str, str]] = []

    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = {ex.submit(process_one, name, SOURCES[name]): name for name in ref_names}
        for fut in as_completed(futs):
            name = futs[fut]
            try:
                bname, filename, src_info, sz = fut.result()
                results[bname] = filename
                print(f"  OK  {bname:18s} -> {filename:22s} ({sz:5d}B) [{src_info}]")
            except Exception as e:
                errors.append((name, str(e)))
                print(f"  ERR {name:18s} -> {e}")

    print(f"\nCompleted: {len(results)} OK, {len(errors)} ERR")
    if errors:
        print("FAILED ITEMS:")
        for n, msg in errors:
            print(f"  {n}: {msg}")

    # Update products.ts paths for successfully fetched icons
    updated_txt = prod_txt
    for bname, filename in results.items():
        if bname in KEEP_SVG and not filename.endswith(".svg"):
            print(f"SAFETY SKIP: {bname} must stay .svg!")
            continue
        updated_txt = re.sub(
            rf"asset\('/brands/{re.escape(bname)}\.(svg|webp|png)'\)",
            f"asset('/brands/{filename}')",
            updated_txt,
        )
    if updated_txt != prod_txt:
        PRODUCTS_TS.write_text(updated_txt, encoding="utf-8")
        print("Updated frontend/data/products.ts with new icon extensions.")

    # Remove old replaced files only for icons that succeeded & changed extension
    removed = 0
    for bname, filename in results.items():
        if filename.endswith(".webp"):
            old_svg = BRANDS_DIR / f"{bname}.svg"
            if old_svg.exists() and bname not in KEEP_SVG:
                old_svg.unlink()
                removed += 1
    print(f"Removed {removed} replaced sample .svg files.")

    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

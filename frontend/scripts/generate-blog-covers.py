#!/usr/bin/env python3
"""Generate 26 brand-accurate, topic-matched 1200x675 WebP editorial blog covers.

Uses headless Google Chrome + local Vazirmatn font + real official brand icons
from frontend/public/brands/ so every single article displays the exact tool(s),
comparison, or topic named in its title.
"""

from __future__ import annotations

import base64
import html
import mimetypes
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

FRONTEND_DIR = Path(__file__).resolve().parents[1]
BRANDS_DIR = FRONTEND_DIR / "public" / "brands"
FONT_PATH = FRONTEND_DIR / "public" / "fonts" / "vazirmatn-arabic.woff2"
OUT_DIR = FRONTEND_DIR / "public" / "blog"
CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Optional darkened studio photo backdrops generated in this session (fallback to mesh gradients).
SESSION_ART_DIR = Path(
    "/Users/mahdiabbasian/.gemini/antigravity/brain/6c1157f9-3c24-4704-838c-0ed4c9c066f3"
)
SCRATCH_DIR = SESSION_ART_DIR / "scratch"

BACKDROPS = {
    "desk": SESSION_ART_DIR / "ai_alternatives_desk_editorial_1798122267283.jpg",
    "checklist": SESSION_ART_DIR / "ai_subscription_checklist_hero_1798122287366.jpg",
    "security": SESSION_ART_DIR / "secure_connection_editorial_1798122286824.jpg",
    "prompt": SESSION_ART_DIR / "prompt_engineering_editorial_desk_1798122406979.jpg",
    "devices": SESSION_ART_DIR / "ai_assistants_comparison_hero_1798122411110.jpg",
}

# Brand visual presets: (display_name, file, mode, bg, pad, glow)
# mode: "svg_contain" (vector mark/wordmark with padding) | "raster_cover" (full rounded app icon)
BRANDS: dict[str, dict[str, str]] = {
    "chatgpt": {
        "name": "ChatGPT",
        "file": "openai.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "16%",
        "glow": "#10a37f",
    },
    "gemini": {
        "name": "Gemini",
        "file": "gemini.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "14%",
        "glow": "#4f8cff",
    },
    "grok": {
        "name": "Grok",
        "file": "grok.webp",
        "mode": "raster_cover",
        "bg": "#111827",
        "pad": "0",
        "glow": "#94a3b8",
    },
    "cursor": {
        "name": "Cursor",
        "file": "cursor.webp",
        "mode": "raster_cover",
        "bg": "#0f172a",
        "pad": "0",
        "glow": "#38bdf8",
    },
    "kimi": {
        "name": "Kimi AI",
        "file": "kimi.webp",
        "mode": "raster_cover",
        "bg": "#0f172a",
        "pad": "0",
        "glow": "#60a5fa",
    },
    "leonardo": {
        "name": "Leonardo AI",
        "file": "leonardo.webp",
        "mode": "raster_cover",
        "bg": "#1a1033",
        "pad": "0",
        "glow": "#a855f7",
    },
    "suno": {
        "name": "Suno AI",
        "file": "suno.webp",
        "mode": "raster_cover",
        "bg": "#1c120e",
        "pad": "0",
        "glow": "#f97316",
    },
    "quillbot": {
        "name": "QuillBot",
        "file": "quillbot.webp",
        "mode": "raster_cover",
        "bg": "#0b2416",
        "pad": "0",
        "glow": "#22c55e",
    },
    "notion": {
        "name": "Notion",
        "file": "notion.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "15%",
        "glow": "#e2e8f0",
    },
    "capcut": {
        "name": "CapCut",
        "file": "capcut.webp",
        "mode": "raster_cover",
        "bg": "#111827",
        "pad": "0",
        "glow": "#22d3ee",
    },
    "inshot": {
        "name": "InShot",
        "file": "inshot.webp",
        "mode": "raster_cover",
        "bg": "#2b0d1f",
        "pad": "0",
        "glow": "#f43f5e",
    },
    "captions": {
        "name": "Captions",
        "file": "captions.webp",
        "mode": "raster_cover",
        "bg": "#18102e",
        "pad": "0",
        "glow": "#818cf8",
    },
    "duolingo": {
        "name": "Duolingo",
        "file": "duolingo.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "15%",
        "glow": "#58cc02",
    },
    "busuu": {
        "name": "Busuu",
        "file": "busuu.webp",
        "mode": "raster_cover",
        "bg": "#0b1e3b",
        "pad": "0",
        "glow": "#3b82f6",
    },
    "reallife": {
        "name": "RealLife",
        "file": "reallife.webp",
        "mode": "raster_cover",
        "bg": "#0d252b",
        "pad": "0",
        "glow": "#14b8a6",
    },
    "canva": {
        "name": "Canva",
        "file": "canva.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "12%",
        "glow": "#06b6d4",
    },
    "picsart": {
        "name": "PicsArt",
        "file": "picsart.svg",
        "mode": "svg_contain",
        "bg": "#ffffff",
        "pad": "15%",
        "glow": "#d946ef",
    },
}

COVERS: list[dict[str, Any]] = [
    # --- 12 visible posts in blog-posts.ts ---
    {
        "out": "claude-alternatives.webp",
        "layout": "comparison",
        "category": "مقایسه محصولات",
        "title": "اگر کلاد در دسترس نیست،\nکدام ابزار بهتر است؟",
        "subtitle": "۴ دستیار پایدار برای نوشتن، تحلیل و برنامه‌نویسی",
        "accent": "#2dd4bf",
        "accent2": "#6366f1",
        "backdrop": "desk",
        "brands": ["chatgpt", "gemini", "cursor", "kimi"],
        "vs": False,
    },
    {
        "out": "ai-subscription-checklist-iran.webp",
        "layout": "checklist",
        "category": "راهنمای خرید",
        "title": "۶ معیار کلیدی پیش از\nسفارش اشتراک AI",
        "subtitle": "نوع اکانت، ایمیل، اتصال و شفافیت قیمت",
        "accent": "#10b981",
        "accent2": "#38bdf8",
        "backdrop": "checklist",
        "card_title": "بررسی قبل از سفارش",
        "items": ["فعال‌سازی روی ایمیل شخصی", "لوکیشن و اتصال پایدار", "ضمانت، اینماد و کد پیگیری"],
        "brands": ["chatgpt", "gemini", "cursor"],
        "icon_type": "checklist",
    },
    {
        "out": "prevent-ai-account-ban.webp",
        "layout": "checklist",
        "category": "امنیت اکانت",
        "title": "اصول پایداری و امنیت\nاکانت هوش مصنوعی",
        "subtitle": "پیشگیری از قفل شدن حساب و نشت DNS/WebRTC",
        "accent": "#14b8a6",
        "accent2": "#22c55e",
        "backdrop": "security",
        "card_title": "سپر پایداری حساب",
        "items": ["DNS رمزنگاری‌شده و تمیز", "محدودسازی نشت WebRTC", "غیرفعال‌سازی IPv6 ناسازگار"],
        "brands": ["chatgpt", "gemini", "grok"],
        "icon_type": "shield",
    },
    {
        "out": "prompt-engineering-mistakes.webp",
        "layout": "prompt",
        "category": "ترفندهای کاربردی",
        "title": "۹ خطای پرامپت‌نویسی\nو راه اصلاح آن‌ها",
        "subtitle": "چطور پاسخ‌های دقیق‌تر و کاربردی‌تری بگیریم؟",
        "accent": "#2dd4bf",
        "accent2": "#f59e0b",
        "backdrop": "prompt",
        "mode": "before_after",
        "brands": ["chatgpt", "gemini", "kimi"],
    },
    {
        "out": "chatgpt-vs-gemini-vs-grok.webp",
        "layout": "comparison",
        "category": "مقایسه جامع",
        "title": "مقایسه ChatGPT،\nGemini و Grok",
        "subtitle": "کدام دستیار برای کار روزانه شما بهتر است؟",
        "accent": "#10b981",
        "accent2": "#3b82f6",
        "backdrop": "devices",
        "brands": ["chatgpt", "gemini", "grok"],
        "vs": True,
    },
    {
        "out": "leonardo-ai-complete-guide.webp",
        "layout": "hero_tool",
        "category": "راهنمای ابزار",
        "title": "راهنمای کامل\nLeonardo AI",
        "subtitle": "ساخت تصاویر 4K و استایل‌های حرفه‌ای با هوش مصنوعی",
        "accent": "#a855f7",
        "accent2": "#ec4899",
        "backdrop": "desk",
        "brand": "leonardo",
        "motif": "canvas",
    },
    {
        "out": "suno-ai-music-generation.webp",
        "layout": "hero_tool",
        "category": "راهنمای ابزار",
        "title": "تولید موسیقی با\nSuno AI",
        "subtitle": "ساخت آهنگ کامل و موسیقی متن در چند دقیقه",
        "accent": "#f97316",
        "accent2": "#f43f5e",
        "backdrop": "desk",
        "brand": "suno",
        "motif": "audio",
    },
    {
        "out": "cursor-ide-complete-guide.webp",
        "layout": "hero_tool",
        "category": "برنامه‌نویسی",
        "title": "راهنمای کامل\nCursor IDE",
        "subtitle": "محیط توسعه هوشمند برای کدنویسی سریع‌تر",
        "accent": "#38bdf8",
        "accent2": "#6366f1",
        "backdrop": "desk",
        "brand": "cursor",
        "motif": "code",
    },
    {
        "out": "gemini-advanced-new-features.webp",
        "layout": "hero_tool",
        "category": "بررسی کاربردی",
        "title": "بررسی کاربردی\nGoogle AI Pro",
        "subtitle": "تحلیل اسناد حجیم و یکپارچگی با ابزارهای گوگل",
        "accent": "#3b82f6",
        "accent2": "#8b5cf6",
        "backdrop": "devices",
        "brand": "gemini",
        "motif": "spark",
    },
    {
        "out": "quillbot-premium-guide.webp",
        "layout": "hero_tool",
        "category": "نگارش و ویرایش",
        "title": "راهنمای کامل\nQuillBot Premium",
        "subtitle": "بازنویسی، خلاصه‌سازی و اصلاح متن‌های انگلیسی",
        "accent": "#22c55e",
        "accent2": "#14b8a6",
        "backdrop": "prompt",
        "brand": "quillbot",
        "motif": "doc",
    },
    {
        "out": "ai-productivity-tips.webp",
        "layout": "prompt",
        "category": "بهره‌وری",
        "title": "۹ عادت کاربردی\nبهره‌وری با AI",
        "subtitle": "مدیریت زمان، خلاصه‌سازی و انجام سریع‌تر کارها",
        "accent": "#2dd4bf",
        "accent2": "#38bdf8",
        "backdrop": "devices",
        "mode": "productivity",
        "brands": ["chatgpt", "gemini", "cursor", "notion"],
    },
    {
        "out": "secure-ai-account-purchase.webp",
        "layout": "checklist",
        "category": "راهنمای امنیت",
        "title": "راهنمای خرید امن\nاکانت هوش مصنوعی",
        "subtitle": "نکات کلیدی پیشگیری از کلاهبرداری و انتخاب معتبر",
        "accent": "#10b981",
        "accent2": "#2dd4bf",
        "backdrop": "checklist",
        "card_title": "اصول خرید مطمئن",
        "items": ["شفافیت نوع اکانت اختصاصی", "پشتیبانی واقعی و قابل پیگیری", "اینماد معتبر و قوانین شفاف"],
        "brands": ["chatgpt", "gemini", "cursor"],
        "icon_type": "shield",
    },
    # --- 14 guides in guides.json ---
    {
        "out": "fluxo-one-brief-two-assistants.webp",
        "layout": "comparison",
        "category": "راهنمای انتخاب",
        "title": "یک مسئله واقعی،\nدو دستیار",
        "subtitle": "چطور ChatGPT و Gemini را منصفانه آزمایش کنیم؟",
        "accent": "#10a37f",
        "accent2": "#3b82f6",
        "backdrop": "devices",
        "brands": ["chatgpt", "gemini"],
        "vs": True,
    },
    {
        "out": "fluxo-short-video-production-test.webp",
        "layout": "comparison",
        "category": "تدوین ویدیو",
        "title": "تست ویدیوی ۳۰ ثانیه‌ای\nپیش از خرید",
        "subtitle": "مقایسه عملی CapCut، InShot و Captions",
        "accent": "#22d3ee",
        "accent2": "#f43f5e",
        "backdrop": "desk",
        "brands": ["capcut", "inshot", "captions"],
        "vs": False,
    },
    {
        "out": "fluxo-prompt-as-work-order.webp",
        "layout": "prompt",
        "category": "راهنمای عملی",
        "title": "پرامپت را مثل\nسفارش کار بنویسید",
        "subtitle": "ساختار شفاف برای گرفتن پاسخ دقیق در اولین پیام",
        "accent": "#2dd4bf",
        "accent2": "#3b82f6",
        "backdrop": "prompt",
        "mode": "before_after",
        "brands": ["chatgpt", "gemini"],
    },
    {
        "out": "fluxo-language-practice-plan.webp",
        "layout": "comparison",
        "category": "آموزش زبان",
        "title": "انتخاب اشتراک زبان\nبا برنامه هفتگی",
        "subtitle": "تطبیق Duolingo، Busuu و RealLife با زمان شما",
        "accent": "#58cc02",
        "accent2": "#3b82f6",
        "backdrop": "checklist",
        "brands": ["duolingo", "busuu", "reallife"],
        "vs": False,
    },
    {
        "out": "fluxo-repeatable-brand-design.webp",
        "layout": "comparison",
        "category": "طراحی و برند",
        "title": "مسیر طراحی\nتکرارپذیر برند",
        "subtitle": "ترکیب Canva، Leonardo و PicsArt برای تولید منظم",
        "accent": "#06b6d4",
        "accent2": "#d946ef",
        "backdrop": "desk",
        "brands": ["canva", "leonardo", "picsart"],
        "vs": False,
    },
    {
        "out": "fluxo-code-assistant-checklist.webp",
        "layout": "comparison",
        "category": "برنامه‌نویسی",
        "title": "سنجش دستیار کدنویسی\nروی پروژه واقعی",
        "subtitle": "آزمایش Cursor و ChatGPT با یک تغییر کوچک",
        "accent": "#38bdf8",
        "accent2": "#10a37f",
        "backdrop": "desk",
        "brands": ["cursor", "chatgpt"],
        "vs": True,
    },
    {
        "out": "choose-644dca27f7.webp",
        "layout": "checklist",
        "category": "نصب و امنیت",
        "title": "مسیر امن نصب\nابزار هوش مصنوعی",
        "subtitle": "راهنمای آماده کردن دستگاه و حساب پیش از شروع",
        "accent": "#14b8a6",
        "accent2": "#64748b",
        "backdrop": "security",
        "card_title": "مراحل راه‌اندازی امن",
        "items": ["دانلود فقط از منبع رسمی", "پروفایل مرورگر مستقل و تمیز", "بررسی دسترسی‌ها و اتصال پایدار"],
        "brands": ["grok", "chatgpt"],
        "icon_type": "shield",
    },
    {
        "out": "choose-0f3fec903f.webp",
        "layout": "hero_tool",
        "category": "بررسی کاربردی",
        "title": "آزمون Grok در\nکارهای طولانی",
        "subtitle": "توان پیگیری، بازبینی و جمع‌بندی در پروژه‌ها",
        "accent": "#94a3b8",
        "accent2": "#38bdf8",
        "backdrop": "security",
        "brand": "grok",
        "motif": "pulse",
    },
    {
        "out": "choose-eb73ba8642.webp",
        "layout": "hero_tool",
        "category": "آزمایش مدل‌ها",
        "title": "آزمایش نسل تازه\nChatGPT در کار واقعی",
        "subtitle": "سنجش دقت و سرعت با تسک‌های روزمره شما",
        "accent": "#10a37f",
        "accent2": "#2dd4bf",
        "backdrop": "devices",
        "brand": "chatgpt",
        "motif": "chat",
    },
    {
        "out": "choose-d399a0b7d6.webp",
        "layout": "comparison",
        "category": "آموزش زبان",
        "title": "هماهنگی اپ زبان\nبا عادت هفتگی",
        "subtitle": "مقایسه عملی RealLife و Busuu برای تمرین پیوسته",
        "accent": "#14b8a6",
        "accent2": "#3b82f6",
        "backdrop": "checklist",
        "brands": ["reallife", "busuu"],
        "vs": True,
    },
    {
        "out": "choose-db3fba9afa.webp",
        "layout": "comparison",
        "category": "مقایسه دو دستیار",
        "title": "مقایسه ChatGPT و\nGemini در عمل",
        "subtitle": "انتخاب برنده بر اساس کارهای روزمره شما",
        "accent": "#10a37f",
        "accent2": "#3b82f6",
        "backdrop": "devices",
        "brands": ["chatgpt", "gemini"],
        "vs": True,
    },
    {
        "out": "choose-bee9d65774.webp",
        "layout": "comparison",
        "category": "تدوین ریلز",
        "title": "مقایسه InShot و\nCapCut برای ریلز",
        "subtitle": "هماهنگی ابزار تدوین با ریتم تولید محتوا",
        "accent": "#f43f5e",
        "accent2": "#22d3ee",
        "backdrop": "desk",
        "brands": ["inshot", "capcut"],
        "vs": True,
    },
    {
        "out": "choose-9a72201f37.webp",
        "layout": "hero_tool",
        "category": "ابزار ویدیو",
        "title": "زیرنویس خودکار با\nCaptions AI",
        "subtitle": "تولید زیرنویس هوشمند و بازبینی حرفه‌ای ویدیو",
        "accent": "#818cf8",
        "accent2": "#c084fc",
        "backdrop": "desk",
        "brand": "captions",
        "motif": "wave",
    },
    {
        "out": "choose-a8beed3b5b.webp",
        "layout": "hero_tool",
        "category": "طراحی منظم",
        "title": "ساخت سیستم بصری\nبا Canva Pro",
        "subtitle": "قالب‌های یکپارچه و طراحی سریع برای برند",
        "accent": "#06b6d4",
        "accent2": "#8b5cf6",
        "backdrop": "desk",
        "brand": "canva",
        "motif": "canvas",
    },
]

_DATA_URI_CACHE: dict[Path, str] = {}


def to_data_uri(path: Path) -> str:
    if path in _DATA_URI_CACHE:
        return _DATA_URI_CACHE[path]
    mime, _ = mimetypes.guess_type(str(path))
    if path.suffix == ".woff2":
        mime = "font/woff2"
    elif path.suffix == ".svg":
        mime = "image/svg+xml"
    elif path.suffix == ".webp":
        mime = "image/webp"
    elif not mime:
        mime = "application/octet-stream"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    uri = f"data:{mime};base64,{b64}"
    _DATA_URI_CACHE[path] = uri
    return uri


def render_brand_tile(brand_key: str, size: int = 112, show_label: bool = True, label_size: int = 18) -> str:
    meta = BRANDS[brand_key]
    uri = to_data_uri(BRANDS_DIR / meta["file"])
    radius = int(round(size * 0.24))
    glow = meta["glow"]
    if meta["mode"] == "raster_cover":
        inner = (
            f'<img src="{uri}" alt="" '
            f'style="width:100%;height:100%;object-fit:cover;display:block;border-radius:{radius - 2}px;" />'
        )
        pad_css = "padding:0;"
    else:
        inner = (
            f'<img src="{uri}" alt="" '
            f'style="width:100%;height:100%;object-fit:contain;display:block;" />'
        )
        pad_css = f"padding:{meta['pad']};"

    label_html = ""
    if show_label:
        label_html = (
            f'<div class="brand-label" style="font-size:{label_size}px;">'
            f'{html.escape(meta["name"])}</div>'
        )

    return (
        f'<div class="brand-item">'
        f'  <div class="brand-tile" style="width:{size}px;height:{size}px;border-radius:{radius}px;'
        f'background:{meta["bg"]};{pad_css}box-shadow:0 18px 44px rgba(0,0,0,0.48),0 0 32px {glow}44;">'
        f'    {inner}'
        f'  </div>'
        f'  {label_html}'
        f'</div>'
    )


def motif_svg(motif: str, accent: str, accent2: str) -> str:
    if motif == "audio":
        bars = [26, 48, 72, 40, 88, 56, 36, 68, 44, 24]
        rects = "".join(
            f'<rect x="{i * 22}" y="{96 - h}" width="12" height="{h}" rx="6" fill="url(#mg)" opacity="0.88"/>'
            for i, h in enumerate(bars)
        )
        return (
            f'<svg width="218" height="96" viewBox="0 0 218 96" fill="none">'
            f'<defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0%" stop-color="{accent}"/><stop offset="100%" stop-color="{accent2}" stop-opacity="0.35"/>'
            f'</linearGradient></defs>{rects}</svg>'
        )
    if motif == "code":
        return (
            f'<div class="mini-panel">'
            f'  <div class="dots"><i style="background:#ef4444"></i><i style="background:#f59e0b"></i><i style="background:#22c55e"></i></div>'
            f'  <div class="code-line" style="width:72%;background:{accent}"></div>'
            f'  <div class="code-line" style="width:54%;margin-right:16px;background:{accent2}"></div>'
            f'  <div class="code-line" style="width:86%;margin-right:16px;background:rgba(226,232,240,0.38)"></div>'
            f'  <div class="code-line" style="width:62%;background:{accent}aa"></div>'
            f'</div>'
        )
    if motif == "canvas":
        return (
            f'<div class="canvas-grid">'
            f'  <div class="cg-cell" style="background:linear-gradient(135deg,{accent}66,{accent2}33)"></div>'
            f'  <div class="cg-cell" style="background:linear-gradient(135deg,{accent2}55,#0f172a)"></div>'
            f'  <div class="cg-cell wide" style="background:linear-gradient(90deg,{accent}44,{accent2}44)"></div>'
            f'</div>'
        )
    if motif == "wave":
        return (
            f'<div class="caption-card">'
            f'  <div class="cap-bar" style="width:86%;background:{accent}"></div>'
            f'  <div class="cap-bar" style="width:64%;background:#e2e8f0"></div>'
            f'  <div class="cap-pill">CC · AUTO</div>'
            f'</div>'
        )
    # doc / spark / chat / pulse
    return (
        f'<div class="mini-panel">'
        f'  <div class="code-line" style="width:80%;background:{accent}"></div>'
        f'  <div class="code-line" style="width:94%;background:rgba(226,232,240,0.28)"></div>'
        f'  <div class="code-line" style="width:66%;background:{accent2}aa"></div>'
        f'</div>'
    )


def build_right_visual(spec: dict[str, Any]) -> str:
    layout = spec["layout"]
    accent = spec["accent"]
    accent2 = spec["accent2"]

    if layout == "hero_tool":
        tile = render_brand_tile(spec["brand"], size=190, show_label=True, label_size=26)
        motif = motif_svg(spec.get("motif", "spark"), accent, accent2)
        return (
            f'<div class="visual-col hero-visual">'
            f'  <div class="hero-ring" style="border-color:{accent}44;box-shadow:0 0 90px {accent}33 inset,0 0 60px {accent}22;">'
            f'    {tile}'
            f'  </div>'
            f'  <div class="motif-wrap">{motif}</div>'
            f'</div>'
        )

    if layout == "comparison":
        brands = spec["brands"]
        show_vs = spec.get("vs", False)
        if len(brands) == 4:
            tiles = "".join(render_brand_tile(b, size=116, label_size=18) for b in brands)
            return f'<div class="visual-col"><div class="grid-4">{tiles}</div></div>'
        if len(brands) == 3:
            if show_vs:
                parts = []
                for idx, b in enumerate(brands):
                    parts.append(render_brand_tile(b, size=112, label_size=18))
                    if idx < 2:
                        parts.append('<div class="vs-badge small">VS</div>')
                return f'<div class="visual-col"><div class="row-brands">{"".join(parts)}</div></div>'
            tiles = "".join(render_brand_tile(b, size=118, label_size=18) for b in brands)
            return f'<div class="visual-col"><div class="row-brands gap-lg">{tiles}</div></div>'
        # 2 brands
        sep = '<div class="vs-badge">VS</div>' if show_vs else '<div class="plus-badge">+</div>'
        return (
            f'<div class="visual-col"><div class="row-brands">'
            f'{render_brand_tile(brands[0], size=144, label_size=22)}'
            f'{sep}'
            f'{render_brand_tile(brands[1], size=144, label_size=22)}'
            f'</div></div>'
        )

    if layout == "checklist":
        icon_svg = (
            '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
            '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>'
            if spec.get("icon_type") == "shield"
            else '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
            '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/></svg>'
        )
        items_html = "".join(
            f'<div class="chk-row"><span class="chk-dot">✓</span><span>{html.escape(item)}</span></div>'
            for item in spec["items"]
        )
        mini_icons = "".join(render_brand_tile(b, size=58, show_label=False) for b in spec["brands"])
        return (
            f'<div class="visual-col">'
            f'  <div class="glass-card">'
            f'    <div class="card-head">{icon_svg}<span>{html.escape(spec["card_title"])}</span></div>'
            f'    <div class="chk-list">{items_html}</div>'
            f'    <div class="mini-row">{mini_icons}</div>'
            f'  </div>'
            f'</div>'
        )

    # layout == "prompt"
    mini_icons = "".join(render_brand_tile(b, size=58, show_label=False) for b in spec["brands"])
    if spec.get("mode") == "productivity":
        body = (
            f'<div class="prod-box">'
            f'  <div class="prod-kpi" dir="ltr">+3x</div>'
            f'  <div class="prod-caption">سرعت بیشتر در انجام کارهای روزانه</div>'
            f'  <div class="prod-bars">'
            f'    <div class="pb-row"><span>نوشتن</span><div class="pb-track"><i style="width:92%;background:{accent}"></i></div></div>'
            f'    <div class="pb-row"><span>تحلیل</span><div class="pb-track"><i style="width:84%;background:{accent2}"></i></div></div>'
            f'    <div class="pb-row"><span>کدنویسی</span><div class="pb-track"><i style="width:88%;background:#38bdf8"></i></div></div>'
            f'  </div>'
            f'</div>'
        )
    else:
        body = (
            f'<div class="split-prompt">'
            f'  <div class="sp-col bad">'
            f'    <div class="sp-tag bad">✕ پرامپت مبهم</div>'
            f'    <div class="sp-line w60"></div><div class="sp-line w40"></div>'
            f'    <div class="sp-text">«یک متن خوب بنویس»</div>'
            f'  </div>'
            f'  <div class="sp-col good">'
            f'    <div class="sp-tag good">✓ پرامپت دقیق</div>'
            f'    <div class="sp-line teal w90"></div><div class="sp-line teal w75"></div><div class="sp-line teal w82"></div>'
            f'    <div class="sp-text">نقش + هدف + قالب + محدودیت</div>'
            f'  </div>'
            f'</div>'
        )
    return (
        f'<div class="visual-col">'
        f'  <div class="glass-card">{body}<div class="mini-row">{mini_icons}</div></div>'
        f'</div>'
    )


def build_html(spec: dict[str, Any], font_uri: str) -> str:
    accent = spec["accent"]
    accent2 = spec["accent2"]
    title_html = "<br/>".join(html.escape(line) for line in spec["title"].split("\n"))
    subtitle_html = html.escape(spec["subtitle"])
    category_html = html.escape(spec["category"])
    visual_html = build_right_visual(spec)

    backdrop_path = BACKDROPS.get(spec.get("backdrop", ""))
    bg_img_css = ""
    if backdrop_path and backdrop_path.exists():
        bg_uri = to_data_uri(backdrop_path)
        bg_img_css = (
            f'<img class="backdrop-img" src="{bg_uri}" alt="" />'
            '<div class="backdrop-veil"></div>'
        )

    return f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
@font-face {{
  font-family: 'Vazirmatn';
  src: url('{font_uri}') format('woff2');
  font-weight: 100 900;
  font-style: normal;
  font-display: block;
}}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{
  width: 1200px;
  height: 675px;
  overflow: hidden;
  background: #060913;
  font-family: 'Vazirmatn', -apple-system, sans-serif;
  color: #f8fafc;
}}
.canvas {{
  position: relative;
  width: 1200px;
  height: 675px;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 22%, {accent}2e 0%, transparent 46%),
    radial-gradient(circle at 86% 80%, {accent2}24 0%, transparent 48%),
    linear-gradient(135deg, #060a16 0%, #0b1224 55%, #070b15 100%);
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 58px 66px;
  gap: 44px;
}}
.backdrop-img {{
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.16;
  filter: blur(2px) saturate(0.9);
  z-index: 0;
}}
.backdrop-veil {{
  position: absolute;
  inset: 0;
  background:
    linear-gradient(270deg, rgba(6,10,22,0.88) 0%, rgba(6,10,22,0.72) 52%, rgba(6,10,22,0.58) 100%),
    radial-gradient(circle at 22% 50%, {accent}22 0%, transparent 55%);
  z-index: 0;
}}
.grid-bg {{
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(circle at 50% 50%, black 30%, transparent 92%);
  -webkit-mask-image: radial-gradient(circle at 50% 50%, black 30%, transparent 92%);
  z-index: 0;
}}
.top-accent {{
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 5px;
  background: linear-gradient(90deg, {accent2}, {accent});
  z-index: 3;
}}
.text-col {{
  position: relative;
  z-index: 2;
  flex: 1.05;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  min-width: 0;
}}
.cat-pill {{
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 18px;
  border-radius: 999px;
  background: {accent}22;
  border: 1.5px solid {accent}66;
  color: #e2e8f0;
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 26px;
}}
.cat-dot {{
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: {accent};
  box-shadow: 0 0 12px {accent};
}}
h1 {{
  font-size: 52px;
  line-height: 1.3;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.01em;
  text-shadow: 0 6px 24px rgba(0,0,0,0.45);
  margin-bottom: 20px;
}}
.subtitle {{
  font-size: 24px;
  line-height: 1.65;
  font-weight: 400;
  color: #cbd5e1;
  max-width: 520px;
  margin-bottom: 34px;
}}
.brand-footer {{
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid rgba(255,255,255,0.14);
  font-size: 18px;
  font-weight: 700;
  color: #94a3b8;
  direction: ltr;
  letter-spacing: 0.08em;
}}
.brand-footer-dot {{
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: {accent};
}}
.visual-col {{
  position: relative;
  z-index: 2;
  flex: 0.95;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 22px;
}}
.hero-ring {{
  padding: 36px 46px 28px;
  border-radius: 40px;
  background: rgba(15, 23, 42, 0.72);
  border: 1.5px solid rgba(255,255,255,0.16);
  backdrop-filter: blur(18px);
  display: flex;
  align-items: center;
  justify-content: center;
}}
.brand-item {{
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}}
.brand-tile {{
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid rgba(255,255,255,0.18);
  overflow: hidden;
}}
.brand-label {{
  font-weight: 800;
  color: #f1f5f9;
  direction: ltr;
  letter-spacing: 0.01em;
  text-shadow: 0 2px 10px rgba(0,0,0,0.5);
  white-space: nowrap;
}}
.row-brands {{
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 18px;
  direction: ltr;
}}
.row-brands.gap-lg {{ gap: 28px; }}
.grid-4 {{
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px 36px;
  padding: 28px 34px;
  border-radius: 34px;
  background: rgba(10, 16, 32, 0.76);
  border: 1.5px solid rgba(255,255,255,0.14);
  backdrop-filter: blur(16px);
  direction: ltr;
}}
.vs-badge {{
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(135deg, {accent}, {accent2});
  color: #06101b;
  font-size: 19px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 26px {accent}66;
  margin-bottom: 32px;
  flex-shrink: 0;
}}
.vs-badge.small {{
  width: 38px;
  height: 38px;
  font-size: 14px;
  margin-bottom: 30px;
}}
.plus-badge {{
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255,255,255,0.1);
  border: 1.5px solid rgba(255,255,255,0.22);
  color: #f8fafc;
  font-size: 26px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 32px;
}}
.glass-card {{
  width: 470px;
  padding: 28px;
  border-radius: 30px;
  background: rgba(10, 16, 32, 0.84);
  border: 1.5px solid rgba(255,255,255,0.16);
  box-shadow: 0 26px 64px rgba(0,0,0,0.52), 0 0 42px {accent}1f;
  display: flex;
  flex-direction: column;
  gap: 20px;
}}
.card-head {{
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 24px;
  font-weight: 800;
  color: #ffffff;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}}
.chk-list {{ display: flex; flex-direction: column; gap: 14px; }}
.chk-row {{
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 20px;
  font-weight: 600;
  color: #e2e8f0;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(255,255,255,0.045);
  border: 1px solid rgba(255,255,255,0.07);
}}
.chk-dot {{
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: {accent}2e;
  border: 1.5px solid {accent};
  color: {accent};
  font-size: 15px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}}
.mini-row {{
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(255,255,255,0.1);
  direction: ltr;
}}
.split-prompt {{
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}}
.sp-col {{
  padding: 16px;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}}
.sp-col.bad {{
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(248,113,113,0.38);
}}
.sp-col.good {{
  background: rgba(20,184,166,0.13);
  border: 1px solid rgba(45,212,191,0.5);
}}
.sp-tag {{
  font-size: 15px;
  font-weight: 800;
  margin-bottom: 4px;
}}
.sp-tag.bad {{ color: #fca5a5; }}
.sp-tag.good {{ color: #5eead4; }}
.sp-line {{
  height: 9px;
  border-radius: 6px;
  background: rgba(248,113,113,0.35);
}}
.sp-line.teal {{ background: rgba(45,212,191,0.55); }}
.w40 {{ width: 42%; }} .w60 {{ width: 64%; }} .w75 {{ width: 75%; }} .w82 {{ width: 82%; }} .w90 {{ width: 92%; }}
.sp-text {{
  font-size: 15px;
  font-weight: 700;
  color: #f1f5f9;
  margin-top: 8px;
  line-height: 1.5;
}}
.prod-box {{ display: flex; flex-direction: column; gap: 14px; align-items: center; }}
.prod-kpi {{
  font-size: 64px;
  font-weight: 900;
  line-height: 1;
  background: linear-gradient(135deg, {accent}, {accent2});
  -webkit-background-clip: text;
  color: transparent;
}}
.prod-caption {{ font-size: 18px; color: #cbd5e1; font-weight: 600; }}
.prod-bars {{ width: 100%; display: flex; flex-direction: column; gap: 12px; margin-top: 6px; }}
.pb-row {{ display: flex; align-items: center; gap: 12px; font-size: 16px; color: #e2e8f0; font-weight: 700; }}
.pb-row span {{ width: 68px; }}
.pb-track {{ flex: 1; height: 10px; border-radius: 99px; background: rgba(255,255,255,0.1); overflow: hidden; }}
.pb-track i {{ display: block; height: 100%; border-radius: 99px; }}
.motif-wrap {{ display: flex; justify-content: center; }}
.mini-panel {{
  width: 280px;
  padding: 16px 18px;
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(255,255,255,0.12);
  display: flex;
  flex-direction: column;
  gap: 10px;
}}
.dots {{ display: flex; gap: 6px; margin-bottom: 4px; direction: ltr; }}
.dots i {{ width: 9px; height: 9px; border-radius: 50%; display: block; }}
.code-line {{ height: 9px; border-radius: 6px; }}
.canvas-grid {{
  width: 260px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}}
.cg-cell {{
  height: 44px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.14);
}}
.cg-cell.wide {{ grid-column: span 2; height: 28px; }}
.caption-card {{
  width: 260px;
  padding: 16px 18px;
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(255,255,255,0.14);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
}}
.cap-bar {{ height: 10px; border-radius: 6px; }}
.cap-pill {{
  margin-top: 4px;
  font-size: 13px;
  font-weight: 800;
  color: #c7d2fe;
  letter-spacing: 0.1em;
  direction: ltr;
}}
</style>
</head>
<body>
  <div class="canvas">
    {bg_img_css}
    <div class="grid-bg"></div>
    <div class="top-accent"></div>
    <div class="text-col">
      <div class="cat-pill"><span class="cat-dot"></span><span>{category_html}</span></div>
      <h1>{title_html}</h1>
      <p class="subtitle">{subtitle_html}</p>
      <div class="brand-footer"><span class="brand-footer-dot"></span><span>FLUXO.IR · GUIDE</span></div>
    </div>
    {visual_html}
  </div>
</body>
</html>"""


def render_contact_sheets(outputs: list[tuple[str, Path]]) -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    cols, rows = 3, 3
    tw, th = 480, 270
    pad = 16
    per_sheet = cols * rows
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 14)
    except OSError:
        font = ImageFont.load_default()

    for s_idx in range(0, len(outputs), per_sheet):
        chunk = outputs[s_idx : s_idx + per_sheet]
        sheet_w = cols * tw + (cols + 1) * pad
        sheet_h = rows * (th + 26) + (rows + 1) * pad
        sheet = Image.new("RGB", (sheet_w, sheet_h), (8, 12, 22))
        draw = ImageDraw.Draw(sheet)
        for i, (name, path) in enumerate(chunk):
            r, c = divmod(i, cols)
            x = pad + c * (tw + pad)
            y = pad + r * (th + 26 + pad)
            with Image.open(path) as im:
                thumb = im.convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (x, y))
            draw.text((x + 4, y + th + 4), name, fill=(220, 230, 245), font=font)
        sheet_num = s_idx // per_sheet + 1
        out_sheet = SCRATCH_DIR / f"blog_covers_sheet_{sheet_num}.png"
        sheet.save(out_sheet)
        print(f"SHEET {out_sheet} ({len(chunk)} covers)")


def main() -> None:
    if not Path(CHROME_BIN).exists():
        raise SystemExit(f"Google Chrome not found at {CHROME_BIN}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    font_uri = to_data_uri(FONT_PATH)
    rendered: list[tuple[str, Path]] = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for idx, spec in enumerate(COVERS, start=1):
            html_path = tmp_dir / f"{idx:02d}.html"
            png_path = tmp_dir / f"{idx:02d}.png"
            out_path = OUT_DIR / spec["out"]
            html_path.write_text(build_html(spec, font_uri), encoding="utf-8")

            cmd = [
                CHROME_BIN,
                "--headless=new",
                "--disable-gpu",
                "--no-sandbox",
                "--hide-scrollbars",
                "--disable-extensions",
                "--window-size=1200,675",
                "--force-device-scale-factor=2",
                f"--screenshot={png_path}",
                html_path.as_uri(),
            ]
            res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=30)
            if res.returncode != 0 or not png_path.exists():
                raise RuntimeError(f"Chrome failed for {spec['out']}: {res.stderr.decode('utf-8', 'ignore')[:400]}")

            with Image.open(png_path) as im:
                rgb = im.convert("RGB").resize((1200, 675), Image.Resampling.LANCZOS)
                q = 84
                rgb.save(out_path, "WEBP", quality=q, method=6)
                while out_path.stat().st_size > 85_000 and q >= 64:
                    q -= 5
                    rgb.save(out_path, "WEBP", quality=q, method=6)
            kb = out_path.stat().st_size / 1024
            print(f"[{idx:02d}/{len(COVERS)}] {spec['out']}: {kb:.1f} KB (q={q})")
            rendered.append((spec["out"], out_path))

    render_contact_sheets(rendered)
    print(f"DONE: {len(rendered)} covers generated in {OUT_DIR}")


if __name__ == "__main__":
    main()

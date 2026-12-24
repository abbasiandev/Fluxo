import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse

from app.core.config import settings
from app.core.deps import verify_admin_key
from app.schemas.schemas import (
    AdminInquiryOut,
    AdminReviewOut,
    AdminTicketReplyIn,
    AdminTicketStatusUpdate,
    CouponCreate,
    CouponOut,
    InquiryStatusUpdate,
    ProductOut,
    ProductPriceUpdate,
    RenewalDispatchOut,
    RenewalOut,
    ReviewModerationUpdate,
    TicketOut,
)
from app.services.coupon import CouponService
from app.services.inquiry import InquiryService
from app.services.product import ProductService
from app.services.renewal import RenewalService
from app.services.review import ReviewService
from app.services.telemetry import TelemetryService
from app.services.ticket import TicketService
from app.services.usd_auto_refresh import get_usd_refresh_status

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
)

_ADMIN_PANEL_HTML = """<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="icon" href="data:," />
  <title>پنل مدیریت و پشتیبانی فلوکسو</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif;
      background: #070a12;
      color: #f8fafc;
      min-height: 100vh;
      padding: 14px;
    }
    .wrap { max-width: 1040px; margin: 0 auto; }
    .card {
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 16px;
      padding: 18px;
      margin-bottom: 14px;
    }
    .login-wrap { max-width: 420px; margin: 48px auto; }
    h1 { margin: 0 0 6px; font-size: 21px; }
    h2 { margin: 0; font-size: 17px; }
    .muted { color: #94a3b8; font-size: 13px; margin: 0; line-height: 1.6; }
    label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px; }
    input[type="password"], input[type="text"], textarea, select {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #334155;
      background: #0b1220;
      color: #fff;
      font-size: 14px;
      font-family: inherit;
      outline: none;
    }
    input:focus, textarea:focus, select:focus { border-color: #2dd4bf; }
    textarea { resize: vertical; min-height: 70px; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 0;
      border-radius: 10px;
      padding: 10px 15px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      font-family: inherit;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { width: 100%; background: #2dd4bf; color: #042f2e; margin-top: 14px; padding: 12px 18px; font-size: 15px; }
    .btn-accent { background: #2dd4bf; color: #042f2e; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; }
    .btn-danger { background: rgba(239, 68, 68, 0.14); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.35); }
    .btn-save { background: #f8fafc; color: #0f172a; }
    .btn-copy { padding: 4px 8px; font-size: 11px; border-radius: 7px; background: #1e293b; color: #93c5fd; border: 1px solid #334155; cursor: pointer; }
    .header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .kpi-card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      padding: 13px 15px;
    }
    .kpi-label { font-size: 12px; color: #94a3b8; margin-bottom: 6px; }
    .kpi-val { font-size: 22px; font-weight: 800; color: #f8fafc; }
    .kpi-val.warn { color: #fcd34d; }
    .kpi-val.teal { color: #5eead4; }
    .tabs {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 4px;
      margin-bottom: 14px;
      -webkit-overflow-scrolling: touch;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 14px;
      border-radius: 12px;
      border: 1px solid #1f2937;
      background: #0f172a;
      color: #cbd5e1;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      font-family: inherit;
    }
    .tab-btn.is-active {
      background: #2dd4bf;
      color: #042f2e;
      border-color: #2dd4bf;
    }
    .tab-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      background: #ef4444;
      color: #fff;
    }
    .tab-btn.is-active .tab-badge { background: #042f2e; color: #5eead4; }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 12px 0;
      align-items: center;
    }
    .filters input[type="text"] { flex: 1 1 220px; }
    .filters select { width: auto; min-width: 145px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
    .chip {
      border: 1px solid #334155;
      background: #0b1220;
      color: #cbd5e1;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      font-family: inherit;
    }
    .chip.is-active { background: rgba(45, 212, 191, 0.18); border-color: #2dd4bf; color: #5eead4; }
    .msg { padding: 10px 12px; border-radius: 10px; margin-top: 10px; font-size: 13px; }
    .msg-err { background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(239, 68, 68, 0.4); color: #fecaca; }
    .msg-ok { background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.4); color: #a7f3d0; }
    .row {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .row-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .row-title { font-weight: 800; font-size: 15px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .meta-line { font-size: 12.5px; color: #cbd5e1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
    .meta-line a { color: #5eead4; text-decoration: none; font-weight: 700; }
    .meta-note { font-size: 12.5px; color: #94a3b8; background: rgba(255,255,255,0.03); padding: 8px 10px; border-radius: 9px; border: 1px solid #1e293b; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
    }
    .pill-ok { background: rgba(16, 185, 129, 0.16); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.35); }
    .pill-warn { background: rgba(245, 158, 11, 0.16); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.35); }
    .pill-info { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.35); }
    .pill-bad { background: rgba(239, 68, 68, 0.16); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.35); }
    .pill-muted { background: #1e293b; color: #cbd5e1; border: 1px solid #334155; }
    .row-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      padding-top: 8px;
      border-top: 1px solid #1e293b;
    }
    .row-controls select { width: auto; min-width: 150px; }
    .row-controls input[type="text"] { flex: 1 1 240px; }
    .thread {
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: #0b1220;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 10px;
    }
    .bubble {
      max-width: 92%;
      padding: 9px 12px;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.65;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .bubble-customer {
      align-self: flex-start;
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
    }
    .bubble-admin {
      align-self: flex-end;
      background: rgba(45, 212, 191, 0.16);
      color: #ccfbf1;
      border: 1px solid rgba(45, 212, 191, 0.38);
    }
    .bubble-meta { font-size: 11px; color: #94a3b8; margin-bottom: 4px; font-weight: 700; }
    .reply-box { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; border-top: 1px solid #1e293b; }
    .reply-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .reply-actions select { width: auto; min-width: 145px; }
    .row-edit { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .status-feedback { font-size: 12px; font-weight: 700; }
    .tel-table-wrap { overflow-x: auto; margin-top: 8px; }
    table.tel-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    table.tel-table th, table.tel-table td {
      padding: 8px 10px;
      border-bottom: 1px solid #1e293b;
      text-align: right;
      white-space: nowrap;
    }
    table.tel-table th { color: #94a3b8; font-weight: 700; background: rgba(255,255,255,0.02); }
    table.tel-table td.num { direction: ltr; text-align: left; font-family: ui-monospace, monospace; }
    .tel-subhead { margin: 16px 0 6px; font-size: 14px; font-weight: 800; color: #e2e8f0; }
    details.err-stack summary { cursor: pointer; font-size: 12px; color: #93c5fd; margin-top: 6px; }
    details.err-stack pre {
      margin: 6px 0 0;
      padding: 10px;
      border-radius: 9px;
      background: #020617;
      border: 1px solid #1e293b;
      color: #cbd5e1;
      font-size: 11.5px;
      direction: ltr;
      text-align: left;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .diag-box {
      background: rgba(245, 158, 11, 0.10);
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 12px;
      padding: 12px 14px;
      margin: 10px 0 14px;
      font-size: 13px;
      line-height: 1.75;
    }
    .diag-box ul { margin: 6px 0 0; padding-right: 18px; }
    .diag-box li { margin-bottom: 4px; color: #fef3c7; }
    .wf-bar {
      display: flex;
      width: 100%;
      height: 10px;
      border-radius: 999px;
      overflow: hidden;
      background: #020617;
      border: 1px solid #1e293b;
      margin: 6px 0;
    }
    .wf-seg { height: 100%; min-width: 2px; }
    .wf-redir { background: #a855f7; }
    .wf-dns { background: #38bdf8; }
    .wf-net { background: #f59e0b; }
    .wf-srv { background: #ef4444; }
    .wf-dl { background: #10b981; }
    .wf-render { background: #6366f1; }
    .wf-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      font-size: 11.5px;
      color: #cbd5e1;
      margin-bottom: 8px;
    }
    .wf-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-left: 4px; vertical-align: middle; }
    .hidden { display: none !important; }
    @media (max-width: 600px) {
      body { padding: 10px; }
      .card { padding: 14px; }
      .row-controls select, .row-controls input[type="text"], .reply-actions select { width: 100%; }
    }
  </style>
</head>
<body>
  <div id="login-view" class="login-wrap card">
    <h1>پنل مدیریت و پشتیبانی فلوکسو</h1>
    <p class="muted" style="margin-bottom:14px">کلید ادمین (<code>ADMIN_SECRET</code>) را وارد کنید</p>
    <form id="login-form">
      <label for="admin-key">کلید ادمین</label>
      <input id="admin-key" type="password" placeholder="ADMIN_SECRET" autocomplete="off" />
      <div id="login-error" class="msg msg-err hidden"></div>
      <button id="login-btn" type="submit" class="btn btn-primary">ورود به پنل ادمین</button>
    </form>
  </div>

  <div id="panel-view" class="wrap hidden">
    <div class="card">
      <div class="header">
        <div>
          <h1>پنل مدیریت و پشتیبانی فلوکسو</h1>
          <p id="fx-status-pill" class="muted" style="margin-top:4px">قیمت‌گذاری لحظه‌ای خودکار فعال است.</p>
        </div>
        <div class="actions">
          <button id="refresh-all-btn" type="button" class="btn btn-ghost">بروزرسانی همه</button>
          <button id="logout-btn" type="button" class="btn btn-ghost">خروج</button>
        </div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">سفارش‌های در انتظار / فعال‌سازی</div>
        <div id="kpi-pending-orders" class="kpi-val warn">۰</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">تیکت‌های باز پشتیبانی</div>
        <div id="kpi-open-tickets" class="kpi-val teal">۰</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">بازدید یکتای امروز</div>
        <div id="kpi-today-visitors" class="kpi-val teal">۰</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">نرخ لحظه‌ای دلار (تومان)</div>
        <div id="kpi-usd-rate" class="kpi-val">-</div>
      </div>
    </div>

    <div class="tabs" role="tablist" aria-label="بخش‌های پنل مدیریت">
      <button type="button" class="tab-btn is-active" data-tab="orders">سفارش‌ها و وضعیت خرید <span id="badge-orders" class="tab-badge hidden">0</span></button>
      <button type="button" class="tab-btn" data-tab="tickets">تیکت‌های پشتیبانی <span id="badge-tickets" class="tab-badge hidden">0</span></button>
      <button type="button" class="tab-btn" data-tab="telemetry">کرش ریپورتر، سرعت و بازدید <span id="badge-errors" class="tab-badge hidden">0</span></button>
      <button type="button" class="tab-btn" data-tab="coupons">کدهای تخفیف</button>
      <button type="button" class="tab-btn" data-tab="renewals">یادآوری تمدید</button>
    </div>

    <section id="tab-orders" class="card">
      <div class="header">
        <div>
          <h2>سفارش‌ها و تغییر وضعیت خرید</h2>
          <p class="muted">تغییر وضعیت و ثبت یادداشت برای مشتری بلافاصله در حساب کاربری و صفحه پیگیری نمایش داده می‌شود.</p>
        </div>
        <button id="refresh-inquiries-btn" type="button" class="btn btn-ghost">بارگذاری مجدد</button>
      </div>
      <div class="filters">
        <input id="inq-search" type="text" placeholder="جست‌وجو با کد پیگیری (FLX-...)، شماره موبایل، ایمیل یا نام محصول..." />
        <select id="inq-kind-filter" aria-label="فیلتر نوع درخواست">
          <option value="">همه نوع‌ها</option>
          <option value="order">سفارش خرید</option>
          <option value="consult">مشاوره</option>
          <option value="request_tool">درخواست ابزار</option>
        </select>
        <button id="inq-search-btn" type="button" class="btn btn-accent">جست‌وجو</button>
      </div>
      <div id="inq-status-chips" class="chips">
        <button type="button" class="chip is-active" data-status="">همه</button>
        <button type="button" class="chip" data-status="pending">در انتظار</button>
        <button type="button" class="chip" data-status="contacted">در حال هماهنگی</button>
        <button type="button" class="chip" data-status="processing">در حال فعال‌سازی</button>
        <button type="button" class="chip" data-status="completed">تکمیل شده</button>
        <button type="button" class="chip" data-status="cancelled">لغو شده</button>
      </div>
      <div id="inquiries-list"><p class="muted">در حال بارگذاری...</p></div>
    </section>

    <section id="tab-tickets" class="card hidden">
      <div class="header">
        <div>
          <h2>تیکت‌های پشتیبانی مشتریان</h2>
          <p class="muted">مشاهده کامل مکالمات مشتریان، ارسال پاسخ مستقیم و تغییر وضعیت تیکت (ذخیره‌شده در Turso).</p>
        </div>
        <button id="refresh-tickets-btn" type="button" class="btn btn-ghost">بارگذاری مجدد</button>
      </div>
      <div class="filters">
        <input id="tkt-search" type="text" placeholder="جست‌وجو با کد تیکت (TKT-...)، موبایل، کد سفارش یا موضوع..." />
        <button id="tkt-search-btn" type="button" class="btn btn-accent">جست‌وجو</button>
      </div>
      <div id="tkt-status-chips" class="chips">
        <button type="button" class="chip is-active" data-status="">همه</button>
        <button type="button" class="chip" data-status="open">باز</button>
        <button type="button" class="chip" data-status="in_progress">در حال بررسی</button>
        <button type="button" class="chip" data-status="answered">پاسخ داده‌شده</button>
        <button type="button" class="chip" data-status="closed">بسته</button>
      </div>
      <div id="tickets-list"><p class="muted">در حال بارگذاری...</p></div>
    </section>

    <section id="tab-telemetry" class="card hidden">
      <div class="header" style="margin-bottom:10px">
        <div>
          <h2>کرش ریپورتر، سرعت واقعی و بازدید روزانه (۱۰۰٪ داخلی)</h2>
          <p id="tel-source-note" class="muted">تمام داده‌ها مستقیماً روی سرور خودتان و Turso ثبت می‌شوند (بدون وابستگی به Sentry/Google/Yandex).</p>
        </div>
        <div class="actions">
          <button id="refresh-tel-btn" type="button" class="btn btn-ghost">بارگذاری مجدد</button>
          <button id="export-tel-btn" type="button" class="btn btn-accent">دانلود گزارش JSON</button>
          <button id="clear-err-btn" type="button" class="btn btn-danger">پاک کردن خطاها</button>
        </div>
      </div>
      <div id="tel-msg" class="msg hidden"></div>

      <div id="tel-diag-box" class="diag-box hidden"></div>

      <div class="tel-subhead">تفکیک مرحله‌به‌مرحله سرعت (Waterfall — میلی‌ثانیه)</div>
      <div class="wf-legend">
        <span><i class="wf-dot wf-redir"></i>Redirect</span>
        <span><i class="wf-dot wf-dns"></i>DNS</span>
        <span><i class="wf-dot wf-net"></i>TCP+TLS</span>
        <span><i class="wf-dot wf-srv"></i>انتظار سرور/آروان</span>
        <span><i class="wf-dot wf-dl"></i>دانلود HTML</span>
        <span><i class="wf-dot wf-render"></i>رندر (FCP/LCP)</span>
      </div>
      <div id="tel-vitals-box"><p class="muted">در حال بارگذاری...</p></div>

      <div class="tel-subhead">کندترین فایل‌ها و منابع بارگذاری‌شده (Top Slowest Resources)</div>
      <div id="tel-resources-box"><p class="muted">در حال بارگذاری...</p></div>

      <div class="tel-subhead">ریز گزارش ۲۰ بازدید اخیر (قابل باز کردن برای دیدن کندترین فایل‌های هر بازدید)</div>
      <div id="tel-traces-box"><p class="muted">در حال بارگذاری...</p></div>

      <div class="tel-subhead">آمار بازدید روزانه (۱۴ روز اخیر)</div>
      <div id="tel-visits-box"><p class="muted">در حال بارگذاری...</p></div>

      <div class="tel-subhead">گزارش کرش‌ها و APIهای کند/خطادار</div>
      <div id="tel-errors-box"><p class="muted">در حال بارگذاری...</p></div>
    </section>

    <section id="tab-coupons" class="card hidden">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2>مدیریت کدهای تخفیف</h2>
          <p class="muted">ساخت کد تخفیف درصدی یا ثابت برای کمپین‌ها و خرید اول.</p>
        </div>
      </div>
      <div class="row-edit" style="margin-bottom:12px">
        <input id="coupon-code" type="text" placeholder="کد (مثلاً WELCOME5)" style="width:160px;direction:ltr;text-align:left" />
        <input id="coupon-percent" type="text" inputmode="numeric" placeholder="درصد (مثلاً 5)" style="width:120px;direction:ltr;text-align:left" />
        <input id="coupon-max-disc" type="text" inputmode="numeric" placeholder="سقف تومان (اختیاری)" style="width:155px;direction:ltr;text-align:left" />
        <input id="coupon-max-uses" type="text" inputmode="numeric" placeholder="حداکثر استفاده" style="width:130px;direction:ltr;text-align:left" />
        <button id="create-coupon-btn" type="button" class="btn btn-save">ذخیره کد</button>
      </div>
      <div id="coupon-msg" class="msg hidden"></div>
      <div id="coupons-list"><p class="muted">در حال بارگذاری...</p></div>
    </section>

    <section id="tab-renewals" class="card hidden">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2>یادآوری تمدید اشتراک‌ها</h2>
          <p class="muted">ارسال خودکار پیامک یادآوری ۳ روز قبل از پایان دوره (همه‌روزه ساعت ۱۰ صبح).</p>
        </div>
        <div class="actions">
          <button id="dry-renewals-btn" type="button" class="btn btn-ghost">بررسی سررسیدها (تست)</button>
          <button id="send-renewals-btn" type="button" class="btn btn-accent">ارسال پیامک یادآوری</button>
        </div>
      </div>
      <div id="renewals-msg" class="msg hidden"></div>
      <div id="renewals-list"><p class="muted">در حال بارگذاری...</p></div>
    </section>
  </div>

  <script>
    (function () {
      var STORAGE_KEY = "fluxo_admin_key";
      var adminKey = "";
      var inqStatusFilter = "";
      var tktStatusFilter = "";

      var loginView = document.getElementById("login-view");
      var panelView = document.getElementById("panel-view");
      var loginForm = document.getElementById("login-form");
      var keyInput = document.getElementById("admin-key");
      var loginBtn = document.getElementById("login-btn");
      var loginErr = document.getElementById("login-error");
      var fxStatusPill = document.getElementById("fx-status-pill");
      var logoutBtn = document.getElementById("logout-btn");
      var refreshAllBtn = document.getElementById("refresh-all-btn");

      var kpiPendingOrders = document.getElementById("kpi-pending-orders");
      var kpiOpenTickets = document.getElementById("kpi-open-tickets");
      var kpiTodayVisitors = document.getElementById("kpi-today-visitors");
      var kpiUsdRate = document.getElementById("kpi-usd-rate");
      var badgeOrders = document.getElementById("badge-orders");
      var badgeTickets = document.getElementById("badge-tickets");
      var badgeErrors = document.getElementById("badge-errors");

      var telSourceNote = document.getElementById("tel-source-note");
      var telDiagBox = document.getElementById("tel-diag-box");
      var telVisitsBox = document.getElementById("tel-visits-box");
      var telVitalsBox = document.getElementById("tel-vitals-box");
      var telResourcesBox = document.getElementById("tel-resources-box");
      var telTracesBox = document.getElementById("tel-traces-box");
      var telErrorsBox = document.getElementById("tel-errors-box");
      var telMsg = document.getElementById("tel-msg");
      var refreshTelBtn = document.getElementById("refresh-tel-btn");
      var exportTelBtn = document.getElementById("export-tel-btn");
      var clearErrBtn = document.getElementById("clear-err-btn");
      var lastTelData = null;

      var inquiriesEl = document.getElementById("inquiries-list");
      var refreshInquiriesBtn = document.getElementById("refresh-inquiries-btn");
      var inqSearchInput = document.getElementById("inq-search");
      var inqKindFilter = document.getElementById("inq-kind-filter");
      var inqSearchBtn = document.getElementById("inq-search-btn");
      var inqStatusChips = document.getElementById("inq-status-chips");

      var ticketsEl = document.getElementById("tickets-list");
      var refreshTicketsBtn = document.getElementById("refresh-tickets-btn");
      var tktSearchInput = document.getElementById("tkt-search");
      var tktSearchBtn = document.getElementById("tkt-search-btn");
      var tktStatusChips = document.getElementById("tkt-status-chips");

      var couponsEl = document.getElementById("coupons-list");
      var couponMsg = document.getElementById("coupon-msg");
      var createCouponBtn = document.getElementById("create-coupon-btn");
      var couponCodeInput = document.getElementById("coupon-code");
      var couponPercentInput = document.getElementById("coupon-percent");
      var couponMaxDiscInput = document.getElementById("coupon-max-disc");
      var couponMaxUsesInput = document.getElementById("coupon-max-uses");
      var renewalsEl = document.getElementById("renewals-list");
      var renewalsMsg = document.getElementById("renewals-msg");
      var dryRenewalsBtn = document.getElementById("dry-renewals-btn");
      var sendRenewalsBtn = document.getElementById("send-renewals-btn");

      var STATUS_LABELS = {
        pending: "در انتظار",
        contacted: "در حال هماهنگی",
        processing: "در حال فعال‌سازی",
        completed: "تکمیل شده",
        cancelled: "لغو شده"
      };
      var KIND_LABELS = {
        order: "سفارش خرید",
        consult: "مشاوره",
        request_tool: "درخواست ابزار"
      };
      var TICKET_STATUS_LABELS = {
        open: "باز",
        in_progress: "در حال بررسی",
        answered: "پاسخ داده‌شده",
        closed: "بسته"
      };
      var TICKET_CATEGORY_LABELS = {
        order_issue: "مشکل سفارش",
        activation: "فعال‌سازی اکانت",
        billing: "پرداخت و مالی",
        general: "سوال عمومی"
      };

      function readSaved() {
        try { return sessionStorage.getItem(STORAGE_KEY) || ""; } catch (e) { return ""; }
      }
      function writeSaved(val) {
        try {
          if (val) sessionStorage.setItem(STORAGE_KEY, val);
          else sessionStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
      }
      function showErr(el, text) { el.textContent = text; el.className = "msg msg-err"; }
      function showOk(el, text) { el.textContent = text; el.className = "msg msg-ok"; }
      function hide(el) { el.className = "msg hidden"; el.textContent = ""; }
      function formatPrice(value) {
        try { return Number(value).toLocaleString("fa-IR"); } catch (e) { return String(value); }
      }
      function setBadge(el, count) {
        if (!el) return;
        if (count > 0) {
          el.textContent = formatPrice(count);
          el.classList.remove("hidden");
        } else {
          el.classList.add("hidden");
        }
      }
      function makePill(text, tone) {
        var span = document.createElement("span");
        span.className = "pill pill-" + (tone || "muted");
        span.textContent = text;
        return span;
      }
      function copyText(text, btn) {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(function () {
          var prev = btn.textContent;
          btn.textContent = "کپی شد ✓";
          setTimeout(function () { btn.textContent = prev; }, 1400);
        }).catch(function () {});
      }

      function switchTab(tabName) {
        var btns = document.querySelectorAll(".tab-btn");
        for (var i = 0; i < btns.length; i++) {
          btns[i].classList.toggle("is-active", btns[i].getAttribute("data-tab") === tabName);
        }
        var sections = ["orders", "tickets", "telemetry", "coupons", "renewals"];
        for (var j = 0; j < sections.length; j++) {
          var sec = document.getElementById("tab-" + sections[j]);
          if (sec) sec.classList.toggle("hidden", sections[j] !== tabName);
        }
      }

      var tabBtns = document.querySelectorAll(".tab-btn");
      for (var ti = 0; ti < tabBtns.length; ti++) {
        (function (btn) {
          btn.addEventListener("click", function () {
            switchTab(btn.getAttribute("data-tab"));
          });
        })(tabBtns[ti]);
      }

      function apiFetch(path, opts, timeoutMs) {
        opts = opts || {};
        var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 20000) : null;
        var headers = {
          "Content-Type": "application/json",
          "X-Admin-Key": adminKey
        };
        if (opts.headers) {
          for (var k in opts.headers) {
            if (Object.prototype.hasOwnProperty.call(opts.headers, k)) {
              headers[k] = opts.headers[k];
            }
          }
        }
        var fetchOpts = { method: opts.method || "GET", headers: headers };
        if (opts.body !== undefined) fetchOpts.body = opts.body;
        if (controller) fetchOpts.signal = controller.signal;

        return fetch(path, fetchOpts)
          .then(function (res) {
            if (timer) clearTimeout(timer);
            return res.text().then(function (txt) {
              var data = null;
              try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
              if (!res.ok) {
                var detail = (data && (data.detail || data.message)) || ("HTTP " + res.status);
                var err = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
                err.status = res.status;
                throw err;
              }
              return data;
            });
          })
          .catch(function (err) {
            if (timer) clearTimeout(timer);
            if (err && err.name === "AbortError") throw new Error("زمان پاسخ سرور به پایان رسید");
            throw err;
          });
      }

      function renderFxStatus(info) {
        if (!info) return;
        var parts = ["قیمت‌گذاری لحظه‌ای خودکار فعال است"];
        if (info.last_live_rate) {
          kpiUsdRate.textContent = formatPrice(info.last_live_rate);
          parts.push("آخرین نرخ دلار: " + formatPrice(info.last_live_rate) + " تومان");
        }
        if (info.tiered_strategy) {
          var t = info.tiers || { anchor: 9.5, mid: 11.5, small: 14.0 };
          parts.push("استراتژی پلکانی (" + t.anchor + "٪ / " + t.mid + "٪ / " + t.small + "٪) + کارمزد زرین‌پال");
        }
        fxStatusPill.textContent = parts.join(" | ");
      }

      function bindInquiryRow(item) {
        var row = document.createElement("div");
        row.className = "row";

        var top = document.createElement("div");
        top.className = "row-top";
        var title = document.createElement("div");
        title.className = "row-title";
        var codeSpan = document.createElement("span");
        codeSpan.dir = "ltr";
        codeSpan.textContent = item.tracking_code;
        title.appendChild(codeSpan);
        title.appendChild(makePill(KIND_LABELS[item.kind] || item.kind, "info"));
        if (item.product_name) {
          var prod = document.createElement("span");
          prod.textContent = item.product_name;
          title.appendChild(prod);
        }
        top.appendChild(title);

        var payWrap = document.createElement("div");
        payWrap.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;";
        if (item.payment_status === "paid" || item.payment_status === "verified" || item.payment_ref_id) {
          payWrap.appendChild(makePill("پرداخت موفق" + (item.payment_ref_id ? (" · کد " + item.payment_ref_id) : ""), "ok"));
        } else if (item.payment_status === "cancelled") {
          payWrap.appendChild(makePill("برگشتی از درگاه (لغو توسط کاربر)", "bad"));
        } else if (item.payment_status === "failed") {
          payWrap.appendChild(makePill("پرداخت ناموفق در درگاه", "bad"));
        } else if (item.payment_status === "initiated") {
          payWrap.appendChild(makePill("ناتمام در درگاه (رهاشده / پرداخت‌نشده)", "warn"));
        } else if (item.payment_status === "verifying") {
          payWrap.appendChild(makePill("در حال استعلام بانکی", "info"));
        } else if (item.kind === "order") {
          payWrap.appendChild(makePill("ثبت دستی / بدون پرداخت آنلاین", "muted"));
        }
        var stTone = item.status === "completed" ? "ok" : (item.status === "cancelled" ? "bad" : (item.status === "pending" ? "warn" : "info"));
        var statusPill = makePill(STATUS_LABELS[item.status] || item.status, stTone);
        payWrap.appendChild(statusPill);
        top.appendChild(payWrap);
        row.appendChild(top);

        var meta = document.createElement("div");
        meta.className = "meta-line";
        if (item.quoted_price) {
          var pr = document.createElement("span");
          pr.textContent = "مبلغ: " + formatPrice(item.quoted_price) + " تومان";
          meta.appendChild(pr);
        }
        if (item.customer_phone) {
          var phWrap = document.createElement("span");
          phWrap.textContent = "موبایل: ";
          var phLink = document.createElement("a");
          phLink.href = "tel:" + item.customer_phone;
          phLink.dir = "ltr";
          phLink.textContent = item.customer_phone;
          phWrap.appendChild(phLink);
          meta.appendChild(phWrap);
        }
        if (item.activation_email) {
          var emWrap = document.createElement("span");
          emWrap.style.cssText = "display:inline-flex;align-items:center;gap:6px;";
          emWrap.textContent = "ایمیل: ";
          var emCode = document.createElement("span");
          emCode.dir = "ltr";
          emCode.textContent = item.activation_email;
          var copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "btn-copy";
          copyBtn.textContent = "کپی";
          copyBtn.addEventListener("click", function () { copyText(item.activation_email, copyBtn); });
          emWrap.appendChild(emCode);
          emWrap.appendChild(copyBtn);
          meta.appendChild(emWrap);
        }
        if (item.created_at) {
          var dt = document.createElement("span");
          dt.dir = "ltr";
          dt.textContent = item.created_at;
          meta.appendChild(dt);
        }
        row.appendChild(meta);

        if (item.note) {
          var custNote = document.createElement("div");
          custNote.className = "meta-note";
          custNote.textContent = "یادداشت مشتری: " + item.note;
          row.appendChild(custNote);
        }

        var controls = document.createElement("div");
        controls.className = "row-controls";
        var select = document.createElement("select");
        var statusKeys = ["pending", "contacted", "processing", "completed", "cancelled"];
        for (var j = 0; j < statusKeys.length; j++) {
          var opt = document.createElement("option");
          opt.value = statusKeys[j];
          opt.textContent = STATUS_LABELS[statusKeys[j]];
          if (item.status === statusKeys[j]) opt.selected = true;
          select.appendChild(opt);
        }
        var noteInput = document.createElement("input");
        noteInput.type = "text";
        noteInput.placeholder = "پیام / توضیحات برای مشتری (در صفحه پیگیری نمایش داده می‌شود)...";
        noteInput.value = item.admin_note || "";

        var saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "btn btn-save";
        saveBtn.textContent = "ذخیره وضعیت";

        var feedback = document.createElement("span");
        feedback.className = "status-feedback";

        saveBtn.addEventListener("click", function () {
          var nextStatus = select.value;
          saveBtn.disabled = true;
          select.disabled = true;
          feedback.style.color = "#94a3b8";
          feedback.textContent = "در حال ذخیره...";
          apiFetch("/api/v1/admin/inquiries/" + encodeURIComponent(item.tracking_code), {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus, admin_note: noteInput.value })
          }, 20000)
            .then(function (updated) {
              item.status = updated.status;
              item.admin_note = updated.admin_note;
              var t = updated.status === "completed" ? "ok" : (updated.status === "cancelled" ? "bad" : (updated.status === "pending" ? "warn" : "info"));
              statusPill.className = "pill pill-" + t;
              statusPill.textContent = STATUS_LABELS[updated.status] || updated.status;
              feedback.style.color = "#6ee7b7";
              feedback.textContent = "ذخیره شد ✓";
            })
            .catch(function (err) {
              feedback.style.color = "#fca5a5";
              feedback.textContent = (err && err.message) || "خطا در ذخیره";
            })
            .finally(function () {
              saveBtn.disabled = false;
              select.disabled = false;
            });
        });

        controls.appendChild(select);
        controls.appendChild(noteInput);
        controls.appendChild(saveBtn);
        controls.appendChild(feedback);
        row.appendChild(controls);
        return row;
      }

      function loadInquiries() {
        inquiriesEl.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        var params = [];
        if (inqStatusFilter) params.push("status=" + encodeURIComponent(inqStatusFilter));
        if (inqKindFilter && inqKindFilter.value) params.push("kind=" + encodeURIComponent(inqKindFilter.value));
        if (inqSearchInput && inqSearchInput.value.trim()) params.push("q=" + encodeURIComponent(inqSearchInput.value.trim()));
        var qs = params.length ? ("?" + params.join("&")) : "";
        apiFetch("/api/v1/admin/inquiries" + qs, { method: "GET" }, 20000)
          .then(function (rows) {
            inquiriesEl.innerHTML = "";
            if (!inqStatusFilter && !(inqKindFilter && inqKindFilter.value) && !(inqSearchInput && inqSearchInput.value.trim())) {
              var openCount = 0;
              for (var k = 0; k < (rows ? rows.length : 0); k++) {
                var rr = rows[k];
                var bounced = rr.payment_status === "cancelled" || rr.payment_status === "failed";
                if (!bounced && (rr.status === "pending" || rr.status === "processing" || rr.status === "contacted")) openCount++;
              }
              kpiPendingOrders.textContent = formatPrice(openCount);
              setBadge(badgeOrders, openCount);
            }
            if (!rows || !rows.length) {
              inquiriesEl.innerHTML = '<p class="muted">موردی مطابق فیلتر انتخاب‌شده یافت نشد.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) inquiriesEl.appendChild(bindInquiryRow(rows[i]));
          })
          .catch(function () {
            inquiriesEl.innerHTML = '<p class="muted" style="color:#fca5a5">خطا در دریافت لیست سفارش‌ها</p>';
          });
      }

      function renderTicketMessages(threadEl, messages) {
        threadEl.innerHTML = "";
        if (!messages || !messages.length) {
          var empty = document.createElement("p");
          empty.className = "muted";
          empty.textContent = "هنوز پیامی ثبت نشده است.";
          threadEl.appendChild(empty);
          return;
        }
        for (var i = 0; i < messages.length; i++) {
          var m = messages[i];
          var bubble = document.createElement("div");
          bubble.className = "bubble " + (m.sender === "admin" ? "bubble-admin" : "bubble-customer");
          var bMeta = document.createElement("div");
          bMeta.className = "bubble-meta";
          bMeta.textContent = (m.sender === "admin" ? "پشتیبانی فلوکسو" : "مشتری") + (m.created_at ? (" · " + m.created_at) : "");
          var bBody = document.createElement("div");
          bBody.textContent = m.body;
          bubble.appendChild(bMeta);
          bubble.appendChild(bBody);
          threadEl.appendChild(bubble);
        }
      }

      function bindTicketRow(item) {
        var row = document.createElement("div");
        row.className = "row";

        var top = document.createElement("div");
        top.className = "row-top";
        var title = document.createElement("div");
        title.className = "row-title";
        var codeSpan = document.createElement("span");
        codeSpan.dir = "ltr";
        codeSpan.textContent = item.ticket_code;
        title.appendChild(codeSpan);
        title.appendChild(makePill(TICKET_CATEGORY_LABELS[item.category] || item.category, "info"));
        var subj = document.createElement("span");
        subj.textContent = item.subject;
        title.appendChild(subj);
        top.appendChild(title);

        var stTone = item.status === "answered" ? "ok" : (item.status === "open" ? "warn" : (item.status === "closed" ? "muted" : "info"));
        var stPill = makePill(TICKET_STATUS_LABELS[item.status] || item.status, stTone);
        top.appendChild(stPill);
        row.appendChild(top);

        var meta = document.createElement("div");
        meta.className = "meta-line";
        if (item.customer_phone) {
          var phWrap = document.createElement("span");
          phWrap.textContent = "موبایل: ";
          var phLink = document.createElement("a");
          phLink.href = "tel:" + item.customer_phone;
          phLink.dir = "ltr";
          phLink.textContent = item.customer_phone;
          phWrap.appendChild(phLink);
          meta.appendChild(phWrap);
        }
        if (item.tracking_code) {
          var ord = document.createElement("span");
          ord.textContent = "کد سفارش: " + item.tracking_code;
          meta.appendChild(ord);
        }
        if (item.updated_at) {
          var upd = document.createElement("span");
          upd.dir = "ltr";
          upd.textContent = "آخرین بروزرسانی: " + item.updated_at;
          meta.appendChild(upd);
        }
        row.appendChild(meta);

        var threadEl = document.createElement("div");
        threadEl.className = "thread";
        renderTicketMessages(threadEl, item.messages);
        row.appendChild(threadEl);

        var replyBox = document.createElement("div");
        replyBox.className = "reply-box";
        var replyTextarea = document.createElement("textarea");
        replyTextarea.placeholder = "پاسخ پشتیبانی را بنویسید...";
        var replyActions = document.createElement("div");
        replyActions.className = "reply-actions";

        var statusSelect = document.createElement("select");
        var tKeys = ["answered", "in_progress", "open", "closed"];
        for (var j = 0; j < tKeys.length; j++) {
          var opt = document.createElement("option");
          opt.value = tKeys[j];
          opt.textContent = "وضعیت پس از ارسال: " + TICKET_STATUS_LABELS[tKeys[j]];
          if (tKeys[j] === "answered") opt.selected = true;
          statusSelect.appendChild(opt);
        }

        var sendBtn = document.createElement("button");
        sendBtn.type = "button";
        sendBtn.className = "btn btn-accent";
        sendBtn.textContent = "ارسال پاسخ";

        var closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "btn btn-danger";
        closeBtn.textContent = "بستن تیکت";

        var fb = document.createElement("span");
        fb.className = "status-feedback";

        sendBtn.addEventListener("click", function () {
          var text = (replyTextarea.value || "").trim();
          if (!text) {
            fb.style.color = "#fca5a5";
            fb.textContent = "متن پاسخ را وارد کنید.";
            return;
          }
          sendBtn.disabled = true;
          closeBtn.disabled = true;
          fb.style.color = "#94a3b8";
          fb.textContent = "در حال ارسال...";
          apiFetch("/api/v1/admin/tickets/" + encodeURIComponent(item.ticket_code) + "/reply", {
            method: "POST",
            body: JSON.stringify({ message: text, status: statusSelect.value })
          }, 20000)
            .then(function (updated) {
              replyTextarea.value = "";
              item.status = updated.status;
              item.messages = updated.messages;
              renderTicketMessages(threadEl, updated.messages);
              var t = updated.status === "answered" ? "ok" : (updated.status === "open" ? "warn" : (updated.status === "closed" ? "muted" : "info"));
              stPill.className = "pill pill-" + t;
              stPill.textContent = TICKET_STATUS_LABELS[updated.status] || updated.status;
              fb.style.color = "#6ee7b7";
              fb.textContent = "پاسخ ارسال شد ✓";
            })
            .catch(function (err) {
              fb.style.color = "#fca5a5";
              fb.textContent = (err && err.message) || "خطا در ارسال پاسخ";
            })
            .finally(function () {
              sendBtn.disabled = false;
              closeBtn.disabled = false;
            });
        });

        closeBtn.addEventListener("click", function () {
          sendBtn.disabled = true;
          closeBtn.disabled = true;
          fb.style.color = "#94a3b8";
          fb.textContent = "در حال بستن...";
          apiFetch("/api/v1/admin/tickets/" + encodeURIComponent(item.ticket_code), {
            method: "PATCH",
            body: JSON.stringify({ status: "closed" })
          }, 15000)
            .then(function (updated) {
              item.status = updated.status;
              stPill.className = "pill pill-muted";
              stPill.textContent = TICKET_STATUS_LABELS.closed;
              fb.style.color = "#6ee7b7";
              fb.textContent = "تیکت بسته شد ✓";
            })
            .catch(function (err) {
              fb.style.color = "#fca5a5";
              fb.textContent = (err && err.message) || "خطا";
            })
            .finally(function () {
              sendBtn.disabled = false;
              closeBtn.disabled = false;
            });
        });

        replyActions.appendChild(statusSelect);
        replyActions.appendChild(sendBtn);
        replyActions.appendChild(closeBtn);
        replyActions.appendChild(fb);
        replyBox.appendChild(replyTextarea);
        replyBox.appendChild(replyActions);
        row.appendChild(replyBox);
        return row;
      }

      function loadTickets() {
        ticketsEl.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        var params = [];
        if (tktStatusFilter) params.push("status=" + encodeURIComponent(tktStatusFilter));
        if (tktSearchInput && tktSearchInput.value.trim()) params.push("q=" + encodeURIComponent(tktSearchInput.value.trim()));
        var qs = params.length ? ("?" + params.join("&")) : "";
        apiFetch("/api/v1/admin/tickets" + qs, { method: "GET" }, 20000)
          .then(function (rows) {
            ticketsEl.innerHTML = "";
            if (!tktStatusFilter && !(tktSearchInput && tktSearchInput.value.trim())) {
              var openCount = 0;
              for (var k = 0; k < (rows ? rows.length : 0); k++) {
                if (rows[k].status === "open" || rows[k].status === "in_progress") openCount++;
              }
              kpiOpenTickets.textContent = formatPrice(openCount);
              setBadge(badgeTickets, openCount);
            }
            if (!rows || !rows.length) {
              ticketsEl.innerHTML = '<p class="muted">هنوز تیکتی مطابق فیلتر انتخاب‌شده ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) ticketsEl.appendChild(bindTicketRow(rows[i]));
          })
          .catch(function () {
            ticketsEl.innerHTML = '<p class="muted" style="color:#fca5a5">خطا در دریافت تیکت‌ها</p>';
          });
      }

      function bindCouponRow(c) {
        var row = document.createElement("div");
        row.className = "row";
        var top = document.createElement("div");
        top.className = "row-top";
        var info = document.createElement("div");
        var title = document.createElement("div");
        title.className = "row-title";
        title.textContent = c.code + " — " + (c.discount_type === "percent" ? (c.discount_value + "٪") : (formatPrice(c.discount_value) + " تومان"));
        var meta = document.createElement("div");
        meta.className = "muted";
        var parts = ["مصرف: " + c.used_count + (c.max_uses ? (" / " + c.max_uses) : "")];
        if (c.max_discount) parts.push("سقف: " + formatPrice(c.max_discount) + " تومان");
        meta.textContent = parts.join(" | ");
        info.appendChild(title);
        info.appendChild(meta);

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-danger";
        delBtn.textContent = "حذف";
        delBtn.addEventListener("click", function () {
          delBtn.disabled = true;
          apiFetch("/api/v1/admin/coupons/" + encodeURIComponent(c.code), { method: "DELETE" }, 15000)
            .then(function () { if (row.parentNode) row.parentNode.removeChild(row); })
            .catch(function () { delBtn.disabled = false; });
        });
        top.appendChild(info);
        top.appendChild(delBtn);
        row.appendChild(top);
        return row;
      }

      function loadCoupons() {
        couponsEl.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/coupons", { method: "GET" }, 15000)
          .then(function (rows) {
            couponsEl.innerHTML = "";
            if (!rows || !rows.length) {
              couponsEl.innerHTML = '<p class="muted">هنوز کد تخفیفی ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) couponsEl.appendChild(bindCouponRow(rows[i]));
          })
          .catch(function () {
            couponsEl.innerHTML = '<p class="muted" style="color:#fca5a5">خطا در دریافت کدهای تخفیف</p>';
          });
      }

      function loadRenewals() {
        renewalsEl.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/renewals", { method: "GET" }, 15000)
          .then(function (rows) {
            renewalsEl.innerHTML = "";
            if (!rows || !rows.length) {
              renewalsEl.innerHTML = '<p class="muted">هنوز اشتراک تکمیل‌شده‌ای برای یادآوری ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              var row = document.createElement("div");
              row.className = "row";
              var title = document.createElement("div");
              title.className = "row-title";
              title.textContent = r.tracking_code + " — " + r.product_name;
              var meta = document.createElement("div");
              meta.className = "muted";
              meta.textContent = "موبایل: " + r.customer_phone + " | انقضا: " + r.expires_at + (r.reminded_at ? " | یادآوری ارسال شده" : "");
              row.appendChild(title);
              row.appendChild(meta);
              renewalsEl.appendChild(row);
            }
          })
          .catch(function () {
            renewalsEl.innerHTML = '<p class="muted" style="color:#fca5a5">خطا در دریافت یادآوری‌ها</p>';
          });
      }

      function fmtMs(val) {
        if (val === null || val === undefined) return "-";
        return formatPrice(val) + " ms";
      }

      function renderTelemetrySummary(data) {
        lastTelData = data;
        if (!data) return;
        if (telSourceNote) {
          telSourceNote.textContent = data.source === "turso"
            ? "منبع داده: دیتابیس ابری Turso (پایدار در جابجایی سرور و مستقل از سرویس‌های خارجی)"
            : "منبع داده: حافظه موقت سرور (Memory Fallback — Turso موقتاً در دسترس نبود)";
        }
        var todayUnique = (data.today && data.today.unique_visitors) || 0;
        if (kpiTodayVisitors) kpiTodayVisitors.textContent = formatPrice(todayUnique);
        setBadge(badgeErrors, Number(data.total_error_groups || 0));

        // 0. Auto Bottleneck Diagnosis
        if (telDiagBox) {
          telDiagBox.innerHTML = "";
          var diags = data.diagnosis || [];
          if (diags.length) {
            telDiagBox.classList.remove("hidden");
            var dh = document.createElement("strong");
            dh.style.color = "#fcd34d";
            dh.textContent = "تشخیص خودکار گلوگاه سرعت:";
            telDiagBox.appendChild(dh);
            var dul = document.createElement("ul");
            for (var di = 0; di < diags.length; di++) {
              var dli = document.createElement("li");
              dli.textContent = diags[di];
              dul.appendChild(dli);
            }
            telDiagBox.appendChild(dul);
          } else {
            telDiagBox.classList.add("hidden");
          }
        }

        // 1. Daily visits table
        telVisitsBox.innerHTML = "";
        var visits = data.daily_visits || [];
        if (!visits.length) {
          var ev = document.createElement("p");
          ev.className = "muted";
          ev.textContent = "هنوز بازدیدی ثبت نشده است.";
          telVisitsBox.appendChild(ev);
        } else {
          var vWrap = document.createElement("div");
          vWrap.className = "tel-table-wrap";
          var vt = document.createElement("table");
          vt.className = "tel-table";
          var vHead = document.createElement("thead");
          var vhTr = document.createElement("tr");
          ["تاریخ (UTC)", "بازدیدکننده یکتا", "کل بازدید صفحات"].forEach(function (h) {
            var th = document.createElement("th");
            th.textContent = h;
            vhTr.appendChild(th);
          });
          vHead.appendChild(vhTr);
          vt.appendChild(vHead);
          var vBody = document.createElement("tbody");
          for (var vi = 0; vi < visits.length; vi++) {
            var vd = visits[vi];
            var vtr = document.createElement("tr");
            var tdDate = document.createElement("td"); tdDate.className = "num"; tdDate.textContent = vd.date;
            var tdUniq = document.createElement("td"); tdUniq.textContent = formatPrice(vd.unique_visitors);
            var tdPv = document.createElement("td"); tdPv.textContent = formatPrice(vd.pageviews);
            vtr.appendChild(tdDate); vtr.appendChild(tdUniq); vtr.appendChild(tdPv);
            vBody.appendChild(vtr);
          }
          vt.appendChild(vBody);
          vWrap.appendChild(vt);
          telVisitsBox.appendChild(vWrap);
        }

        // 2. Real-user phase-by-phase speed table
        telVitalsBox.innerHTML = "";
        var vData = data.vitals || {};
        var sRows = [
          { label: "همه کاربران", stats: vData.overall },
          { label: "موبایل", stats: vData.mobile },
          { label: "دسکتاپ", stats: vData.desktop }
        ];
        var routes = vData.by_route || [];
        for (var ri = 0; ri < routes.length; ri++) {
          sRows.push({ label: routes[ri].route, stats: routes[ri] });
        }
        if (!vData.overall || !vData.overall.samples) {
          var noV = document.createElement("p");
          noV.className = "muted";
          noV.textContent = "هنوز نمونه سرعت واقعی از کاربران ثبت نشده است.";
          telVitalsBox.appendChild(noV);
        } else {
          var sWrap = document.createElement("div");
          sWrap.className = "tel-table-wrap";
          var st = document.createElement("table");
          st.className = "tel-table";
          var sHead = document.createElement("thead");
          var shTr = document.createElement("tr");
          ["مسیر", "نمونه", "Redirect", "SW", "DNS", "TCP+TLS", "انتظار سرور", "دانلود", "TTFB (میانگین/P90)", "FCP", "LCP", "Load", "قیمت API"].forEach(function (h) {
            var th = document.createElement("th");
            th.textContent = h;
            shTr.appendChild(th);
          });
          sHead.appendChild(shTr);
          st.appendChild(sHead);
          var sBody = document.createElement("tbody");
          function pairTxt(obj) {
            if (!obj || (obj.avg === null && obj.p90 === null)) return "-";
            return fmtMs(obj.avg) + " / " + fmtMs(obj.p90);
          }
          function avgTxt(obj) {
            if (!obj || obj.avg === null || obj.avg === undefined) return "-";
            return fmtMs(obj.avg);
          }
          for (var si = 0; si < sRows.length; si++) {
            var sr = sRows[si];
            if (!sr.stats || !sr.stats.samples) continue;
            var str = document.createElement("tr");
            var cells = [
              { txt: sr.label, num: sr.label.charAt(0) === "/" },
              { txt: formatPrice(sr.stats.samples), num: false },
              { txt: avgTxt(sr.stats.redirect_ms), num: true },
              { txt: avgTxt(sr.stats.sw_ms), num: true },
              { txt: avgTxt(sr.stats.dns_ms), num: true },
              { txt: avgTxt(sr.stats.tcp_tls_ms), num: true },
              { txt: avgTxt(sr.stats.server_wait_ms), num: true },
              { txt: avgTxt(sr.stats.download_ms), num: true },
              { txt: pairTxt(sr.stats.ttfb_ms), num: true },
              { txt: avgTxt(sr.stats.fcp_ms), num: true },
              { txt: avgTxt(sr.stats.lcp_ms), num: true },
              { txt: avgTxt(sr.stats.load_total_ms), num: true },
              { txt: avgTxt(sr.stats.prices_api_ms), num: true }
            ];
            for (var ci = 0; ci < cells.length; ci++) {
              var td = document.createElement("td");
              if (cells[ci].num) td.className = "num";
              td.textContent = cells[ci].txt;
              str.appendChild(td);
            }
            sBody.appendChild(str);
          }
          st.appendChild(sBody);
          sWrap.appendChild(st);
          telVitalsBox.appendChild(sWrap);
        }

        // 3. Top Slowest Resources
        if (telResourcesBox) {
          telResourcesBox.innerHTML = "";
          var topRes = data.top_slow_resources || [];
          if (!topRes.length) {
            var noR = document.createElement("p");
            noR.className = "muted";
            noR.textContent = "هنوز آمار فایل‌های کند ثبت نشده است (پس از بازدید جدید ثبت می‌شود).";
            telResourcesBox.appendChild(noR);
          } else {
            var rWrap = document.createElement("div");
            rWrap.className = "tel-table-wrap";
            var rt = document.createElement("table");
            rt.className = "tel-table";
            var rHead = document.createElement("thead");
            var rhTr = document.createElement("tr");
            ["فایل / منبع", "نوع", "تعداد", "میانگین", "P90", "حداکثر", "انتظار سرور", "حجم"].forEach(function (h) {
              var th = document.createElement("th");
              th.textContent = h;
              rhTr.appendChild(th);
            });
            rHead.appendChild(rhTr);
            rt.appendChild(rHead);
            var rBody = document.createElement("tbody");
            for (var rri = 0; rri < topRes.length; rri++) {
              var itemR = topRes[rri];
              var rtr = document.createElement("tr");
              var rCells = [
                { txt: itemR.name, num: true },
                { txt: itemR.initiator || "-", num: true },
                { txt: formatPrice(itemR.count), num: false },
                { txt: fmtMs(itemR.avg_ms), num: true },
                { txt: fmtMs(itemR.p90_ms), num: true },
                { txt: fmtMs(itemR.max_ms), num: true },
                { txt: fmtMs(itemR.avg_wait_ms), num: true },
                { txt: itemR.avg_kb ? (formatPrice(itemR.avg_kb) + " KB") : "-", num: true }
              ];
              for (var rci = 0; rci < rCells.length; rci++) {
                var rtd = document.createElement("td");
                if (rCells[rci].num) rtd.className = "num";
                rtd.textContent = rCells[rci].txt;
                rtr.appendChild(rtd);
              }
              rBody.appendChild(rtr);
            }
            rt.appendChild(rBody);
            rWrap.appendChild(rt);
            telResourcesBox.appendChild(rWrap);
          }
        }

        // 4. Recent 20 Individual Visit Waterfalls
        if (telTracesBox) {
          telTracesBox.innerHTML = "";
          var traces = data.recent_traces || [];
          if (!traces.length) {
            var noT = document.createElement("p");
            noT.className = "muted";
            noT.textContent = "هنوز ریزبازدیدی ثبت نشده است.";
            telTracesBox.appendChild(noT);
          } else {
            for (var ti = 0; ti < traces.length; ti++) {
              var tr = traces[ti];
              var tCard = document.createElement("div");
              tCard.className = "row";
              var tTop = document.createElement("div");
              tTop.className = "row-top";
              var tLeft = document.createElement("div");
              tLeft.className = "row-title";
              var tRoute = document.createElement("span");
              tRoute.dir = "ltr";
              tRoute.textContent = tr.route || "/";
              tLeft.appendChild(tRoute);
              tLeft.appendChild(makePill(tr.is_mobile ? "موبایل" : "دسکتاپ", tr.is_mobile ? "info" : "muted"));
              if (tr.connection_type) tLeft.appendChild(makePill(tr.connection_type, "muted"));
              if (tr.protocol) tLeft.appendChild(makePill(tr.protocol, "muted"));
              tTop.appendChild(tLeft);

              var totalTone = (tr.lcp_ms || tr.ttfb_ms || 0) > 4000 ? "bad" : ((tr.lcp_ms || tr.ttfb_ms || 0) > 2500 ? "warn" : "ok");
              tTop.appendChild(makePill("TTFB " + fmtMs(tr.ttfb_ms) + " · LCP " + fmtMs(tr.lcp_ms) + " · Load " + fmtMs(tr.load_total_ms), totalTone));
              tCard.appendChild(tTop);

              // Visual proportional waterfall bar
              var segs = [
                { cls: "wf-redir", val: tr.redirect_ms || 0, lbl: "Redirect" },
                { cls: "wf-dns", val: tr.dns_ms || 0, lbl: "DNS" },
                { cls: "wf-net", val: (tr.tcp_ms || 0) + (tr.tls_ms || 0), lbl: "TCP+TLS" },
                { cls: "wf-srv", val: tr.server_wait_ms || 0, lbl: "ServerWait" },
                { cls: "wf-dl", val: tr.download_ms || 0, lbl: "Download" },
                { cls: "wf-render", val: Math.max(0, (tr.lcp_ms || tr.fcp_ms || 0) - (tr.ttfb_ms || 0)), lbl: "Render" }
              ];
              var segSum = 0;
              for (var sgi = 0; sgi < segs.length; sgi++) segSum += segs[sgi].val;
              if (segSum > 0) {
                var wf = document.createElement("div");
                wf.className = "wf-bar";
                for (var sgj = 0; sgj < segs.length; sgj++) {
                  if (segs[sgj].val <= 0) continue;
                  var segEl = document.createElement("div");
                  segEl.className = "wf-seg " + segs[sgj].cls;
                  segEl.style.width = ((segs[sgj].val / segSum) * 100).toFixed(1) + "%";
                  segEl.title = segs[sgj].lbl + ": " + segs[sgj].val + " ms";
                  wf.appendChild(segEl);
                }
                tCard.appendChild(wf);
              }

              var tMeta = document.createElement("div");
              tMeta.className = "meta-line";
              var mParts = [];
              if (tr.device) mParts.push("دستگاه: " + tr.device);
              if (tr.nav_type) mParts.push("نوع: " + tr.nav_type);
              if (tr.rtt_ms !== null && tr.rtt_ms !== undefined) mParts.push("RTT: " + tr.rtt_ms + "ms");
              if (tr.downlink_mbps) mParts.push("سرعت لینک: " + tr.downlink_mbps + "Mbps");
              if (tr.transfer_kb) mParts.push("حجم کل: " + formatPrice(tr.transfer_kb) + " KB");
              mParts.push("Redirect=" + fmtMs(tr.redirect_ms) + " | SW=" + fmtMs(tr.sw_ms) + " | DNS=" + fmtMs(tr.dns_ms) + " | TCP=" + fmtMs(tr.tcp_ms) + " | TLS=" + fmtMs(tr.tls_ms) + " | ServerWait=" + fmtMs(tr.server_wait_ms) + " | DL=" + fmtMs(tr.download_ms) + " | PricesAPI=" + fmtMs(tr.prices_api_ms));
              if (tr.created_at) mParts.push(tr.created_at);
              tMeta.textContent = mParts.join(" · ");
              tCard.appendChild(tMeta);

              if (tr.slow_resources && tr.slow_resources.length) {
                var tDet = document.createElement("details");
                tDet.className = "err-stack";
                var tSum = document.createElement("summary");
                tSum.textContent = "مشاهده " + formatPrice(tr.slow_resources.length) + " فایل کند این بازدید";
                var tPre = document.createElement("pre");
                var lines = [];
                for (var sri = 0; sri < tr.slow_resources.length; sri++) {
                  var srItem = tr.slow_resources[sri];
                  lines.push(
                    srItem.duration_ms + "ms" +
                    (srItem.wait_ms !== null && srItem.wait_ms !== undefined ? (" (wait " + srItem.wait_ms + "ms)") : "") +
                    (srItem.size_kb ? (" [" + srItem.size_kb + " KB]") : "") +
                    "  [" + (srItem.initiator || "res") + "]  " + srItem.name
                  );
                }
                tPre.textContent = lines.join("\\n");
                tDet.appendChild(tSum);
                tDet.appendChild(tPre);
                tCard.appendChild(tDet);
              }
              telTracesBox.appendChild(tCard);
            }
          }
        }

        // 5. Crash & Slow API Reporter list
        telErrorsBox.innerHTML = "";
        var errs = data.errors || [];
        if (!errs.length) {
          var okP = document.createElement("p");
          okP.className = "muted";
          okP.style.color = "#6ee7b7";
          okP.textContent = "هیچ کرش یا خطای ثبت‌شده‌ای وجود ندارد ✓";
          telErrorsBox.appendChild(okP);
          return;
        }
        var SRC_LABELS = {
          frontend_js: "JS فرانت‌اند",
          frontend_promise: "Promise فرانت‌اند",
          frontend_api: "خطای API / تایم‌اوت",
          frontend_slow_api: "API کند (>1.5s)",
          backend_500: "کرش سرور (500)"
        };
        for (var ei = 0; ei < errs.length; ei++) {
          var er = errs[ei];
          var card = document.createElement("div");
          card.className = "row";
          var top = document.createElement("div");
          top.className = "row-top";
          var left = document.createElement("div");
          left.className = "row-title";
          left.appendChild(makePill(SRC_LABELS[er.source] || er.source, er.source === "backend_500" || er.source === "frontend_api" ? "bad" : "warn"));
          var rtSpan = document.createElement("span");
          rtSpan.dir = "ltr";
          rtSpan.textContent = er.route;
          left.appendChild(rtSpan);
          top.appendChild(left);
          top.appendChild(makePill("تکرار: " + formatPrice(er.count), er.source === "frontend_slow_api" ? "warn" : "bad"));
          card.appendChild(top);

          var msgDiv = document.createElement("div");
          msgDiv.className = "meta-note";
          msgDiv.dir = "ltr";
          msgDiv.textContent = er.message;
          card.appendChild(msgDiv);

          var meta = document.createElement("div");
          meta.className = "meta-line";
          if (er.device) { var d1 = document.createElement("span"); d1.textContent = "دستگاه: " + er.device; meta.appendChild(d1); }
          if (er.connection_type) { var d2 = document.createElement("span"); d2.textContent = "شبکه: " + er.connection_type; meta.appendChild(d2); }
          if (er.last_seen_at) { var d3 = document.createElement("span"); d3.dir = "ltr"; d3.textContent = "آخرین بار: " + er.last_seen_at; meta.appendChild(d3); }
          card.appendChild(meta);

          if (er.stack) {
            var det = document.createElement("details");
            det.className = "err-stack";
            var sum = document.createElement("summary");
            sum.textContent = "نمایش Stack Trace";
            var pre = document.createElement("pre");
            pre.textContent = er.stack;
            det.appendChild(sum);
            det.appendChild(pre);
            card.appendChild(det);
          }
          telErrorsBox.appendChild(card);
        }
      }

      function loadTelemetry() {
        hide(telMsg);
        if (telDiagBox) telDiagBox.classList.add("hidden");
        telVisitsBox.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        telVitalsBox.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        if (telResourcesBox) telResourcesBox.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        if (telTracesBox) telTracesBox.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        telErrorsBox.innerHTML = '<p class="muted">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/telemetry/summary?days=14", { method: "GET" }, 20000)
          .then(renderTelemetrySummary)
          .catch(function () {
            telErrorsBox.innerHTML = '<p class="muted" style="color:#fca5a5">خطا در دریافت گزارش‌های داخلی</p>';
          });
      }

      function loadAll() {
        loadInquiries();
        loadTickets();
        loadTelemetry();
        loadCoupons();
        loadRenewals();
      }

      function openPanel(statusInfo) {
        loginView.className = "login-wrap card hidden";
        panelView.className = "wrap";
        renderFxStatus(statusInfo);
        loadAll();
      }

      function closePanel() {
        adminKey = "";
        writeSaved("");
        keyInput.value = "";
        inquiriesEl.innerHTML = "";
        ticketsEl.innerHTML = "";
        couponsEl.innerHTML = "";
        renewalsEl.innerHTML = "";
        hide(couponMsg);
        hide(renewalsMsg);
        hide(loginErr);
        panelView.className = "wrap hidden";
        loginView.className = "login-wrap card";
      }

      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        hide(loginErr);
        var val = (keyInput.value || "").replace(/^\\s+|\\s+$/g, "");
        if (!val) {
          showErr(loginErr, "کلید ادمین را وارد کنید");
          return;
        }
        adminKey = val;
        loginBtn.disabled = true;
        loginBtn.textContent = "در حال بررسی...";
        apiFetch("/api/v1/admin/pricing-status", { method: "GET" }, 20000)
          .then(function (statusInfo) {
            writeSaved(val);
            openPanel(statusInfo);
          })
          .catch(function (err) {
            adminKey = "";
            writeSaved("");
            if (err && err.status === 401) showErr(loginErr, "کلید ادمین نامعتبر است");
            else if (err && err.status === 503) showErr(loginErr, "پنل ادمین روی سرور غیرفعال است");
            else showErr(loginErr, (err && err.message) || "خطا در ارتباط با سرور");
          })
          .finally(function () {
            loginBtn.disabled = false;
            loginBtn.textContent = "ورود به پنل ادمین";
          });
      });

      logoutBtn.addEventListener("click", closePanel);
      if (refreshAllBtn) refreshAllBtn.addEventListener("click", loadAll);
      if (refreshInquiriesBtn) refreshInquiriesBtn.addEventListener("click", loadInquiries);
      if (refreshTicketsBtn) refreshTicketsBtn.addEventListener("click", loadTickets);
      if (refreshTelBtn) refreshTelBtn.addEventListener("click", loadTelemetry);
      if (exportTelBtn) {
        exportTelBtn.addEventListener("click", function () {
          if (!lastTelData) return;
          var blob = new Blob([JSON.stringify(lastTelData, null, 2)], { type: "application/json" });
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url;
          a.download = "fluxo-telemetry-report.json";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        });
      }
      if (clearErrBtn) {
        clearErrBtn.addEventListener("click", function () {
          hide(telMsg);
          clearErrBtn.disabled = true;
          apiFetch("/api/v1/admin/telemetry/errors", { method: "DELETE" }, 15000)
            .then(function () {
              showOk(telMsg, "لیست خطاها پاک شد.");
              loadTelemetry();
            })
            .catch(function (err) {
              showErr(telMsg, (err && err.message) || "خطا در پاک کردن لیست خطاها");
            })
            .finally(function () { clearErrBtn.disabled = false; });
        });
      }
      if (inqSearchBtn) inqSearchBtn.addEventListener("click", loadInquiries);
      if (inqKindFilter) inqKindFilter.addEventListener("change", loadInquiries);
      if (inqSearchInput) inqSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") loadInquiries(); });
      if (tktSearchBtn) tktSearchBtn.addEventListener("click", loadTickets);
      if (tktSearchInput) tktSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") loadTickets(); });

      if (inqStatusChips) {
        inqStatusChips.addEventListener("click", function (e) {
          var btn = e.target;
          if (!btn || !btn.classList.contains("chip")) return;
          var chips = inqStatusChips.querySelectorAll(".chip");
          for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-active");
          btn.classList.add("is-active");
          inqStatusFilter = btn.getAttribute("data-status") || "";
          loadInquiries();
        });
      }
      if (tktStatusChips) {
        tktStatusChips.addEventListener("click", function (e) {
          var btn = e.target;
          if (!btn || !btn.classList.contains("chip")) return;
          var chips = tktStatusChips.querySelectorAll(".chip");
          for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-active");
          btn.classList.add("is-active");
          tktStatusFilter = btn.getAttribute("data-status") || "";
          loadTickets();
        });
      }

      if (createCouponBtn) {
        createCouponBtn.addEventListener("click", function () {
          hide(couponMsg);
          var code = (couponCodeInput.value || "").replace(/\\s+/g, "").toUpperCase();
          var pct = Number((couponPercentInput.value || "").replace(/[^\\d.]/g, ""));
          var maxDisc = Number((couponMaxDiscInput.value || "").replace(/[^\\d]/g, ""));
          var maxUses = Number((couponMaxUsesInput.value || "").replace(/[^\\d]/g, ""));
          if (!code || !pct) {
            showErr(couponMsg, "کد تخفیف و درصد تخفیف الزامی است.");
            return;
          }
          var body = { code: code, discount_type: "percent", discount_value: pct, is_active: true };
          if (maxDisc > 0) body.max_discount = maxDisc;
          if (maxUses > 0) body.max_uses = maxUses;
          createCouponBtn.disabled = true;
          apiFetch("/api/v1/admin/coupons", { method: "POST", body: JSON.stringify(body) }, 15000)
            .then(function () {
              couponCodeInput.value = "";
              couponPercentInput.value = "";
              couponMaxDiscInput.value = "";
              couponMaxUsesInput.value = "";
              showOk(couponMsg, "کد تخفیف " + code + " ذخیره شد.");
              loadCoupons();
            })
            .catch(function (err) {
              showErr(couponMsg, (err && err.message) || "خطا در ذخیره کد تخفیف");
            })
            .finally(function () { createCouponBtn.disabled = false; });
        });
      }

      function runRenewalsDispatch(isDry) {
        hide(renewalsMsg);
        apiFetch("/api/v1/admin/renewals/dispatch?dry_run=" + (isDry ? "true" : "false"), { method: "POST" }, 60000)
          .then(function (res) {
            var extra = res.skipped_reason ? (" (" + res.skipped_reason + ")") : "";
            showOk(renewalsMsg, "سررسید ۳ روز آینده: " + res.due_count + " مورد | ارسال شده: " + res.sent_count + extra);
            if (!isDry) loadRenewals();
          })
          .catch(function (err) {
            showErr(renewalsMsg, (err && err.message) || "خطا در بررسی یادآوری‌ها");
          });
      }
      if (dryRenewalsBtn) dryRenewalsBtn.addEventListener("click", function () { runRenewalsDispatch(true); });
      if (sendRenewalsBtn) sendRenewalsBtn.addEventListener("click", function () { runRenewalsDispatch(false); });

      var saved = readSaved();
      if (saved) {
        adminKey = saved;
        apiFetch("/api/v1/admin/pricing-status", { method: "GET" }, 20000)
          .then(openPanel)
          .catch(closePanel);
      }
    })();
  </script>
</body>
</html>
"""


@router.get("/panel", response_class=HTMLResponse, include_in_schema=False)
def admin_panel_page():
    """Serve a single-request, zero-chunk admin UI for reliable mobile access."""
    return HTMLResponse(
        content=_ADMIN_PANEL_HTML,
        headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
    )


@router.get("/pricing-status", dependencies=[Depends(verify_admin_key)])
def get_admin_pricing_status():
    return {
        **get_usd_refresh_status(),
        "tiered_strategy": settings.price_use_tiered_strategy,
        "tiers": {"anchor": 9.5, "mid": 11.5, "small": 14.0},
        "markup_percent": settings.price_markup_percent,
        "zarinpal_fee_percent": settings.zarinpal_fee_percent,
        "zarinpal_fee_fixed_toman": settings.zarinpal_fee_fixed_toman,
        "zarinpal_fee_cap_toman": settings.zarinpal_fee_cap_toman,
    }


@router.get("/products", response_model=list[ProductOut], dependencies=[Depends(verify_admin_key)])
def list_all_products():
    return ProductService().list_all()


@router.get("/inquiries", response_model=list[AdminInquiryOut], dependencies=[Depends(verify_admin_key)])
def list_recent_inquiries(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    kind_filter: Optional[str] = Query(default=None, alias="kind"),
    q: Optional[str] = Query(default=None, max_length=100),
):
    return InquiryService().list_recent(
        limit=100,
        status_filter=status_filter,
        kind_filter=kind_filter,
        search=q,
    )


@router.patch("/inquiries/{tracking_code}", response_model=AdminInquiryOut, dependencies=[Depends(verify_admin_key)])
def update_inquiry_status(tracking_code: str, body: InquiryStatusUpdate):
    update_note = "admin_note" in body.model_fields_set
    updated = InquiryService().update_status(
        tracking_code,
        body.status,
        admin_note=body.admin_note,
        update_note=update_note,
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inquiry not found")
    if body.status == "completed":
        try:
            RenewalService().schedule_from_inquiry(updated)
        except Exception:
            logger.exception("Failed to schedule renewal reminder for %s", tracking_code)
    return updated


@router.get("/tickets", response_model=list[TicketOut], dependencies=[Depends(verify_admin_key)])
def list_admin_tickets(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    q: Optional[str] = Query(default=None, max_length=100),
):
    return TicketService().list_admin(status_filter=status_filter, search=q, limit=100)


@router.post("/tickets/{ticket_code}/reply", response_model=TicketOut, dependencies=[Depends(verify_admin_key)])
def reply_admin_ticket(ticket_code: str, body: AdminTicketReplyIn):
    updated = TicketService().reply_as_admin(
        ticket_code,
        body.message,
        next_status=body.status or "answered",
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return updated


@router.patch("/tickets/{ticket_code}", response_model=TicketOut, dependencies=[Depends(verify_admin_key)])
def update_admin_ticket_status(ticket_code: str, body: AdminTicketStatusUpdate):
    updated = TicketService().update_status_admin(ticket_code, body.status)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return updated


@router.get("/telemetry/summary", dependencies=[Depends(verify_admin_key)])
def get_admin_telemetry_summary(days: int = Query(default=14, ge=1, le=30)):
    return TelemetryService().get_admin_summary(days=days)


@router.delete("/telemetry/errors", dependencies=[Depends(verify_admin_key)])
def clear_admin_telemetry_errors():
    cleared = TelemetryService().clear_errors()
    return {"cleared": True, "memory_cleared": cleared}


@router.get("/coupons", response_model=list[CouponOut], dependencies=[Depends(verify_admin_key)])
def list_coupons():
    return CouponService().list_all()


@router.post("/coupons", response_model=CouponOut, dependencies=[Depends(verify_admin_key)])
def create_coupon(body: CouponCreate):
    return CouponService().create_or_update(body)


@router.delete("/coupons/{code}", dependencies=[Depends(verify_admin_key)])
def delete_coupon(code: str):
    if not CouponService().delete(code):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Coupon not found")
    return {"deleted": True}


@router.get("/renewals", response_model=list[RenewalOut], dependencies=[Depends(verify_admin_key)])
def list_renewals():
    return RenewalService().list_upcoming(limit=100)


@router.post("/renewals/dispatch", response_model=RenewalDispatchOut, dependencies=[Depends(verify_admin_key)])
def dispatch_renewals(dry_run: bool = Query(default=False)):
    return RenewalService().dispatch_due(dry_run=dry_run)


@router.get("/reviews", response_model=list[AdminReviewOut], dependencies=[Depends(verify_admin_key)])
def list_admin_reviews():
    return ReviewService().list_all_admin(limit=100)


@router.patch("/reviews/{review_id}", response_model=AdminReviewOut, dependencies=[Depends(verify_admin_key)])
def moderate_review(review_id: int, body: ReviewModerationUpdate):
    updated = ReviewService().moderate(review_id, body.status, body.admin_reply)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    return updated


@router.delete("/reviews/{review_id}", dependencies=[Depends(verify_admin_key)])
def delete_review(review_id: int):
    if not ReviewService().delete(review_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    return {"deleted": True}


@router.patch("/products/{product_id}", response_model=ProductOut, dependencies=[Depends(verify_admin_key)])
def update_product_price(product_id: int, body: ProductPriceUpdate):
    product = ProductService().update_price(product_id, body.price)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product

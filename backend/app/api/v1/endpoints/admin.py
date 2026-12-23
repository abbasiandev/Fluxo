import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse

from app.core.deps import verify_admin_key
from app.schemas.schemas import (
    AdminInquiryOut,
    AdminReviewOut,
    CouponCreate,
    CouponOut,
    InquiryStatusUpdate,
    ProductOut,
    ProductPriceUpdate,
    RenewalDispatchOut,
    RenewalOut,
    ReviewModerationUpdate,
)
from app.services.coupon import CouponService
from app.services.inquiry import InquiryService
from app.services.product import ProductService
from app.services.renewal import RenewalService
from app.services.review import ReviewService
from app.core.config import settings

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
  <title>مدیریت قیمت‌ها | فلوکسو</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif;
      background: #070a12;
      color: #f8fafc;
      min-height: 100vh;
      padding: 16px;
    }
    .wrap { max-width: 860px; margin: 0 auto; }
    .card {
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 16px;
      padding: 20px;
      margin-bottom: 16px;
    }
    .login-wrap { max-width: 420px; margin: 48px auto; }
    h1 { margin: 0 0 8px; font-size: 22px; }
    .muted { color: #94a3b8; font-size: 13px; margin: 0 0 16px; }
    label { display: block; font-size: 14px; font-weight: 700; margin-bottom: 8px; }
    input[type="password"], input[type="text"] {
      width: 100%;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid #334155;
      background: #0b1220;
      color: #fff;
      font-size: 15px;
      outline: none;
    }
    input:focus { border-color: #2dd4bf; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: 0;
      border-radius: 12px;
      padding: 12px 18px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { width: 100%; background: #2dd4bf; color: #042f2e; margin-top: 14px; }
    .btn-sync { background: #2dd4bf; color: #042f2e; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; }
    .btn-save { background: #f8fafc; color: #0f172a; padding: 10px 14px; font-size: 14px; }
    .header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .msg { padding: 12px 14px; border-radius: 12px; margin-top: 12px; font-size: 14px; }
    .msg-err { background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(239, 68, 68, 0.4); color: #fecaca; }
    .msg-ok { background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.4); color: #a7f3d0; }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 10px;
    }
    .row-info { flex: 1 1 260px; min-width: 0; }
    .row-title { font-weight: 700; font-size: 15px; margin: 0 0 6px; }
    .row-meta { font-size: 13px; color: #94a3b8; }
    .row-edit { display: flex; align-items: center; gap: 8px; }
    .row-edit input { width: 130px; direction: ltr; text-align: left; padding: 9px 10px; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div id="login-view" class="login-wrap card">
    <h1>مدیریت قیمت‌ها</h1>
    <p class="muted">کلید ادمین (<code>ADMIN_SECRET</code>) را وارد کنید</p>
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
          <h1>مدیریت قیمت‌ها</h1>
          <p class="muted" style="margin:0">به‌روزرسانی خودکار یا دستی بلافاصله روی سایت اعمال می‌شود</p>
        </div>
        <div class="actions">
          <button id="sync-btn" type="button" class="btn btn-sync">به‌روزرسانی قیمت‌ها</button>
          <button id="logout-btn" type="button" class="btn btn-ghost">خروج</button>
        </div>
      </div>
      <div id="sync-msg" class="msg hidden"></div>
    </div>
    <div id="products-list"></div>
    <div class="card" style="margin-top:20px">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2 style="margin:0;font-size:18px">پیش‌سفارش‌ها و درخواست‌های ابزار</h2>
          <p class="muted" style="margin:4px 0 0">پیگیری سفارش‌های ثبت‌شده، مشاوره‌ها و درخواست ابزارهای ناموجود</p>
        </div>
        <button id="refresh-inquiries-btn" type="button" class="btn btn-ghost">بارگذاری مجدد</button>
      </div>
      <div id="inquiries-list"><p class="muted" style="margin:0">در حال بارگذاری...</p></div>
    </div>
    <div class="card" style="margin-top:20px">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2 style="margin:0;font-size:18px">مدیریت نظرات خریداران</h2>
          <p class="muted" style="margin:4px 0 0">فقط نظرات تاییدشده روی صفحه محصول نمایش داده می‌شوند</p>
        </div>
        <button id="refresh-reviews-btn" type="button" class="btn btn-ghost">بارگذاری مجدد</button>
      </div>
      <div id="reviews-list"><p class="muted" style="margin:0">در حال بارگذاری...</p></div>
    </div>
    <div class="card" style="margin-top:20px">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2 style="margin:0;font-size:18px">مدیریت کدهای تخفیف</h2>
          <p class="muted" style="margin:4px 0 0">ساخت کد تخفیف درصدی یا ثابت برای کمپین‌ها و خرید اول</p>
        </div>
      </div>
      <div class="row-edit" style="flex-wrap:wrap;margin-bottom:12px">
        <input id="coupon-code" type="text" placeholder="کد (مثلاً WELCOME5)" style="width:160px;direction:ltr;text-align:left" />
        <input id="coupon-percent" type="text" inputmode="numeric" placeholder="درصد (مثلاً 5)" style="width:120px;direction:ltr;text-align:left" />
        <input id="coupon-max-disc" type="text" inputmode="numeric" placeholder="سقف تومان (اختیاری)" style="width:150px;direction:ltr;text-align:left" />
        <input id="coupon-max-uses" type="text" inputmode="numeric" placeholder="حداکثر استفاده" style="width:130px;direction:ltr;text-align:left" />
        <button id="create-coupon-btn" type="button" class="btn btn-save">ذخیره کد</button>
      </div>
      <div id="coupon-msg" class="msg hidden"></div>
      <div id="coupons-list"><p class="muted" style="margin:0">در حال بارگذاری...</p></div>
    </div>
    <div class="card" style="margin-top:20px">
      <div class="header" style="margin-bottom:12px">
        <div>
          <h2 style="margin:0;font-size:18px">یادآوری تمدید اشتراک‌ها</h2>
          <p class="muted" style="margin:4px 0 0">ارسال خودکار پیامک یادآوری ۳ روز قبل از پایان دوره (همه‌روزه ساعت ۱۰ صبح)</p>
        </div>
        <div class="actions">
          <button id="dry-renewals-btn" type="button" class="btn btn-ghost">بررسی سررسیدها (تست)</button>
          <button id="send-renewals-btn" type="button" class="btn btn-sync" style="font-size:13px;padding:10px 14px">ارسال پیامک یادآوری</button>
        </div>
      </div>
      <div id="renewals-msg" class="msg hidden"></div>
      <div id="renewals-list"><p class="muted" style="margin:0">در حال بارگذاری...</p></div>
    </div>
  </div>

  <script>
    (function () {
      var STORAGE_KEY = "fluxo_admin_key";
      var adminKey = "";
      var loginView = document.getElementById("login-view");
      var panelView = document.getElementById("panel-view");
      var loginForm = document.getElementById("login-form");
      var keyInput = document.getElementById("admin-key");
      var loginBtn = document.getElementById("login-btn");
      var loginErr = document.getElementById("login-error");
      var syncBtn = document.getElementById("sync-btn");
      var logoutBtn = document.getElementById("logout-btn");
      var syncMsg = document.getElementById("sync-msg");
      var listEl = document.getElementById("products-list");
      var inquiriesEl = document.getElementById("inquiries-list");
      var refreshInquiriesBtn = document.getElementById("refresh-inquiries-btn");
      var reviewsEl = document.getElementById("reviews-list");
      var refreshReviewsBtn = document.getElementById("refresh-reviews-btn");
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
      var REVIEW_STATUS_LABELS = {
        pending: "در انتظار تایید",
        approved: "تایید شده",
        rejected: "رد شده"
      };
      var STATUS_LABELS = {
        pending: "در انتظار",
        contacted: "تماس گرفته شده",
        processing: "در حال فعال‌سازی",
        completed: "تکمیل شده",
        cancelled: "لغو شده"
      };
      var KIND_LABELS = {
        order: "سفارش",
        consult: "مشاوره",
        request_tool: "درخواست ابزار"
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
      function showErr(el, text) {
        el.textContent = text;
        el.className = "msg msg-err";
      }
      function showOk(el, text) {
        el.textContent = text;
        el.className = "msg msg-ok";
      }
      function hide(el) { el.className = "msg hidden"; el.textContent = ""; }
      function formatPrice(value) {
        try { return Number(value).toLocaleString("fa-IR"); } catch (e) { return String(value); }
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
        var fetchOpts = {
          method: opts.method || "GET",
          headers: headers
        };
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

      function bindSaveRow(p) {
        var row = document.createElement("div");
        row.className = "row";

        var info = document.createElement("div");
        info.className = "row-info";
        var title = document.createElement("div");
        title.className = "row-title";
        title.textContent = p.name;
        var meta = document.createElement("div");
        meta.className = "row-meta";
        meta.textContent = p.category + " — قیمت فعلی: " + formatPrice(p.price) + " تومان";
        info.appendChild(title);
        info.appendChild(meta);

        var edit = document.createElement("div");
        edit.className = "row-edit";
        var input = document.createElement("input");
        input.type = "text";
        input.inputMode = "numeric";
        input.value = String(p.price);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-save";
        btn.textContent = "ذخیره";
        var statusSpan = document.createElement("span");
        statusSpan.style.fontSize = "12px";

        btn.addEventListener("click", function () {
          var num = Number(input.value.replace(/[^\\d]/g, ""));
          if (!num || num <= 0) {
            statusSpan.style.color = "#fca5a5";
            statusSpan.textContent = "عدد نامعتبر";
            return;
          }
          btn.disabled = true;
          btn.textContent = "...";
          statusSpan.textContent = "";
          apiFetch("/api/v1/admin/products/" + p.id, { method: "PATCH", body: JSON.stringify({ price: num }) }, 20000)
            .then(function (updated) {
              meta.textContent = updated.category + " — قیمت فعلی: " + formatPrice(updated.price) + " تومان";
              input.value = String(updated.price);
              statusSpan.style.color = "#6ee7b7";
              statusSpan.textContent = "ذخیره شد";
            })
            .catch(function (err) {
              statusSpan.style.color = "#fca5a5";
              statusSpan.textContent = (err && err.message) || "خطا";
            })
            .finally(function () {
              btn.disabled = false;
              btn.textContent = "ذخیره";
            });
        });

        edit.appendChild(input);
        edit.appendChild(btn);
        edit.appendChild(statusSpan);
        row.appendChild(info);
        row.appendChild(edit);
        return row;
      }

      function renderProducts(items) {
        listEl.innerHTML = "";
        if (!items || !items.length) {
          listEl.innerHTML = '<div class="card"><p class="muted" style="margin:0;text-align:center">محصولی یافت نشد</p></div>';
          return;
        }
        for (var i = 0; i < items.length; i++) {
          listEl.appendChild(bindSaveRow(items[i]));
        }
      }

      function bindInquiryRow(item) {
        var row = document.createElement("div");
        row.className = "row";

        var info = document.createElement("div");
        info.className = "row-info";
        var title = document.createElement("div");
        title.className = "row-title";
        title.textContent = (KIND_LABELS[item.kind] || item.kind) + " · " + item.tracking_code + (item.product_name ? " — " + item.product_name : "");
        var metaParts = [];
        if (item.quoted_price) metaParts.push(formatPrice(item.quoted_price) + " تومان");
        if (item.customer_phone) metaParts.push("موبایل: " + item.customer_phone);
        if (item.activation_email) metaParts.push("ایمیل: " + item.activation_email);
        if (item.note) metaParts.push("یادداشت: " + item.note);
        if (item.created_at) metaParts.push(item.created_at);
        var meta = document.createElement("div");
        meta.className = "row-meta";
        meta.textContent = metaParts.join(" | ");
        info.appendChild(title);
        info.appendChild(meta);

        var edit = document.createElement("div");
        edit.className = "row-edit";
        var select = document.createElement("select");
        select.style.cssText = "padding:9px 10px;border-radius:10px;border:1px solid #334155;background:#0b1220;color:#fff;font-size:13px;";
        var statusKeys = ["pending", "contacted", "processing", "completed", "cancelled"];
        for (var j = 0; j < statusKeys.length; j++) {
          var opt = document.createElement("option");
          opt.value = statusKeys[j];
          opt.textContent = STATUS_LABELS[statusKeys[j]];
          if (item.status === statusKeys[j]) opt.selected = true;
          select.appendChild(opt);
        }
        var statusSpan = document.createElement("span");
        statusSpan.style.fontSize = "12px";

        select.addEventListener("change", function () {
          var nextStatus = select.value;
          select.disabled = true;
          statusSpan.textContent = "...";
          apiFetch("/api/v1/admin/inquiries/" + encodeURIComponent(item.tracking_code), {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus })
          }, 20000)
            .then(function () {
              statusSpan.style.color = "#6ee7b7";
              statusSpan.textContent = "ذخیره شد";
            })
            .catch(function (err) {
              statusSpan.style.color = "#fca5a5";
              statusSpan.textContent = (err && err.message) || "خطا";
            })
            .finally(function () {
              select.disabled = false;
            });
        });

        edit.appendChild(select);
        edit.appendChild(statusSpan);
        row.appendChild(info);
        row.appendChild(edit);
        return row;
      }

      function loadInquiries() {
        inquiriesEl.innerHTML = '<p class="muted" style="margin:0">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/inquiries", { method: "GET" }, 20000)
          .then(function (rows) {
            inquiriesEl.innerHTML = "";
            if (!rows || !rows.length) {
              inquiriesEl.innerHTML = '<p class="muted" style="margin:0">هنوز درخواستی ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) {
              inquiriesEl.appendChild(bindInquiryRow(rows[i]));
            }
          })
          .catch(function () {
            inquiriesEl.innerHTML = '<p class="muted" style="margin:0;color:#fca5a5">خطا در دریافت لیست درخواست‌ها</p>';
          });
      }

      function bindReviewRow(item) {
        var row = document.createElement("div");
        row.className = "row";

        var info = document.createElement("div");
        info.className = "row-info";
        var title = document.createElement("div");
        title.className = "row-title";
        title.textContent = item.author_name + " (" + item.rating + "/5) · " + item.product_slug + (item.is_verified_purchase ? " [خریدار تاییدشده]" : "");
        var body = document.createElement("div");
        body.className = "row-meta";
        body.style.marginBottom = "8px";
        body.textContent = item.comment + (item.tracking_code ? " | کد: " + item.tracking_code : "");
        var replyInput = document.createElement("input");
        replyInput.type = "text";
        replyInput.placeholder = "پاسخ ادمین (اختیاری)";
        replyInput.value = item.admin_reply || "";
        replyInput.style.marginTop = "4px";
        info.appendChild(title);
        info.appendChild(body);
        info.appendChild(replyInput);

        var edit = document.createElement("div");
        edit.className = "row-edit";
        edit.style.flexWrap = "wrap";
        var select = document.createElement("select");
        select.style.cssText = "padding:9px 10px;border-radius:10px;border:1px solid #334155;background:#0b1220;color:#fff;font-size:13px;";
        var rKeys = ["pending", "approved", "rejected"];
        for (var j = 0; j < rKeys.length; j++) {
          var opt = document.createElement("option");
          opt.value = rKeys[j];
          opt.textContent = REVIEW_STATUS_LABELS[rKeys[j]];
          if (item.status === rKeys[j]) opt.selected = true;
          select.appendChild(opt);
        }
        var saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "btn btn-save";
        saveBtn.textContent = "ذخیره";
        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-ghost";
        delBtn.style.cssText = "padding:10px 12px;font-size:13px;color:#fca5a5;";
        delBtn.textContent = "حذف";
        var statusSpan = document.createElement("span");
        statusSpan.style.fontSize = "12px";

        saveBtn.addEventListener("click", function () {
          saveBtn.disabled = true;
          statusSpan.textContent = "...";
          apiFetch("/api/v1/admin/reviews/" + item.id, {
            method: "PATCH",
            body: JSON.stringify({ status: select.value, admin_reply: replyInput.value || null })
          }, 20000)
            .then(function () {
              statusSpan.style.color = "#6ee7b7";
              statusSpan.textContent = "ذخیره شد";
            })
            .catch(function (err) {
              statusSpan.style.color = "#fca5a5";
              statusSpan.textContent = (err && err.message) || "خطا";
            })
            .finally(function () {
              saveBtn.disabled = false;
            });
        });

        delBtn.addEventListener("click", function () {
          delBtn.disabled = true;
          apiFetch("/api/v1/admin/reviews/" + item.id, { method: "DELETE" }, 20000)
            .then(function () {
              if (row.parentNode) row.parentNode.removeChild(row);
            })
            .catch(function () {
              delBtn.disabled = false;
              statusSpan.style.color = "#fca5a5";
              statusSpan.textContent = "خطا در حذف";
            });
        });

        edit.appendChild(select);
        edit.appendChild(saveBtn);
        edit.appendChild(delBtn);
        edit.appendChild(statusSpan);
        row.appendChild(info);
        row.appendChild(edit);
        return row;
      }

      function loadReviews() {
        reviewsEl.innerHTML = '<p class="muted" style="margin:0">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/reviews", { method: "GET" }, 20000)
          .then(function (rows) {
            reviewsEl.innerHTML = "";
            if (!rows || !rows.length) {
              reviewsEl.innerHTML = '<p class="muted" style="margin:0">هنوز نظری ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) {
              reviewsEl.appendChild(bindReviewRow(rows[i]));
            }
          })
          .catch(function () {
            reviewsEl.innerHTML = '<p class="muted" style="margin:0;color:#fca5a5">خطا در دریافت لیست نظرات</p>';
          });
      }

      function bindCouponRow(c) {
        var row = document.createElement("div");
        row.className = "row";
        var info = document.createElement("div");
        info.className = "row-info";
        var title = document.createElement("div");
        title.className = "row-title";
        title.textContent = c.code + " — " + (c.discount_type === "percent" ? (c.discount_value + "٪") : (formatPrice(c.discount_value) + " تومان"));
        var meta = document.createElement("div");
        meta.className = "row-meta";
        var parts = ["مصرف: " + c.used_count + (c.max_uses ? (" / " + c.max_uses) : "")];
        if (c.max_discount) parts.push("سقف: " + formatPrice(c.max_discount) + " تومان");
        meta.textContent = parts.join(" | ");
        info.appendChild(title);
        info.appendChild(meta);

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-ghost";
        delBtn.style.cssText = "padding:8px 12px;font-size:13px;color:#fca5a5;";
        delBtn.textContent = "حذف";
        delBtn.addEventListener("click", function () {
          delBtn.disabled = true;
          apiFetch("/api/v1/admin/coupons/" + encodeURIComponent(c.code), { method: "DELETE" }, 15000)
            .then(function () { if (row.parentNode) row.parentNode.removeChild(row); })
            .catch(function () { delBtn.disabled = false; });
        });
        row.appendChild(info);
        row.appendChild(delBtn);
        return row;
      }

      function loadCoupons() {
        couponsEl.innerHTML = '<p class="muted" style="margin:0">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/coupons", { method: "GET" }, 15000)
          .then(function (rows) {
            couponsEl.innerHTML = "";
            if (!rows || !rows.length) {
              couponsEl.innerHTML = '<p class="muted" style="margin:0">هنوز کد تخفیفی ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) couponsEl.appendChild(bindCouponRow(rows[i]));
          })
          .catch(function () {
            couponsEl.innerHTML = '<p class="muted" style="margin:0;color:#fca5a5">خطا در دریافت کدهای تخفیف</p>';
          });
      }

      function loadRenewals() {
        renewalsEl.innerHTML = '<p class="muted" style="margin:0">در حال بارگذاری...</p>';
        apiFetch("/api/v1/admin/renewals", { method: "GET" }, 15000)
          .then(function (rows) {
            renewalsEl.innerHTML = "";
            if (!rows || !rows.length) {
              renewalsEl.innerHTML = '<p class="muted" style="margin:0">هنوز اشتراک تکمیل‌شده‌ای برای یادآوری ثبت نشده است.</p>';
              return;
            }
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              var row = document.createElement("div");
              row.className = "row";
              var info = document.createElement("div");
              info.className = "row-info";
              var title = document.createElement("div");
              title.className = "row-title";
              title.textContent = r.tracking_code + " — " + r.product_name;
              var meta = document.createElement("div");
              meta.className = "row-meta";
              meta.textContent = "موبایل: " + r.customer_phone + " | انقضا: " + r.expires_at + (r.reminded_at ? " | یادآوری ارسال شده" : "");
              info.appendChild(title);
              info.appendChild(meta);
              row.appendChild(info);
              renewalsEl.appendChild(row);
            }
          })
          .catch(function () {
            renewalsEl.innerHTML = '<p class="muted" style="margin:0;color:#fca5a5">خطا در دریافت یادآوری‌ها</p>';
          });
      }

      function openPanel(items) {
        loginView.className = "login-wrap card hidden";
        panelView.className = "wrap";
        renderProducts(items);
        loadInquiries();
        loadReviews();
        loadCoupons();
        loadRenewals();
      }

      function closePanel() {
        adminKey = "";
        writeSaved("");
        keyInput.value = "";
        listEl.innerHTML = "";
        inquiriesEl.innerHTML = "";
        reviewsEl.innerHTML = "";
        couponsEl.innerHTML = "";
        renewalsEl.innerHTML = "";
        hide(syncMsg);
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
        apiFetch("/api/v1/admin/products", { method: "GET" }, 20000)
          .then(function (items) {
            writeSaved(val);
            openPanel(items);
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

      syncBtn.addEventListener("click", function () {
        syncBtn.disabled = true;
        syncBtn.textContent = "در حال به‌روزرسانی... (تا ۱ دقیقه صبر کنید)";
        hide(syncMsg);
        apiFetch("/api/v1/admin/prices/sync", { method: "POST", body: "{}" }, 120000)
          .then(function (result) {
            return apiFetch("/api/v1/admin/products", { method: "GET" }, 20000).then(function (items) {
              renderProducts(items);
              showOk(
                syncMsg,
                "به‌روزرسانی انجام شد: " + (result.total_published || result.matched) + " قیمت کاتالوگ و " + result.backend_products_updated + " محصول دیتابیس آپدیت شد (نرخ دلار: " + formatPrice(result.usd_rate || 0) + " تومان، منبع نرخ: " + (result.usd_rate_source || "نامشخص") + "، حاشیه سود: " + (result.markup_percent || 0) + "٪)."
              );
            });
          })
          .catch(function (err) {
            showErr(syncMsg, (err && err.message) || "به‌روزرسانی قیمت‌ها ناموفق بود");
          })
          .finally(function () {
            syncBtn.disabled = false;
            syncBtn.textContent = "به‌روزرسانی قیمت‌ها";
          });
      });

      logoutBtn.addEventListener("click", closePanel);
      if (refreshInquiriesBtn) refreshInquiriesBtn.addEventListener("click", loadInquiries);
      if (refreshReviewsBtn) refreshReviewsBtn.addEventListener("click", loadReviews);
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
        apiFetch("/api/v1/admin/products", { method: "GET" }, 20000)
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


@router.get("/products", response_model=list[ProductOut], dependencies=[Depends(verify_admin_key)])
def list_all_products():
    return ProductService().list_all()


@router.get("/inquiries", response_model=list[AdminInquiryOut], dependencies=[Depends(verify_admin_key)])
def list_recent_inquiries():
    return InquiryService().list_recent(limit=100)


@router.patch("/inquiries/{tracking_code}", response_model=AdminInquiryOut, dependencies=[Depends(verify_admin_key)])
def update_inquiry_status(tracking_code: str, body: InquiryStatusUpdate):
    updated = InquiryService().update_status(tracking_code, body.status)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inquiry not found")
    if body.status == "completed":
        try:
            RenewalService().schedule_from_inquiry(updated)
        except Exception:
            logger.exception("Failed to schedule renewal reminder for %s", tracking_code)
    return updated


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


@router.post("/prices/sync", dependencies=[Depends(verify_admin_key)])
def sync_prices_from_private_source():
    from scripts.sync_prices import sync_catalog_prices

    try:
        return sync_catalog_prices(
            source_url=settings.price_source_url,
            paths=[part.strip() for part in settings.price_source_paths.split(",") if part.strip()],
            minimum_score=settings.price_sync_min_score,
            minimum_matches=settings.price_sync_min_matches,
            markup_percent=settings.price_markup_percent,
            usd_rate_source_url=settings.usd_rate_source_url,
            fallback_usd_rate=settings.usd_to_toman_rate,
            mode=settings.price_sync_mode,
            usd_price_source_url=settings.usd_price_source_url,
        )
    except ValueError:
        logger.exception("Catalog price synchronization configuration error")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="منبع به‌روزرسانی قیمت روی سرور تنظیم نشده است",
        )
    except (httpx.HTTPError, OSError):
        logger.exception("Catalog price synchronization network/file error")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="خطا در دریافت اطلاعات از منبع قیمت",
        )
    except RuntimeError:
        logger.exception("Catalog price synchronization runtime error")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="تطبیق یا ذخیره قیمت‌ها با خطا مواجه شد",
        )

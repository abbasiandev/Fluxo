import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { PhoneAuth } from '@/components/Auth/PhoneAuth';
import { getMyInquiries, getOrders, InquiryRecord, Order, trackInquiry } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { products } from '@/data/products';
import { SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';

type AccountTab = 'orders' | 'track';

const ORDER_STATUS_MAP: Record<string, { label: string; tone: string }> = {
  pending: { label: 'در انتظار تایید', tone: 'warn' },
  contacted: { label: 'در حال هماهنگی', tone: 'info' },
  processing: { label: 'در حال فعال‌سازی', tone: 'info' },
  completed: { label: 'فعال و تحویل‌شده', tone: 'ok' },
  cancelled: { label: 'لغوشده', tone: 'bad' },
  failed: { label: 'ناموفق', tone: 'bad' },
};

const KIND_LABELS: Record<string, string> = {
  order: 'سفارش اکانت',
  consult: 'مشاوره',
  request_tool: 'درخواست ابزار ناموجود',
};

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value.replace(' ', 'T')));
  } catch {
    return value;
  }
}

export default function AccountPage() {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AccountTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Public / quick tracking form state
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<InquiryRecord | null>(null);
  const trackInFlightRef = useRef(false);
  const trackReqIdRef = useRef(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#track') {
      setActiveTab('track');
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setInquiries([]);
      setDataLoading(false);
      return;
    }
    let cancelled = false;
    setDataLoading(true);
    Promise.allSettled([getOrders(), getMyInquiries()])
      .then(([ordersRes, inquiriesRes]) => {
        if (cancelled) return;
        if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value);
        else setOrders([]);
        if (inquiriesRes.status === 'fulfilled') setInquiries(inquiriesRes.value);
        else setInquiries([]);
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.phone_number]);

  const handleTrackSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (trackInFlightRef.current) return;
    setTrackError('');
    setTrackResult(null);
    const cleanCode = trackCode.trim();
    if (!cleanCode) {
      setTrackError('لطفاً کد پیگیری (مثلاً FLX-ABC123) را وارد کنید.');
      return;
    }
    const reqId = ++trackReqIdRef.current;
    trackInFlightRef.current = true;
    setTrackBusy(true);
    try {
      const record = await trackInquiry(cleanCode, trackPhone.trim() || undefined);
      if (reqId === trackReqIdRef.current) setTrackResult(record);
    } catch (err) {
      if (reqId === trackReqIdRef.current) {
        setTrackError(err instanceof Error ? err.message : 'سفارشی با این مشخصات یافت نشد.');
      }
    } finally {
      if (reqId === trackReqIdRef.current) {
        trackInFlightRef.current = false;
        setTrackBusy(false);
      }
    }
  };

  const resolveProductName = (productId: number) =>
    products.find((item) => item.id === productId)?.name || `سفارش محصول #${productId}`;

  const TrackingBox = (
    <section id="track" className="account-card">
      <div className="account-card-head">
        <h2>پیگیری سریع سفارش</h2>
        <p>اگر کد پیگیری (مثلاً <span dir="ltr">FLX-ABC123</span>) دریافت کرده‌اید، وضعیت سفارش خود را لحظه‌ای ببینید.</p>
      </div>
      <form className="track-form" onSubmit={handleTrackSubmit}>
        <label>
          <span>کد پیگیری</span>
          <input
            type="text"
            dir="ltr"
            placeholder="FLX-ABC123"
            value={trackCode}
            onChange={(event) => setTrackCode(event.target.value)}
          />
        </label>
        <label>
          <span>شماره موبایل (اگر هنگام ثبت وارد کرده‌اید)</span>
          <input
            type="tel"
            dir="ltr"
            placeholder="09123456789"
            value={trackPhone}
            onChange={(event) => setTrackPhone(event.target.value)}
          />
        </label>
        <button type="submit" className="site-button track-submit-btn" disabled={trackBusy}>
          {trackBusy ? 'در حال جست‌وجو...' : 'استعلام وضعیت'}
        </button>
      </form>
      {trackError && <p className="account-msg is-error">{trackError}</p>}
      {trackResult && (
        <div className="track-result-card" role="status">
          <div className="order-row-top">
            <div>
              <strong dir="ltr">{trackResult.tracking_code}</strong>
              <span className="order-kind-tag">{KIND_LABELS[trackResult.kind] || trackResult.kind}</span>
            </div>
            <span className={`status-pill is-${(ORDER_STATUS_MAP[trackResult.status] || ORDER_STATUS_MAP.pending).tone}`}>
              {(ORDER_STATUS_MAP[trackResult.status] || ORDER_STATUS_MAP.pending).label}
            </span>
          </div>
          <h3>{trackResult.product_name || 'درخواست ثبت‌شده'}</h3>
          <div className="order-row-meta">
            {trackResult.quoted_price ? <span>{trackResult.quoted_price.toLocaleString('fa-IR')} تومان</span> : null}
            <span>ثبت‌شده در {formatDate(trackResult.created_at)}</span>
          </div>
          <a
            href={`${SUPPORT_URL}?text=${encodeURIComponent(`سلام، درباره سفارش با کد پیگیری ${trackResult.tracking_code} سوال دارم.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            پیگیری این سفارش در تلگرام ↗
          </a>
        </div>
      )}
    </section>
  );

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>حساب کاربری و پیگیری سفارش | فلوکسو</title>
        <meta
          name="description"
          content="مشاهده سفارش‌ها، پیش‌سفارش‌ها و پیگیری لحظه‌ای وضعیت فعال‌سازی اکانت‌های هوش مصنوعی در فلوکسو."
        />
      </Head>
      <NavigationBar />

      <main id="main-content" tabIndex={-1} className="account-page site-container">
        <header className="account-hero">
          <span className="eyebrow">حساب کاربری فلوکسو</span>
          <h1>سفارش‌ها و <span className="accent-text">پیگیری سریع</span></h1>
          <p>وضعیت سفارش‌های ثبت‌شده را ببینید یا با کد پیگیری در چند ثانیه استعلام بگیرید. پاسخگویی: {SUPPORT_HOURS_LABEL}</p>
        </header>

        {loading ? (
          <div className="account-card account-center">
            <p className="account-muted">در حال بارگذاری حساب کاربری...</p>
          </div>
        ) : !user ? (
          <div className="account-guest-grid">
            <section className="account-card">
              <div className="account-card-head">
                <h2>ورود با شماره موبایل</h2>
                <p>برای مشاهده خودکار تمام سفارش‌ها و پیش‌سفارش‌های خود وارد شوید.</p>
              </div>
              <PhoneAuth onSuccess={() => undefined} />
            </section>
            {TrackingBox}
          </div>
        ) : (
          <div className="account-dashboard">
            <section className="account-user-bar">
              <div>
                <strong>{user.first_name || 'کاربر فلوکسو'}</strong>
                <span dir="ltr">{user.phone_number || user.username || ''}</span>
              </div>
              <div className="account-user-actions">
                <Link href="/products" className="site-button account-small-btn">سفارش جدید</Link>
                <button type="button" className="compare-clear-btn" onClick={logout}>خروج</button>
              </div>
            </section>

            <div className="account-tabs" role="tablist" aria-label="بخش‌های حساب کاربری">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                className={`account-tab-btn ${activeTab === 'orders' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                سفارش‌ها و درخواست‌ها ({(orders.length + inquiries.length).toLocaleString('fa-IR')})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'track'}
                className={`account-tab-btn ${activeTab === 'track' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('track')}
              >
                پیگیری با کد
              </button>
            </div>

            {activeTab === 'track' ? (
              TrackingBox
            ) : (
              <section className="account-card">
                {dataLoading ? (
                  <p className="account-muted account-center">در حال دریافت سفارش‌های شما...</p>
                ) : orders.length === 0 && inquiries.length === 0 ? (
                  <div className="account-empty">
                    <h3>هنوز سفارشی ثبت نکرده‌اید</h3>
                    <p>اگر از قبل کد پیگیری دارید، در تب «پیگیری با کد» استعلام بگیرید یا از کاتالوگ اکانت مناسب خود را انتخاب کنید.</p>
                    <div className="account-empty-actions">
                      <Link href="/products" className="site-button">مشاهده کاتالوگ اکانت‌ها</Link>
                      <button type="button" className="compare-clear-btn" onClick={() => setActiveTab('track')}>
                        پیگیری با کد
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="account-orders-list">
                    {inquiries.map((item) => {
                      const st = ORDER_STATUS_MAP[item.status] || ORDER_STATUS_MAP.pending;
                      return (
                        <article key={item.tracking_code} className="order-row-card">
                          <div className="order-row-top">
                            <div>
                              <strong dir="ltr">{item.tracking_code}</strong>
                              <span className="order-kind-tag">{KIND_LABELS[item.kind] || item.kind}</span>
                            </div>
                            <span className={`status-pill is-${st.tone}`}>{st.label}</span>
                          </div>
                          <h3>{item.product_name || 'درخواست ثبت‌شده'}</h3>
                          <div className="order-row-meta">
                            {item.quoted_price ? <span>{item.quoted_price.toLocaleString('fa-IR')} تومان</span> : null}
                            <span>{formatDate(item.created_at)}</span>
                          </div>
                          <div className="order-row-actions">
                            <a
                              href={`${SUPPORT_URL}?text=${encodeURIComponent(`سلام، درباره سفارش با کد پیگیری ${item.tracking_code} سوال دارم.`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-link"
                            >
                              پیگیری در تلگرام ↗
                            </a>
                            {item.product_slug && (
                              <Link href={`/products/${item.product_slug}`} className="text-link">
                                مشاهده محصول / تمدید ←
                              </Link>
                            )}
                          </div>
                        </article>
                      );
                    })}

                    {orders.map((order) => {
                      const st = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP.pending;
                      return (
                        <article key={`order-${order.id}`} className="order-row-card">
                          <div className="order-row-top">
                            <div>
                              <strong dir="ltr">#{order.id}</strong>
                              <span className="order-kind-tag">سفارش تاییدشده</span>
                            </div>
                            <span className={`status-pill is-${st.tone}`}>{st.label}</span>
                          </div>
                          <h3>{resolveProductName(order.product_id)}</h3>
                          <div className="order-row-meta">
                            <span>{order.price_paid.toLocaleString('fa-IR')} تومان</span>
                            <span>{formatDate(order.created_at)}</span>
                            {order.account_email && <span dir="ltr">{order.account_email}</span>}
                          </div>
                          {order.note && <p className="order-row-note">{order.note}</p>}
                          <div className="order-row-actions">
                            <a
                              href={`${SUPPORT_URL}?text=${encodeURIComponent(`سلام، درباره سفارش #${order.id} سوال دارم.`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-link"
                            >
                              پشتیبانی در تلگرام ↗
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

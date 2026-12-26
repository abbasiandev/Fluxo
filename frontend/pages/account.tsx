import type { GetStaticProps } from 'next';
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { PhoneAuth } from '@/components/Auth/PhoneAuth';
import {
  createSupportTicket,
  getAccountDashboard,
  InquiryRecord,
  Order,
  replyToTicket,
  TicketCategory,
  TicketRecord,
  trackInquiry,
} from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';

type AccountTab = 'orders' | 'tickets' | 'track';

const ORDER_STATUS_MAP: Record<string, { label: string; tone: string }> = {
  pending: { label: 'در انتظار تایید', tone: 'warn' },
  contacted: { label: 'در حال هماهنگی', tone: 'info' },
  processing: { label: 'در حال فعال‌سازی', tone: 'info' },
  completed: { label: 'فعال و تحویل‌شده', tone: 'ok' },
  cancelled: { label: 'لغوشده', tone: 'bad' },
  failed: { label: 'ناموفق', tone: 'bad' },
};

const TICKET_STATUS_MAP: Record<string, { label: string; tone: string }> = {
  open: { label: 'باز', tone: 'warn' },
  in_progress: { label: 'در حال بررسی', tone: 'info' },
  answered: { label: 'پاسخ داده‌شده', tone: 'ok' },
  closed: { label: 'بسته', tone: 'muted' },
};

const TICKET_CATEGORY_MAP: Record<TicketCategory, string> = {
  order_issue: 'مشکل سفارش',
  activation: 'فعال‌سازی اکانت',
  billing: 'پرداخت و مالی',
  general: 'سوال عمومی',
};

const KIND_LABELS: Record<string, string> = {
  order: 'سفارش اکانت',
  consult: 'مشاوره',
  request_tool: 'درخواست ابزار ناموجود',
};

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(
      new Date(value.replace(' ', 'T')),
    );
  } catch {
    return value;
  }
}

export const getStaticProps: GetStaticProps<{ productNames: Record<number, string> }> = async () => {
  const { products } = await import('@/data/products');
  const productNames: Record<number, string> = {};
  products.forEach((item) => {
    productNames[item.id] = item.name;
  });
  return { props: { productNames } };
};

export default function AccountPage({ productNames }: { productNames: Record<number, string> }) {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AccountTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [dashboardError, setDashboardError] = useState(false);
  const [reload, setReload] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);

  // Public / quick tracking form state
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<InquiryRecord | null>(null);
  const trackInFlightRef = useRef(false);
  const trackReqIdRef = useRef(0);

  // New ticket form state
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [tktCategory, setTktCategory] = useState<TicketCategory>('order_issue');
  const [tktTrackingCode, setTktTrackingCode] = useState('');
  const [tktSubject, setTktSubject] = useState('');
  const [tktMessage, setTktMessage] = useState('');
  const [tktBusy, setTktBusy] = useState(false);
  const [tktError, setTktError] = useState('');
  const [tktSuccessCode, setTktSuccessCode] = useState<string | null>(null);

  // Per-ticket reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusy, setReplyBusy] = useState<Record<string, boolean>>({});
  const [replyError, setReplyError] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#track') setActiveTab('track');
    else if (window.location.hash === '#tickets') setActiveTab('tickets');
  }, []);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setInquiries([]);
      setTickets([]);
      setDataLoading(false);
      return;
    }
    let cancelled = false;
    setDashboardError(false);
    setDataLoading(true);
    getAccountDashboard()
      .then((dash) => {
        if (cancelled) return;
        setOrders(dash.orders || []);
        setInquiries(dash.inquiries || []);
        setTickets(dash.tickets || []);
      })
      .catch(() => {
        if (cancelled) return;
        setDashboardError(true);
        setOrders([]);
        setInquiries([]);
        setTickets([]);
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.phone_number, reload]);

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

  const handleCreateTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    setTktError('');
    setTktSuccessCode(null);
    if (tktSubject.trim().length < 3) {
      setTktError('موضوع تیکت باید حداقل ۳ کاراکتر باشد.');
      return;
    }
    if (tktMessage.trim().length < 5) {
      setTktError('لطفاً توضیح درخواست خود را کامل‌تر بنویسید.');
      return;
    }
    setTktBusy(true);
    try {
      const created = await createSupportTicket({
        subject: tktSubject.trim(),
        category: tktCategory,
        message: tktMessage.trim(),
        tracking_code: tktTrackingCode.trim() || undefined,
      });
      setTickets((prev) => [created, ...prev]);
      setTktSuccessCode(created.ticket_code);
      setTktSubject('');
      setTktMessage('');
      setTktTrackingCode('');
      setNewTicketOpen(false);
    } catch (err) {
      setTktError(err instanceof Error ? err.message : 'ثبت تیکت ناموفق بود. لطفاً دوباره تلاش کنید.');
    } finally {
      setTktBusy(false);
    }
  };

  const handleReplySubmit = async (ticketCode: string) => {
    const body = (replyDrafts[ticketCode] || '').trim();
    if (!body) {
      setReplyError((prev) => ({ ...prev, [ticketCode]: 'متن پیام را وارد کنید.' }));
      return;
    }
    setReplyError((prev) => ({ ...prev, [ticketCode]: '' }));
    setReplyBusy((prev) => ({ ...prev, [ticketCode]: true }));
    try {
      const updated = await replyToTicket(ticketCode, body);
      setTickets((prev) => prev.map((t) => (t.ticket_code === ticketCode ? updated : t)));
      setReplyDrafts((prev) => ({ ...prev, [ticketCode]: '' }));
    } catch (err) {
      setReplyError((prev) => ({
        ...prev,
        [ticketCode]: err instanceof Error ? err.message : 'ارسال پاسخ ناموفق بود.',
      }));
    } finally {
      setReplyBusy((prev) => ({ ...prev, [ticketCode]: false }));
    }
  };

  const resolveProductName = (productId: number) =>
    productNames[productId] || `سفارش محصول #${productId}`;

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
          {trackResult.admin_note && (
            <div className="order-admin-note">
              <strong>پیام پشتیبانی فلوکسو:</strong>
              <p>{trackResult.admin_note}</p>
            </div>
          )}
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
        <title>حساب کاربری، تیکت و پیگیری سفارش | فلوکسو</title>
        <meta
          name="description"
          content="مشاهده سفارش‌ها، ثبت و پیگیری تیکت پشتیبانی و استعلام لحظه‌ای وضعیت فعال‌سازی اکانت‌های هوش مصنوعی در فلوکسو."
        />
      </Head>
      <NavigationBar />

      <main id="main-content" tabIndex={-1} className="account-page site-container">
        <header className="account-hero">
          <span className="eyebrow">حساب کاربری فلوکسو</span>
          <h1>سفارش‌ها، <span className="accent-text">تیکت پشتیبانی</span> و پیگیری</h1>
          <p>وضعیت سفارش‌ها را ببینید، تیکت پشتیبانی ثبت کنید یا با کد پیگیری در چند ثانیه استعلام بگیرید. پاسخگویی: {SUPPORT_HOURS_LABEL}</p>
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
                <p>برای مشاهده سفارش‌ها و ثبت/پیگیری تیکت پشتیبانی با یک پیامک وارد شوید.</p>
              </div>
              <PhoneAuth hideHeading onSuccess={() => undefined} />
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
                <Link href="/products" prefetch={false} className="site-button account-small-btn">سفارش جدید</Link>
                <button type="button" className="compare-clear-btn" onClick={logout}>خروج</button>
              </div>
            </section>

            {dashboardError && (
              <div className="account-msg is-error account-alert-row" role="alert">
                <span>اطلاعات حساب دریافت نشد.</span>
                <button type="button" className="order-copy-btn" onClick={() => setReload((n) => n + 1)}>
                  تلاش دوباره
                </button>
              </div>
            )}
            <div className="account-tabs" role="tablist" aria-label="بخش‌های حساب کاربری">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                className={`account-tab-btn ${activeTab === 'orders' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                سفارش‌ها ({(orders.length + inquiries.length).toLocaleString('fa-IR')})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tickets'}
                className={`account-tab-btn ${activeTab === 'tickets' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('tickets')}
              >
                تیکت‌های پشتیبانی ({tickets.length.toLocaleString('fa-IR')})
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
            ) : activeTab === 'tickets' ? (
              <section id="tickets" className="account-card">
                <div className="tickets-panel-head">
                  <div>
                    <h2>تیکت‌های پشتیبانی</h2>
                    <p className="account-muted">هر سوالی درباره سفارش، فعال‌سازی یا پرداخت دارید اینجا ثبت کنید تا مستقیم پیگیری شود.</p>
                  </div>
                  <button
                    type="button"
                    className="site-button account-small-btn"
                    onClick={() => {
                      setNewTicketOpen((prev) => !prev);
                      setTktError('');
                    }}
                  >
                    {newTicketOpen ? 'بستن فرم' : '+ ثبت تیکت جدید'}
                  </button>
                </div>

                {tktSuccessCode && (
                  <p className="account-msg is-ok" role="status">
                    تیکت شما با کد <strong dir="ltr">{tktSuccessCode}</strong> ثبت شد. پاسخ پشتیبانی همین‌جا نمایش داده می‌شود.
                  </p>
                )}

                {newTicketOpen && (
                  <form className="ticket-create-form" onSubmit={handleCreateTicket}>
                    <div className="ticket-form-grid">
                      <label>
                        <span>دسته‌بندی</span>
                        <select
                          value={tktCategory}
                          onChange={(e) => setTktCategory(e.target.value as TicketCategory)}
                        >
                          <option value="order_issue">مشکل سفارش</option>
                          <option value="activation">فعال‌سازی اکانت</option>
                          <option value="billing">پرداخت و مالی</option>
                          <option value="general">سوال عمومی</option>
                        </select>
                      </label>
                      <label>
                        <span>سفارش مرتبط (اختیاری)</span>
                        <select
                          value={tktTrackingCode}
                          onChange={(e) => setTktTrackingCode(e.target.value)}
                        >
                          <option value="">بدون ارتباط با سفارش خاص</option>
                          {inquiries.map((inq) => (
                            <option key={inq.tracking_code} value={inq.tracking_code}>
                              {inq.tracking_code} — {inq.product_name || KIND_LABELS[inq.kind]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      <span>موضوع تیکت</span>
                      <input
                        type="text"
                        placeholder="مثلاً مشکل در فعال‌سازی ChatGPT Plus"
                        value={tktSubject}
                        onChange={(e) => setTktSubject(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>شرح مشکل یا سوال</span>
                      <textarea
                        rows={4}
                        placeholder="توضیحات کامل را بنویسید تا سریع‌تر راهنمایی کنیم..."
                        value={tktMessage}
                        onChange={(e) => setTktMessage(e.target.value)}
                      />
                    </label>
                    {tktError && <p className="account-msg is-error">{tktError}</p>}
                    <button type="submit" className="site-button" disabled={tktBusy}>
                      {tktBusy ? 'در حال ثبت تیکت...' : 'ارسال تیکت پشتیبانی'}
                    </button>
                  </form>
                )}

                {dataLoading ? (
                  <p className="account-muted account-center">در حال دریافت تیکت‌ها...</p>
                ) : tickets.length === 0 ? (
                  <div className="account-empty">
                    <h3>هنوز تیکتی ثبت نکرده‌اید</h3>
                    <p>برای پیگیری سریع سفارش یا سوال درباره فعال‌سازی، روی «ثبت تیکت جدید» بزنید.</p>
                  </div>
                ) : (
                  <div className="account-orders-list">
                    {tickets.map((ticket) => {
                      const st = TICKET_STATUS_MAP[ticket.status] || TICKET_STATUS_MAP.open;
                      return (
                        <article key={ticket.ticket_code} className="order-row-card ticket-card">
                          <div className="order-row-top">
                            <div>
                              <strong dir="ltr">{ticket.ticket_code}</strong>
                              <span className="order-kind-tag">{TICKET_CATEGORY_MAP[ticket.category] || ticket.category}</span>
                              {ticket.tracking_code && (
                                <span className="order-kind-tag" dir="ltr">{ticket.tracking_code}</span>
                              )}
                            </div>
                            <span className={`status-pill is-${st.tone}`}>{st.label}</span>
                          </div>
                          <h3>{ticket.subject}</h3>

                          <div className="ticket-thread">
                            {ticket.messages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`ticket-bubble ${msg.sender === 'admin' ? 'is-admin' : 'is-customer'}`}
                              >
                                <span className="ticket-bubble-meta">
                                  {msg.sender === 'admin' ? 'پشتیبانی فلوکسو' : 'شما'} · {formatDate(msg.created_at)}
                                </span>
                                <p>{msg.body}</p>
                              </div>
                            ))}
                          </div>

                          <div className="ticket-reply-bar">
                            <textarea
                              rows={2}
                              placeholder="پاسخ یا توضیح تکمیلی خود را بنویسید..."
                              value={replyDrafts[ticket.ticket_code] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [ticket.ticket_code]: e.target.value,
                                }))
                              }
                            />
                            {replyError[ticket.ticket_code] && (
                              <p className="account-msg is-error">{replyError[ticket.ticket_code]}</p>
                            )}
                            <button
                              type="button"
                              className="site-button account-small-btn"
                              disabled={Boolean(replyBusy[ticket.ticket_code])}
                              onClick={() => handleReplySubmit(ticket.ticket_code)}
                            >
                              {replyBusy[ticket.ticket_code] ? 'در حال ارسال...' : 'ارسال پاسخ'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <section className="account-card">
                {dataLoading ? (
                  <p className="account-muted account-center">در حال دریافت سفارش‌های شما...</p>
                ) : orders.length === 0 && inquiries.length === 0 ? (
                  <div className="account-empty">
                    <h3>هنوز سفارشی ثبت نکرده‌اید</h3>
                    <p>اگر از قبل کد پیگیری دارید، در تب «پیگیری با کد» استعلام بگیرید یا از کاتالوگ اکانت مناسب خود را انتخاب کنید.</p>
                    <div className="account-empty-actions">
                      <Link href="/products" prefetch={false} className="site-button">مشاهده کاتالوگ اکانت‌ها</Link>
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
                          {item.admin_note && (
                            <div className="order-admin-note">
                              <strong>پیام پشتیبانی فلوکسو:</strong>
                              <p>{item.admin_note}</p>
                            </div>
                          )}
                          <div className="order-row-actions">
                            <button
                              type="button"
                              className="text-link text-link-button"
                              onClick={() => {
                                setTktTrackingCode(item.tracking_code);
                                setTktSubject(`پیگیری سفارش ${item.tracking_code}`);
                                setNewTicketOpen(true);
                                setActiveTab('tickets');
                              }}
                            >
                              ثبت تیکت برای این سفارش ←
                            </button>
                            <a
                              href={`${SUPPORT_URL}?text=${encodeURIComponent(`سلام، درباره سفارش با کد پیگیری ${item.tracking_code} سوال دارم.`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-link"
                            >
                              پیگیری در تلگرام ↗
                            </a>
                            {item.product_slug && (
                              <Link href={`/products/${item.product_slug}`} prefetch={false} className="text-link">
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

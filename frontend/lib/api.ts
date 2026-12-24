import { SITE_URL } from "@/lib/constants";
import { reportApiError, reportSlowApi } from "@/lib/telemetry";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const DEFAULT_API = SITE_URL;

function isLocalDev(): boolean {
    return (
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1")
    );
}

function resolveUrl(path: string): string {
    if (BASE) return `${BASE}${path}`;
    if (process.env.NODE_ENV === "development" && isLocalDev()) {
        return path;
    }
    return `${DEFAULT_API}${path}`;
}

let _token: string | null = null;

export function setToken(t: string) {
    _token = t;
}

export function getToken() {
    return _token;
}

export class ApiError extends Error {
    readonly status: number | null;
    readonly retryAfter: number | null;

    constructor(message: string, status: number | null = null, retryAfter: number | null = null) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.retryAfter = retryAfter;
    }
}

function formatValidationError(value: unknown): string | null {
    if (typeof value === "string" && value.trim()) return value;

    if (Array.isArray(value)) {
        const messages = value
            .map((item) => {
                if (typeof item === "string") return item;
                if (item && typeof item === "object" && "msg" in item) {
                    const message = (item as { msg?: unknown }).msg;
                    const location = (item as { loc?: unknown }).loc;
                    if (typeof message === "string") {
                        const field = Array.isArray(location) ? location.filter((part) => part !== "body").join(".") : "";
                        return field ? `${field}: ${message}` : message;
                    }
                }
                return null;
            })
            .filter((message): message is string => Boolean(message));
        if (messages.length) return messages.join("، ");
    }

    if (value && typeof value === "object") {
        const payload = value as { detail?: unknown; message?: unknown; error?: unknown };
        return formatValidationError(payload.detail)
            ?? formatValidationError(payload.message)
            ?? formatValidationError(payload.error);
    }

    return null;
}

function parseRetryAfter(value: string | null): number | null {
    if (!value) return null;
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));

    const date = Date.parse(value);
    return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

async function request<T>(
    path: string,
    options: RequestInit = {},
    timeoutMs = 8000,
): Promise<T> {
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(options.headers as Record<string, string>),
    };
    if (_token) headers["Authorization"] = `Bearer ${_token}`;

    // Ensure credentials are included for session cookie support
    const fetchOptions: RequestInit = {
        ...options,
        headers,
        credentials: options.credentials || "include",
    };

    // Add timeout to prevent hanging
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const method = (options.method || "GET").toUpperCase();
    const started = typeof performance !== "undefined" ? performance.now() : Date.now();

    try {
        const res = await fetch(resolveUrl(path), {
            ...fetchOptions,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const elapsedMs = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - started);

        if (!res.ok) {
            const body = await res.json().catch(() => null);
            const message = formatValidationError(body) ?? res.statusText ?? "خطا در ارتباط با سرور";
            if (res.status >= 500) {
                reportApiError(path, `${method} HTTP ${res.status} (${elapsedMs}ms): ${message}`);
            }
            throw new ApiError(message, res.status, parseRetryAfter(res.headers.get("Retry-After")));
        }
        if (elapsedMs >= 1500) {
            reportSlowApi(method, path, elapsedMs, res.status);
        }
        if (res.status === 204) return undefined as T;
        return res.json();
    } catch (error: unknown) {
        clearTimeout(timeoutId);
        const elapsedMs = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - started);
        if (error instanceof ApiError) throw error;
        if (error instanceof DOMException && error.name === 'AbortError') {
            reportApiError(path, `${method} Request timeout after ${elapsedMs}ms (limit ${timeoutMs}ms)`);
            throw new ApiError('زمان اتصال به سرور به پایان رسید');
        }
        const msg = error instanceof Error ? error.message : 'خطا در ارتباط با سرور';
        reportApiError(path, `${method} Network error (${elapsedMs}ms): ${msg}`);
        throw new ApiError(msg);
    }
}

export async function loginWithTelegram(initData: string) {
    return request<{ access_token: string; user: User }>(
        "/api/v1/auth/telegram",
        {method: "POST", body: JSON.stringify({init_data: initData})}
    );
}

export async function sendOtp(phoneNumber: string) {
    return request<{ message: string; phone_number: string; expires_in: number; resend_after: number }>(
        "/api/v1/auth/send-otp",
        {
            method: "POST",
            body: JSON.stringify({ phone_number: phoneNumber }),
        },
        35000,
    );
}

export async function verifyOtp(phoneNumber: string, code: string) {
    return request<{ access_token: string; user: User }>(
        "/api/v1/auth/verify-otp",
        {
            method: "POST",
            body: JSON.stringify({ phone_number: phoneNumber, code }),
            credentials: "include",
        }
    );
}

export async function loginWithTelegramWidget(telegramUser: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    auth_date: number;
    hash: string;
}) {
    return request<{ access_token: string; user: User }>(
        "/api/v1/auth/telegram-widget",
        {
            method: "POST",
            body: JSON.stringify(telegramUser),
            credentials: "include", // Important: send/receive cookies
        }
    );
}

export async function logout() {
    return request("/api/v1/auth/logout", {
        method: "POST",
        credentials: "include",
    });
}

export async function getProducts(category?: string) {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<Product[]>(`/api/v1/products${qs}`);
}

export async function getCatalogPriceOverrides() {
    return request<{
        prices: Record<string, number>;
        updated_at: string | null;
        usd_rate?: number | null;
        usd_rate_source?: string;
    }>(
        "/api/v1/products/catalog-prices",
        { cache: "no-store" },
        10000,
    );
}

export async function getCategories() {
    return request<string[]>("/api/v1/products/categories");
}

export async function getProduct(id: number) {
    return request<Product>(`/api/v1/products/${id}`);
}

export async function createOrder(product_id: number) {
    return request<Order>("/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({product_id}),
    });
}

export async function getOrders() {
    return request<Order[]>("/api/v1/orders", {}, 15000);
}

export async function getAccountDashboard() {
    return request<AccountDashboard>("/api/v1/users/me/dashboard", {}, 15000);
}

export async function createInquiry(payload: InquiryCreatePayload) {
    return request<InquiryRecord>(
        "/api/v1/inquiries",
        {
            method: "POST",
            body: JSON.stringify(payload),
        },
        15000,
    );
}

export async function trackInquiry(code: string, phone?: string) {
    const params = new URLSearchParams({ code: code.trim() });
    if (phone && phone.trim()) params.set("phone", phone.trim());
    return request<InquiryRecord>(`/api/v1/inquiries/track?${params.toString()}`, {}, 15000);
}

export async function getMyInquiries() {
    return request<InquiryRecord[]>("/api/v1/inquiries/mine", {}, 15000);
}

export async function createSupportTicket(payload: TicketCreatePayload) {
    return request<TicketRecord>(
        "/api/v1/tickets",
        {
            method: "POST",
            body: JSON.stringify(payload),
        },
        15000,
    );
}

export async function getMyTickets() {
    return request<TicketRecord[]>("/api/v1/tickets/mine", {}, 15000);
}

export async function replyToTicket(ticketCode: string, message: string) {
    return request<TicketRecord>(
        `/api/v1/tickets/${encodeURIComponent(ticketCode)}/reply`,
        {
            method: "POST",
            body: JSON.stringify({ message }),
        },
        15000,
    );
}

export async function trackSupportTicket(code: string, phone: string) {
    const params = new URLSearchParams({ code: code.trim(), phone: phone.trim() });
    return request<TicketRecord>(`/api/v1/tickets/track?${params.toString()}`, {}, 15000);
}

export async function getProductReviews(productSlug: string) {
    return request<ProductReviewsResponse>(
        `/api/v1/reviews/${encodeURIComponent(productSlug)}`,
        {},
        5000,
    );
}

export async function submitProductReview(payload: ReviewCreatePayload) {
    return request<ProductReview>(
        "/api/v1/reviews",
        {
            method: "POST",
            body: JSON.stringify(payload),
        },
        6000,
    );
}

const PAYMENT_CFG_CACHE_KEY = "fluxo_pay_cfg_v1";
const PAYMENT_CFG_TTL_MS = 5 * 60 * 1000;
let _paymentCfgMem: { value: PaymentConfig; ts: number } | null = null;
let _paymentCfgPromise: Promise<PaymentConfig> | null = null;

export function getCachedPaymentConfig(): PaymentConfig | null {
    const now = Date.now();
    if (_paymentCfgMem && now - _paymentCfgMem.ts <= PAYMENT_CFG_TTL_MS) {
        return _paymentCfgMem.value;
    }
    if (typeof window === "undefined") return null;
    try {
        const raw = window.sessionStorage.getItem(PAYMENT_CFG_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { value?: PaymentConfig; ts?: number };
        if (!parsed?.value || typeof parsed.ts !== "number") return null;
        if (now - parsed.ts > PAYMENT_CFG_TTL_MS) return null;
        _paymentCfgMem = { value: parsed.value, ts: parsed.ts };
        return parsed.value;
    } catch {
        return null;
    }
}

export async function getPaymentConfig(): Promise<PaymentConfig> {
    const cached = getCachedPaymentConfig();
    if (cached) return cached;
    if (!_paymentCfgPromise) {
        _paymentCfgPromise = request<PaymentConfig>("/api/v1/payments/config", {}, 4000)
            .then((cfg) => {
                _paymentCfgMem = { value: cfg, ts: Date.now() };
                if (typeof window !== "undefined") {
                    try {
                        window.sessionStorage.setItem(
                            PAYMENT_CFG_CACHE_KEY,
                            JSON.stringify(_paymentCfgMem),
                        );
                    } catch {
                        /* Storage can be unavailable. */
                    }
                }
                return cfg;
            })
            .finally(() => {
                _paymentCfgPromise = null;
            });
    }
    return _paymentCfgPromise;
}

export async function validateCoupon(code: string, amount_toman: number) {
    return request<CouponValidation>(
        "/api/v1/payments/coupons/validate",
        {
            method: "POST",
            body: JSON.stringify({ code, amount_toman }),
        },
        5000,
    );
}

export async function requestOnlinePayment(payload: PaymentRequestPayload) {
    return request<PaymentRequestResult>(
        "/api/v1/payments/request",
        {
            method: "POST",
            body: JSON.stringify(payload),
        },
        15000,
    );
}

export async function getMe() {
    return request<User>("/api/v1/users/me", {}, 15000);
}

export async function getWallet() {
    return request<{ balance: number }>("/api/v1/users/me/wallet");
}

export async function requestTopup(amount: number, method = "card") {
    return request<Topup>("/api/v1/users/me/topup", {
        method: "POST",
        body: JSON.stringify({amount, method}),
    });
}

export interface User {
    id: number;
    telegram_id: number;
    username: string | null;
    first_name: string | null;
    last_name: string | null;
    phone_number: string | null;
    wallet: number;
    is_active: boolean;
    created_at: string;
}

export interface Product {
    id: number;
    name: string;
    description: string | null;
    category: string;
    price: number;
    duration_days: number;
    activation_minutes: number;
    activation_type: string;
    is_active: boolean;
}

export interface Order {
    id: number;
    product_id: number;
    status: "pending" | "processing" | "completed" | "failed";
    price_paid: number;
    account_email: string | null;
    note: string | null;
    created_at: string;
    activated_at: string | null;
}

export interface Topup {
    id: number;
    amount: number;
    method: string;
    status: string;
    created_at: string;
}

export type InquiryKind = "order" | "consult" | "request_tool";
export type InquiryStatus = "pending" | "contacted" | "processing" | "completed" | "cancelled";

export interface InquiryCreatePayload {
    kind: InquiryKind;
    product_slug?: string;
    product_name?: string;
    quoted_price?: number;
    customer_phone?: string;
    activation_email?: string;
    note?: string;
    coupon_code?: string;
    discount_toman?: number;
}

export interface InquiryRecord {
    tracking_code: string;
    kind: InquiryKind;
    product_slug: string | null;
    product_name: string | null;
    quoted_price: number | null;
    status: InquiryStatus;
    created_at: string;
    admin_note?: string | null;
    updated_at?: string | null;
}

export type TicketCategory = "order_issue" | "activation" | "billing" | "general";
export type TicketStatus = "open" | "in_progress" | "answered" | "closed";

export interface TicketMessage {
    id: number;
    sender: "customer" | "admin";
    body: string;
    created_at: string;
}

export interface TicketRecord {
    id: number;
    ticket_code: string;
    customer_phone: string;
    tracking_code: string | null;
    subject: string;
    category: TicketCategory;
    status: TicketStatus;
    created_at: string;
    updated_at: string;
    messages: TicketMessage[];
}

export interface TicketCreatePayload {
    subject: string;
    category: TicketCategory;
    message: string;
    tracking_code?: string;
    customer_phone?: string;
}

export interface AccountDashboard {
    orders: Order[];
    inquiries: InquiryRecord[];
    tickets: TicketRecord[];
}

export interface ProductReview {
    id: number;
    product_slug: string;
    author_name: string;
    rating: number;
    comment: string;
    is_verified_purchase: boolean;
    admin_reply: string | null;
    created_at: string;
}

export interface ProductReviewsResponse {
    product_slug: string;
    count: number;
    average_rating: number;
    reviews: ProductReview[];
}

export interface ReviewCreatePayload {
    product_slug: string;
    author_name: string;
    rating: number;
    comment: string;
    tracking_code?: string;
}

export interface PaymentConfig {
    online_payment_enabled: boolean;
    provider: string;
    sandbox: boolean;
}

export interface CouponValidation {
    valid: boolean;
    code: string;
    discount_toman: number;
    final_amount: number;
    message: string;
}

export interface PaymentRequestPayload {
    product_slug?: string;
    product_name: string;
    amount_toman: number;
    customer_phone: string;
    activation_email?: string;
    coupon_code?: string;
    plan_label?: string;
}

export interface PaymentRequestResult {
    tracking_code: string;
    authority: string;
    payment_url: string;
    original_amount: number;
    discount_toman: number;
    final_amount: number;
}

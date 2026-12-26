import type { NextRouter } from "next/router";

interface FluxoTelemetryWindow extends Window {
  __FLUXO_TELEMETRY_INIT__?: boolean;
  __FLUXO_PRICES_MS__?: number;
}

interface NetworkInformation {
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
  saveData?: boolean;
}

const BEACON_URL = "/api/v1/telemetry/beacon";
const MAX_ERRORS_PER_LOAD = 8;

let sentErrors = 0;

function getNetworkInfo(): NetworkInformation | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (navigator as Navigator & { connection?: NetworkInformation }).connection;
}

function getConnectionType(): string | undefined {
  return getNetworkInfo()?.effectiveType;
}

function getDeviceLabel(): string {
  if (typeof window === "undefined") return "unknown";
  const isMobile = window.innerWidth <= 768;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Mac/i.test(ua)
        ? "macOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : "Other";
  return `${isMobile ? "mobile" : "desktop"}/${os}/${window.innerWidth}px`;
}

function sendBeacon(payload: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const ok = navigator.sendBeacon(BEACON_URL, body);
      if (ok) return;
    }
    fetch(BEACON_URL, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* Telemetry must never break UX */
  }
}

export function reportApiError(route: string, message: string): void {
  if (typeof window === "undefined" || sentErrors >= MAX_ERRORS_PER_LOAD) return;
  if (route.includes("/api/v1/telemetry")) return;
  sentErrors += 1;
  sendBeacon({
    kind: "error",
    route: window.location.pathname || "/",
    error: {
      source: "frontend_api",
      route: route.slice(0, 200),
      message: message.slice(0, 480),
      device: getDeviceLabel(),
      connection_type: getConnectionType(),
    },
  });
}

export function reportSlowApi(
  method: string,
  path: string,
  durationMs: number,
  httpStatus?: number,
): void {
  if (typeof window === "undefined" || sentErrors >= MAX_ERRORS_PER_LOAD) return;
  if (path.includes("/api/v1/telemetry")) return;
  sentErrors += 1;
  const cleanPath = path.split("?")[0].slice(0, 200);
  sendBeacon({
    kind: "error",
    route: cleanPath,
    error: {
      source: "frontend_slow_api",
      route: cleanPath,
      message: `${method.toUpperCase()} ${cleanPath} took ${Math.round(durationMs)}ms${httpStatus ? ` (HTTP ${httpStatus})` : ""}`.slice(0, 480),
      device: getDeviceLabel(),
      connection_type: getConnectionType(),
    },
  });
}

function clampMs(val: number | undefined): number | undefined {
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return undefined;
  return Math.min(120000, Math.round(val));
}

function diffMs(end: number | undefined, start: number | undefined): number | undefined {
  if (typeof end !== "number" || typeof start !== "number") return undefined;
  if (!Number.isFinite(end) || !Number.isFinite(start) || end <= 0 || start < 0) return undefined;
  if (end < start) return 0;
  return clampMs(end - start);
}

function shortenResourceUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.origin === window.location.origin) {
      return u.pathname.slice(0, 180);
    }
    return `${u.host}${u.pathname}`.slice(0, 180);
  } catch {
    return rawUrl.slice(0, 180);
  }
}

function collectSlowResources(): {
  topResources: Array<{
    name: string;
    initiator: string;
    duration_ms: number;
    wait_ms?: number;
    size_kb?: number;
  }>;
  totalTransferKb: number;
} {
  try {
    const entries = performance.getEntriesByType?.("resource") as PerformanceResourceTiming[] | undefined;
    if (!entries || !entries.length) return { topResources: [], totalTransferKb: 0 };
    let totalBytes = 0;
    const mapped: Array<{
      name: string;
      initiator: string;
      duration_ms: number;
      wait_ms?: number;
      size_kb?: number;
    }> = [];

    for (const r of entries) {
      if (!r.name || r.name.includes("/api/v1/telemetry")) continue;
      const bytes = r.transferSize || r.encodedBodySize || 0;
      totalBytes += bytes;
      const dur = clampMs(r.duration);
      if (dur === undefined || dur < 15) continue;
      const wait = r.responseStart > 0 && r.requestStart > 0 ? diffMs(r.responseStart, r.requestStart) : undefined;
      mapped.push({
        name: shortenResourceUrl(r.name),
        initiator: (r.initiatorType || "other").slice(0, 24),
        duration_ms: dur,
        wait_ms: wait,
        size_kb: bytes > 0 ? Math.max(1, Math.round(bytes / 1024)) : undefined,
      });
    }

    mapped.sort((a, b) => b.duration_ms - a.duration_ms);
    return {
      topResources: mapped.slice(0, 6),
      totalTransferKb: Math.round(totalBytes / 1024),
    };
  } catch {
    return { topResources: [], totalTransferKb: 0 };
  }
}

let documentRoute = '/';
export function reportInteraction({ name, value }: { name: string; value: number }) {
  if (process.env.NODE_ENV !== 'production' || !['CLS', 'INP'].includes(name)) return;
  const metric = name === 'CLS' ? { cls_milli: Math.round(value * 1000) } : { inp_ms: clampMs(value) };
  sendBeacon({ kind: 'vitals', route: documentRoute, vitals: {
    route: documentRoute, is_mobile: window.innerWidth <= 768, nav_type: 'interaction', ...metric,
  } });
}

export function initTelemetry(router: NextRouter): () => void {
  if (typeof window === "undefined") return () => undefined;
  const win = window as FluxoTelemetryWindow;
  if (win.__FLUXO_TELEMETRY_INIT__) return () => undefined;
  win.__FLUXO_TELEMETRY_INIT__ = true;

  const initialRoute = window.location.pathname || "/";
  documentRoute = initialRoute;
  let pageviewSent = false;
  let pvTimer: number | undefined;
  let pvIdle: number | undefined;
  const wIdle = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  const sendInitialPageview = () => {
    if (pageviewSent) return;
    pageviewSent = true;
    sendBeacon({ kind: "pageview", route: initialRoute });
  };
  const scheduleInitialPageview = () => {
    if (pageviewSent) return;
    if (typeof wIdle.requestIdleCallback === "function") {
      pvIdle = wIdle.requestIdleCallback(sendInitialPageview, { timeout: 1200 });
    } else {
      pvTimer = window.setTimeout(sendInitialPageview, 600);
    }
  };
  const pvFallbackTimer = window.setTimeout(sendInitialPageview, 3500);
  if (document.readyState === "complete") {
    scheduleInitialPageview();
  } else {
    window.addEventListener("load", scheduleInitialPageview, { once: true });
  }
  let routeStart: number | undefined;
  const startRoute = () => { routeStart = performance.now(); };
  router.events.on("routeChangeStart", startRoute);

  const onRouteChange = (url: string) => {
    const clean = (url || "/").split("?")[0].split("#")[0];
    sendBeacon({ kind: "pageview", route: clean });
    const started = routeStart;
    routeStart = undefined;
    if (started !== undefined) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (document.hidden) return;
      sendBeacon({ kind: "vitals", route: clean, vitals: {
        route: clean, is_mobile: window.innerWidth <= 768, nav_type: "client",
        route_ms: clampMs(performance.now() - started),
      } });
    }));
  };
  router.events.on("routeChangeComplete", onRouteChange);

  const onError = (event: ErrorEvent) => {
    if (sentErrors >= MAX_ERRORS_PER_LOAD) return;
    sentErrors += 1;
    sendBeacon({
      kind: "error",
      route: window.location.pathname || "/",
      error: {
        source: "frontend_js",
        route: window.location.pathname || "/",
        message: (event.message || "Script error").slice(0, 480),
        stack: event.error?.stack ? String(event.error.stack).slice(0, 1400) : undefined,
        device: getDeviceLabel(),
        connection_type: getConnectionType(),
      },
    });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    if (sentErrors >= MAX_ERRORS_PER_LOAD) return;
    sentErrors += 1;
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === "string"
          ? reason
          : "Unhandled promise rejection";
    sendBeacon({
      kind: "error",
      route: window.location.pathname || "/",
      error: {
        source: "frontend_promise",
        route: window.location.pathname || "/",
        message: msg.slice(0, 480),
        stack: reason instanceof Error && reason.stack ? String(reason.stack).slice(0, 1400) : undefined,
        device: getDeviceLabel(),
        connection_type: getConnectionType(),
      },
    });
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  let lcpMs: number | undefined;
  let fcpMs: number | undefined;
  let vitalsSent = false;
  const observers: PerformanceObserver[] = [];

  if (typeof PerformanceObserver !== "undefined") {
    try {
      const lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) lcpMs = last.startTime;
      });
      lcpObs.observe({ type: "largest-contentful-paint", buffered: true });
      observers.push(lcpObs);
    } catch {
      /* Unsupported browser */
    }
    try {
      const paintObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint") fcpMs = entry.startTime;
        }
      });
      paintObs.observe({ type: "paint", buffered: true });
      observers.push(paintObs);
    } catch {
      /* Unsupported browser */
    }
  }

  const flushVitals = () => {
    if (vitalsSent) return;
    vitalsSent = true;
    let ttfb: number | undefined;
    let domInteractive: number | undefined;
    let loadTotal: number | undefined;
    let redirectMs: number | undefined;
    let swMs: number | undefined;
    let dnsMs: number | undefined;
    let tcpMs: number | undefined;
    let tlsMs: number | undefined;
    let serverWaitMs: number | undefined;
    let downloadMs: number | undefined;
    let domParseMs: number | undefined;
    let protocol: string | undefined;
    let navType: string | undefined;
    let navTransferBytes = 0;

    try {
      const nav = performance.getEntriesByType?.("navigation")?.[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (nav) {
        protocol = nav.nextHopProtocol || undefined;
        navType = nav.type || undefined;
        navTransferBytes = nav.transferSize || nav.encodedBodySize || 0;
        redirectMs = diffMs(nav.redirectEnd, nav.redirectStart);
        swMs = nav.workerStart > 0 ? diffMs(nav.fetchStart, nav.workerStart) : 0;
        dnsMs = diffMs(nav.domainLookupEnd, nav.domainLookupStart);
        const tlsStart = nav.secureConnectionStart > 0 ? nav.secureConnectionStart : 0;
        tcpMs = tlsStart > 0
          ? diffMs(tlsStart, nav.connectStart)
          : diffMs(nav.connectEnd, nav.connectStart);
        tlsMs = tlsStart > 0 ? diffMs(nav.connectEnd, tlsStart) : 0;
        serverWaitMs = diffMs(nav.responseStart, nav.requestStart);
        downloadMs = diffMs(nav.responseEnd, nav.responseStart);
        domParseMs = diffMs(nav.domInteractive, nav.responseEnd);
        ttfb = clampMs(nav.responseStart);
        domInteractive = clampMs(nav.domInteractive);
        loadTotal = nav.loadEventEnd > 0 ? clampMs(nav.loadEventEnd) : undefined;
      }
    } catch {
      /* Optional */
    }

    const { topResources, totalTransferKb } = collectSlowResources();
    const net = getNetworkInfo();
    const totalKb = totalTransferKb + Math.round(navTransferBytes / 1024);

    sendBeacon({
      kind: "vitals",
      route: initialRoute,
      vitals: {
        route: initialRoute,
        is_mobile: window.innerWidth <= 768,
        device: getDeviceLabel(),
        connection_type: net?.effectiveType,
        protocol: protocol?.slice(0, 24),
        nav_type: navType?.slice(0, 24),
        rtt_ms: clampMs(net?.rtt),
        downlink_mbps:
          typeof net?.downlink === "number" && Number.isFinite(net.downlink)
            ? Math.round(net.downlink * 10) / 10
            : undefined,
        transfer_kb: totalKb > 0 ? totalKb : undefined,
        redirect_ms: redirectMs,
        sw_ms: swMs,
        dns_ms: dnsMs,
        tcp_ms: tcpMs,
        tls_ms: tlsMs,
        server_wait_ms: serverWaitMs,
        download_ms: downloadMs,
        dom_parse_ms: domParseMs,
        ttfb_ms: ttfb,
        fcp_ms: clampMs(fcpMs),
        lcp_ms: clampMs(lcpMs),
        dom_interactive_ms: domInteractive,
        load_total_ms: loadTotal,
        prices_api_ms: clampMs(win.__FLUXO_PRICES_MS__),
        slow_resources: topResources,
      },
    });
    observers.forEach((obs) => {
      try {
        obs.disconnect();
      } catch {
        /* ignore */
      }
    });
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") flushVitals();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const vitalsTimer = window.setTimeout(flushVitals, 5500);

  return () => {
    router.events.off("routeChangeStart", startRoute);
    router.events.off("routeChangeComplete", onRouteChange);
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("load", scheduleInitialPageview);
    window.clearTimeout(pvFallbackTimer);
    if (pvTimer !== undefined) window.clearTimeout(pvTimer);
    if (pvIdle !== undefined && typeof wIdle.cancelIdleCallback === "function") {
      wIdle.cancelIdleCallback(pvIdle);
    }
    window.clearTimeout(vitalsTimer);
    observers.forEach((obs) => {
      try {
        obs.disconnect();
      } catch {
        /* ignore */
      }
    });
  };
}

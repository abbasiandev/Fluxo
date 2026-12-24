import type { NextRouter } from "next/router";

interface FluxoTelemetryWindow extends Window {
  __FLUXO_TELEMETRY_INIT__?: boolean;
  __FLUXO_PRICES_MS__?: number;
}

const BEACON_URL = "/api/v1/telemetry/beacon";
const MAX_ERRORS_PER_LOAD = 5;

let sentErrors = 0;

function getConnectionType(): string | undefined {
  if (typeof navigator === "undefined") return undefined;
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string };
  };
  return nav.connection?.effectiveType;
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
      route: route.slice(0, 180),
      message: message.slice(0, 480),
      device: getDeviceLabel(),
      connection_type: getConnectionType(),
    },
  });
}

function clampMs(val: number | undefined): number | undefined {
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return undefined;
  return Math.min(120000, Math.round(val));
}

export function initTelemetry(router: NextRouter): () => void {
  if (typeof window === "undefined") return () => undefined;
  const win = window as FluxoTelemetryWindow;
  if (win.__FLUXO_TELEMETRY_INIT__) return () => undefined;
  win.__FLUXO_TELEMETRY_INIT__ = true;

  const initialRoute = window.location.pathname || "/";
  sendBeacon({ kind: "pageview", route: initialRoute });

  const onRouteChange = (url: string) => {
    const clean = (url || "/").split("?")[0].split("#")[0];
    sendBeacon({ kind: "pageview", route: clean });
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
    try {
      const nav = performance.getEntriesByType?.("navigation")?.[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (nav) {
        ttfb = nav.responseStart;
        domInteractive = nav.domInteractive;
        loadTotal = nav.loadEventEnd > 0 ? nav.loadEventEnd : undefined;
      }
    } catch {
      /* Optional */
    }
    sendBeacon({
      kind: "vitals",
      route: initialRoute,
      vitals: {
        route: initialRoute,
        is_mobile: window.innerWidth <= 768,
        connection_type: getConnectionType(),
        ttfb_ms: clampMs(ttfb),
        fcp_ms: clampMs(fcpMs),
        lcp_ms: clampMs(lcpMs),
        dom_interactive_ms: clampMs(domInteractive),
        load_total_ms: clampMs(loadTotal),
        prices_api_ms: clampMs(win.__FLUXO_PRICES_MS__),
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
  const vitalsTimer = window.setTimeout(flushVitals, 4500);

  return () => {
    router.events.off("routeChangeComplete", onRouteChange);
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    document.removeEventListener("visibilitychange", onVisibility);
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

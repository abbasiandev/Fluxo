import json
import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Request, Response, status
from pydantic import ValidationError

from app.schemas.schemas import TelemetryBeaconIn, TelemetryErrorIn, TelemetryVitalsIn
from app.services.telemetry import TelemetryService

router = APIRouter(prefix="/telemetry", tags=["telemetry"])

_RATE_WINDOW = 60
_RATE_MAX = 120
_RATE_LOCK = threading.Lock()
_hits: dict[str, deque[float]] = defaultdict(deque)


def _allow(client_ip: str) -> bool:
    now = time.monotonic()
    with _RATE_LOCK:
        bucket = _hits[client_ip]
        cutoff = now - _RATE_WINDOW
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= _RATE_MAX:
            return False
        bucket.append(now)
        return True


@router.post("/beacon", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
async def ingest_beacon(request: Request):
    client_ip = (
        request.headers.get("X-Real-IP")
        or request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        or (request.client.host if request.client else "unknown")
    )
    if not _allow(client_ip):
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    raw_body = await request.body()
    if not raw_body or len(raw_body) > 16384:
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    try:
        parsed = json.loads(raw_body.decode("utf-8", "ignore"))
        payload = TelemetryBeaconIn.model_validate(parsed)
    except (ValueError, ValidationError):
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    svc = TelemetryService()
    ua = request.headers.get("User-Agent", "")
    if payload.kind == "pageview":
        svc.record_pageview(payload.route, client_ip, ua)
    elif payload.kind == "vitals" and payload.vitals is not None:
        svc.record_vitals(
            TelemetryVitalsIn(
                **{
                    **payload.vitals.model_dump(),
                    "route": payload.vitals.route or payload.route,
                }
            )
        )
    elif payload.kind == "error" and payload.error is not None:
        svc.record_error(
            TelemetryErrorIn(
                **{
                    **payload.error.model_dump(),
                    "route": payload.error.route or payload.route,
                }
            )
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

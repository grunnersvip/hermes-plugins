"""Nous credits plugin backend — mounted at /api/plugins/nous-credits/.

Reuses Hermes's own portal-account resolver (get_nous_portal_account_info),
so token refresh, credential pools and caching all ride on the same code the
agent uses. Returns the remaining Nous Portal credit balance. No secrets ever
leave this process.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Optional

from fastapi import APIRouter, HTTPException

log = logging.getLogger(__name__)

router = APIRouter()

_CACHE_TTL_S = 60.0
_cache: dict[str, Any] = {"data": None, "at": 0.0}


def _num(value: Any) -> Optional[float]:
    return float(value) if isinstance(value, (int, float)) else None


@router.get("/credits")
async def credits() -> dict[str, Any]:
    now = time.monotonic()
    if _cache["data"] is not None and now - _cache["at"] < _CACHE_TTL_S:
        return _cache["data"]

    try:
        from hermes_cli.nous_account import get_nous_portal_account_info
        info = get_nous_portal_account_info(force_fresh=True)
    except Exception as exc:
        log.warning("nous credits fetch failed: %s", exc)
        raise HTTPException(status_code=502, detail=f"portal fetch failed: {exc}") from exc

    if not getattr(info, "logged_in", False) or getattr(info, "error", None):
        raise HTTPException(
            status_code=503,
            detail=f"not logged in to Nous Portal ({getattr(info, 'error', None) or 'no account'})",
        )

    sub = getattr(info, "subscription", None)
    access = getattr(info, "paid_service_access_info", None)
    sub_remaining = _num(getattr(sub, "credits_remaining", None))
    purchased = _num(getattr(access, "purchased_credits_remaining", None))
    rollover = _num(getattr(sub, "rollover_credits", None))
    monthly = _num(getattr(sub, "monthly_credits", None))

    total_usable = _num(getattr(access, "total_usable_credits", None))
    if total_usable is None:
        parts = [v for v in (sub_remaining, purchased, rollover) if v is not None]
        total_usable = round(sum(parts), 2) if parts else None

    remaining = total_usable if total_usable is not None else sub_remaining
    if remaining is None:
        raise HTTPException(status_code=502, detail="no credit fields in portal account payload")

    out = {
        "remaining": round(remaining, 2),
        "subscription": round(sub_remaining, 2) if sub_remaining is not None else None,
        "purchased": round(purchased, 2) if purchased is not None else None,
        "rollover": round(rollover, 2) if rollover is not None else None,
        "monthly": round(monthly, 2) if monthly is not None else None,
    }
    _cache["data"] = out
    _cache["at"] = now
    return out

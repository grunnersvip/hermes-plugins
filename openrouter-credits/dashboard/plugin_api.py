"""OpenRouter credits plugin backend — mounted at /api/plugins/openrouter-credits/.

Proxies GET https://openrouter.ai/api/v1/credits with the OPENROUTER_API_KEY
secret and returns the remaining balance. The key never leaves this process.
"""

from __future__ import annotations

import json
import logging
import os
import time
import urllib.request
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, HTTPException

log = logging.getLogger(__name__)

router = APIRouter()

_CREDITS_URL = "https://openrouter.ai/api/v1/credits"
_CACHE_TTL_S = 60.0
_cache: dict[str, Any] = {"data": None, "at": 0.0}


def _api_key() -> Optional[str]:
    key = os.environ.get("OPENROUTER_API_KEY")
    if key:
        return key.strip()
    try:
        from hermes_constants import get_hermes_home
        env_file = Path(get_hermes_home()) / ".env"
    except Exception:
        return None
    if not env_file.is_file():
        return None
    for line in env_file.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line.startswith("OPENROUTER_API_KEY="):
            return line.split("=", 1)[1].strip().strip("'\"") or None
    return None


@router.get("/credits")
async def credits() -> dict[str, Any]:
    now = time.monotonic()
    if _cache["data"] is not None and now - _cache["at"] < _CACHE_TTL_S:
        return _cache["data"]

    key = _api_key()
    if not key:
        raise HTTPException(status_code=503, detail="OPENROUTER_API_KEY not configured")

    try:
        req = urllib.request.Request(
            _CREDITS_URL, headers={"Authorization": f"Bearer {key}"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        log.warning("openrouter credits fetch failed: %s", exc)
        raise HTTPException(status_code=502, detail=f"credits fetch failed: {exc}") from exc

    data = raw.get("data") or {}
    total = data.get("total_credits")
    used = data.get("total_usage")
    if not isinstance(total, (int, float)) or not isinstance(used, (int, float)):
        raise HTTPException(status_code=502, detail="unexpected credits payload shape")

    remaining = round(total - used, 2)
    out = {
        "total": round(total, 2),
        "used": round(used, 2),
        "remaining": remaining,
    }
    _cache["data"] = out
    _cache["at"] = now
    return out
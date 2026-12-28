"""Subscription limits via Hermes's native Codex reader. Never returns credentials."""
import math
import threading
import time
from fastapi import APIRouter, HTTPException

router = APIRouter()
_lock = threading.Lock()
_cache = None
_cached_at = 0.0


def normalize(snapshot):
    out = {'plan': snapshot.plan, 'fetched_at': snapshot.fetched_at.isoformat(),
           'five_hour': None, 'weekly': None}
    for window in snapshot.windows:
        key = {'Session': 'five_hour', 'Weekly': 'weekly'}.get(window.label)
        used = window.used_percent
        if key and isinstance(used, (int, float)) and math.isfinite(used):
            out[key] = {'used_percent': max(0, min(100, used)),
                        'reset_at': window.reset_at.isoformat() if window.reset_at else None}
    return out


@router.get('/usage')
def usage():
    global _cache, _cached_at
    with _lock:
        if _cache is not None and time.monotonic() - _cached_at < 15:
            return _cache
        from agent.account_usage import fetch_account_usage
        snapshot = fetch_account_usage('openai-codex')
        if snapshot is None or snapshot.unavailable_reason:
            raise HTTPException(503, 'Subscription usage unavailable. Check your OpenAI Codex login in Hermes.')
        data = normalize(snapshot)
        if data['five_hour'] is None and data['weekly'] is None:
            raise HTTPException(502, 'OpenAI returned no subscription usage windows.')
        _cache, _cached_at = data, time.monotonic()
        return data

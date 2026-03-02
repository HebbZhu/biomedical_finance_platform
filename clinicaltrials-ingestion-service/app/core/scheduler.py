from __future__ import annotations

from collections.abc import Awaitable, Callable

try:
    from apscheduler.schedulers.asyncio import AsyncIOScheduler
except ImportError:  # pragma: no cover - dependency guard for degraded startup
    AsyncIOScheduler = None  # type: ignore[assignment]


def build_scheduler(
    task: Callable[[], Awaitable[None]],
    enabled: bool = True,
):
    if not enabled or AsyncIOScheduler is None:
        return None

    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(
        task,
        trigger="cron",
        hour=2,
        minute=0,
        id="clinicaltrials_daily_incremental_fetch",
        replace_existing=True,
    )
    return scheduler


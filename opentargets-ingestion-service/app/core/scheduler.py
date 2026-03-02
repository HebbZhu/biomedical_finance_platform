from __future__ import annotations

from collections.abc import Awaitable, Callable

try:
    from apscheduler.schedulers.asyncio import AsyncIOScheduler
except ImportError:  # pragma: no cover
    AsyncIOScheduler = None  # type: ignore[assignment]


def build_scheduler(task: Callable[[], Awaitable[None]], enabled: bool = True):
    if not enabled or AsyncIOScheduler is None:
        return None
    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(
        task,
        trigger="cron",
        day=1,
        hour=3,
        minute=0,
        id="opentargets_monthly_sync",
        replace_existing=True,
    )
    return scheduler


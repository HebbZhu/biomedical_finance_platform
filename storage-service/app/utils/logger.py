from __future__ import annotations

import logging

from app.core.config import get_settings


def get_logger(name: str) -> logging.Logger:
    settings = get_settings()
    if not logging.getLogger().handlers:
        logging.basicConfig(
            level=getattr(logging, settings.log_level.upper(), logging.INFO),
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        )
    return logging.getLogger(name)


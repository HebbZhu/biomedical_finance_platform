from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator, Optional

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings

try:
    from neo4j import GraphDatabase
except ImportError:  # pragma: no cover - dependency guard for degraded startup
    GraphDatabase = None  # type: ignore[assignment]


_async_session_factory: Optional[async_sessionmaker[AsyncSession]] = None
_neo4j_driver = None


def _get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _async_session_factory
    if _async_session_factory is None:
        settings = get_settings()
        engine = create_async_engine(
            settings.postgres_dsn,
            pool_pre_ping=True,
            future=True,
        )
        _async_session_factory = async_sessionmaker(
            engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _async_session_factory


@asynccontextmanager
async def get_async_session() -> AsyncIterator[AsyncSession]:
    session_factory = _get_session_factory()
    async with session_factory() as session:
        yield session


def get_neo4j_driver():
    global _neo4j_driver
    if _neo4j_driver is None:
        if GraphDatabase is None:
            raise RuntimeError("neo4j package is not installed")
        settings = get_settings()
        _neo4j_driver = GraphDatabase.driver(
            settings.neo4j_uri,
            auth=(settings.neo4j_user, settings.neo4j_password),
        )
    return _neo4j_driver


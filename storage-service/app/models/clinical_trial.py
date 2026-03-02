from __future__ import annotations

from datetime import datetime
import uuid
from typing import Optional

from sqlalchemy import DateTime, JSON, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ClinicalTrial(Base):
    __tablename__ = "clinical_trials"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    nct_id: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    brief_title: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    overall_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    phase: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    study_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    enrollment_count: Mapped[Optional[int]] = mapped_column(nullable=True)
    lead_sponsor: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    conditions: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    interventions: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    primary_outcomes: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    has_results: Mapped[bool] = mapped_column(default=False)
    last_update_post_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    raw_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )


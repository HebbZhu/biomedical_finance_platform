from __future__ import annotations

import logging
import time
import xml.etree.ElementTree as ET
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class PubMedClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.base_url = settings.pubmed_base_url.rstrip("/")
        self.timeout = settings.request_timeout_seconds
        self.max_retries = settings.request_max_retries
        self.backoff = settings.request_backoff_seconds
        self.session = requests.Session()

    def _get(self, url: str, params: dict[str, Any]) -> requests.Response:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self.session.get(url, params=params, timeout=self.timeout)
                response.raise_for_status()
                return response
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning("pubmed_request_failed attempt=%s error=%s", attempt, exc)
                if attempt < self.max_retries:
                    time.sleep(self.backoff * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error

    def search_articles_by_nctid(self, nct_id: str) -> list[dict[str, Any]]:
        search_url = f"{self.base_url}/esearch.fcgi"
        search_resp = self._get(
            search_url,
            {
                "db": "pubmed",
                "term": f"{nct_id}[SecondarySourceID]",
                "retmode": "json",
            },
        )
        id_list = (
            search_resp.json()
            .get("esearchresult", {})
            .get("idlist", [])
        )
        if not id_list:
            return []

        fetch_url = f"{self.base_url}/efetch.fcgi"
        fetch_resp = self._get(
            fetch_url,
            {
                "db": "pubmed",
                "id": ",".join(id_list),
                "retmode": "xml",
                "rettype": "abstract",
            },
        )
        return self._parse_efetch_xml(fetch_resp.text, nct_id)

    def _parse_efetch_xml(self, xml_text: str, nct_id: str) -> list[dict[str, Any]]:
        root = ET.fromstring(xml_text)
        rows: list[dict[str, Any]] = []
        for article in root.findall(".//PubmedArticle"):
            pmid = article.findtext(".//PMID")
            title = article.findtext(".//ArticleTitle")
            journal = article.findtext(".//Journal/Title")
            pub_year = article.findtext(".//PubDate/Year")
            abstract_parts = [
                (node.text or "").strip()
                for node in article.findall(".//Abstract/AbstractText")
                if (node.text or "").strip()
            ]
            authors = []
            for author in article.findall(".//Author"):
                fore = author.findtext("ForeName") or ""
                last = author.findtext("LastName") or ""
                full = " ".join(part for part in [fore, last] if part).strip()
                if full:
                    authors.append(full)

            if pmid:
                rows.append(
                    {
                        "pmid": pmid,
                        "nct_id": nct_id,
                        "title": title,
                        "journal": journal,
                        "pub_date": pub_year,
                        "abstract": "\n".join(abstract_parts),
                        "authors": authors,
                    }
                )
        return rows


"""
RAG-based compliance risk scanner.

Uses FAISS vector store to match uploaded document text against municipal codes.
If OpenAI API key is available, uses embeddings for semantic search.
Falls back to keyword-based matching when no API key is configured.
"""

import logging
import re
from dataclasses import dataclass

from app.data.municipal_codes import MUNICIPAL_CODES

logger = logging.getLogger(__name__)

# Lazy-loaded vector store
_vector_store = None
_use_ai = False


@dataclass
class ComplianceIssue:
    issue: str
    citation: str
    source_document: str
    document_reference: str
    confidence: float
    severity: str


def _init_vector_store():
    """Initialize FAISS vector store with municipal codes. Falls back to keyword matching."""
    global _vector_store, _use_ai

    try:
        from app.config import settings
        if not settings.openai_api_key:
            logger.info("No OpenAI API key configured, using keyword-based compliance matching")
            _use_ai = False
            return

        from langchain_openai import OpenAIEmbeddings
        from langchain_community.vectorstores import FAISS
        from langchain.schema import Document

        embeddings = OpenAIEmbeddings(
            openai_api_key=settings.openai_api_key,
            model="text-embedding-3-small",
        )

        documents = []
        for code in MUNICIPAL_CODES:
            doc = Document(
                page_content=code["text"],
                metadata={
                    "id": code["id"],
                    "title": code["title"],
                    "category": code["category"],
                    "code_reference": code["code_reference"],
                    "jurisdiction": code["jurisdiction"],
                },
            )
            documents.append(doc)

        _vector_store = FAISS.from_documents(documents, embeddings)
        _use_ai = True
        logger.info("FAISS vector store initialized with %d municipal codes", len(documents))

    except Exception as e:
        logger.warning("Failed to initialize AI vector store: %s. Using keyword matching.", e)
        _use_ai = False


def _keyword_scan(text: str, source_filename: str) -> list[ComplianceIssue]:
    """Keyword-based compliance scanning fallback."""
    issues = []
    text_lower = text.lower()

    # Define keyword triggers for each code category
    triggers = {
        "setbacks": ["setback", "property line", "yard", "building envelope"],
        "height": ["height", "stories", "story", "feet tall", "floor"],
        "parking": ["parking", "spaces", "garage", "stall"],
        "density": ["density", "units per acre", "dwelling units", "du/ac"],
        "fire_safety": ["fire", "corridor", "egress", "sprinkler", "exit", "emergency"],
        "open_space": ["open space", "landscap", "common area", "recreation"],
        "noise": ["noise", "decibel", "db", "acoustic", "sound"],
        "stormwater": ["stormwater", "drainage", "runoff", "impervious"],
        "affordable_housing": ["affordable", "inclusionary", "low income", "ami"],
        "environmental": ["ceqa", "environmental impact", "eir", "mitigat"],
        "traffic": ["traffic", "trip", "intersection", "level of service", "los"],
        "building_code": ["seismic", "structural", "lateral", "earthquake"],
        "accessibility": ["accessible", "ada", "disability", "wheelchair"],
    }

    triggered_categories = set()
    for category, keywords in triggers.items():
        for kw in keywords:
            if kw in text_lower:
                triggered_categories.add(category)
                break

    for code in MUNICIPAL_CODES:
        if code["category"] in triggered_categories:
            # Check for more specific matches
            code_keywords = code["text"].lower().split()
            # Count word overlap
            text_words = set(text_lower.split())
            overlap = len(set(code_keywords) & text_words)
            relevance = overlap / max(len(code_keywords), 1)

            if relevance > 0.05:  # At least 5% keyword overlap
                confidence = min(round(relevance * 3, 2), 0.95)
                severity = "high" if confidence > 0.6 else "medium" if confidence > 0.3 else "low"

                issues.append(ComplianceIssue(
                    issue=f"Potential compliance review needed: {code['title']}. "
                          f"Document content references topics covered by {code['code_reference']}.",
                    citation=code["text"],
                    source_document=source_filename,
                    document_reference=code["code_reference"],
                    confidence=confidence,
                    severity=severity,
                ))

    return issues


def _ai_scan(text: str, source_filename: str) -> list[ComplianceIssue]:
    """AI-powered semantic compliance scanning using RAG."""
    if _vector_store is None:
        _init_vector_store()
    if _vector_store is None:
        return _keyword_scan(text, source_filename)

    issues = []
    # Split text into chunks for searching
    chunk_size = 1500
    chunks = [text[i:i + chunk_size] for i in range(0, min(len(text), 15000), chunk_size)]

    seen_codes = set()
    for chunk in chunks:
        try:
            results = _vector_store.similarity_search_with_score(chunk, k=3)
            for doc, score in results:
                code_id = doc.metadata["id"]
                if code_id in seen_codes:
                    continue
                seen_codes.add(code_id)

                # FAISS L2 distance: lower = more similar
                confidence = max(0.1, min(0.95, 1.0 - (score / 2.0)))
                if confidence < 0.2:
                    continue

                severity = "high" if confidence > 0.7 else "medium" if confidence > 0.4 else "low"

                issues.append(ComplianceIssue(
                    issue=f"Potential compliance concern: {doc.metadata['title']}. "
                          f"Document content may conflict with requirements in {doc.metadata['code_reference']}.",
                    citation=doc.page_content,
                    source_document=source_filename,
                    document_reference=doc.metadata["code_reference"],
                    confidence=confidence,
                    severity=severity,
                ))
        except Exception as e:
            logger.warning("AI scan error for chunk: %s", e)
            continue

    return issues


def scan_document(text: str, source_filename: str) -> list[ComplianceIssue]:
    """
    Scan document text against municipal codes for compliance risks.
    Uses AI (FAISS + embeddings) if available, falls back to keyword matching.
    """
    if not text or len(text.strip()) < 50:
        return []

    if _use_ai:
        return _ai_scan(text, source_filename)
    else:
        return _keyword_scan(text, source_filename)


def scan_all_documents(
    documents: list[dict],
) -> list[ComplianceIssue]:
    """
    Scan multiple documents for compliance risks.

    Args:
        documents: list of dicts with 'filename' and 'extracted_text' keys.

    Returns:
        list of ComplianceIssue objects.
    """
    _init_vector_store()

    all_issues = []
    for doc in documents:
        text = doc.get("extracted_text", "")
        filename = doc.get("filename", "unknown")
        issues = scan_document(text, filename)
        all_issues.extend(issues)

    # Deduplicate by code reference + source document
    seen = set()
    unique_issues = []
    for issue in all_issues:
        key = (issue.document_reference, issue.source_document)
        if key not in seen:
            seen.add(key)
            unique_issues.append(issue)

    # Sort by confidence descending
    unique_issues.sort(key=lambda x: x.confidence, reverse=True)
    return unique_issues

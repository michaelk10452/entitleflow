"""File organization engine: categorization, duplicate detection, version detection."""

import hashlib
import os
import re
from pathlib import Path

from app.models.models import FileCategory

# Keyword-based categorization rules
CATEGORY_RULES: dict[FileCategory, list[str]] = {
    FileCategory.PLANS: [
        "site plan", "floor plan", "elevation", "grading plan", "landscape plan",
        "architectural", "civil", "structural", "mechanical", "electrical",
        "plumbing", "drainage", "utility", "demolition plan", "roof plan",
        "foundation", "framing", "building plan", "construction drawing",
        "layout", "blueprint", "schematic", "design drawing",
    ],
    FileCategory.REPORTS: [
        "traffic study", "traffic impact", "environmental impact", "eia",
        "geotechnical", "soils report", "phase i", "phase ii", "noise study",
        "acoustic", "arborist", "tree survey", "hydrology", "stormwater",
        "drainage report", "shadow study", "wind study", "view analysis",
        "parking study", "fiscal impact", "market study",
    ],
    FileCategory.LEGAL: [
        "deed", "title", "easement", "covenant", "agreement", "contract",
        "affidavit", "resolution", "ordinance", "permit", "license",
        "certificate", "zoning letter", "will serve", "notarized",
        "legal description", "survey", "plat", "lot line", "boundary",
    ],
    FileCategory.STUDIES: [
        "analysis", "assessment", "evaluation", "review", "investigation",
        "feasibility", "due diligence", "appraisal", "valuation",
        "compliance review", "code analysis", "zoning analysis",
        "biological", "cultural resource", "historical",
    ],
}


def compute_file_hash(file_path: str) -> str:
    """Compute SHA-256 hash of a file for duplicate detection."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            sha256.update(chunk)
    return sha256.hexdigest()


def categorize_file(filename: str, extracted_text: str | None = None) -> FileCategory:
    """Categorize a file based on filename and extracted text content."""
    search_text = filename.lower()
    if extracted_text:
        # Use first 2000 chars of text for categorization
        search_text += " " + extracted_text[:2000].lower()

    best_category = FileCategory.MISC
    best_score = 0

    for category, keywords in CATEGORY_RULES.items():
        score = sum(1 for kw in keywords if kw in search_text)
        if score > best_score:
            best_score = score
            best_category = category

    return best_category


def detect_version(filename: str) -> int:
    """Extract version number from filename if present."""
    # Match patterns like v2, V3, _v2, -v3, version2, rev3
    patterns = [
        r'[_\-\s]v(\d+)',
        r'[_\-\s]ver(?:sion)?[_\-\s]?(\d+)',
        r'[_\-\s]rev(?:ision)?[_\-\s]?(\d+)',
        r'[_\-\s]r(\d+)',
        r'\((\d+)\)',  # filename (2).pdf
    ]
    name_lower = filename.lower()
    for pattern in patterns:
        match = re.search(pattern, name_lower)
        if match:
            return int(match.group(1))
    return 1


def get_base_filename(filename: str) -> str:
    """Strip version info and extension to get base filename for grouping."""
    name = Path(filename).stem.lower()
    # Remove version patterns
    name = re.sub(r'[_\-\s]v\d+', '', name)
    name = re.sub(r'[_\-\s]ver(?:sion)?[_\-\s]?\d+', '', name)
    name = re.sub(r'[_\-\s]rev(?:ision)?[_\-\s]?\d+', '', name)
    name = re.sub(r'[_\-\s]r\d+', '', name)
    name = re.sub(r'\(\d+\)', '', name)
    # Normalize whitespace
    name = re.sub(r'[_\-\s]+', ' ', name).strip()
    return name


def find_duplicates_and_versions(
    files: list[dict],
) -> tuple[list[dict], list[dict]]:
    """
    Detect duplicates (same hash) and version conflicts (same base name, different versions).

    Args:
        files: list of dicts with keys: id, filename, file_hash, version

    Returns:
        (duplicates, version_conflicts)
    """
    # Duplicate detection by hash
    hash_groups: dict[str, list[dict]] = {}
    for f in files:
        h = f.get("file_hash")
        if h:
            hash_groups.setdefault(h, []).append(f)

    duplicates = []
    for h, group in hash_groups.items():
        if len(group) > 1:
            original = group[0]
            for dup in group[1:]:
                dup["duplicate_of"] = original["id"]
                duplicates.append(dup)

    # Version conflict detection by base filename
    name_groups: dict[str, list[dict]] = {}
    for f in files:
        base = get_base_filename(f["filename"])
        name_groups.setdefault(base, []).append(f)

    version_conflicts = []
    for base, group in name_groups.items():
        if len(group) > 1:
            versions = sorted(group, key=lambda x: x.get("version", 1))
            if len(set(v.get("version", 1) for v in versions)) > 1:
                version_conflicts.append({
                    "base_filename": base,
                    "files": [{"id": f["id"], "filename": f["filename"], "version": f["version"]} for f in versions],
                    "latest_version": versions[-1]["version"],
                })

    return duplicates, version_conflicts

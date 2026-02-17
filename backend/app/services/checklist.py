"""Checklist readiness scoring engine."""

from app.models.models import ProjectType, ChecklistStatus, FileCategory

# Required documents per project type
REQUIREMENTS: dict[str, list[dict[str, str]]] = {
    "common": [
        {"name": "Site Plan", "category": "plans"},
        {"name": "Project Description / Narrative", "category": "reports"},
        {"name": "Title Report", "category": "legal"},
        {"name": "Legal Description / Survey", "category": "legal"},
        {"name": "Environmental Assessment", "category": "studies"},
        {"name": "Traffic Impact Study", "category": "reports"},
        {"name": "Geotechnical Report", "category": "reports"},
        {"name": "Utility Will-Serve Letters", "category": "legal"},
        {"name": "Stormwater Management Plan", "category": "plans"},
        {"name": "Grading Plan", "category": "plans"},
    ],
    ProjectType.MULTIFAMILY: [
        {"name": "Floor Plans (All Levels)", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Landscape Plan", "category": "plans"},
        {"name": "Parking Study", "category": "reports"},
        {"name": "Noise Study / Acoustic Report", "category": "studies"},
        {"name": "Shadow Study", "category": "studies"},
        {"name": "Open Space Calculations", "category": "reports"},
        {"name": "Affordable Housing Compliance", "category": "legal"},
    ],
    ProjectType.COMMERCIAL: [
        {"name": "Floor Plans", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Landscape Plan", "category": "plans"},
        {"name": "Parking Study", "category": "reports"},
        {"name": "Signage Plan", "category": "plans"},
        {"name": "Loading / Delivery Plan", "category": "plans"},
    ],
    ProjectType.MIXED_USE: [
        {"name": "Floor Plans (All Levels)", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Landscape Plan", "category": "plans"},
        {"name": "Parking Study", "category": "reports"},
        {"name": "Noise Study / Acoustic Report", "category": "studies"},
        {"name": "Shadow Study", "category": "studies"},
        {"name": "Retail / Commercial Use Plan", "category": "plans"},
        {"name": "Affordable Housing Compliance", "category": "legal"},
    ],
    ProjectType.INDUSTRIAL: [
        {"name": "Floor Plans", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Loading / Delivery Plan", "category": "plans"},
        {"name": "Phase I Environmental Site Assessment", "category": "studies"},
        {"name": "Air Quality Assessment", "category": "studies"},
        {"name": "Hazardous Materials Plan", "category": "reports"},
    ],
    ProjectType.RESIDENTIAL: [
        {"name": "Floor Plans", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Landscape Plan", "category": "plans"},
        {"name": "Tentative Tract / Parcel Map", "category": "plans"},
        {"name": "CC&Rs (Draft)", "category": "legal"},
    ],
    ProjectType.RETAIL: [
        {"name": "Floor Plans", "category": "plans"},
        {"name": "Building Elevations", "category": "plans"},
        {"name": "Landscape Plan", "category": "plans"},
        {"name": "Parking Study", "category": "reports"},
        {"name": "Signage Plan", "category": "plans"},
    ],
}

# Keywords to match files to requirements
REQUIREMENT_KEYWORDS: dict[str, list[str]] = {
    "Site Plan": ["site plan", "site layout"],
    "Project Description / Narrative": ["project description", "narrative", "project summary"],
    "Title Report": ["title report", "title commitment", "preliminary title"],
    "Legal Description / Survey": ["legal description", "alta survey", "boundary survey", "land survey"],
    "Environmental Assessment": ["environmental assessment", "ceqa", "nepa", "environmental impact", "eia", "eir"],
    "Traffic Impact Study": ["traffic impact", "traffic study", "transportation impact"],
    "Geotechnical Report": ["geotechnical", "geotech", "soils report", "soil investigation"],
    "Utility Will-Serve Letters": ["will serve", "utility letter", "water letter", "sewer letter"],
    "Stormwater Management Plan": ["stormwater", "storm water", "drainage plan", "swppp"],
    "Grading Plan": ["grading plan", "grading drawing"],
    "Floor Plans (All Levels)": ["floor plan", "floor layout"],
    "Floor Plans": ["floor plan", "floor layout"],
    "Building Elevations": ["elevation", "building elevation", "exterior elevation"],
    "Landscape Plan": ["landscape plan", "landscape drawing", "planting plan"],
    "Parking Study": ["parking study", "parking analysis", "parking calculation"],
    "Noise Study / Acoustic Report": ["noise study", "acoustic report", "sound study"],
    "Shadow Study": ["shadow study", "shadow analysis", "shade study"],
    "Open Space Calculations": ["open space", "common area calculation"],
    "Affordable Housing Compliance": ["affordable housing", "inclusionary", "below market rate"],
    "Signage Plan": ["signage plan", "sign program"],
    "Loading / Delivery Plan": ["loading plan", "delivery plan", "truck routing"],
    "Tentative Tract / Parcel Map": ["tentative map", "tract map", "parcel map"],
    "CC&Rs (Draft)": ["cc&r", "covenants", "conditions and restrictions"],
    "Phase I Environmental Site Assessment": ["phase i", "phase 1", "esa"],
    "Air Quality Assessment": ["air quality", "aqmd", "emissions"],
    "Hazardous Materials Plan": ["hazardous material", "hazmat", "chemical storage"],
    "Retail / Commercial Use Plan": ["retail plan", "commercial use", "tenant mix"],
}


def get_requirements_for_project(project_type: str) -> list[dict[str, str]]:
    """Get the full checklist of required documents for a project type."""
    reqs = list(REQUIREMENTS["common"])
    type_specific = REQUIREMENTS.get(project_type, [])
    reqs.extend(type_specific)
    return reqs


def match_file_to_requirement(
    filename: str,
    extracted_text: str | None,
    requirement_name: str,
) -> bool:
    """Check if a file matches a checklist requirement."""
    keywords = REQUIREMENT_KEYWORDS.get(requirement_name, [requirement_name.lower().split()])

    search_text = filename.lower()
    if extracted_text:
        search_text += " " + extracted_text[:3000].lower()

    for kw in keywords:
        if isinstance(kw, str) and kw in search_text:
            return True
    return False


def compute_readiness_score(
    checklist: list[dict],
) -> float:
    """Compute readiness score from 0-100 based on checklist completion."""
    if not checklist:
        return 0.0

    total = len(checklist)
    complete = sum(1 for item in checklist if item["status"] == ChecklistStatus.COMPLETE)
    needs_review = sum(1 for item in checklist if item["status"] == ChecklistStatus.NEEDS_REVIEW)

    # Complete items count fully, needs_review items count as half
    score = ((complete + needs_review * 0.5) / total) * 100
    return round(score, 1)

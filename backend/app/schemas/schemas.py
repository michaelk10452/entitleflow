from datetime import datetime
from pydantic import BaseModel

from app.models.models import ProjectType, FileCategory, ChecklistStatus


# --- Project Schemas ---

class ProjectCreate(BaseModel):
    name: str
    location_city: str
    location_state: str
    project_type: ProjectType


class ProjectResponse(BaseModel):
    id: str
    name: str
    location_city: str
    location_state: str
    project_type: ProjectType
    readiness_score: float | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProjectDetail(ProjectResponse):
    files: list["FileResponse"]
    checklist_items: list["ChecklistItemResponse"]
    compliance_findings: list["ComplianceFindingResponse"]


# --- File Schemas ---

class FileResponse(BaseModel):
    id: str
    project_id: str
    filename: str
    original_filename: str
    category: FileCategory
    file_size: int
    version: int
    is_duplicate: bool
    duplicate_of: str | None
    uploaded_at: datetime

    model_config = {"from_attributes": True}


class FileUploadResult(BaseModel):
    files: list[FileResponse]
    duplicates_detected: int
    categories_assigned: dict[str, int]


# --- Checklist Schemas ---

class ChecklistItemResponse(BaseModel):
    id: str
    project_id: str
    requirement_name: str
    category: str
    status: ChecklistStatus
    matched_file_id: str | None
    notes: str | None

    model_config = {"from_attributes": True}


# --- Compliance Schemas ---

class ComplianceFindingResponse(BaseModel):
    id: str
    project_id: str
    issue: str
    citation: str
    source_document: str | None
    document_reference: str | None
    confidence: float
    severity: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Readiness Report ---

class ReadinessReport(BaseModel):
    project_id: str
    project_name: str
    readiness_score: float
    total_requirements: int
    complete_count: int
    missing_count: int
    needs_review_count: int
    checklist: list[ChecklistItemResponse]
    compliance_findings: list[ComplianceFindingResponse]
    organization_issues: "OrganizationIssues"


class OrganizationIssues(BaseModel):
    duplicate_files: list[FileResponse]
    version_conflicts: list[dict]
    total_files: int
    categorized_files: dict[str, int]

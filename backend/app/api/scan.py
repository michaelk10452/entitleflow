"""Readiness scan API endpoints — the core feature."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.models import (
    Project, ProjectFile, ChecklistItem, ComplianceFinding, ChecklistStatus,
)
from app.schemas.schemas import ReadinessReport, ChecklistItemResponse, ComplianceFindingResponse, OrganizationIssues, FileResponse
from app.services.checklist import (
    get_requirements_for_project,
    match_file_to_requirement,
    compute_readiness_score,
)
from app.services.compliance_scanner import scan_all_documents
from app.services.file_organizer import find_duplicates_and_versions

router = APIRouter(prefix="/projects/{project_id}/scan", tags=["scan"])


@router.post("", response_model=ReadinessReport)
def run_readiness_scan(project_id: str, db: Session = Depends(get_db)):
    """
    Run a full readiness scan on a project:
    1. Document completeness check against checklist
    2. Compliance risk scan using RAG
    3. Organization issue detection
    """
    project = (
        db.query(Project)
        .options(joinedload(Project.files))
        .filter(Project.id == project_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if not project.files:
        raise HTTPException(status_code=400, detail="No files uploaded. Upload files before scanning.")

    # --- Step 1: Checklist completeness ---

    # Clear previous checklist items
    db.query(ChecklistItem).filter(ChecklistItem.project_id == project_id).delete()
    db.query(ComplianceFinding).filter(ComplianceFinding.project_id == project_id).delete()

    requirements = get_requirements_for_project(project.project_type)
    checklist_items = []

    for req in requirements:
        matched_file = None
        status = ChecklistStatus.MISSING

        for f in project.files:
            if f.is_duplicate:
                continue
            if match_file_to_requirement(f.original_filename, f.extracted_text, req["name"]):
                matched_file = f
                # If file has extracted text, it's complete; otherwise needs review
                if f.extracted_text and len(f.extracted_text.strip()) > 100:
                    status = ChecklistStatus.COMPLETE
                else:
                    status = ChecklistStatus.NEEDS_REVIEW
                break

        item = ChecklistItem(
            project_id=project_id,
            requirement_name=req["name"],
            category=req["category"],
            status=status,
            matched_file_id=matched_file.id if matched_file else None,
            notes=f"Matched to: {matched_file.original_filename}" if matched_file else None,
        )
        db.add(item)
        checklist_items.append(item)

    # Compute readiness score
    score = compute_readiness_score([{"status": i.status} for i in checklist_items])
    project.readiness_score = score

    # --- Step 2: Compliance risk scan ---
    documents = [
        {"filename": f.original_filename, "extracted_text": f.extracted_text or ""}
        for f in project.files
        if f.extracted_text and not f.is_duplicate
    ]

    compliance_issues = scan_all_documents(documents)

    findings = []
    for issue in compliance_issues:
        finding = ComplianceFinding(
            project_id=project_id,
            issue=issue.issue,
            citation=issue.citation,
            source_document=issue.source_document,
            document_reference=issue.document_reference,
            confidence=issue.confidence,
            severity=issue.severity,
        )
        db.add(finding)
        findings.append(finding)

    db.commit()

    # Refresh all items
    for item in checklist_items:
        db.refresh(item)
    for finding in findings:
        db.refresh(finding)
    db.refresh(project)

    # --- Step 3: Organization issues ---
    file_dicts = [
        {
            "id": f.id,
            "filename": f.original_filename,
            "file_hash": f.file_hash,
            "version": f.version,
        }
        for f in project.files
    ]
    duplicates_raw, version_conflicts = find_duplicates_and_versions(file_dicts)

    duplicate_files = [f for f in project.files if f.is_duplicate]

    # Build categorized file counts
    categorized = {}
    for f in project.files:
        cat = f.category
        categorized[cat] = categorized.get(cat, 0) + 1

    # Compute counts
    complete_count = sum(1 for i in checklist_items if i.status == ChecklistStatus.COMPLETE)
    missing_count = sum(1 for i in checklist_items if i.status == ChecklistStatus.MISSING)
    needs_review_count = sum(1 for i in checklist_items if i.status == ChecklistStatus.NEEDS_REVIEW)

    return ReadinessReport(
        project_id=project.id,
        project_name=project.name,
        readiness_score=score,
        total_requirements=len(checklist_items),
        complete_count=complete_count,
        missing_count=missing_count,
        needs_review_count=needs_review_count,
        checklist=[ChecklistItemResponse.model_validate(i) for i in checklist_items],
        compliance_findings=[ComplianceFindingResponse.model_validate(f) for f in findings],
        organization_issues=OrganizationIssues(
            duplicate_files=[FileResponse.model_validate(f) for f in duplicate_files],
            version_conflicts=version_conflicts,
            total_files=len(project.files),
            categorized_files=categorized,
        ),
    )

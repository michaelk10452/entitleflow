"""File upload and management API endpoints."""

import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.models import Project, ProjectFile
from app.schemas.schemas import FileResponse, FileUploadResult
from app.services.file_organizer import (
    compute_file_hash,
    categorize_file,
    detect_version,
)
from app.services.pdf_extractor import extract_text_from_pdf

router = APIRouter(prefix="/projects/{project_id}/files", tags=["files"])


@router.get("", response_model=list[FileResponse])
def list_files(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project.files


@router.post("", response_model=FileUploadResult)
async def upload_files(
    project_id: str,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Ensure upload directory exists
    project_dir = os.path.join(settings.upload_dir, project_id)
    os.makedirs(project_dir, exist_ok=True)

    uploaded_files = []
    duplicates_detected = 0
    categories: dict[str, int] = {}

    # Get existing file hashes for duplicate detection
    existing_hashes = {f.file_hash: f.id for f in project.files if f.file_hash}

    for upload_file in files:
        # Save file to disk
        file_id = str(uuid.uuid4())
        ext = os.path.splitext(upload_file.filename or "")[1]
        stored_filename = f"{file_id}{ext}"
        file_path = os.path.join(project_dir, stored_filename)

        content = await upload_file.read()
        with open(file_path, "wb") as f:
            f.write(content)

        file_size = len(content)
        file_hash = compute_file_hash(file_path)

        # Check for duplicates
        is_duplicate = file_hash in existing_hashes
        duplicate_of = existing_hashes.get(file_hash) if is_duplicate else None
        if is_duplicate:
            duplicates_detected += 1

        # Extract text from PDFs
        extracted_text = None
        if ext.lower() == ".pdf":
            extracted_text = extract_text_from_pdf(file_path)

        # Categorize file
        category = categorize_file(upload_file.filename or "", extracted_text)
        categories[category.value] = categories.get(category.value, 0) + 1

        # Detect version
        version = detect_version(upload_file.filename or "")

        # Create database record
        db_file = ProjectFile(
            id=file_id,
            project_id=project_id,
            filename=stored_filename,
            original_filename=upload_file.filename or "unknown",
            category=category,
            file_size=file_size,
            file_hash=file_hash,
            version=version,
            is_duplicate=is_duplicate,
            duplicate_of=duplicate_of,
            extracted_text=extracted_text,
        )
        db.add(db_file)
        uploaded_files.append(db_file)

        # Track hash for subsequent files in this batch
        if not is_duplicate:
            existing_hashes[file_hash] = file_id

    db.commit()
    for f in uploaded_files:
        db.refresh(f)

    return FileUploadResult(
        files=uploaded_files,
        duplicates_detected=duplicates_detected,
        categories_assigned=categories,
    )


@router.delete("/{file_id}", status_code=204)
def delete_file(project_id: str, file_id: str, db: Session = Depends(get_db)):
    db_file = (
        db.query(ProjectFile)
        .filter(ProjectFile.id == file_id, ProjectFile.project_id == project_id)
        .first()
    )
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")

    # Remove physical file
    file_path = os.path.join(settings.upload_dir, project_id, db_file.filename)
    if os.path.exists(file_path):
        os.remove(file_path)

    db.delete(db_file)
    db.commit()

"""Initialize the database — create all tables."""

from app.database import engine, Base
from app.models.models import Project, ProjectFile, ChecklistItem, ComplianceFinding  # noqa: F401


def init():
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully.")


if __name__ == "__main__":
    init()

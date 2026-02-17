from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://postgres:postgres@localhost:5432/entitleflow"
    upload_dir: str = "uploads"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    max_upload_size_mb: int = 50

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()

"""Application configuration using pydantic-settings."""

from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./algotrade.db"
    REDIS_URL: str = "redis://localhost:6379"
    SECRET_KEY: str = "super-secret-key-change-in-production-algotrade-ml-2024"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    ALPHA_VANTAGE_API_KEY: str = "demo"

    class Config:
        env_file = ".env"


settings = Settings()

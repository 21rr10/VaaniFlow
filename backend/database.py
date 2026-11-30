from sqlmodel import SQLModel, Field, create_engine, Session
from typing import Optional
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./vaaniflow.db")
engine = create_engine(DATABASE_URL, echo=False)


def get_session():
    with Session(engine) as session:
        yield session


def create_db_and_tables():
    SQLModel.metadata.create_all(engine)

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from strawberry.fastapi import GraphQLRouter
from sqlalchemy.orm import Session
from .database import Base, engine, get_db
from .graphql_schema import schema
from .config import CORS_ORIGINS

app = FastAPI(title="Release Checklist API", version="1.0.0", description="GraphQL API for managing software releases")
@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)

app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True, allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["*"])

def get_context(db: Session = Depends(get_db)):
    return {"db": db}

app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")

@app.get("/health")
def health():
    return {"status": "ok", "service": "release-checklist-api"}

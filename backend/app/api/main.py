from fastapi import APIRouter
from app.api.routes import auth, users, documents, search, chat, api_keys, public_widget, usage, super_admin, analytics, evaluation

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(search.router, prefix="/search", tags=["search"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(api_keys.router, prefix="/apikeys", tags=["api_keys"])
api_router.include_router(public_widget.router, prefix="/public/widget", tags=["public_widget"])
api_router.include_router(usage.router, prefix="/usage", tags=["usage"])
api_router.include_router(super_admin.router, prefix="/super-admin", tags=["super_admin"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(evaluation.router, prefix="/evaluations", tags=["evaluations"])


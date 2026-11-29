"""Gathers the CRM's routers. Each module adds its own here."""

from fastapi import APIRouter

from backend.crm import meta
from backend.crm.activities.router import router as activities_router
from backend.crm.contacts.router import router as contacts_router
from backend.crm.dashboard.router import router as dashboard_router
from backend.crm.deals.router import router as deals_router
from backend.crm.organizations.router import router as organizations_router
from backend.crm.search.router import router as search_router

router = APIRouter()
router.include_router(meta.router)
router.include_router(organizations_router)
router.include_router(contacts_router)
router.include_router(deals_router)
router.include_router(activities_router)
router.include_router(dashboard_router)
router.include_router(search_router)

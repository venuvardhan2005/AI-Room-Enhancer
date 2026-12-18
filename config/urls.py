from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from .api_views import (
    health_check_api,
    protected_media_api,
    get_user,
    login_api,
    register_api,
    logout_api,
    dashboard_api,
    upload_room_api,
    upload_status_api,
    result_detail_api,
    submit_feedback_api,
    # Feature endpoints
    design_variations_api,
    budget_breakdown_api,
    saved_designs_api,
    saved_design_detail_api,
    furniture_recommendations_api,
)
from dashboard.views import landing_view

urlpatterns = [
    # ── Admin ──
    path("admin/", admin.site.urls),

    # ── Health Check ──
    path("api/health/", health_check_api, name="api-health"),

    # ── Ownership-Protected Media Access ──
    path("api/media/<path:file_path>", protected_media_api, name="api-media"),

    # ── Auth API ──
    path("api/auth/user/",     get_user,      name="api-user"),
    path("api/auth/login/",    login_api,     name="api-login"),
    path("api/auth/register/", register_api,  name="api-register"),
    path("api/auth/logout/",   logout_api,    name="api-logout"),

    # ── Dashboard API ──
    path("api/dashboard/", dashboard_api, name="api-dashboard"),

    # ── Redesign API ──
    path("api/redesign/upload/",                             upload_room_api,     name="api-upload"),
    path("api/redesign/upload/<int:upload_pk>/status/",      upload_status_api,   name="api-upload-status"),
    path("api/redesign/result/<int:pk>/",                    result_detail_api,   name="api-result-detail"),
    path("api/redesign/result/<int:pk>/feedback/",           submit_feedback_api, name="api-result-feedback"),

    # ── Feature 1 & 2 — Design Variations ──
    path("api/redesign/upload/<int:upload_pk>/variations/", design_variations_api, name="api-variations"),

    # ── Feature 3 — Budget Breakdown ──
    path("api/redesign/upload/<int:upload_pk>/budget-breakdown/", budget_breakdown_api, name="api-budget-breakdown"),

    # ── Feature 4 — Saved Designs ──
    path("api/saved-designs/",            saved_designs_api,       name="api-saved-designs"),
    path("api/saved-designs/<int:saved_pk>/", saved_design_detail_api, name="api-saved-design-detail"),

    # ── Feature 5 — Furniture Recommendations ──
    path("api/redesign/upload/<int:upload_pk>/furniture/", furniture_recommendations_api, name="api-furniture"),

    # ── Legacy Django template views ──
    path("",           landing_view, name="landing"),
    path("accounts/",  include(("accounts.urls",  "accounts"),  namespace="accounts")),
    path("redesign/",  include(("redesign.urls",  "redesign"),  namespace="redesign")),
    path("dashboard/", include(("dashboard.urls", "dashboard"), namespace="dashboard")),
]

if settings.DEBUG and not getattr(settings, "USE_SUPABASE_STORAGE", False):
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

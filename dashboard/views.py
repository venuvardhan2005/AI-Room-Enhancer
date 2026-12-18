from django.contrib.auth.decorators import login_required
from django.http import HttpRequest, HttpResponse
from django.shortcuts import render

from redesign.models import Feedback, RedesignResult, RoomUpload

def landing_view(request: HttpRequest) -> HttpResponse:
    return render(request, "landing.html")


@login_required
def home_view(request: HttpRequest) -> HttpResponse:
    recent_uploads = (
        RoomUpload.objects.filter(user=request.user)
        .select_related("result")
        .order_by("-created_at")[:6]
    )
    recent_feedback = (
        Feedback.objects.filter(user=request.user)
        .select_related("redesign", "redesign__room_upload")
        .order_by("-created_at")[:5]
    )
    total_redesigns = RoomUpload.objects.filter(user=request.user).count()
    completed_redesigns = RoomUpload.objects.filter(
        user=request.user, status=RoomUpload.STATUS_COMPLETED
    ).count()

    context = {
        "recent_uploads": recent_uploads,
        "recent_feedback": recent_feedback,
        "total_redesigns": total_redesigns,
        "completed_redesigns": completed_redesigns,
    }
    return render(request, "dashboard/home.html", context)

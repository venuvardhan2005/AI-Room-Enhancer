import logging
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import HttpRequest, HttpResponse
from django.shortcuts import get_object_or_404, redirect, render


from .ai_service import generate_room_redesign
from .forms import FeedbackForm, RoomUploadForm
from .models import AIPromptHistory, Feedback, GeneratedDesign, RedesignResult, RoomUpload


@login_required
def upload_room_view(request: HttpRequest) -> HttpResponse:
    logger = logging.getLogger(__name__)

    if request.method == "POST":
        form = RoomUploadForm(request.POST, request.FILES)
        if form.is_valid():
            room_upload: RoomUpload = form.save(commit=False)
            room_upload.user = request.user
            room_upload.status = RoomUpload.STATUS_PROCESSING
            room_upload.save()

            style = room_upload.style
            budget_range = room_upload.budget_range
            user_ideas = room_upload.custom_ideas or ""
            budget_label = dict(room_upload.BUDGET_CHOICES).get(budget_range, "")
            budget_clause = f" within a budget of {budget_label}" if budget_label else ""
            prompt = (
                f"Redesign this room in {style} interior design style{budget_clause} with "
                f"{user_ideas}, realistic lighting, high-quality modern interior."
            )

            try:
                redesigned_rel_path, metadata = generate_room_redesign(
                    image_path=room_upload.original_image,
                    prompt=prompt,
                    style=style,
                    user_ideas=user_ideas,
                    budget_range=budget_range,
                    room_type=room_upload.room_type,
                )
                prompt = metadata.get("prompt", prompt)
                room_upload.status = RoomUpload.STATUS_COMPLETED
                room_upload.save(update_fields=["status"])

                result = RedesignResult.objects.create(
                    room_upload=room_upload,
                    redesigned_image=redesigned_rel_path,
                    prompt_text=prompt,
                    ai_model_name=metadata.get("engine", ""),
                )
                GeneratedDesign.objects.get_or_create(
                    room_upload=room_upload,
                    variation_num=1,
                    defaults={
                        "generated_image": result.redesigned_image.name,
                        "design_description": "AI-Powered Redesign",
                        "ai_model_name": result.ai_model_name,
                        "prompt_text": prompt,
                    },
                )

                AIPromptHistory.objects.create(
                    user=request.user,
                    room_upload=room_upload,
                    style=style,
                    budget_range=budget_range,
                    user_ideas=user_ideas,
                    prompt=prompt,
                    response_metadata=metadata,
                )

                messages.success(
                    request,
                    "Your AI room redesign is ready! Scroll down to see the result.",
                )
                return redirect("redesign:detail", pk=result.pk)
            except Exception as exc:
                logger.exception("Failed to generate AI redesign for RoomUpload id=%s", room_upload.pk)
                room_upload.status = RoomUpload.STATUS_FAILED
                room_upload.save(update_fields=["status"])
                messages.error(
                    request,
                    "Something went wrong while generating the redesign. Please try again.",
                )
    else:
        form = RoomUploadForm()

    return render(request, "redesign/upload.html", {"form": form})


@login_required
def redesign_detail_view(request: HttpRequest, pk: int) -> HttpResponse:
    result = get_object_or_404(
        RedesignResult.objects.select_related("room_upload", "room_upload__user"),
        pk=pk,
        room_upload__user=request.user,
    )
    feedback_form = FeedbackForm()
    feedback_list = result.feedback.select_related("user").order_by("-created_at")
    return render(
        request,
        "redesign/detail.html",
        {
            "result": result,
            "feedback_form": feedback_form,
            "feedback_list": feedback_list,
        },
    )


@login_required
def submit_feedback_view(request: HttpRequest, pk: int) -> HttpResponse:
    result = get_object_or_404(
        RedesignResult.objects.select_related("room_upload", "room_upload__user"),
        pk=pk,
        room_upload__user=request.user,
    )
    if request.method == "POST":
        form = FeedbackForm(request.POST)
        if form.is_valid():
            feedback: Feedback = form.save(commit=False)
            feedback.user = request.user
            feedback.redesign = result
            feedback.save()
            messages.success(request, "Thank you for your feedback!")
        else:
            messages.error(request, "Could not submit feedback. Please correct the errors.")
    return redirect("dashboard:home")

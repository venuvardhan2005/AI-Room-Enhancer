from django.contrib import admin

from .models import AIPromptHistory, Feedback, RedesignResult, RoomUpload


@admin.register(RoomUpload)
class RoomUploadAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "style", "status", "created_at")
    list_filter = ("style", "status", "created_at")
    search_fields = ("user__username",)


@admin.register(RedesignResult)
class RedesignResultAdmin(admin.ModelAdmin):
    list_display = ("id", "room_upload", "ai_model_name", "created_at")
    search_fields = ("room_upload__user__username", "ai_model_name")


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "redesign", "rating", "created_at")
    list_filter = ("rating", "created_at")
    search_fields = ("user__username", "comment")


@admin.register(AIPromptHistory)
class AIPromptHistoryAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "style", "created_at")
    list_filter = ("style", "created_at")
    search_fields = ("user__username", "prompt")

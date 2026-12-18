from django.conf import settings
from django.db import models


class RoomUpload(models.Model):
    STYLE_MODERN = "modern"
    STYLE_MINIMALIST = "minimalist"
    STYLE_LUXURY = "luxury"
    STYLE_SCANDINAVIAN = "scandinavian"
    STYLE_TRADITIONAL = "traditional"

    STYLE_CHOICES = [
        (STYLE_MODERN, "Modern"),
        (STYLE_MINIMALIST, "Minimalist"),
        (STYLE_LUXURY, "Luxury"),
        (STYLE_SCANDINAVIAN, "Scandinavian"),
        (STYLE_TRADITIONAL, "Traditional"),
    ]

    # Budget range choices in Indian Rupees
    BUDGET_5K_10K    = "5000-10000"
    BUDGET_10K_20K   = "10000-20000"
    BUDGET_20K_30K   = "20000-30000"
    BUDGET_30K_50K   = "30000-50000"
    BUDGET_50K_1L    = "50000-100000"
    BUDGET_1L_2L     = "100000-200000"
    BUDGET_ABOVE_2L  = "above-200000"

    BUDGET_CHOICES = [
        (BUDGET_5K_10K,   "\u20b95,000 \u2013 \u20b910,000"),
        (BUDGET_10K_20K,  "\u20b910,000 \u2013 \u20b920,000"),
        (BUDGET_20K_30K,  "\u20b920,000 \u2013 \u20b930,000"),
        (BUDGET_30K_50K,  "\u20b930,000 \u2013 \u20b950,000"),
        (BUDGET_50K_1L,   "\u20b950,000 \u2013 \u20b91,00,000"),
        (BUDGET_1L_2L,    "\u20b91,00,000 \u2013 \u20b92,00,000"),
        (BUDGET_ABOVE_2L, "Above \u20b92,00,000"),
    ]

    ROOM_LIVING = "living_room"
    ROOM_BEDROOM = "bedroom"
    ROOM_KITCHEN = "kitchen"
    ROOM_BATHROOM = "bathroom"
    ROOM_OFFICE = "office"
    ROOM_DINING = "dining_room"
    ROOM_OTHER = "other"

    ROOM_TYPE_CHOICES = [
        (ROOM_LIVING,   "Living Room"),
        (ROOM_BEDROOM,  "Bedroom"),
        (ROOM_KITCHEN,  "Kitchen"),
        (ROOM_BATHROOM, "Bathroom"),
        (ROOM_OFFICE,   "Home Office"),
        (ROOM_DINING,   "Dining Room"),
        (ROOM_OTHER,    "Other"),
    ]

    STATUS_PROCESSING = "processing"
    STATUS_COMPLETED = "completed"
    STATUS_FAILED = "failed"
    STATUS_CHOICES = [
        (STATUS_PROCESSING, "Processing"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_FAILED, "Failed"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="room_uploads",
    )
    original_image = models.ImageField(upload_to="rooms/originals/")
    style = models.CharField(max_length=32, choices=STYLE_CHOICES)
    budget_range = models.CharField(
        max_length=32,
        choices=BUDGET_CHOICES,
        blank=True,
        default="",
    )
    room_type = models.CharField(
        max_length=32,
        choices=ROOM_TYPE_CHOICES,
        blank=True,
        default="",
    )
    custom_ideas = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=16,
        choices=STATUS_CHOICES,
        default=STATUS_PROCESSING,
    )

    def __str__(self) -> str:
        return f"{self.user.username} - {self.get_style_display()} - {self.created_at:%Y-%m-%d}"


class RedesignResult(models.Model):
    """Legacy single-result model — kept for backwards compatibility."""
    room_upload = models.OneToOneField(
        RoomUpload,
        on_delete=models.CASCADE,
        related_name="result",
    )
    redesigned_image = models.ImageField(upload_to="rooms/redesigned/")
    prompt_text = models.TextField()
    ai_model_name = models.CharField(max_length=128, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Result for {self.room_upload_id}"


class GeneratedDesign(models.Model):
    """Stores generated designs; older uploads may retain multiple variations."""
    room_upload = models.ForeignKey(
        RoomUpload,
        on_delete=models.CASCADE,
        related_name="generated_designs",
    )
    generated_image = models.ImageField(upload_to="rooms/variations/")
    variation_num = models.PositiveSmallIntegerField(default=1)  # Existing historical values include 1, 2, and 3.
    prompt_text = models.TextField(blank=True)
    design_description = models.TextField(blank=True)
    ai_model_name = models.CharField(max_length=128, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["variation_num"]
        unique_together = [("room_upload", "variation_num")]

    def __str__(self) -> str:
        return f"Variation {self.variation_num} for Upload {self.room_upload_id}"


class SavedDesign(models.Model):
    """User-saved favourite designs — unique per (user, generated_design)."""
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_designs",
    )
    generated_design = models.ForeignKey(
        GeneratedDesign,
        on_delete=models.CASCADE,
        related_name="saves",
    )
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("user", "generated_design")]
        ordering = ["-saved_at"]

    def __str__(self) -> str:
        return f"{self.user.username} saved design {self.generated_design_id}"


class BudgetBreakdown(models.Model):
    """AI-generated estimated renovation cost breakdown for an upload."""
    room_upload = models.OneToOneField(
        RoomUpload,
        on_delete=models.CASCADE,
        related_name="budget_breakdown",
    )
    # Stored as JSON: list of {category, min_cost, max_cost, recommendation, explanation}
    breakdown_data = models.JSONField(default=list)
    total_min = models.IntegerField(default=0)
    total_max = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Budget breakdown for Upload {self.room_upload_id}"


class FurnitureRecommendation(models.Model):
    """AI-generated furniture & accessory recommendations for an upload."""
    room_upload = models.OneToOneField(
        RoomUpload,
        on_delete=models.CASCADE,
        related_name="furniture_recommendations",
    )
    # Stored as JSON: list of {name, category, description, why_it_fits,
    #   estimated_price, alternative, placement, icon}
    recommendations_data = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Furniture recs for Upload {self.room_upload_id}"


class Feedback(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="feedback_entries",
    )
    redesign = models.ForeignKey(
        RedesignResult,
        on_delete=models.CASCADE,
        related_name="feedback",
    )
    comment = models.TextField()
    rating = models.IntegerField(default=5)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Feedback by {self.user.username} on {self.redesign_id}"


class AIPromptHistory(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ai_prompts",
    )
    room_upload = models.ForeignKey(
        RoomUpload,
        on_delete=models.CASCADE,
        related_name="prompt_history",
    )
    style = models.CharField(max_length=32)
    budget_range = models.CharField(max_length=32, blank=True, default="")
    user_ideas = models.TextField(blank=True)
    prompt = models.TextField()
    response_metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Prompt for {self.user.username} at {self.created_at:%Y-%m-%d %H:%M}"

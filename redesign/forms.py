from django import forms

from .models import Feedback, RoomUpload


class RoomUploadForm(forms.ModelForm):
    class Meta:
        model = RoomUpload
        fields = ("original_image", "style", "budget_range", "custom_ideas")
        widgets = {
            "original_image": forms.FileInput(attrs={"accept": "image/*"}),
            "style": forms.Select(attrs={
                "class": "style-select w-full py-3 rounded-lg",
            }),
            "budget_range": forms.Select(attrs={
                "class": "budget-select w-full py-3 rounded-lg",
            }),
            "custom_ideas": forms.Textarea(
                attrs={
                    "rows": 5,
                    "placeholder": "Describe your ideas, preferences, and design preferences...",
                    "class": "vision-textarea w-full py-3 px-4 rounded-lg resize-none",
                }
            ),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Make budget_range required for new uploads
        self.fields["budget_range"].required = True
        self.fields["budget_range"].empty_label = "Select a budget range..."
        # Provide an empty choice as the default prompt
        self.fields["budget_range"].widget.choices = [
            ("", "Select a budget range...")
        ] + list(RoomUpload.BUDGET_CHOICES)


class FeedbackForm(forms.ModelForm):
    class Meta:
        model = Feedback
        fields = ("comment", "rating")
        widgets = {
            "comment": forms.Textarea(
                attrs={
                    "rows": 3,
                    "placeholder": "Share your feedback or improvement ideas...",
                    "class": "vision-textarea w-full py-3 px-4 rounded-lg resize-none",
                }
            ),
            "rating": forms.NumberInput(attrs={"min": 1, "max": 5}),
        }

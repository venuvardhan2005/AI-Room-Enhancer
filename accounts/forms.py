from django import forms
from django.contrib.auth.forms import UserCreationForm, AuthenticationForm

from .models import UserProfile


class UserRegistrationForm(UserCreationForm):
    email = forms.EmailField(
        required=True,
        widget=forms.EmailInput(
            attrs={
                "placeholder": "Email",
                "class": "peer w-full bg-card-background border border-background-secondary rounded-lg px-4 py-2.5 text-text-light placeholder-transparent focus:ring-2 focus:ring-primary focus:border-transparent transition",
            }
        ),
    )

    class Meta:
        model = UserProfile
        fields = ("username", "email", "password1", "password2")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # apply classes to default fields
        base_class = "peer w-full bg-card-background border border-background-secondary rounded-lg px-4 py-2.5 text-text-light placeholder-transparent focus:ring-2 focus:ring-primary focus:border-transparent transition"
        for field in ["username", "password1", "password2"]:
            self.fields[field].widget.attrs.update({
                "class": base_class,
                "placeholder": self.fields[field].label,
            })


class UserLoginForm(AuthenticationForm):
    username = forms.CharField(
        max_length=150,
        widget=forms.TextInput(
            attrs={
                "placeholder": "Username",
                "class": "peer w-full bg-card-background border border-background-secondary rounded-lg px-4 py-2.5 text-text-light placeholder-transparent focus:ring-2 focus:ring-primary focus:border-transparent transition",
            }
        ),
    )
    password = forms.CharField(
        widget=forms.PasswordInput(
            attrs={
                "placeholder": "Password",
                "class": "peer w-full bg-card-background border border-background-secondary rounded-lg px-4 py-2.5 text-text-light placeholder-transparent focus:ring-2 focus:ring-primary focus:border-transparent transition",
            }
        ),
    )

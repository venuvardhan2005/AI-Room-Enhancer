from django.contrib.auth.models import AbstractUser
from django.db import models


class UserProfile(AbstractUser):
    """
    Custom user model stored in MongoDB via Djongo.
    Extend this model with additional profile data as needed.
    """

    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)
    bio = models.TextField(blank=True)

    def __str__(self) -> str:
        return self.username

from django.urls import path

from . import views

app_name = "redesign"

urlpatterns = [
    path("upload/", views.upload_room_view, name="upload"),
    path("result/<int:pk>/", views.redesign_detail_view, name="detail"),
    path("result/<int:pk>/feedback/", views.submit_feedback_view, name="feedback"),
]

"""
Central API views — consumed by the React frontend.
Includes all original endpoints + 5 feature endpoints + health check,
async upload status polling, and ownership-verified media access.
"""

from concurrent.futures import ThreadPoolExecutor
import logging
import mimetypes
from pathlib import PurePosixPath
import threading

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.core.files.storage import default_storage
from django.db import close_old_connections, connection, connections, transaction
from django.db.models import Avg
from django.http import FileResponse, HttpResponseRedirect
from django.middleware.csrf import get_token

from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.models import UserProfile
from redesign.models import (
    AIPromptHistory, BudgetBreakdown, Feedback,
    FurnitureRecommendation, GeneratedDesign, RedesignResult,
    RoomUpload, SavedDesign,
)
from redesign.validators import validate_uploaded_image

logger = logging.getLogger(__name__)

_UPLOAD_ERRORS: dict[int, tuple[str, list[str]]] = {}
_UPLOAD_ERRORS_LOCK = threading.Lock()


def _safe_server_error(exc: Exception, fallback: str = "An unexpected error occurred. Please try again.") -> str:
    return str(exc) if settings.DEBUG else fallback


def _safe_image_url(image_field, request=None):
    if not image_field:
        return None
    try:
        url = image_field.url
    except Exception as exc:
        logger.warning("Could not resolve image URL for '%s': %s", getattr(image_field, "name", ""), exc)
        return None
    if request and not url.startswith(("http://", "https://")):
        return request.build_absolute_uri(url)
    return url


# ═══════════════════════════════════════════════════════════
# Serializers
# ═══════════════════════════════════════════════════════════

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ('id', 'username', 'email')


class RoomUploadListSerializer(serializers.ModelSerializer):
    style_display = serializers.CharField(source='get_style_display', read_only=True)
    original_image = serializers.SerializerMethodField()
    result_pk = serializers.SerializerMethodField()
    created_at = serializers.SerializerMethodField()

    class Meta:
        model = RoomUpload
        fields = ('id', 'style', 'style_display', 'status', 'original_image', 'result_pk', 'created_at')

    def get_original_image(self, obj):
        return _safe_image_url(obj.original_image, self.context.get('request'))

    def get_result_pk(self, obj):
        try:
            return obj.result.pk
        except (RedesignResult.DoesNotExist, AttributeError):
            return None

    def get_created_at(self, obj):
        return obj.created_at.strftime('%b %d, %Y at %H:%M')


class FeedbackListSerializer(serializers.ModelSerializer):
    style_display = serializers.SerializerMethodField()
    redesign_pk = serializers.IntegerField(source='redesign.pk', read_only=True)
    created_at = serializers.SerializerMethodField()

    class Meta:
        model = Feedback
        fields = ('id', 'comment', 'rating', 'style_display', 'redesign_pk', 'created_at')

    def get_style_display(self, obj):
        return obj.redesign.room_upload.get_style_display()

    def get_created_at(self, obj):
        return obj.created_at.strftime('%b %d at %H:%M')


class ResultDetailSerializer(serializers.ModelSerializer):
    style_display = serializers.SerializerMethodField()
    budget_range_display = serializers.SerializerMethodField()
    room_type_display = serializers.SerializerMethodField()
    original_image = serializers.SerializerMethodField()
    redesigned_image = serializers.SerializerMethodField()
    feedback_list = serializers.SerializerMethodField()
    created_at = serializers.SerializerMethodField()
    upload_pk = serializers.SerializerMethodField()
    style_value = serializers.SerializerMethodField()
    budget_range_value = serializers.SerializerMethodField()
    room_type_value = serializers.SerializerMethodField()

    class Meta:
        model = RedesignResult
        fields = (
            'id', 'upload_pk', 'style_display', 'style_value',
            'budget_range_display', 'budget_range_value',
            'room_type_display', 'room_type_value',
            'original_image', 'redesigned_image', 'prompt_text',
            'ai_model_name', 'feedback_list', 'created_at',
        )

    def get_style_display(self, obj):
        return obj.room_upload.get_style_display()

    def get_style_value(self, obj):
        return obj.room_upload.style

    def get_budget_range_display(self, obj):
        budget_val = getattr(obj.room_upload, 'budget_range', '') or ''
        if not budget_val:
            return ''
        return dict(obj.room_upload.BUDGET_CHOICES).get(budget_val, budget_val)

    def get_budget_range_value(self, obj):
        return getattr(obj.room_upload, 'budget_range', '') or ''

    def get_room_type_display(self, obj):
        return obj.room_upload.get_room_type_display() if obj.room_upload.room_type else ''

    def get_room_type_value(self, obj):
        return getattr(obj.room_upload, 'room_type', '') or ''

    def get_upload_pk(self, obj):
        return obj.room_upload_id

    def get_original_image(self, obj):
        return _safe_image_url(obj.room_upload.original_image, self.context.get('request'))

    def get_redesigned_image(self, obj):
        return _safe_image_url(obj.redesigned_image, self.context.get('request'))

    def get_feedback_list(self, obj):
        feedbacks = obj.feedback.all().order_by('-created_at')
        return [{
            'id': fb.id,
            'comment': fb.comment,
            'rating': fb.rating,
            'created_at': fb.created_at.strftime('%b %d, %Y · %H:%M'),
        } for fb in feedbacks]

    def get_created_at(self, obj):
        return obj.created_at.strftime('%b %d, %Y')


class GeneratedDesignSerializer(serializers.ModelSerializer):
    generated_image = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    save_id = serializers.SerializerMethodField()

    class Meta:
        model = GeneratedDesign
        fields = (
            'id', 'variation_num', 'generated_image',
            'design_description', 'ai_model_name', 'created_at',
            'is_saved', 'save_id',
        )

    def get_generated_image(self, obj):
        return _safe_image_url(obj.generated_image, self.context.get('request'))

    def get_is_saved(self, obj):
        user = self.context.get('user')
        if not user or not user.is_authenticated:
            return False
        return SavedDesign.objects.filter(user=user, generated_design=obj).exists()

    def get_save_id(self, obj):
        user = self.context.get('user')
        if not user or not user.is_authenticated:
            return None
        saved = SavedDesign.objects.filter(user=user, generated_design=obj).first()
        return saved.pk if saved else None


class SavedDesignSerializer(serializers.ModelSerializer):
    generated_image = serializers.SerializerMethodField()
    original_image = serializers.SerializerMethodField()
    style_display = serializers.SerializerMethodField()
    budget_range_display = serializers.SerializerMethodField()
    room_type_display = serializers.SerializerMethodField()
    variation_num = serializers.IntegerField(source='generated_design.variation_num')
    design_description = serializers.CharField(source='generated_design.design_description')
    upload_pk = serializers.SerializerMethodField()
    result_pk = serializers.SerializerMethodField()
    generated_design_id = serializers.IntegerField(source='generated_design.id')
    saved_at = serializers.SerializerMethodField()

    class Meta:
        model = SavedDesign
        fields = (
            'id', 'generated_design_id', 'upload_pk', 'result_pk',
            'generated_image', 'original_image',
            'style_display', 'budget_range_display', 'room_type_display',
            'variation_num', 'design_description', 'saved_at',
        )

    def get_generated_image(self, obj):
        return _safe_image_url(obj.generated_design.generated_image, self.context.get('request'))

    def get_original_image(self, obj):
        return _safe_image_url(obj.generated_design.room_upload.original_image, self.context.get('request'))

    def get_style_display(self, obj):
        return obj.generated_design.room_upload.get_style_display()

    def get_budget_range_display(self, obj):
        ru = obj.generated_design.room_upload
        budget_val = getattr(ru, 'budget_range', '') or ''
        if not budget_val:
            return ''
        return dict(ru.BUDGET_CHOICES).get(budget_val, budget_val)

    def get_room_type_display(self, obj):
        ru = obj.generated_design.room_upload
        return ru.get_room_type_display() if ru.room_type else ''

    def get_upload_pk(self, obj):
        return obj.generated_design.room_upload_id

    def get_result_pk(self, obj):
        try:
            return obj.generated_design.room_upload.result.pk
        except Exception:
            return None

    def get_saved_at(self, obj):
        return obj.saved_at.strftime('%b %d, %Y')


# ═══════════════════════════════════════════════════════════
# Health Check & Protected Media Access
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([AllowAny])
def health_check_api(request):
    """Lightweight health check endpoint for Render monitoring."""
    try:
        with connection.cursor() as cur:
            cur.execute("SELECT 1;")
            cur.fetchone()
        return Response({'status': 'ok', 'database': 'connected'})
    except Exception:
        logger.exception("Health check failed")
        return Response({'status': 'error', 'database': 'unavailable'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def protected_media_api(request, file_path):
    """
    Ownership-verified image access endpoint.
    Prevents users from accessing another user's private room or profile images.
    """
    clean_path = str(file_path).replace('\\', '/').lstrip('/')
    parts = PurePosixPath(clean_path).parts
    if not clean_path or '..' in parts:
        return Response({'error': 'Invalid file path.'}, status=status.HTTP_400_BAD_REQUEST)

    user = request.user
    owns_file = (
        RoomUpload.objects.filter(user=user, original_image=clean_path).exists()
        or RedesignResult.objects.filter(room_upload__user=user, redesigned_image=clean_path).exists()
        or GeneratedDesign.objects.filter(room_upload__user=user, generated_image=clean_path).exists()
        or UserProfile.objects.filter(pk=user.pk, avatar=clean_path).exists()
    )
    if not owns_file:
        exists_anywhere = (
            RoomUpload.objects.filter(original_image=clean_path).exists()
            or RedesignResult.objects.filter(redesigned_image=clean_path).exists()
            or GeneratedDesign.objects.filter(generated_image=clean_path).exists()
            or UserProfile.objects.filter(avatar=clean_path).exists()
        )
        if exists_anywhere:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        return Response({'error': 'Image not found.'}, status=status.HTTP_404_NOT_FOUND)

    if getattr(settings, 'USE_SUPABASE_STORAGE', False):
        try:
            signed_url = default_storage.create_signed_url(clean_path, expires_in=300)
            return HttpResponseRedirect(signed_url)
        except Exception:
            logger.exception("Signed URL generation failed for path=%s", clean_path)
            return Response({'error': 'Image unavailable.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        file_obj = default_storage.open(clean_path, 'rb')
    except FileNotFoundError:
        return Response({'error': 'Image not found.'}, status=status.HTTP_404_NOT_FOUND)
    content_type, _ = mimetypes.guess_type(clean_path)
    return FileResponse(file_obj, content_type=content_type or 'application/octet-stream')


# ═══════════════════════════════════════════════════════════
# Auth Views
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([AllowAny])
def get_user(request):
    """Return current user or 401. Also sets CSRF cookie."""
    try:
        get_token(request)
        if request.user.is_authenticated:
            return Response(UserSerializer(request.user).data)
        return Response(None, status=status.HTTP_401_UNAUTHORIZED)
    except Exception as e:
        logger.exception("get_user error")
        return Response({'error': _safe_server_error(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def login_api(request):
    try:
        username = request.data.get('username', '')
        password = request.data.get('password', '')
        if not username or not password:
            return Response(
                {'non_field_errors': ['Username and password are required.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response(
                {'non_field_errors': ['Invalid username or password.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        login(request, user)
        return Response({'user': UserSerializer(user).data})
    except Exception as e:
        logger.exception("login error")
        return Response({'error': _safe_server_error(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def register_api(request):
    try:
        username = request.data.get('username', '').strip()
        email = request.data.get('email', '').strip()
        password = request.data.get('password', '')
        password2 = request.data.get('password2', '')

        errors = {}
        if not username:
            errors['username'] = ['Username is required.']
        if not email:
            errors['email'] = ['Email is required.']
        if not password:
            errors['password'] = ['Password is required.']
        elif len(password) < 8:
            errors['password'] = ['Password must be at least 8 characters.']
        if password and password != password2:
            errors['password2'] = ['Passwords do not match.']
        if not errors:
            if UserProfile.objects.filter(username=username).exists():
                errors['username'] = ['A user with that username already exists.']
            if email and UserProfile.objects.filter(email=email).exists():
                errors['email'] = ['A user with that email already exists.']
        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = UserProfile.objects.create_user(username=username, email=email, password=password)
        login(request, user)
        return Response({'user': UserSerializer(user).data}, status=status.HTTP_201_CREATED)
    except Exception as e:
        logger.exception("register error")
        return Response({'error': _safe_server_error(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_api(request):
    logout(request)
    return Response({'detail': 'Logged out.'})


# ═══════════════════════════════════════════════════════════
# Dashboard View
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_api(request):
    try:
        user = request.user
        recent_uploads = RoomUpload.objects.filter(user=user).order_by('-created_at')[:6]
        recent_feedback = (
            Feedback.objects.filter(user=user)
            .select_related('redesign', 'redesign__room_upload')
            .order_by('-created_at')[:5]
        )
        total_redesigns = RoomUpload.objects.filter(user=user).count()
        completed_redesigns = RoomUpload.objects.filter(user=user, status=RoomUpload.STATUS_COMPLETED).count()
        saved_count = SavedDesign.objects.filter(user=user).count()
        rating_agg = Feedback.objects.filter(user=user).aggregate(avg=Avg('rating'))
        avg_rating = rating_agg['avg'] or 0
        feedback_count = Feedback.objects.filter(user=user).count()

        return Response({
            'total_redesigns': total_redesigns,
            'completed_redesigns': completed_redesigns,
            'saved_count': saved_count,
            'avg_rating': avg_rating,
            'feedback_count': feedback_count,
            'recent_uploads': RoomUploadListSerializer(
                recent_uploads, many=True, context={'request': request}
            ).data,
            'recent_feedback': FeedbackListSerializer(
                recent_feedback, many=True, context={'request': request}
            ).data,
        })
    except Exception as e:
        logger.exception("dashboard error")
        return Response({'error': _safe_server_error(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ═══════════════════════════════════════════════════════════
# Redesign Upload (single design + budget + furniture)
# ═══════════════════════════════════════════════════════════

def _process_room_upload(
    upload_pk: int,
    image_filename: str,
    image_bytes: bytes,
) -> tuple[int | None, list[str]]:
    """
    Generate one room design alongside the Gemini budget and furniture data,
    then persist results safely on the calling thread.
    """
    from redesign.ai_service import (
        generate_room_design,
        generate_budget_breakdown,
        generate_furniture_recommendations,
    )

    try:
        room_upload = RoomUpload.objects.select_related('user').get(pk=upload_pk)
        style_val = room_upload.style
        budget_range_val = room_upload.budget_range
        room_type_val = room_upload.room_type
        custom_ideas = room_upload.custom_ideas

        design_result = None
        errors: list[str] = []
        budget_data = None
        furniture_data = None

        with ThreadPoolExecutor(max_workers=3) as executor:
            design_future = executor.submit(
                generate_room_design,
                (image_filename, image_bytes),
                style_val,
                budget_range_val,
                custom_ideas,
                room_type_val,
            )
            budget_future = executor.submit(
                generate_budget_breakdown, style_val, budget_range_val, room_type_val
            )
            furniture_future = executor.submit(
                generate_furniture_recommendations, style_val, budget_range_val, room_type_val
            )

            try:
                design_result = design_future.result()
            except Exception:
                logger.exception("AI design generation failed for upload %s", upload_pk)
                errors.append("AI design generation failed. Please try again.")

            try:
                budget_data = budget_future.result()
            except Exception as exc:
                logger.warning("Budget breakdown generation failed for upload %s: %s", upload_pk, exc)

            try:
                furniture_data = furniture_future.result()
            except Exception as exc:
                logger.warning("Furniture recommendations failed for upload %s: %s", upload_pk, exc)

        with transaction.atomic():
            if not design_result:
                room_upload.status = RoomUpload.STATUS_FAILED
                room_upload.save(update_fields=['status'])
                summary_err = errors[0] if errors else 'AI design generation failed. Please try again.'
                with _UPLOAD_ERRORS_LOCK:
                    _UPLOAD_ERRORS[upload_pk] = (summary_err, errors)
                return None, errors

            rel_path, description, metadata = design_result
            generated_design = GeneratedDesign.objects.create(
                room_upload=room_upload,
                generated_image=rel_path,
                variation_num=1,
                design_description=description,
                ai_model_name=metadata.get('engine', ''),
                prompt_text=metadata.get('prompt', ''),
            )
            AIPromptHistory.objects.create(
                user=room_upload.user,
                room_upload=room_upload,
                style=style_val,
                budget_range=budget_range_val,
                user_ideas=custom_ideas,
                prompt=metadata.get('prompt', ''),
                response_metadata=metadata,
            )

            result, _ = RedesignResult.objects.get_or_create(
                room_upload=room_upload,
                defaults={
                    'redesigned_image': generated_design.generated_image.name,
                    'prompt_text': metadata.get('prompt', ''),
                    'ai_model_name': generated_design.ai_model_name,
                },
            )

            if budget_data:
                BudgetBreakdown.objects.create(
                    room_upload=room_upload,
                    breakdown_data=budget_data.get('items', []),
                    total_min=budget_data.get('total_min', 0),
                    total_max=budget_data.get('total_max', 0),
                )

            if furniture_data:
                FurnitureRecommendation.objects.create(
                    room_upload=room_upload,
                    recommendations_data=furniture_data.get('items', []),
                )

            if errors:
                with _UPLOAD_ERRORS_LOCK:
                    _UPLOAD_ERRORS[upload_pk] = ('', errors)

            # Mark completed LAST inside the atomic block so status polling never sees
            # 'completed' before RedesignResult, BudgetBreakdown, and FurnitureRecommendation exist.
            room_upload.status = RoomUpload.STATUS_COMPLETED
            room_upload.save(update_fields=['status'])

        return result.pk, errors
    except Exception:
        logger.exception("Background room upload processing failed for upload %s", upload_pk)
        try:
            RoomUpload.objects.filter(pk=upload_pk).update(status=RoomUpload.STATUS_FAILED)
        except Exception:
            pass
        with _UPLOAD_ERRORS_LOCK:
            _UPLOAD_ERRORS[upload_pk] = ('AI generation failed. Please try again.', [])
        return None, ['AI design generation failed. Please try again.']


def _run_upload_in_background(upload_pk: int, image_filename: str, image_bytes: bytes) -> None:
    """Thread entry point that manages its own Django DB connections cleanly."""
    close_old_connections()
    try:
        _process_room_upload(upload_pk, image_filename, image_bytes)
    finally:
        connections.close_all()


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_room_api(request):
    image = request.FILES.get('original_image')
    style_val = request.data.get('style', 'modern')
    custom_ideas = request.data.get('custom_ideas', '')
    budget_range_val = request.data.get('budget_range', '')
    room_type_val = request.data.get('room_type', '')

    if not image:
        return Response({'error': 'An image is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_uploaded_image(image)
    except ValueError as exc:
        return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    valid_styles = [k for k, _ in RoomUpload.STYLE_CHOICES]
    if style_val not in valid_styles:
        return Response({'error': f'Invalid style value: {style_val}'}, status=status.HTTP_400_BAD_REQUEST)

    valid_budget_keys = [k for k, _ in RoomUpload.BUDGET_CHOICES]
    if budget_range_val and budget_range_val not in valid_budget_keys:
        return Response(
            {'error': f'Invalid budget_range value: {budget_range_val}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    valid_room_types = [k for k, _ in RoomUpload.ROOM_TYPE_CHOICES]
    if room_type_val and room_type_val not in valid_room_types:
        room_type_val = ''

    # Read image bytes once before storage save so AI workers avoid re-downloading from cloud storage
    image.seek(0)
    image_bytes = image.read()
    image_filename = getattr(image, 'name', 'room.png') or 'room.png'
    image.seek(0)

    try:
        room_upload = RoomUpload.objects.create(
            user=request.user,
            original_image=image,
            style=style_val,
            budget_range=budget_range_val,
            room_type=room_type_val,
            custom_ideas=custom_ideas,
            status=RoomUpload.STATUS_PROCESSING,
        )
    except Exception:
        logger.exception("Failed to save uploaded room image")
        return Response(
            {'error': 'Failed to store the uploaded image. Please try again.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    run_async = getattr(settings, 'ASYNC_AI_GENERATION', True) and request.query_params.get('sync') != '1'
    if run_async:
        worker = threading.Thread(
            target=_run_upload_in_background,
            args=(room_upload.pk, image_filename, image_bytes),
            daemon=True,
        )
        worker.start()
        return Response(
            {
                'upload_pk': room_upload.pk,
                'status': RoomUpload.STATUS_PROCESSING,
            },
            status=status.HTTP_202_ACCEPTED,
        )

    result_pk, errors = _process_room_upload(room_upload.pk, image_filename, image_bytes)
    if result_pk is None:
        return Response(
            {'error': errors[0] if errors else 'AI design generation failed. Please try again.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    variations_count = GeneratedDesign.objects.filter(room_upload_id=room_upload.pk).count()
    return Response(
        {
            'id': result_pk,
            'upload_pk': room_upload.pk,
            'variations_count': variations_count,
            'partial_errors': errors if errors else None,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def upload_status_api(request, upload_pk):
    """Poll status of an asynchronous room redesign upload."""
    try:
        room_upload = RoomUpload.objects.select_related('result').get(pk=upload_pk, user=request.user)
    except RoomUpload.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    if room_upload.status == RoomUpload.STATUS_COMPLETED:
        with _UPLOAD_ERRORS_LOCK:
            _, partial_errors = _UPLOAD_ERRORS.pop(upload_pk, ('', []))
        try:
            result_pk = room_upload.result.pk
        except RedesignResult.DoesNotExist:
            result_pk = None
        return Response({
            'upload_pk': room_upload.pk,
            'status': room_upload.status,
            'id': result_pk,
            'variations_count': room_upload.generated_designs.count(),
            'partial_errors': partial_errors if partial_errors else None,
        })

    if room_upload.status == RoomUpload.STATUS_FAILED:
        with _UPLOAD_ERRORS_LOCK:
            err_msg, _ = _UPLOAD_ERRORS.pop(upload_pk, ('AI design generation failed. Please try again.', []))
        return Response({
            'upload_pk': room_upload.pk,
            'status': room_upload.status,
            'error': err_msg or 'AI design generation failed. Please try again.',
        })

    return Response({
        'upload_pk': room_upload.pk,
        'status': room_upload.status,
    })


# ═══════════════════════════════════════════════════════════
# Result Detail
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def result_detail_api(request, pk):
    try:
        result = (
            RedesignResult.objects
            .select_related('room_upload', 'room_upload__user')
            .get(pk=pk, room_upload__user=request.user)
        )
    except RedesignResult.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    return Response(ResultDetailSerializer(result, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_feedback_api(request, pk):
    try:
        result = (
            RedesignResult.objects
            .select_related('room_upload', 'room_upload__user')
            .get(pk=pk, room_upload__user=request.user)
        )
    except RedesignResult.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    comment = request.data.get('comment', '').strip()
    rating = request.data.get('rating', 5)
    if not comment:
        return Response({'error': 'Comment is required.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        rating = max(1, min(5, int(rating)))
    except (ValueError, TypeError):
        rating = 5
    Feedback.objects.create(user=request.user, redesign=result, comment=comment, rating=rating)
    return Response({'detail': 'Feedback submitted.'}, status=status.HTTP_201_CREATED)


# ═══════════════════════════════════════════════════════════
# Feature 1 / 2 — Design Variations endpoint
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def design_variations_api(request, upload_pk):
    """Return all GeneratedDesign variations for a given RoomUpload."""
    try:
        room_upload = RoomUpload.objects.get(pk=upload_pk, user=request.user)
    except RoomUpload.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    designs = room_upload.generated_designs.all()
    if not designs.exists() and hasattr(room_upload, 'result') and room_upload.result:
        legacy = room_upload.result
        GeneratedDesign.objects.get_or_create(
            room_upload=room_upload,
            variation_num=1,
            defaults={
                'generated_image': legacy.redesigned_image.name,
                'design_description': f"{room_upload.get_style_display()} Redesign",
                'ai_model_name': legacy.ai_model_name,
                'prompt_text': legacy.prompt_text,
            }
        )
        designs = room_upload.generated_designs.all()

    serializer = GeneratedDesignSerializer(
        designs, many=True, context={'request': request, 'user': request.user}
    )
    return Response({
        'upload_pk': upload_pk,
        'original_image': _safe_image_url(room_upload.original_image, request),
        'style_display': room_upload.get_style_display(),
        'budget_range_display': dict(room_upload.BUDGET_CHOICES).get(room_upload.budget_range, ''),
        'variations': serializer.data,
    })


# ═══════════════════════════════════════════════════════════
# Feature 3 — Budget Breakdown endpoint
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def budget_breakdown_api(request, upload_pk):
    """Return AI budget breakdown for an upload. Generates if not cached."""
    try:
        room_upload = RoomUpload.objects.get(pk=upload_pk, user=request.user)
    except RoomUpload.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        breakdown = room_upload.budget_breakdown
        items = breakdown.breakdown_data
        total_min = breakdown.total_min
        total_max = breakdown.total_max
        source = "Cached AI-generated estimates"
    except BudgetBreakdown.DoesNotExist:
        try:
            from redesign.ai_service import generate_budget_breakdown
            data = generate_budget_breakdown(
                room_upload.style, room_upload.budget_range, room_upload.room_type
            )
            items = data['items']
            total_min = data['total_min']
            total_max = data['total_max']
            source = data.get('source', 'AI estimates')
            BudgetBreakdown.objects.create(
                room_upload=room_upload,
                breakdown_data=items,
                total_min=total_min,
                total_max=total_max,
            )
        except Exception as exc:
            logger.exception("Budget breakdown API failed for upload %s", upload_pk)
            return Response({'error': _safe_server_error(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    budget_label = dict(room_upload.BUDGET_CHOICES).get(room_upload.budget_range, '')
    from redesign.ai_service import BUDGET_RANGES_INR
    budget_min, budget_max = BUDGET_RANGES_INR.get(room_upload.budget_range, (0, 0))

    utilisation = None
    if budget_max > 0:
        utilisation = round((total_max / budget_max) * 100)

    return Response({
        'style_display': room_upload.get_style_display(),
        'budget_range_display': budget_label,
        'budget_min': budget_min,
        'budget_max': budget_max,
        'items': items,
        'total_min': total_min,
        'total_max': total_max,
        'utilisation_pct': utilisation,
        'source': source,
        'disclaimer': 'All prices are approximate estimates in Indian Rupees (₹) based on typical market rates. These are not verified market prices.',
    })


# ═══════════════════════════════════════════════════════════
# Feature 4 — Saved Designs endpoints
# ═══════════════════════════════════════════════════════════

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def saved_designs_api(request):
    if request.method == 'GET':
        saved = (
            SavedDesign.objects.filter(user=request.user)
            .select_related(
                'generated_design',
                'generated_design__room_upload',
            )
            .order_by('-saved_at')
        )
        serializer = SavedDesignSerializer(saved, many=True, context={'request': request})
        return Response({'count': saved.count(), 'results': serializer.data})

    generated_design_id = request.data.get('generated_design_id')
    if not generated_design_id:
        return Response({'error': 'generated_design_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        design = GeneratedDesign.objects.select_related('room_upload').get(
            pk=generated_design_id,
            room_upload__user=request.user,
        )
    except GeneratedDesign.DoesNotExist:
        return Response({'error': 'Design not found.'}, status=status.HTTP_404_NOT_FOUND)

    saved, created = SavedDesign.objects.get_or_create(user=request.user, generated_design=design)
    return Response({
        'id': saved.pk,
        'created': created,
        'detail': 'Design saved.' if created else 'Already saved.',
    }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def saved_design_detail_api(request, saved_pk):
    try:
        saved = SavedDesign.objects.get(pk=saved_pk, user=request.user)
    except SavedDesign.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
    saved.delete()
    return Response({'detail': 'Design removed from saved.'}, status=status.HTTP_200_OK)


# ═══════════════════════════════════════════════════════════
# Feature 5 — Furniture Recommendations endpoint
# ═══════════════════════════════════════════════════════════

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def furniture_recommendations_api(request, upload_pk):
    """Return AI furniture recommendations for an upload. Generates if not cached."""
    try:
        room_upload = RoomUpload.objects.get(pk=upload_pk, user=request.user)
    except RoomUpload.DoesNotExist:
        return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        rec_obj = room_upload.furniture_recommendations
        items = rec_obj.recommendations_data
        source = "Cached AI recommendations"
    except FurnitureRecommendation.DoesNotExist:
        try:
            from redesign.ai_service import generate_furniture_recommendations
            data = generate_furniture_recommendations(
                room_upload.style, room_upload.budget_range, room_upload.room_type
            )
            items = data['items']
            source = data.get('source', 'AI recommendations')
            FurnitureRecommendation.objects.create(
                room_upload=room_upload,
                recommendations_data=items,
            )
        except Exception as exc:
            logger.exception("Furniture recommendations API failed for upload %s", upload_pk)
            return Response({'error': _safe_server_error(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({
        'style_display': room_upload.get_style_display(),
        'budget_range_display': dict(room_upload.BUDGET_CHOICES).get(room_upload.budget_range, ''),
        'room_type_display': room_upload.get_room_type_display() if room_upload.room_type else '',
        'items': items,
        'source': source,
        'disclaimer': 'These are AI-generated furniture suggestions with approximate prices. Product availability is not guaranteed. All prices in Indian Rupees (₹).',
    })

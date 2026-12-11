"""One error format for the whole API.

Every error has a readable "detail" message, plus the field errors when a
form was invalid, e.g.
    { "detail": "Enter a valid phone number.", "phone": ["Enter a valid phone number."] }
The React app shows "detail" in a toast and the field errors under inputs.
"""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler


def _first_message(data):
    if isinstance(data, str):
        return data
    if isinstance(data, list):
        for item in data:
            msg = _first_message(item)
            if msg:
                return msg
    if isinstance(data, dict):
        for value in data.values():
            msg = _first_message(value)
            if msg:
                return msg
    return None


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(exc.message_dict if hasattr(exc, "message_dict") else exc.messages)
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    if isinstance(data, list):
        data = {"detail": _first_message(data) or "Invalid request.", "errors": data}
    elif isinstance(data, dict) and "detail" not in data:
        data = {"detail": _first_message(data) or "Invalid request.", **data}
    response.data = data
    return response


def api_error(message, status_code=status.HTTP_400_BAD_REQUEST, **field_errors):
    """Short helper for views: return api_error("Not allowed.")"""
    return Response({"detail": message, **{k: [v] for k, v in field_errors.items()}}, status=status_code)

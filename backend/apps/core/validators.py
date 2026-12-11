"""Kenyan phone numbers are stored in M-Pesa format: 2547XXXXXXXX or 2541XXXXXXXX."""

import re

from django.core.exceptions import ValidationError

_PHONE = re.compile(r"^(?:\+?254|0)?([17]\d{8})$")


def normalize_kenyan_phone(value):
    """Return 2547XXXXXXXX, or None if the number is not a Kenyan mobile number.

    Accepts 0712 345 678, +254712345678, 254712345678 and 712345678.
    """
    if value is None:
        return None
    digits = re.sub(r"[\s\-()]", "", str(value))
    match = _PHONE.match(digits)
    return f"254{match.group(1)}" if match else None


def validate_kenyan_phone(value):
    if not normalize_kenyan_phone(value):
        raise ValidationError("Enter a valid Kenyan phone number, e.g. 0712 345 678.")

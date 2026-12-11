"""A small client for Safaricom's Daraja API (M-Pesa Express / STK Push).

How STK Push works:
1. We get an OAuth access token with the consumer key and secret.
2. We POST /mpesa/stkpush/v1/processrequest. Safaricom shows a PIN prompt on
   the customer's phone and answers at once with a CheckoutRequestID.
3. When the customer enters the PIN (or cancels), Safaricom POSTs the result
   to our CallBackURL (see views.MpesaCallbackView).
4. If no callback arrives, we ask with /mpesa/stkpushquery/v1/query.

All keys come from settings.MPESA, which reads environment variables.
"""

import base64
import logging
from datetime import datetime

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

logger = logging.getLogger(__name__)

BASE_URLS = {
    "sandbox": "https://sandbox.safaricom.co.ke",
    "production": "https://api.safaricom.co.ke",
}
TOKEN_CACHE_KEY = "mpesa_access_token"
TIMEOUT = 30


class MpesaError(Exception):
    """Daraja refused the request or could not be reached."""


def config():
    return settings.MPESA


def is_simulated():
    return config()["ENV"] == "simulate"


def _base_url():
    env = config()["ENV"]
    if env not in BASE_URLS:
        raise MpesaError(f"MPESA_ENV must be simulate, sandbox or production (got {env!r}).")
    return BASE_URLS[env]


def check_configuration():
    """Return a list of missing settings (empty list = ready)."""
    if is_simulated():
        return []
    required = ["CONSUMER_KEY", "CONSUMER_SECRET", "SHORTCODE", "PASSKEY", "CALLBACK_BASE_URL", "CALLBACK_SECRET"]
    return [f"MPESA_{key}" for key in required if not config()[key]]


def get_access_token():
    token = cache.get(TOKEN_CACHE_KEY)
    if token:
        return token
    cfg = config()
    try:
        response = requests.get(
            f"{_base_url()}/oauth/v1/generate",
            params={"grant_type": "client_credentials"},
            auth=(cfg["CONSUMER_KEY"], cfg["CONSUMER_SECRET"]),
            timeout=TIMEOUT,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        logger.warning("M-Pesa token request failed: %s", exc)
        raise MpesaError("Could not connect to M-Pesa. Please try again.") from exc
    token = data["access_token"]
    # Tokens last about an hour; keep it a little less.
    cache.set(TOKEN_CACHE_KEY, token, timeout=max(60, int(data.get("expires_in", 3599)) - 120))
    return token


def _password_and_timestamp():
    cfg = config()
    timestamp = timezone.localtime().strftime("%Y%m%d%H%M%S")
    raw = f"{cfg['SHORTCODE']}{cfg['PASSKEY']}{timestamp}"
    return base64.b64encode(raw.encode()).decode(), timestamp


def callback_url():
    cfg = config()
    return f"{cfg['CALLBACK_BASE_URL'].rstrip('/')}/api/v1/payments/mpesa/callback/{cfg['CALLBACK_SECRET']}/"


def _post(path, payload):
    try:
        response = requests.post(
            f"{_base_url()}{path}",
            json=payload,
            headers={"Authorization": f"Bearer {get_access_token()}"},
            timeout=TIMEOUT,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        logger.warning("M-Pesa request to %s failed: %s", path, exc)
        raise MpesaError("Could not connect to M-Pesa. Please try again.") from exc
    return response.status_code, data


def stk_push(phone, amount, account_reference, description):
    """Send the PIN prompt. Returns Safaricom's answer (MerchantRequestID, CheckoutRequestID ...)."""
    missing = check_configuration()
    if missing:
        raise MpesaError(f"M-Pesa is not set up yet. Missing: {', '.join(missing)}.")
    cfg = config()
    password, timestamp = _password_and_timestamp()
    party_b = cfg["SHORTCODE"]
    status_code, data = _post(
        "/mpesa/stkpush/v1/processrequest",
        {
            "BusinessShortCode": cfg["SHORTCODE"],
            "Password": password,
            "Timestamp": timestamp,
            "TransactionType": cfg["TRANSACTION_TYPE"],
            "Amount": int(amount),
            "PartyA": phone,
            "PartyB": party_b,
            "PhoneNumber": phone,
            "CallBackURL": callback_url(),
            "AccountReference": account_reference[:12],
            "TransactionDesc": description[:13],
        },
    )
    if status_code != 200 or str(data.get("ResponseCode")) != "0":
        message = data.get("errorMessage") or data.get("ResponseDescription") or "M-Pesa did not accept the request."
        logger.warning("STK push refused: %s", data)
        raise MpesaError(message)
    return data


def stk_query(checkout_request_id):
    """Ask Safaricom what happened to a prompt.

    Returns {"done": bool, "result_code": int|None, "result_desc": str}.
    done=False means the customer has not answered yet.
    """
    cfg = config()
    password, timestamp = _password_and_timestamp()
    _, data = _post(
        "/mpesa/stkpushquery/v1/query",
        {
            "BusinessShortCode": cfg["SHORTCODE"],
            "Password": password,
            "Timestamp": timestamp,
            "CheckoutRequestID": checkout_request_id,
        },
    )
    if "ResultCode" in data:
        return {"done": True, "result_code": int(data["ResultCode"]), "result_desc": data.get("ResultDesc", "")}
    # e.g. {"errorCode": "500.001.1001", "errorMessage": "The transaction is being processed"}
    return {"done": False, "result_code": None, "result_desc": data.get("errorMessage", "Still processing")}


def parse_callback(body):
    """Pull the useful fields out of Safaricom's callback JSON."""
    callback = body["Body"]["stkCallback"]
    items = {i.get("Name"): i.get("Value") for i in callback.get("CallbackMetadata", {}).get("Item", [])}
    return {
        "merchant_request_id": callback.get("MerchantRequestID", ""),
        "checkout_request_id": callback["CheckoutRequestID"],
        "result_code": int(callback["ResultCode"]),
        "result_desc": callback.get("ResultDesc", ""),
        "receipt": items.get("MpesaReceiptNumber"),
        "amount": items.get("Amount"),
        "phone": str(items.get("PhoneNumber") or ""),
        "transaction_date": items.get("TransactionDate"),
    }


def simulated_ids():
    stamp = datetime.now().strftime("%Y%m%d%H%M%S%f")
    return {"MerchantRequestID": f"SIM-{stamp}", "CheckoutRequestID": f"ws_CO_SIM_{stamp}"}

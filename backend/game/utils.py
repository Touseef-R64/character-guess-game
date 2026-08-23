import hashlib
from urllib.parse import quote_plus

_PALETTE = [
    "6d28d9", "db2777", "16a34a", "0ea5e9", "b45309",
    "4338ca", "64748b", "dc2626", "0d9488", "7c3aed",
]

def color_for_category(category_name: str) -> str:
    digest = hashlib.md5(category_name.encode("utf-8")).hexdigest()
    return _PALETTE[int(digest, 16) % len(_PALETTE)]

def placeholder_image_url(text: str, color: str) -> str:
    return f"https://placehold.co/600x600/{color}/ffffff/png?text={quote_plus(text)}"
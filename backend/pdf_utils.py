"""PDF resume parsing using pypdf (free, offline)."""
from io import BytesIO
import re
from pypdf import PdfReader


def parse_pdf_bytes(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    chunks = []
    for page in reader.pages:
        try:
            chunks.append(page.extract_text() or "")
        except Exception:
            continue
    text = "\n".join(chunks)
    return _clean(text)


def _clean(text: str) -> str:
    text = re.sub(r"\r", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

from __future__ import annotations

import io
import logging
import os
from datetime import date
from typing import Any

import httpx
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
)

log = logging.getLogger("mira.look_card")

BRAND_PINK = colors.HexColor("#E91E8C")
BRAND_LIGHT = colors.HexColor("#FFF0F8")
PAGE_W, PAGE_H = A4
MARGIN = 2 * cm


def _fetch_image(url: str, max_w: float, max_h: float) -> Image | None:
    """Download image from URL and return ReportLab Image object."""
    try:
        base = os.environ.get("BACKEND_BASE_URL", "http://localhost:8000")
        if url.startswith("/uploads/"):
            url = base + url
        resp = httpx.get(url, timeout=10)
        resp.raise_for_status()
        img = Image(io.BytesIO(resp.content))
        # Scale preserving aspect ratio
        scale = min(max_w / img.imageWidth, max_h / img.imageHeight)
        img.drawWidth = img.imageWidth * scale
        img.drawHeight = img.imageHeight * scale
        return img
    except Exception as e:
        log.warning("Could not load image %s: %s", url, e)
        return None


def generate_look_card(
    session_id: str,
    user_name: str,
    beauty_profile: dict[str, Any],
    tryon_results: list[dict],
    look_card_items: list[dict],
) -> bytes:
    """Generate a Look Card PDF. Returns raw PDF bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=MARGIN, bottomMargin=MARGIN,
        title=f"Mira Look Card – {user_name}",
    )

    styles = getSampleStyleSheet()
    heading1 = ParagraphStyle("h1", parent=styles["Heading1"], textColor=BRAND_PINK, fontSize=22, spaceAfter=4)
    heading2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=BRAND_PINK, fontSize=14, spaceBefore=14, spaceAfter=4)
    normal = styles["Normal"]
    small = ParagraphStyle("small", parent=normal, fontSize=9, textColor=colors.grey)

    story: list = []

    # ── Header ──────────────────────────────────────────────────────────────
    story.append(Paragraph("✨ Your Mira Look Card", heading1))
    story.append(Paragraph(f"{user_name}  ·  {date.today().strftime('%B %d, %Y')}", small))
    story.append(Spacer(1, 0.4 * cm))

    # ── Beauty Profile ───────────────────────────────────────────────────────
    story.append(Paragraph("Beauty Profile", heading2))
    skin_analysis = beauty_profile.get("skin_analysis") or {}
    skin_tone_data = beauty_profile.get("skin_tone") or {}
    if isinstance(skin_analysis, dict) and "error" in skin_analysis:
        skin_analysis = {}
    if isinstance(skin_tone_data, dict) and "error" in skin_tone_data:
        skin_tone_data = {}
    profile_rows = [
        ["Skin Type", skin_analysis.get("skin_type", "—")],
        ["Skin Tone", skin_tone_data.get("tone") or skin_tone_data.get("skin_tone", "—")],
        ["Undertone", skin_tone_data.get("undertone", "—")],
        ["Concerns", ", ".join(skin_analysis.get("concerns", [])) or "—"],
    ]
    profile_table = Table(profile_rows, colWidths=[4 * cm, 12 * cm])
    profile_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), BRAND_LIGHT),
        ("TEXTCOLOR", (0, 0), (0, -1), BRAND_PINK),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, BRAND_LIGHT]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(profile_table)

    # ── Try-On Gallery ───────────────────────────────────────────────────────
    if tryon_results:
        story.append(Paragraph("Your Try-Ons", heading2))
        IMG_W = 6 * cm
        IMG_H = 6 * cm
        # Pair up before/after; each tryon_result has image_url + makeup_type
        img_rows = []
        row_cells: list = []
        for i, tryon in enumerate(tryon_results):
            url = tryon.get("image_url", "")
            label = tryon.get("makeup_type", "Look").replace("_", " ").title()
            color_hint = tryon.get("color", "")
            caption = f"{label}" + (f" · {color_hint}" if color_hint else "")

            img_obj = _fetch_image(url, IMG_W, IMG_H) if url else None
            cell_content = [img_obj or Paragraph("[image unavailable]", small),
                            Paragraph(caption, small)]
            row_cells.append(cell_content)

            if len(row_cells) == 3 or i == len(tryon_results) - 1:
                # Pad to 3 columns
                while len(row_cells) < 3:
                    row_cells.append([Spacer(1, 1)])
                img_rows.append(row_cells)
                row_cells = []

        for row in img_rows:
            t = Table([row], colWidths=[IMG_W + 0.5 * cm] * 3)
            t.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]))
            story.append(t)

    # ── Product Recommendations ──────────────────────────────────────────────
    if look_card_items:
        story.append(Paragraph("Recommended Products", heading2))
        header = [
            Paragraph("<b>Product</b>", normal),
            Paragraph("<b>Brand</b>", normal),
            Paragraph("<b>Category</b>", normal),
            Paragraph("<b>Price</b>", normal),
        ]
        prod_rows = [header]
        for item in look_card_items:
            name = item.get("name", "—")
            link = item.get("affiliate_link") or item.get("url") or ""
            name_cell = Paragraph(f'<a href="{link}" color="#E91E8C">{name}</a>' if link else name, normal)
            prod_rows.append([
                name_cell,
                Paragraph(item.get("brand", "—"), normal),
                Paragraph(item.get("category", "—"), normal),
                Paragraph(f"${item.get('price', 0):.2f}", normal),
            ])

        prod_table = Table(prod_rows, colWidths=[6 * cm, 4 * cm, 4 * cm, 2.5 * cm])
        prod_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), BRAND_PINK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BRAND_LIGHT]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(prod_table)

    # ── Footer ───────────────────────────────────────────────────────────────
    story.append(Spacer(1, 1 * cm))
    story.append(Paragraph(
        "Generated by <b>Mira</b> — your AI beauty assistant  ·  mira.ai",
        ParagraphStyle("footer", parent=small, alignment=1, textColor=BRAND_PINK),
    ))

    doc.build(story)
    return buf.getvalue()
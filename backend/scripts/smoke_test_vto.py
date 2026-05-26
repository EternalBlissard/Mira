"""Smoke test for expanded makeup VTO + cloth-v3 support."""
import asyncio
import sys
from unittest.mock import AsyncMock, patch

sys.path.insert(0, ".")

from app.agent.tools import try_on_makeup, try_on_clothes


async def test_eye_shadow_makeup():
    mock_client = AsyncMock()
    mock_client.makeup_vto.return_value = {
        "task_id": "test-123",
        "results": {"url": "https://example.com/result.jpg"},
    }
    with patch("app.agent.tools._get_client", return_value=mock_client):
        result = await try_on_makeup.ainvoke({
            "image_url": "https://example.com/face.jpg",
            "makeup_type": "eye_shadow",
            "color": "#8B4513",
            "intensity": 70,
        })
    assert result["image_url"] == "https://example.com/result.jpg", f"Unexpected: {result}"
    assert "error" not in result, f"Got error: {result}"
    effects = mock_client.makeup_vto.call_args[0][1]
    assert effects[0]["category"] == "eye_shadow"
    assert effects[0]["palettes"][0]["colorIntensity"] == 70
    print("PASS: eye_shadow makeup")


async def test_all_makeup_types():
    all_types = ["lipstick", "blush", "eye_shadow", "eye_liner",
                 "eyelashes", "foundation", "eyebrows", "lip_liner"]
    mock_client = AsyncMock()
    mock_client.makeup_vto.return_value = {
        "task_id": "test-456",
        "results": {"url": "https://example.com/result.jpg"},
    }
    with patch("app.agent.tools._get_client", return_value=mock_client):
        for mt in all_types:
            result = await try_on_makeup.ainvoke({
                "image_url": "https://example.com/face.jpg",
                "makeup_type": mt,
            })
            assert "error" not in result, f"{mt} got error: {result}"
    print(f"PASS: all {len(all_types)} makeup types accepted")


async def test_combined_makeup():
    mock_client = AsyncMock()
    mock_client.makeup_vto.return_value = {
        "task_id": "test-789",
        "results": {"url": "https://example.com/result.jpg"},
    }
    with patch("app.agent.tools._get_client", return_value=mock_client):
        result = await try_on_makeup.ainvoke({
            "image_url": "https://example.com/face.jpg",
            "makeup_type": "lipstick,eye_shadow,blush",
        })
    assert "error" not in result, f"Got error: {result}"
    effects = mock_client.makeup_vto.call_args[0][1]
    assert len(effects) == 3, f"Expected 3 effects, got {len(effects)}"
    print("PASS: combined makeup (3 effects)")


async def test_clothes_with_image_url():
    mock_client = AsyncMock()
    mock_client.clothes_tryon_v3.return_value = {
        "task_id": "cloth-test-1",
        "results": {"url": "https://example.com/outfit.jpg"},
    }
    with patch("app.agent.tools._get_client", return_value=mock_client):
        result = await try_on_clothes.ainvoke({
            "image_url": "https://example.com/person.jpg",
            "clothing_image_url": "https://shop.example.com/dress.jpg",
            "garment_category": "upper_body",
        })
    assert result["image_url"] == "https://example.com/outfit.jpg"
    assert "error" not in result
    mock_client.clothes_tryon_v3.assert_called_once_with(
        "https://example.com/person.jpg",
        template_id="",
        ref_file_url="https://shop.example.com/dress.jpg",
        garment_category="upper_body",
    )
    print("PASS: clothes try-on with image URL (cloth-v3)")


async def test_clothes_missing_both():
    with patch("app.agent.tools._get_client", return_value=AsyncMock()):
        result = await try_on_clothes.ainvoke({
            "image_url": "https://example.com/person.jpg",
        })
    assert "error" in result
    print("PASS: clothes error when no template or image URL")


async def main():
    await test_eye_shadow_makeup()
    await test_all_makeup_types()
    await test_combined_makeup()
    await test_clothes_with_image_url()
    await test_clothes_missing_both()
    print("\n=== ALL SMOKE TESTS PASSED ===")


if __name__ == "__main__":
    asyncio.run(main())

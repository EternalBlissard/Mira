import httpx
import asyncio
import hashlib
import io
import json
import logging
import os
import time
import zipfile
from pathlib import Path
from urllib.parse import urlparse


API_BASE = "https://yce-api-01.makeupar.com"
MAX_CONCURRENT = 4
CACHE_DIR = Path(__file__).resolve().parent.parent.parent / "cache"

log = logging.getLogger("mira.perfect_corp")


class PerfectCorpError(Exception):
    def __init__(self, code: str, message: str = ""):
        self.code = code
        self.message = message
        super().__init__(f"{code}: {message}")


def _cache_key(feature: str, image_url: str, extra: str = "") -> Path:
    """Deterministic cache path from feature + image URL + optional extra."""
    h = hashlib.sha256(f"{feature}:{image_url}:{extra}".encode()).hexdigest()[:16]
    dest = CACHE_DIR / feature
    dest.mkdir(parents=True, exist_ok=True)
    return dest / f"{h}.json"


class PerfectCorpClient:
    def __init__(self, api_key: str, use_cache: bool = True):
        self.api_key = api_key
        self.use_cache = use_cache
        self._semaphore = asyncio.Semaphore(MAX_CONCURRENT)

    def _auth_headers(self) -> dict:
        return {"Authorization": f"Bearer {self.api_key}"}

    def _json_headers(self) -> dict:
        return {
            **self._auth_headers(),
            "Content-Type": "application/json",
        }

    async def _api_request(self, method: str, url: str, **kwargs) -> dict:
        """Rate-limited API call with error checking."""
        async with self._semaphore:
            t0 = time.monotonic()
            async with httpx.AsyncClient(timeout=60) as client:
                resp = await client.request(method, url, **kwargs)
                elapsed_ms = (time.monotonic() - t0) * 1000
                if not resp.is_success:
                    log.error("%s %s → %d (%.0fms): %s", method, url, resp.status_code, elapsed_ms, resp.text)
                else:
                    log.debug("%s %s → %d (%.0fms)", method, url, resp.status_code, elapsed_ms)
                resp.raise_for_status()
                body = resp.json()
                if body.get("error_code"):
                    raise PerfectCorpError(
                        body["error_code"], body.get("error_message", "")
                    )
                return body

    # ── Step 1: Register file metadata, get presigned S3 URL ──

    async def _register_file(
        self, feature: str, content_type: str, file_name: str, file_size: int
    ) -> dict:
        """POST file metadata → returns {file_id, upload_url, upload_headers}."""
        body = await self._api_request(
            "POST",
            f"{API_BASE}/s2s/v2.0/file/{feature}",
            headers=self._json_headers(),
            json={
                "files": [
                    {
                        "content_type": content_type,
                        "file_name": file_name,
                        "file_size": file_size,
                    }
                ]
            },
        )
        # Response: data.files[0].{file_id, requests: [{method, url, headers}]}
        file_info = body["data"]["files"][0]
        requests_info = file_info["requests"][0]
        return {
            "file_id": file_info["file_id"],
            "upload_url": requests_info["url"],
            "upload_headers": requests_info.get("headers", {}),
        }

    # ── Step 2: PUT image binary to presigned S3 URL ──

    async def _upload_to_s3(
        self,
        upload_url: str,
        image_bytes: bytes,
        content_type: str,
        upload_headers: dict = None,
    ):
        headers = {
            "Content-Type": content_type,
            "Content-Length": str(len(image_bytes)),
        }
        if upload_headers:
            headers.update(upload_headers)
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.put(upload_url, content=image_bytes, headers=headers)
            resp.raise_for_status()

    # ── Step 3: Submit task, return task_id ──

    async def _run_task(self, feature: str, payload: dict) -> str:
        body = await self._api_request(
            "POST",
            f"{API_BASE}/s2s/v2.0/task/{feature}",
            headers=self._json_headers(),
            json=payload,
        )
        raw = body["data"]
        item = raw[0] if isinstance(raw, list) else raw
        return item["task_id"]

    # ── Step 4: Poll — GET /{task_id} in path ──

    async def _poll_result(
        self, feature: str, task_id: str, max_wait: int = 120, interval: int = 3
    ) -> dict:
        elapsed = 0
        while elapsed < max_wait:
            body = await self._api_request(
                "GET",
                f"{API_BASE}/s2s/v2.0/task/{feature}/{task_id}",
                headers=self._json_headers(),
            )
            raw = body["data"]
            data = raw[0] if isinstance(raw, list) else raw
            status = data.get("task_status") or data.get("status", "")
            if status == "success":
                return data
            if status in ("failed", "error"):
                raise PerfectCorpError(
                    data.get("error_code") or data.get("errorCode", "unknown"),
                    data.get("error_message") or data.get("error", "task failed"),
                )
            await asyncio.sleep(interval)
            elapsed += interval
        raise TimeoutError(f"Task {task_id} did not complete in {max_wait}s")

    # ── Download + extract ZIP result (analysis endpoints return ZIP) ──

    async def _extract_zip_result(self, zip_url: str) -> dict:
        """Download the result ZIP and return parsed JSON from first .json file inside."""
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.get(zip_url)
            resp.raise_for_status()
        with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
            json_files = [n for n in zf.namelist() if n.endswith(".json")]
            if not json_files:
                raise ValueError(f"No JSON file found in result ZIP. Contents: {zf.namelist()}")
            with zf.open(json_files[0]) as f:
                return json.load(f)

    # ── Convenience: download image from URL ──

    async def _download_image(self, image_url: str) -> tuple[bytes, str, str]:
        """Download image → (bytes, content_type, filename)."""
        async with httpx.AsyncClient(timeout=30, follow_redirects=True) as client:
            resp = await client.get(image_url)
            resp.raise_for_status()
            content_type = resp.headers.get("content-type", "image/jpeg")
            if ";" in content_type:
                content_type = content_type.split(";")[0].strip()
            path = urlparse(image_url).path
            file_name = os.path.basename(path) or "photo.jpg"
            if "." not in file_name:
                ext = content_type.split("/")[-1].replace("jpeg", "jpg")
                file_name = f"photo.{ext}"
            return resp.content, content_type, file_name

    # ── Full upload cycle: URL → register → S3 PUT → file_id ──

    async def _upload_image(self, feature: str, image_url: str) -> str:
        image_bytes, content_type, file_name = await self._download_image(image_url)
        reg = await self._register_file(feature, content_type, file_name, len(image_bytes))
        await self._upload_to_s3(
            reg["upload_url"], image_bytes, content_type, reg.get("upload_headers")
        )
        return reg["file_id"]

    # ── High-level API methods ──────────────────────────────

    def _read_cache(self, path: Path) -> dict | None:
        if self.use_cache and path.exists():
            log.info("cache HIT %s", path.name)
            return json.loads(path.read_text())
        return None

    def _write_cache(self, path: Path, data: dict) -> None:
        if self.use_cache:
            path.write_text(json.dumps(data, indent=2))
            log.info("cache WRITE %s", path.name)

    async def analyze_skin(self, image_url: str) -> dict:
        cp = _cache_key("skin-analysis", image_url)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("skin-analysis", image_url)
        task_id = await self._run_task(
            "skin-analysis",
            {
                "src_file_id": file_id,
                "dst_actions": [
                    "acne", "wrinkle", "dark_circle_v2",
                    "redness", "oiliness", "pore",
                    "age_spot", "eye_bag", "texture",
                    "skin_type", "radiance", "moisture",
                ],
            },
        )
        result = await self._poll_result("skin-analysis", task_id)
        zip_url = result.get("results", {}).get("url")
        if zip_url:
            result["parsed"] = await self._extract_zip_result(zip_url)
        self._write_cache(cp, result)
        return result

    async def analyze_skin_tone(self, image_url: str) -> dict:
        cp = _cache_key("skin-tone-analysis", image_url)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("skin-tone-analysis", image_url)
        task_id = await self._run_task(
            "skin-tone-analysis",
            {"src_file_id": file_id},
        )
        result = await self._poll_result("skin-tone-analysis", task_id)
        zip_url = result.get("results", {}).get("url")
        if zip_url:
            result["parsed"] = await self._extract_zip_result(zip_url)
        self._write_cache(cp, result)
        return result

    async def analyze_face(self, image_url: str) -> dict:
        cp = _cache_key("face-analysis", image_url)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("face-analysis", image_url)
        task_id = await self._run_task(
            "face-analysis",
            {"src_file_id": file_id},
        )
        result = await self._poll_result("face-analysis", task_id)
        zip_url = result.get("results", {}).get("url")
        if zip_url:
            result["parsed"] = await self._extract_zip_result(zip_url)
        self._write_cache(cp, result)
        return result

    async def makeup_vto(self, image_url: str, effects: list[dict]) -> dict:
        extra = json.dumps(effects, sort_keys=True)
        cp = _cache_key("makeup-vto", image_url, extra)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("makeup-vto", image_url)
        task_id = await self._run_task(
            "makeup-vto",
            {"src_file_id": file_id, "effects": effects},
        )
        result = await self._poll_result("makeup-vto", task_id)
        self._write_cache(cp, result)
        return result

    async def clothes_tryon(self, person_url: str, template_id: str) -> dict:
        cp = _cache_key("cloth", person_url, template_id)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("cloth", person_url)
        task_id = await self._run_task(
            "cloth",
            {"src_file_id": file_id, "template_id": template_id},
        )
        result = await self._poll_result("cloth", task_id)
        self._write_cache(cp, result)
        return result

    async def clothes_tryon_v3(
        self,
        person_url: str,
        template_id: str = "",
        ref_file_url: str = "",
        garment_category: str = "full_body",
    ) -> dict:
        cp = _cache_key("cloth-v3", person_url, f"{template_id}:{ref_file_url}:{garment_category}")
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("cloth-v3", person_url)
        payload = {"src_file_id": file_id, "garment_category": garment_category}
        if template_id:
            payload["template_id"] = template_id
        elif ref_file_url:
            payload["ref_file_url"] = ref_file_url
        else:
            raise ValueError("Either template_id or ref_file_url is required")
        task_id = await self._run_task("cloth-v3", payload)
        result = await self._poll_result("cloth-v3", task_id)
        self._write_cache(cp, result)
        return result

    async def hairstyle_gen(self, image_url: str, template_id: str) -> dict:
        cp = _cache_key("hair-style", image_url, template_id)
        cached = self._read_cache(cp)
        if cached:
            return cached
        file_id = await self._upload_image("hair-style", image_url)
        task_id = await self._run_task(
            "hair-style",
            {"src_file_id": file_id, "template_id": template_id},
        )
        result = await self._poll_result("hair-style", task_id)
        self._write_cache(cp, result)
        return result

    async def get_templates(self, feature: str) -> list:
        cp = _cache_key("templates", feature)
        cached = self._read_cache(cp)
        if cached:
            return cached
        body = await self._api_request(
            "GET",
            f"{API_BASE}/s2s/v2.0/task/template/{feature}",
            headers=self._json_headers(),
        )
        templates = body["data"]["templates"]
        self._write_cache(cp, templates)
        return templates

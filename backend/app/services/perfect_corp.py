import httpx
import asyncio
import io
import json
import os
import zipfile
from urllib.parse import urlparse


API_BASE = "https://yce-api-01.makeupar.com"
MAX_CONCURRENT = 4


class PerfectCorpError(Exception):
    def __init__(self, code: str, message: str = ""):
        self.code = code
        self.message = message
        super().__init__(f"{code}: {message}")


class PerfectCorpClient:
    def __init__(self, api_key: str):
        self.api_key = api_key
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
            async with httpx.AsyncClient(timeout=60) as client:
                resp = await client.request(method, url, **kwargs)
                if not resp.is_success:
                    print(f"[API ERROR] {resp.status_code} {method} {url}")
                    print(f"[API ERROR] body: {resp.text}")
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

    async def analyze_skin(self, image_url: str) -> dict:
        file_id = await self._upload_image("skin-analysis", image_url)
        task_id = await self._run_task(
            "skin-analysis",
            {
                "src_file_id": file_id,
                # SD-only actions — no hd_ prefix, no mixing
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
        return result

    async def analyze_skin_tone(self, image_url: str) -> dict:
        file_id = await self._upload_image("skin-tone-analysis", image_url)
        task_id = await self._run_task(
            "skin-tone-analysis",
            {"src_file_id": file_id},
        )
        result = await self._poll_result("skin-tone-analysis", task_id)
        zip_url = result.get("results", {}).get("url")
        if zip_url:
            result["parsed"] = await self._extract_zip_result(zip_url)
        return result

    async def analyze_face(self, image_url: str) -> dict:
        """Face attribute analysis. /file/face-attribute 404s in v2.0 — trying face-analysis."""
        file_id = await self._upload_image("face-analysis", image_url)
        task_id = await self._run_task(
            "face-analysis",
            {"src_file_id": file_id},
        )
        result = await self._poll_result("face-analysis", task_id)
        zip_url = result.get("results", {}).get("url")
        if zip_url:
            result["parsed"] = await self._extract_zip_result(zip_url)
        return result

    async def makeup_vto(self, image_url: str, effects: list[dict]) -> dict:
        file_id = await self._upload_image("makeup-vto", image_url)
        task_id = await self._run_task(
            "makeup-vto",
            {"src_file_id": file_id, "effects": effects},
        )
        return await self._poll_result("makeup-vto", task_id)

    async def clothes_tryon(self, person_url: str, template_id: str) -> dict:
        file_id = await self._upload_image("cloth", person_url)
        task_id = await self._run_task(
            "cloth",
            {"src_file_id": file_id, "template_id": template_id},
        )
        return await self._poll_result("cloth", task_id)

    async def hairstyle_gen(self, image_url: str, template_id: str) -> dict:
        file_id = await self._upload_image("hair-style", image_url)
        task_id = await self._run_task(
            "hair-style",
            {"src_file_id": file_id, "template_id": template_id},
        )
        return await self._poll_result("hair-style", task_id)

    async def get_templates(self, feature: str) -> list:
        body = await self._api_request(
            "GET",
            f"{API_BASE}/s2s/v2.0/task/template/{feature}",
            headers=self._json_headers(),
        )
        return body["data"]["templates"]

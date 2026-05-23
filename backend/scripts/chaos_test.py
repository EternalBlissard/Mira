import argparse
import logging
import time
from aiohttp import web, ClientSession, ClientTimeout

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("chaos")

DEFAULT_REAL_GATEWAY = "https://gateway.truefoundry.ai"


def make_app(chaos_seconds: int, real_gateway: str, fail_requests: int = 3) -> web.Application:
    start_time = time.time()
    request_count = 0

    async def proxy_handler(request: web.Request) -> web.Response:
        nonlocal request_count
        elapsed = time.time() - start_time
        in_time_window = elapsed < chaos_seconds

        if in_time_window:
            request_count += 1
            in_chaos = request_count <= fail_requests
        else:
            in_chaos = False

        path = request.path
        qs = request.query_string
        url = f"{real_gateway}{path}"
        if qs:
            url += f"?{qs}"

        if in_chaos:
            log.warning(
                "CHAOS: injecting 500 on %s %s (request %d/%d)",
                request.method, path, request_count, fail_requests,
            )
            return web.Response(
                status=500,
                content_type="application/json",
                text='{"error": {"message": "chaos proxy: simulated upstream failure", "type": "server_error", "code": 500}}',
            )

        body = await request.read()
        headers = {
            k: v for k, v in request.headers.items()
            if k.lower() not in ("host", "content-length")
        }

        log.info("PASSTHROUGH: %s %s", request.method, path)

        async with ClientSession(timeout=ClientTimeout(total=120)) as session:
            async with session.request(
                method=request.method,
                url=url,
                headers=headers,
                data=body if body else None,
            ) as resp:
                resp_body = await resp.read()
                return web.Response(
                    status=resp.status,
                    headers={
                        k: v for k, v in resp.headers.items()
                        if k.lower() not in ("transfer-encoding", "content-encoding")
                    },
                    body=resp_body,
                )

    async def status_handler(request: web.Request) -> web.Response:
        elapsed = time.time() - start_time
        in_time_window = elapsed < chaos_seconds
        return web.json_response({
            "chaos_active": in_time_window and request_count <= fail_requests,
            "requests_failed": request_count,
            "fail_requests_limit": fail_requests,
            "elapsed_seconds": round(elapsed, 1),
            "chaos_window_seconds": chaos_seconds,
            "remaining_seconds": max(0, round(chaos_seconds - elapsed, 1)),
        })

    app = web.Application()
    app.router.add_route("GET", "/__chaos_status", status_handler)
    app.router.add_route("*", "/{path_info:.*}", proxy_handler)
    return app


def main():
    parser = argparse.ArgumentParser(description="TrueFoundry chaos proxy")
    parser.add_argument("--port", type=int, default=8888)
    parser.add_argument(
        "--chaos-seconds",
        type=int,
        default=30,
        help="How many seconds to inject 500 errors (default: 30)",
    )
    parser.add_argument(
        "--real-gateway",
        default=DEFAULT_REAL_GATEWAY,
        help="Real TF gateway URL to proxy to after chaos window",
    )
    parser.add_argument(
        "--fail-requests",
        type=int,
        default=3,
        help="Number of requests to fail before passing through (default: 3)",
    )
    args = parser.parse_args()

    real_gateway = args.real_gateway.rstrip("/")

    log.info("=" * 55)
    log.info("Chaos proxy starting on http://localhost:%d", args.port)
    log.info("Failing first %d requests, then passing through", args.fail_requests)
    log.info("Time window: %ds", args.chaos_seconds)
    log.info("Proxying to: %s", real_gateway)
    log.info("Status:      http://localhost:%d/__chaos_status", args.port)
    log.info("=" * 55)
    log.info("Set env:  TRUEFOUNDRY_GATEWAY_URL=http://localhost:%d", args.port)
    log.info("=" * 55)

    app = make_app(args.chaos_seconds, real_gateway, args.fail_requests)
    web.run_app(app, port=args.port)


if __name__ == "__main__":
    main()
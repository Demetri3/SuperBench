"""Portable reference client using only Python's standard library."""

import argparse, getpass, json, os, secrets, ssl, sys, time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


def request(base, path, data=None, token=None, key=None):
    headers = {"Content-Type": "application/json", "X-SuperBench-Client": "1"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if key:
        headers["Idempotency-Key"] = key
    req = Request(
        base + "/api/v1" + path,
        data=json.dumps(data).encode() if data is not None else None,
        headers=headers,
    )
    with urlopen(req, timeout=20) as response:
        return json.load(response)


def measure():
    start = time.perf_counter()
    x = 17
    for _ in range(200000):
        x = (x * 1664525 + 1013904223) & 0xFFFFFFFF
    seconds = time.perf_counter() - start
    return 0.2 / seconds


def main():
    parser = argparse.ArgumentParser(
        description="Measure a local Python integer workload and optionally upload a private result."
    )
    parser.add_argument("--server", default="http://127.0.0.1:3000")
    parser.add_argument(
        "--configuration", help="Version 1 JSON exported from My devices"
    )
    args = parser.parse_args()
    origin = urlsplit(args.server)
    if origin.scheme != "https" and not (
        origin.scheme == "http" and origin.hostname in {"localhost", "127.0.0.1", "::1"}
    ):
        parser.error("Remote servers require HTTPS.")
    config = {"fields": {}, "provenance": {}}
    if args.configuration:
        with open(args.configuration) as f:
            doc = json.load(f)
        if doc.get("schema_version") != 1:
            parser.error("Version 1 configuration required.")
        config = doc["configuration"]
    if (
        input(
            "Run one local warm-up and five native Python integer passes? [y/N] "
        ).lower()
        != "y"
    ):
        return
    start = time.perf_counter()
    measure()
    samples = [measure() for _ in range(5)]
    result = {
        "configuration": config,
        "version_id": "native-python-int-v1",
        "passes": samples,
        "environment": {
            "client": "SuperBench reference CLI 1.0 / Python " + sys.version.split()[0],
            "duration_ms": (time.perf_counter() - start) * 1000,
        },
        "execution_consent": True,
    }
    print(json.dumps(result, indent=2))
    if input("Prepare an optional private upload? [y/N] ").lower() != "y":
        return
    token = request(
        args.server,
        "/link/redeem",
        {"token": getpass.getpass("One-time pairing code from Settings: ")},
    )["access_token"]
    try:
        session = request(args.server, "/benchmark-sessions", {}, token)["id"]
        omitted = input(
            "Optional configuration keys to remove, comma-separated: "
        ).split(",")
        for k in omitted:
            config["fields"].pop(k.strip(), None)
            config["provenance"].pop(k.strip(), None)
        payload = {**result, "session_id": session, "upload_consent": True}
        print(json.dumps(payload, indent=2))
        if input("Approve this exact private upload? [y/N] ").lower() == "y":
            print(
                json.dumps(
                    request(args.server, "/runs", payload, token, secrets.token_hex(16))
                )
            )
    finally:
        request(args.server, "/auth/logout", {}, token)


if __name__ == "__main__":
    main()

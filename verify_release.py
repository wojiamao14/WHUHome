"""Verify WHUHome public release files. --stage also prepares the Pages directory."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
from zipfile import ZipFile

import pages
from release_info import APK, VERSION, VERSION_CODE, PACKAGE, CERT_SHA256

candidate = Path("release") / APK
published = Path("docs/Luoxu-P1.apk")


def require(condition, message):
    if not condition:
        raise SystemExit("Release check failed: " + message)


def output(*args):
    return subprocess.check_output(args).decode("utf-8", errors="replace")


def verify_build():
    root = Path(os.environ.get("WHU_TOOLCHAIN", "../apk"))
    tools = root / "tools"
    badge = output(tools / "aapt2.exe", "dump", "badging", candidate)
    expected = f"package: name='{PACKAGE}' versionCode='{VERSION_CODE}' versionName='{VERSION}'"
    require(badge.startswith(expected + " "), "unexpected package or version")
    report = output(root / "java/bin/java.exe", "-jar", tools / "lib/apksigner.jar",
                    "verify", "--print-certs", candidate)
    signatures = [line.split(": ")[-1] for line in report.splitlines()
                  if line.startswith("Signer #") and "certificate SHA-256 digest:" in line]
    require(signatures == [CERT_SHA256], "signer differs from published certificate")
    with ZipFile(candidate) as apk:
        require(apk.testzip() is None, "invalid APK archive")
        for name in ("assets/home.html", "assets/index.html", "assets/schedule-table.js"):
            require(apk.read(name) == Path(name).read_bytes(), "stale " + name)
    for name in ("assets/home.html", "release/WHUHome.html"):
        require("whuhome　" + VERSION + "　" in Path(name).read_text(encoding="utf8"),
                "wrong footer in " + name)
    readme = Path("README.md").read_text(encoding="utf-8-sig")
    for target in ("", "Luoxu-P1.apk", "WHUHome-Sync.zip"):
        require(f"/WHUHome/{target}?v={VERSION})" in readme, "README link " + target)
    require(VERSION in Path("docs/DEMO_SCRIPT.md").read_text(encoding="utf8"), "demo version")


def verify_pages():
    require(published.read_bytes() == candidate.read_bytes(), "stale docs/Luoxu-P1.apk")
    require(Path("docs/index.html").read_bytes() == pages.page_bytes(), "stale docs/index.html")
    with ZipFile("docs/WHUHome-Sync.zip") as archive:
        for name in ("extension/manifest.json", "extension/home.js", "extension/worker.js",
                     "extension/detect.js", "schedule-table.js"):
            require(archive.read(Path(name).name) == Path(name).read_bytes(), "stale " + name)
    for path in (Path("docs/index.html"), published, Path("docs/WHUHome-Sync.zip")):
        print(path, hashlib.sha256(path.read_bytes()).hexdigest())


def verify_online():
    """Compare the public download URLs to the already verified local files."""
    base = "https://wojiamao14.github.io/WHUHome/"
    for path in (Path("docs/index.html"), published, Path("docs/WHUHome-Sync.zip")):
        target = "" if path.name == "index.html" else path.name
        url = f"{base}{target}?v={VERSION}"
        payload = subprocess.check_output([
            "curl.exe", "--fail", "--silent", "--show-error", "--max-time", "45",
            "--retry", "2", "--header", "Cache-Control: no-cache", url])
        print(url, hashlib.sha256(payload).hexdigest())
        require(payload == path.read_bytes(), "published file differs: " + url)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--stage", action="store_true")
    parser.add_argument("--ui", action="store_true", help="Exercise the staged web and Android screens in Edge")
    parser.add_argument("--online", action="store_true", help="Compare public versioned downloads to staged bytes")
    args = parser.parse_args()
    subprocess.run([sys.executable, 'bundle.py', '--check'], check=True)
    verify_build()
    if args.stage:
        pages.prepare()
        shutil.copyfile(candidate, published)
    verify_pages()
    if args.ui:
        for flags in ([], ["--native"]):
            subprocess.run(["node", "qa.cjs", "--artifact", *flags], check=True)
    if args.online:
        verify_online()
    print("Verified", PACKAGE, VERSION, VERSION_CODE)

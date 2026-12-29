"""Verify WHUHome public release files. --stage also prepares the Pages directory."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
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


def verify_apk(path, code, version, get_asset):
    root = Path(os.environ.get("WHU_TOOLCHAIN", "../apk"))
    tools = root / "tools"
    badge = output(tools / "aapt2.exe", "dump", "badging", path)
    expected = f"package: name='{PACKAGE}' versionCode='{code}' versionName='{version}'"
    require(badge.startswith(expected + " "), "unexpected package or version")
    report = output(root / "java/bin/java.exe", "-jar", tools / "lib/apksigner.jar",
                    "verify", "--print-certs", path)
    signatures = [line.split(": ")[-1] for line in report.splitlines()
                  if line.startswith("Signer #") and "certificate SHA-256 digest:" in line]
    require(signatures == [CERT_SHA256], "signer differs from published certificate")
    with ZipFile(path) as apk:
        require(apk.testzip() is None, "invalid APK archive")
        for name in ("assets/home.html", "assets/index.html", "assets/schedule-table.js"):
            require(apk.read(name) == get_asset(name), "stale " + name)


def verify_build():
    verify_apk(candidate, VERSION_CODE, VERSION, lambda name: Path(name).read_bytes())
    root = Path(os.environ.get("WHU_TOOLCHAIN", "../apk"))
    manifest = output(root / "tools/aapt2.exe", "dump", "xmltree", candidate, "--file", "AndroidManifest.xml")
    require("ShareText" in manifest and "android.intent.action.SEND" in manifest and
            "text/plain" in manifest and "android.intent.action.SEND_MULTIPLE" not in manifest,
            "missing single plain-text share entry")
    for name in ("assets/home.html", "release/WHUHome.html"):
        require("whuhome　" + VERSION + "　" in Path(name).read_text(encoding="utf8"),
                "wrong footer in " + name)
    readme = Path("README.md").read_text(encoding="utf-8-sig")
    for target in ("", "Luoxu-P1.apk", "WHUHome-Sync.zip"):
        require(f"/WHUHome/{target}?v={VERSION})" in readme, "README link " + target)
    require(VERSION in Path("docs/DEMO_SCRIPT.md").read_text(encoding="utf8"), "demo version")


def rehearse_rollback():
    """Replay older UI and storage, never install, downgrade or deploy a package."""
    previous = "500cbbd2d9a98a8d398a607f4737c345725e1119"
    def archived(name):
        return subprocess.check_output(["git", "show", previous + ":" + name])

    require(VERSION_CODE > 30, "expected a build after 2.13.0")
    web = archived("docs/index.html")
    apk = archived("docs/Luoxu-P1.apk")
    require(hashlib.sha256(web).hexdigest() ==
            "a9058f0a768308c674c8f43a3803ec12a002241de63297acb0b4294f9040f365",
            "unexpected 2.13.0 web archive")
    require(hashlib.sha256(apk).hexdigest() ==
            "502d31afdf9716d0d8127c1913819e32690acfa3480da7d8721a456cad2139f0",
            "unexpected 2.13.0 Android archive")
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "baseline.apk"
        path.write_bytes(apk)
        verify_apk(path, 30, "2.13.0", archived)
    for flags in ([], ["--native"]):
        subprocess.run(["node", "qa.cjs", "--rollback", "--no-shots", *flags], check=True)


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
    parser.add_argument("--rollback", action="store_true", help="Rehearse a local web and WebView content rollback using Git history")
    parser.add_argument("--ui", action="store_true", help="Exercise the staged web and Android screens in Edge")
    parser.add_argument("--online", action="store_true", help="Compare public versioned downloads to staged bytes")
    args = parser.parse_args()
    if args.stage and args.rollback:
        parser.error("stage the release before a read-only rollback rehearsal")
    subprocess.run([sys.executable, 'bundle.py', '--check'], check=True)
    verify_build()
    if args.stage:
        pages.prepare()
        shutil.copyfile(candidate, published)
    verify_pages()
    if args.rollback:
        rehearse_rollback()
    if args.ui:
        for flags in ([], ["--native"]):
            subprocess.run(["node", "qa.cjs", "--artifact", *flags], check=True)
            for scenario in ("--trial-revision", "--sync-rooms", "--jian", "--rehearse", "--prep", "--jian-watch", "--share-text", "--jian-legs", "--jian-resume"):
                subprocess.run(["node", "qa.cjs", scenario, "--no-shots", *flags], check=True)
    if args.online:
        verify_online()
    print("Verified", PACKAGE, VERSION, VERSION_CODE)

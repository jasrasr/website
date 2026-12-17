"""Build a deterministic static demo from reviewed Git blobs only."""
import hashlib
import json
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

def command(*args):
    return subprocess.check_output(args).decode().strip()

def package(project, output):
    slug = project["id"]
    if not re.fullmatch("[a-z][a-z0-9-]{1,50}", slug):
        raise ValueError("Invalid project ID")
    files = {}
    for name, entry in project["files"].items():
        source = entry["source"]
        for path in (source.removeprefix(".github/demo/"), name):
            if not re.fullmatch(r"(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+(?:\.(?:html|css|js|md|txt))?", path):
                raise ValueError("Unsafe path or extension")
            if re.search(r"(?i)(?:^|/)(?:data|config|logs|private|vendor|secrets?|uploads)(?:/|\.|$)", path):
                raise ValueError("Runtime path")
        if name.lower() in {k.lower() for k in files}:
            raise ValueError("Duplicate destination")
        meta = command("git", "ls-tree", "HEAD", "--", source)
        if not meta.startswith("100644 blob ") or meta.split("\t")[-1] != source:
            raise ValueError("Expected a regular committed file")
        raw = subprocess.check_output(["git", "show", "HEAD:" + source])
        if hashlib.sha256(raw).hexdigest() != entry["sha256"]:
            raise ValueError("Source changed. Review before approving a new digest")
        if re.search(r"(?i)(private key|github_pat_|gh[pousr]_|password|api[_-]?key|bearer\s|[\w.+-]+@[\w.-]+\.\w+)", raw.decode()):
            raise ValueError("Potential secret or personal data")
        files[name] = raw
    if not {"index.html", "README.md", "VERSION", "CHANGELOG.md"} <= files.keys():
        raise ValueError("Incomplete demo")
    version = files["VERSION"].decode().strip()
    if not re.fullmatch(r"(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}", version) or ("## " + version) not in files["CHANGELOG.md"].decode().splitlines():
        raise ValueError("Version mismatch")
    archive = output / (slug + "-" + version + ".zip")
    with zipfile.ZipFile(archive, "x") as z:
        for name in sorted(files):
            z.writestr(zipfile.ZipInfo(name), files[name])
    with zipfile.ZipFile(archive) as z:
        if z.testzip() or {n:z.read(n) for n in z.namelist()} != files:
            raise ValueError("Archive verification failed")
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    checksum = archive.with_suffix(".sha256")
    checksum.write_text(f"{digest}  {archive.name}\n")
    print(slug, version, digest)
    return archive, checksum, digest, version

def publish(project, archive, checksum, digest, version):
    target = "jasrasr/" + project["id"]
    if os.environ.get("GITHUB_REF") != "refs/heads/main" or os.environ.get("APPROVED_TARGET") != target:
        raise ValueError("Target approval required")
    if os.environ.get("APPROVED_SHA256") != digest or "LICENSE" not in project["files"]:
        raise ValueError("Package approval and license required")
    if command("gh", "repo", "view", target, "--json", "visibility", "--jq", ".visibility") != "PRIVATE":
        raise ValueError("Private staging target required")
    source = command("git", "rev-parse", "HEAD")
    tag = "v" + version
    tags = command("gh", "api", "--paginate", f"repos/{target}/tags", "--jq", ".[].name").splitlines()
    for existing in tags:
        if re.fullmatch(r"v\d+\.\d+\.\d+", existing) and tuple(map(int, existing[1:].split("."))) >= tuple(map(int, version.split("."))):
            raise ValueError("Version already tagged or older")
    releases = command("gh", "release", "list", "-R", target, "--limit", "100", "--json", "tagName", "--jq", ".[].tagName")
    if tag in releases.splitlines():
        print("Draft already exists, leaving it untouched")
        return
    command("gh", "release", "create", tag, str(archive), str(checksum), "-R", target,
            "--draft", "--title", tag, "--notes", f"Website source {source}\nSHA256 {digest}")

if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=False)
    for project in json.loads(Path("project-mirrors.json").read_text()):
        result = package(project, out)
        if project["enabled"] is True and "--publish" in sys.argv:
            publish(project, *result)

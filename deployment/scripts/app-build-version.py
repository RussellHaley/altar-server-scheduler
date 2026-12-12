#!/usr/bin/env python3
"""Print the build label and full Git revision for the scheduler app context."""

from fnmatch import fnmatchcase
from pathlib import Path
import posixpath
import subprocess
import sys


def git(*args):
    return subprocess.check_output(["git", "-C", str(context), *args])


def ignore_rules():
    # A Dockerfile-specific ignore file takes precedence over the context file.
    specific = context / "Dockerfile.dockerignore"
    source = specific if specific.is_file() else context / ".dockerignore"
    if not source.is_file():
        return []
    rules = []
    for line in source.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith("#"):
            continue
        line = line.strip()
        include = line.startswith("!")
        pattern = posixpath.normpath(line.removeprefix("!").strip().lstrip("/"))
        if pattern != ".":
            rules.append((include, pattern.split("/")))
    return rules


def matches_prefix(parts, patterns):
    """Match relative to the context root, with a match on a parent covering its files."""
    if not patterns:
        return True
    pattern, *rest = patterns
    if pattern == "**":
        return any(matches_prefix(parts[index:], rest) for index in range(len(parts) + 1))
    return bool(parts) and fnmatchcase(parts[0], pattern) and matches_prefix(parts[1:], rest)


def in_context(path, rules):
    if path in {"Dockerfile", ".dockerignore", "Dockerfile.dockerignore"}:
        return True
    included = True
    parts = path.split("/")
    for reincluded, patterns in rules:
        if matches_prefix(parts, patterns):
            included = reincluded
    return included


context = Path(sys.argv[1]).resolve()
revision = git("rev-parse", "HEAD").decode().strip()
release = subprocess.run(
    ["git", "-C", str(context), "describe", "--tags", "--abbrev=0",
     "--match", "v[0-9][0-9][0-9][0-9].[0-9][0-9].[0-9]*", revision],
    capture_output=True, text=True, check=False,
)
tag = release.stdout.strip() if release.returncode == 0 else None
version = tag or "development"
if not tag or git("rev-parse", f"{tag}^{{commit}}").decode().strip() != revision:
    version += "+g" + git("rev-parse", "--short=8", revision).decode().strip()

tracked = git("diff", "--relative", "--name-only", "--no-renames", "-z", "HEAD", "--", ".")
# Include files ignored by Git if Docker would still copy them into the image.
untracked = git("ls-files", "--others", "-z", "--", ".")
rules = ignore_rules()
paths = set(tracked.split(b"\0") + untracked.split(b"\0"))
if any(in_context(path.decode(errors="surrogateescape"), rules) for path in paths if path):
    version += "_dirty"

print(version)
print(revision)

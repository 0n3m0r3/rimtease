#!/usr/bin/env python3
"""Build the static Astro + Preact + Pagefind site and verify links and public output."""
from pathlib import Path
import shutil
import subprocess
from assets import version_assets

ROOT = Path(__file__).resolve().parents[1]

if __name__ == "__main__":
    subprocess.run(["python3", "-m", "unittest", "discover", "-s", "tools", "-p", "test_*.py"],
                   cwd=ROOT, check=True)
    npm = shutil.which("npm")
    node = shutil.which("node")
    if not node or not npm:
        raise RuntimeError("Node.js and npm are required to build and test the Astro site.")
    node_tests = sorted(str(p.relative_to(ROOT)) for p in (ROOT / "tools").glob("test_*.mjs"))
    if node_tests:
        subprocess.run([node, "--test", *node_tests], cwd=ROOT, check=True)

    site = ROOT / "_site"
    if site.is_symlink():
        raise RuntimeError("Build output must not be a symlink.")
    if site.exists():
        shutil.rmtree(site)

    subprocess.run([npm, "run", "build"], cwd=ROOT, check=True)
    version_assets(site)
    subprocess.run(["python3", "tools/check.py"], cwd=ROOT, check=True)

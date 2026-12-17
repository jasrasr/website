"""Run with python .github/test_export.py from the website root."""
import copy
import json
import tempfile
from pathlib import Path
from export import package

demo = json.loads(Path("project-mirrors.json").read_text())[0]
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    first = package(demo, root)
    second = root / "second"
    second.mkdir()
    assert package(demo, second)[2] == first[2]
    for key, bad in [("source", "../index.html"), ("source", "data/index.html"),
                     ("source", ".github/demo/../index.html"), ("sha256", "0" * 64)]:
        changed = copy.deepcopy(demo)
        changed["files"]["index.html"][key] = bad
        try:
            package(changed, root)
        except ValueError:
            continue
        raise AssertionError("Unsafe input accepted")
print("Reproducibility and negative tests passed")

# Exercise draft gates without network calls or a real target.
import os
from unittest.mock import patch
import export

assert demo["enabled"] is False
candidate = copy.deepcopy(demo)
candidate["files"]["LICENSE"] = {}
env = {"GITHUB_REF": "refs/heads/main", "APPROVED_TARGET": "jasrasr/fixture-demo",
       "APPROVED_SHA256": first[2]}
with patch.dict(os.environ, env, clear=True):
    for replies in [["PUBLIC"], ["PRIVATE", "sha", "v1.0.0"]]:
        with patch.object(export, "command", side_effect=replies):
            try:
                export.publish(candidate, *first)
            except ValueError:
                continue
            raise AssertionError("Unsafe target or version accepted")
    with patch.object(export, "command", side_effect=["PRIVATE", "sha", "", "", ""]) as cli:
        export.publish(candidate, *first)
        assert "--draft" in cli.call_args.args
print("Mock delivery gates passed")

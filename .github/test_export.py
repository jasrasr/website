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

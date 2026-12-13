import json
from pathlib import Path
from backend.main import app
from backend.contracts import Configuration, Submission, Device, Visibility

for name, value in [
    ("openapi", app.openapi()),
    ("configuration", Configuration.model_json_schema()),
    ("submission", Submission.model_json_schema()),
    ("device", Device.model_json_schema()),
    ("visibility", Visibility.model_json_schema()),
]:
    Path("schemas/" + name + ".json").write_text(json.dumps(value, indent=2) + "\n")

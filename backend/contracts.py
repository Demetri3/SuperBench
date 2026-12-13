from typing import Literal
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    EmailStr,
    field_validator,
    model_validator,
)
from statistics import median
import hashlib, json, math, re, unicodedata


class Strict(BaseModel):
    model_config = ConfigDict(
        extra="forbid", allow_inf_nan=False, str_strip_whitespace=True
    )


CATEGORIES = [
    "Desktop PC",
    "Laptop",
    "Smartphone",
    "Tablet",
    "Handheld gaming PC",
    "Workstation",
    "Server",
    "Virtual machine",
    "Other",
]
FIELDS = "category manufacturer model cpu gpu gpu2 architecture cores threads cpu_clock vram ram ram_type ram_speed memory_timings channels motherboard bios storage storage_capacity resolution refresh os os_build distro kernel driver chipset updates graphics_api power cooling rebar overclock undervolt xmp virtualization soc variant security_patch rom thermal battery charging browser wasm".split()
PROVENANCE = {
    "Browser-reported",
    "Native-reported",
    "User-confirmed",
    "User-entered",
    "Estimated",
    "Unavailable",
}


class Configuration(Strict):
    fields: dict[str, str] = Field(max_length=len(FIELDS))
    provenance: dict[str, str] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_fields(self):
        if set(self.fields) - set(FIELDS) or any(
            len(v) > 100 or any(ord(c) < 32 for c in v) for v in self.fields.values()
        ):
            raise ValueError("Unsupported configuration field or value")
        if self.fields.get("category", "Other") not in CATEGORIES:
            raise ValueError("Unknown category")
        if (
            set(self.provenance) - set(self.fields)
            or set(self.provenance.values()) - PROVENANCE
        ):
            raise ValueError("Invalid provenance")
        self.fields = {k: v.strip() for k, v in self.fields.items() if v.strip()}
        self.provenance = {
            k: self.provenance.get(k, "User-entered") for k in self.fields
        }
        return self


class Device(Configuration):
    name: str = Field(min_length=1, max_length=80)


class Credentials(Strict):
    username: str = Field(min_length=3, max_length=28)
    password: str = Field(min_length=10, max_length=128)


class Register(Credentials):
    email: EmailStr


class EmailRequest(Strict):
    email: EmailStr


class Challenge(Strict):
    token: str = Field(min_length=16, max_length=256)


class Recover(Challenge):
    password: str = Field(min_length=10, max_length=128)


class Visibility(Strict):
    visibility: Literal["private", "unlisted", "public"] = "private"
    publish_consent: bool = False


class Permission(Strict):
    stage: Literal[
        "scan", "benchmark", "upload", "publish", "research", "alerts", "social"
    ]
    granted: bool


class Environment(Strict):
    duration_ms: float = Field(gt=0, le=3600000)
    interrupted: bool = False
    client: str = Field(max_length=100)
    graphics_api: Literal["WebGL 2", "WebGPU", "None"] = "None"
    resolution: Literal["640 × 360", "N/A"] = "N/A"
    rendering: Literal["Unknown", "Software", "Hardware"] = "Unknown"
    workers: int = Field(default=1, ge=1, le=4)
    frame_times_ms: list[float] | None = Field(default=None, max_length=960)
    endpoint: Literal["Same-origin SuperBench network endpoint"] | None = None
    request_times_ms: list[float] | None = Field(default=None, max_length=150)

    @field_validator("frame_times_ms", "request_times_ms")
    @classmethod
    def finite_timings(cls, values):
        if values is not None and any(
            not math.isfinite(t) or t < 0 or t > 90000 for t in values
        ):
            raise ValueError("Invalid timing sample")
        return values


class Submission(Strict):
    session_id: str = Field(min_length=16, max_length=64)
    configuration: Configuration
    version_id: str = Field(max_length=64)
    passes: list[float] = Field(min_length=3, max_length=30)
    environment: Environment
    upload_consent: Literal[True]
    execution_consent: Literal[True]

    @field_validator("passes")
    @classmethod
    def positive(cls, values):
        if any(not math.isfinite(v) or v <= 0 or v > 1e10 for v in values):
            raise ValueError("Measurement outside bounds")
        return values


class Discussion(Strict):
    title: str = Field(default="", max_length=120)
    body: str = Field(min_length=1, max_length=2000)
    run_id: str | None = None


class Report(Strict):
    reason: str = Field(min_length=3, max_length=400)


def normalized(value):
    return unicodedata.normalize("NFKC", value).strip().lower()


def username(value):
    name = normalized(value)
    if (
        not re.fullmatch("[a-z][a-z0-9_]{2,27}", name)
        or name
        in {
            "admin",
            "superbench",
            "support",
            "root",
            "system",
            "moderator",
            "official",
            "administrator",
            "staff",
            "guest",
        }
        or name.startswith("demo_")
    ):
        raise ValueError(
            "Choose 3–28 letters, digits or underscores, starting with a letter. This name may be reserved."
        )
    return name


def digest(data):
    return hashlib.sha256(data.encode()).hexdigest()


def canonical(data):
    return digest(json.dumps(data, sort_keys=True, separators=(",", ":")))


def summarize(passes):
    center = median(passes)
    spread = (max(passes) - min(passes)) / center
    return round(center, 3), round(spread, 6)

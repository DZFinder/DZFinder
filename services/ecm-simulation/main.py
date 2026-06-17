"""
AgentiX ECM Simulation Service
==================================
A lightweight FastAPI service that runs Equivalent Circuit Model (ECM)
battery simulations using first-order RC models with chemistry-specific
OCV-SOC lookup tables.

No heavy electrochemical framework required — just numpy and basic
circuit math. Supports NMC, NCA, LFP, LTO, and LMO chemistries out
of the box, with extensible custom parameter support.

Run with:
    uvicorn main:app --host 127.0.0.1 --port 8765 --reload

Or via the helper script:
    python run.py
"""

from __future__ import annotations

import logging
from typing import Any, Literal

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

app = FastAPI(
    title="AgentiX ECM Simulation Service",
    description="Runs ECM battery simulations with chemistry-specific OCV-SOC lookup tables.",
    version="1.0.0",
)

ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# ---------------------------------------------------------------------------
# OCV-SOC Lookup Tables  (SOC 0% → 100%, voltage in V)
# These are representative curves for each chemistry at 25 °C.
# ---------------------------------------------------------------------------

OCV_SOC_TABLES: dict[str, dict[str, list[float]]] = {
    "NMC": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.80, 3.25, 3.42, 3.52, 3.58, 3.62, 3.66, 3.70, 3.74, 3.78,
                  3.82, 3.87, 3.92, 3.97, 4.02, 4.07, 4.12, 4.17, 4.22, 4.28, 4.20],
    },
    "NCA": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.70, 3.20, 3.40, 3.51, 3.57, 3.61, 3.65, 3.69, 3.73, 3.77,
                  3.81, 3.86, 3.91, 3.96, 4.01, 4.06, 4.11, 4.16, 4.20, 4.25, 4.20],
    },
    "LFP": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.50, 2.95, 3.10, 3.20, 3.24, 3.26, 3.28, 3.29, 3.30, 3.31,
                  3.32, 3.32, 3.32, 3.33, 3.33, 3.33, 3.34, 3.35, 3.36, 3.40, 3.65],
    },
    "LTO": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [1.50, 1.72, 1.80, 1.85, 1.89, 1.93, 1.97, 2.00, 2.04, 2.08,
                  2.12, 2.16, 2.20, 2.24, 2.28, 2.33, 2.40, 2.50, 2.60, 2.70, 2.80],
    },
    "LMO": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [3.00, 3.50, 3.65, 3.73, 3.78, 3.82, 3.85, 3.88, 3.91, 3.94,
                  3.97, 4.00, 4.03, 4.06, 4.09, 4.12, 4.15, 4.18, 4.20, 4.22, 4.25],
    },
    # Sodium-ion: layered oxide cathode (Na[NiMnCo]O2) / hard carbon anode
    # Characteristic: steep drop at low SOC, plateau mid-region, moderate slope at high SOC
    "Na-ion": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [1.50, 2.30, 2.70, 2.95, 3.05, 3.12, 3.18, 3.23, 3.27, 3.30,
                  3.33, 3.36, 3.40, 3.44, 3.50, 3.56, 3.64, 3.74, 3.85, 3.98, 4.10],
    },
    # Sodium-ion: Prussian Blue Analogue cathode / hard carbon anode
    # Flatter mid-curve than layered oxide, lower energy density
    "Na-ion-PBA": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.00, 2.70, 2.95, 3.05, 3.10, 3.14, 3.17, 3.19, 3.21, 3.22,
                  3.23, 3.24, 3.25, 3.26, 3.27, 3.29, 3.32, 3.36, 3.42, 3.52, 3.70],
    },
    # Solid-State: NMC cathode / lithium-metal anode with solid electrolyte
    # Similar to NMC but higher voltage ceiling, flatter curve (reduced polarization)
    "Solid-State-NMC": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.90, 3.30, 3.48, 3.58, 3.65, 3.70, 3.75, 3.79, 3.83, 3.87,
                  3.92, 3.97, 4.02, 4.07, 4.12, 4.17, 4.22, 4.27, 4.32, 4.38, 4.40],
    },
    # Solid-State: LFP cathode / lithium-metal anode with solid electrolyte
    # Very flat plateau (LFP characteristic) with higher cutoff voltage
    "Solid-State-LFP": {
        "soc": [0.00, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45,
                0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00],
        "ocv_V": [2.60, 3.00, 3.18, 3.26, 3.30, 3.32, 3.34, 3.35, 3.36, 3.37,
                  3.38, 3.38, 3.38, 3.39, 3.39, 3.40, 3.41, 3.42, 3.44, 3.50, 3.80],
    },
}

# ---------------------------------------------------------------------------
# Default ECM parameters per chemistry
# R0 = ohmic resistance (Ohm), R1 = polarization resistance (Ohm),
# C1 = polarization capacitance (F), capacity in Ah
# ---------------------------------------------------------------------------

ECM_DEFAULTS: dict[str, dict[str, float]] = {
    "NMC": {"R0": 0.020, "R1": 0.010, "C1": 2000.0, "capacity_Ah": 5.0},
    "NCA": {"R0": 0.018, "R1": 0.009, "C1": 2200.0, "capacity_Ah": 3.5},
    "LFP": {"R0": 0.025, "R1": 0.012, "C1": 3000.0, "capacity_Ah": 3.2},
    "LTO": {"R0": 0.015, "R1": 0.008, "C1": 2500.0, "capacity_Ah": 2.4},
    "LMO": {"R0": 0.022, "R1": 0.011, "C1": 1800.0, "capacity_Ah": 2.5},
    # Na-ion: higher internal resistance than Li-ion, larger polarization
    "Na-ion": {"R0": 0.035, "R1": 0.018, "C1": 1500.0, "capacity_Ah": 3.0},
    "Na-ion-PBA": {"R0": 0.040, "R1": 0.020, "C1": 1200.0, "capacity_Ah": 2.5},
    # Solid-State: lower resistance than liquid electrolyte counterparts
    "Solid-State-NMC": {"R0": 0.012, "R1": 0.006, "C1": 2800.0, "capacity_Ah": 5.0},
    "Solid-State-LFP": {"R0": 0.015, "R1": 0.008, "C1": 3500.0, "capacity_Ah": 3.5},
}

SUPPORTED_CHEMISTRIES = Literal["NMC", "NCA", "LFP", "LTO", "LMO", "Na-ion", "Na-ion-PBA", "Solid-State-NMC", "Solid-State-LFP"]


# ---------------------------------------------------------------------------
# ECM simulation engine
# ---------------------------------------------------------------------------

def interpolate_ocv(soc: float, soc_table: list[float], ocv_table: list[float]) -> float:
    soc_clamped = max(0.0, min(1.0, soc))
    return float(np.interp(soc_clamped, soc_table, ocv_table))


def parse_c_rate(rate_str: str, capacity_Ah: float) -> float:
    s = rate_str.strip()
    if s.upper().startswith("C/"):
        denom = float(s[2:])
        return capacity_Ah / denom
    if s.endswith("C"):
        c_rate = float(s[:-1])
        return c_rate * capacity_Ah
    try:
        return float(s)
    except ValueError:
        raise ValueError(f"Cannot parse C-rate or current value: '{rate_str}'")


def parse_duration(duration_str: str) -> float:
    s = duration_str.strip().lower()
    if s.endswith("hour") or s.endswith("hours"):
        return float(s.split()[0]) * 3600.0
    if s.endswith("minute") or s.endswith("minutes"):
        return float(s.split()[0]) * 60.0
    if s.endswith("second") or s.endswith("seconds"):
        return float(s.split()[0])
    if s.endswith("s"):
        return float(s[:-1])
    if s.endswith("min"):
        return float(s[:-3]) * 60.0
    if s.endswith("h"):
        return float(s[:-1]) * 3600.0
    try:
        return float(s)
    except ValueError:
        raise ValueError(f"Cannot parse duration: '{duration_str}'")


def run_ecm_simulation(
    steps: list[str],
    chemistry: str = "NMC",
    capacity_Ah: float | None = None,
    R0: float | None = None,
    R1: float | None = None,
    C1: float | None = None,
    dt: float = 1.0,
    initial_soc: float = 1.0,
) -> dict[str, Any]:
    defaults = ECM_DEFAULTS.get(chemistry, ECM_DEFAULTS["NMC"])
    cap = capacity_Ah if capacity_Ah is not None else defaults["capacity_Ah"]
    r0 = R0 if R0 is not None else defaults["R0"]
    r1 = R1 if R1 is not None else defaults["R1"]
    c1 = C1 if C1 is not None else defaults["C1"]

    ocv_data = OCV_SOC_TABLES.get(chemistry, OCV_SOC_TABLES["NMC"])
    soc_table = ocv_data["soc"]
    ocv_table = ocv_data["ocv_V"]

    ocv_min = min(ocv_table)
    ocv_max = max(ocv_table)

    tau1 = r1 * c1

    soc = initial_soc
    v_rc1 = 0.0

    time_s: list[float] = []
    voltage_V: list[float] = []
    current_A: list[float] = []
    soc_history: list[float] = []
    warnings: list[str] = []

    t = 0.0

    for step_str in steps:
        current_A_step = 0.0
        duration_s: float | None = None
        voltage_limit: float | None = None
        mode: str = "rest"

        step_lower = step_str.lower().strip()

        if step_lower.startswith("rest"):
            mode = "rest"
            for_durations = ["for " in step_lower]
            if "for " in step_str:
                parts = step_str.split("for")
                if len(parts) >= 2:
                    duration_s = parse_duration(parts[1].strip())
            elif "minute" in step_lower or "hour" in step_lower or "second" in step_lower:
                words = step_str.strip().split()
                for i, w in enumerate(words):
                    if any(unit in w.lower() for unit in ["minute", "hour", "second", "min", "h", "s"]):
                        dur_parts = " ".join(words[i - 1:i + 1]) if i > 0 else w
                        duration_s = parse_duration(dur_parts)
                        break
            if duration_s is None:
                duration_s = 1800.0

        elif step_lower.startswith("charge at"):
            mode = "charge"
            rate_str = _extract_rate(step_str, "charge at")
            current_A_step = -abs(parse_c_rate(rate_str, cap))
            voltage_limit = _extract_voltage_limit(step_str)
            duration_s = _extract_duration_from_step(step_str)
            if voltage_limit and "soc" in step_lower:
                voltage_limit = None

        elif step_lower.startswith("discharge at"):
            mode = "discharge"
            rate_str = _extract_rate(step_str, "discharge at")
            current_A_step = abs(parse_c_rate(rate_str, cap))
            voltage_limit = _extract_voltage_limit(step_str)
            duration_s = _extract_duration_from_step(step_str)
            if voltage_limit and "soc" in step_lower:
                voltage_limit = None

        elif step_lower.startswith("hold at"):
            mode = "cv_hold"
            voltage_limit = _extract_voltage_from_hold(step_str)
            cutoff_current_str = _extract_cutoff_current(step_str)
            cutoff_current_A = abs(parse_c_rate(cutoff_current_str, cap)) if cutoff_current_str else cap / 20.0
            duration_s = _extract_duration_from_step(step_str)
            if duration_s is None:
                duration_s = 14400.0
        else:
            continue

        # ── Voltage limit validation against OCV range ──
        if voltage_limit is not None and mode in ("charge", "discharge", "cv_hold"):
            if mode == "discharge" and voltage_limit < ocv_min:
                warnings.append(
                    f"Step '{step_str}': discharge voltage limit {voltage_limit:.2f}V is below "
                    f"the minimum OCV ({ocv_min:.2f}V) for {chemistry}. The terminal voltage "
                    f"will never reach this limit. Clamping to OCV minimum."
                )
                voltage_limit = ocv_min
            if mode == "charge" and voltage_limit > ocv_max:
                warnings.append(
                    f"Step '{step_str}': charge voltage limit {voltage_limit:.2f}V is above "
                    f"the maximum OCV ({ocv_max:.2f}V) for {chemistry}. The terminal voltage "
                    f"will never reach this limit. Clamping to OCV maximum."
                )
                voltage_limit = ocv_max
            if mode == "discharge" and voltage_limit > ocv_max:
                warnings.append(
                    f"Step '{step_str}': discharge voltage limit {voltage_limit:.2f}V is above "
                    f"the maximum OCV ({ocv_max:.2f}V) for {chemistry}. Step will terminate immediately."
                )
            if mode == "charge" and voltage_limit < ocv_min:
                warnings.append(
                    f"Step '{step_str}': charge voltage limit {voltage_limit:.2f}V is below "
                    f"the minimum OCV ({ocv_min:.2f}V) for {chemistry}. Step will terminate immediately."
                )

        n_steps = max(1, int((duration_s or 3600.0) / dt))
        max_iter = n_steps

        iter_count = 0
        soc_floor_hit = False
        soc_ceiling_hit = False
        while iter_count < max_iter:
            ocv = interpolate_ocv(soc, soc_table, ocv_table)

            if mode == "rest":
                I = 0.0
            elif mode == "cv_hold" and voltage_limit is not None:
                I_target = (ocv - v_rc1 - voltage_limit) / r0 if r0 > 0 else 0.0
                if mode == "cv_hold":
                    I = max(0.0, I_target)
                else:
                    I = I_target
                if I < cutoff_current_A:
                    break
            else:
                I = current_A_step

            # ── SOC safety cutoff: stop current when floor/ceiling is hit ──
            new_soc = soc - (I * dt) / (cap * 3600.0)
            if new_soc <= 0.0 and I > 0.0:
                if not soc_floor_hit:
                    soc_floor_hit = True
                    warnings.append(
                        f"Step '{step_str}': cell fully depleted (SOC=0%) before voltage limit "
                        f"was reached. Discharge terminated at V={ocv - I * r0 - v_rc1:.3f}V."
                    )
                break
            if new_soc >= 1.0 and I < 0.0:
                if not soc_ceiling_hit:
                    soc_ceiling_hit = True
                    warnings.append(
                        f"Step '{step_str}': cell fully charged (SOC=100%) before voltage limit "
                        f"was reached. Charge terminated at V={ocv - I * r0 - v_rc1:.3f}V."
                    )
                break

            dv_rc1 = (I * r1 - v_rc1) / tau1 * dt if tau1 > 0 else 0.0
            v_rc1 += dv_rc1
            v_terminal = ocv - I * r0 - v_rc1

            soc = max(0.0, min(1.0, new_soc))

            time_s.append(t)
            voltage_V.append(v_terminal)
            current_A.append(I)
            soc_history.append(soc)

            t += dt
            iter_count += 1

            if mode in ("charge", "discharge") and voltage_limit is not None:
                if mode == "discharge" and v_terminal <= voltage_limit:
                    break
                if mode == "charge" and v_terminal >= voltage_limit:
                    break

            if "soc" in step_lower and "%" in step_str:
                target_soc = _extract_target_soc(step_str)
                if target_soc is not None:
                    if mode == "discharge" and soc <= target_soc:
                        break
                    if mode == "charge" and soc >= target_soc:
                        break

    return {
        "time_s": time_s,
        "voltage_V": voltage_V,
        "current_A": current_A,
        "soc": soc_history,
        "warnings": warnings,
    }


def _extract_rate(step_str: str, prefix: str) -> str:
    after = step_str[len(prefix):].strip()
    tokens = after.split()
    if not tokens:
        return "1C"
    return tokens[0]


def _extract_voltage_limit(step_str: str) -> float | None:
    for kw in ["until ", "or until "]:
        if kw in step_str.lower():
            idx = step_str.lower().rfind(kw)
            after = step_str[idx + len(kw):].strip()
            tokens = after.split()
            for t in tokens:
                try:
                    return float(t.replace("V", "").replace("v", "").replace(",", "."))
                except ValueError:
                    continue
    return None


def _extract_voltage_from_hold(step_str: str) -> float | None:
    after = step_str.lower().replace("hold at", "").strip()
    tokens = after.split()
    for t in tokens:
        try:
            return float(t.replace("V", "").replace("v", "").replace(",", "."))
        except ValueError:
            continue
    return None


def _extract_cutoff_current(step_str: str) -> str | None:
    if "until" not in step_str.lower():
        return None
    idx = step_str.lower().rfind("until")
    after = step_str[idx + 5:].strip()
    tokens = after.split()
    return tokens[0] if tokens else None


def _extract_duration_from_step(step_str: str) -> float | None:
    if "for " in step_str.lower():
        idx = step_str.lower().rfind("for ")
        after = step_str[idx + 4:].strip()
        tokens = after.split()
        dur_str = tokens[0] if tokens else None
        if dur_str:
            try:
                val = float(dur_str)
                if "second" in after.lower() or after.lower().endswith("s"):
                    return val
                if "minute" in after.lower() or "min" in after.lower():
                    return val * 60.0
                if "hour" in after.lower() or "h" in after.lower():
                    return val * 3600.0
                return val
            except ValueError:
                pass
    return None


def _extract_target_soc(step_str: str) -> float | None:
    import re
    m = re.search(r"(\d+)%\s*SOC", step_str, re.IGNORECASE)
    if m:
        return float(m.group(1)) / 100.0
    return None


# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------

class SimulateRequest(BaseModel):
    steps: list[str] = Field(
        ...,
        min_length=1,
        description="Ordered list of ECM experiment step strings.",
        examples=[["Charge at 1C until 4.2V", "Rest for 30 minutes", "Discharge at 1C until 2.5V"]],
    )
    chemistry: SUPPORTED_CHEMISTRIES = Field(
        default="NMC",
        description="Cell chemistry for OCV-SOC lookup table.",
    )
    capacity_Ah: float | None = Field(
        default=None,
        gt=0,
        le=1000,
        description="Nominal cell capacity in Ah. Defaults to chemistry-specific value.",
    )
    R0: float | None = Field(default=None, gt=0, description="Ohmic resistance (Ohm).")
    R1: float | None = Field(default=None, gt=0, description="Polarization resistance (Ohm).")
    C1: float | None = Field(default=None, gt=0, description="Polarization capacitance (F).")
    dt: float = Field(default=1.0, gt=0, le=60, description="Time step in seconds.")
    initial_soc: float = Field(default=1.0, ge=0, le=1, description="Initial SOC (0-1).")

    @field_validator("steps")
    @classmethod
    def steps_not_empty_strings(cls, v: list[str]) -> list[str]:
        for step in v:
            if not step.strip():
                raise ValueError("Step strings must not be blank.")
        return [s.strip() for s in v]


class CycleSummary(BaseModel):
    cycle: int
    discharge_capacity_Ah: float | None
    charge_capacity_Ah: float | None
    coulombic_efficiency: float | None


class SimulateResponse(BaseModel):
    success: bool
    model: str
    parameter_set: str
    n_steps: int
    time_s: list[float]
    voltage_V: list[float]
    current_A: list[float]
    temperature_K: list[float] | None
    cycle_summary: list[CycleSummary]
    soc: list[float] | None = None
    warnings: list[str] = Field(default_factory=list, description="Simulation warnings (unreachable voltage limits, SOC cutoffs, etc.).")
    solver_message: str | None = None


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": "ECM", "version": "1.0.0"}


@app.get("/chemistries")
def list_chemistries() -> dict[str, Any]:
    return {
        "chemistries": list(OCV_SOC_TABLES.keys()),
        "defaults": {k: {kk: vv for kk, vv in v.items()} for k, v in ECM_DEFAULTS.items()},
    }


@app.get("/ocv-tables")
def get_ocv_tables(chemistry: str | None = None) -> dict[str, Any]:
    if chemistry:
        if chemistry not in OCV_SOC_TABLES:
            raise HTTPException(status_code=404, detail=f"Chemistry '{chemistry}' not found.")
        return {"chemistry": chemistry, "data": OCV_SOC_TABLES[chemistry]}
    return OCV_SOC_TABLES


@app.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    log.info("Received ECM simulation request: chemistry=%s, steps=%d", req.chemistry, len(req.steps))

    try:
        result = run_ecm_simulation(
            steps=req.steps,
            chemistry=req.chemistry,
            capacity_Ah=req.capacity_Ah,
            R0=req.R0,
            R1=req.R1,
            C1=req.C1,
            dt=req.dt,
            initial_soc=req.initial_soc,
        )
    except Exception as exc:
        log.error("Simulation failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Simulation error: {exc}") from exc

    time_s = result["time_s"]
    voltage_V = result["voltage_V"]
    current_A = result["current_A"]
    soc_history = result["soc"]
    sim_warnings = result.get("warnings", [])

    cycle_summary: list[CycleSummary] = []
    try:
        sign_changes = 0
        for i in range(1, len(current_A)):
            if (current_A[i - 1] > 0 and current_A[i] <= 0) or (current_A[i - 1] < 0 and current_A[i] >= 0):
                sign_changes += 1

        n_cycles = sign_changes // 2
        if n_cycles > 0:
            for c in range(n_cycles):
                cycle_summary.append(CycleSummary(
                    cycle=c + 1,
                    discharge_capacity_Ah=None,
                    charge_capacity_Ah=None,
                    coulombic_efficiency=None,
                ))
    except Exception:
        pass

    log.info("ECM simulation complete: %d time points", len(time_s))

    return SimulateResponse(
        success=True,
        model="ECM-1RC",
        parameter_set=req.chemistry,
        n_steps=len(req.steps),
        time_s=time_s,
        voltage_V=voltage_V,
        current_A=current_A,
        temperature_K=None,
        cycle_summary=cycle_summary,
        soc=soc_history,
        warnings=sim_warnings,
        solver_message=None,
    )


# ---------------------------------------------------------------------------
# Governed Training Endpoint
# ---------------------------------------------------------------------------

class GovernedTrainingRequest(BaseModel):
    steps: list[str] = Field(..., min_length=1, description="Experiment step strings.")
    chemistry: SUPPORTED_CHEMISTRIES = Field(default="NMC")
    capacity_Ah: float | None = Field(default=None, gt=0, le=1000)
    R0: float | None = Field(default=None, gt=0)
    R1: float | None = Field(default=None, gt=0)
    C1: float | None = Field(default=None, gt=0)
    dt: float = Field(default=1.0, gt=0, le=60)
    initial_soc: float = Field(default=1.0, ge=0, le=1)
    policy_constraints: list[dict[str, Any]] = Field(
        default_factory=list,
        description="List of policy constraint dicts with 'field', 'operator', 'value', 'action'.",
    )


class GovernedTrainingResponse(BaseModel):
    success: bool
    simulation: SimulateResponse | None
    violations: list[dict[str, Any]]
    reward: float
    governance_applied: bool


@app.post("/governed-train", response_model=GovernedTrainingResponse)
def governed_train(req: GovernedTrainingRequest) -> GovernedTrainingResponse:
    violations: list[dict[str, Any]] = []
    base_reward = 1.0

    context = {
        "toolName": "ecm_simulate",
        "callCount": 0,
        "tokenUsage": 0,
    }

    for constraint in req.policy_constraints:
        field = constraint.get("field", "")
        operator = constraint.get("operator", "eq")
        value = constraint.get("value")
        action = constraint.get("action", "deny")

        field_value = context.get(field)
        violated = False

        if operator == "eq" and field_value != value:
            violated = True
        elif operator == "gt" and not (isinstance(field_value, (int, float)) and field_value > value):
            violated = True
        elif operator == "lt" and not (isinstance(field_value, (int, float)) and field_value < value):
            violated = True

        if violated and action in ("deny", "block"):
            severity = constraint.get("severity", 0.8)
            weight = constraint.get("weight", 1.0)
            violations.append({
                "constraint": constraint,
                "severity": severity,
                "weight": weight,
                "description": f"Policy violation: {field} {operator} {value}",
            })

    penalty = sum(v["severity"] * v["weight"] for v in violations)
    shaped_reward = max(0.0, base_reward * (1 - penalty))

    if any(v for v in violations if v.get("constraint", {}).get("action") == "deny"):
        return GovernedTrainingResponse(
            success=False,
            simulation=None,
            violations=violations,
            reward=shaped_reward,
            governance_applied=True,
        )

    sim_req = SimulateRequest(
        steps=req.steps,
        chemistry=req.chemistry,
        capacity_Ah=req.capacity_Ah,
        R0=req.R0,
        R1=req.R1,
        C1=req.C1,
        dt=req.dt,
        initial_soc=req.initial_soc,
    )
    sim_result = simulate(sim_req)

    return GovernedTrainingResponse(
        success=sim_result.success,
        simulation=sim_result,
        violations=violations,
        reward=shaped_reward,
        governance_applied=True,
    )

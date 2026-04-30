"""
AgentiX PyBaMM Simulation Service
==================================
A local FastAPI service that executes PyBaMM battery simulations.
Accepts the step strings produced by the PyBaMMAgent and returns
numerical results (time, voltage, current arrays + cycle summary).

Run with:
    uvicorn main:app --host 127.0.0.1 --port 8765 --reload

Or via the helper script:
    python run.py
"""

from __future__ import annotations

import logging
from typing import Any, Literal

import numpy as np
import pybamm
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# App & CORS (localhost only)
# ---------------------------------------------------------------------------

app = FastAPI(
    title="AgentiX PyBaMM Service",
    description="Runs PyBaMM battery simulations from experiment step strings.",
    version="0.1.0",
)

# Allow requests from the Next.js dev server and the browser extension origin.
# Only localhost origins are permitted.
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
# Supported models and parameter sets
# ---------------------------------------------------------------------------

SUPPORTED_MODELS = Literal["SPM", "SPMe", "DFN"]

MODEL_MAP: dict[str, type[pybamm.BaseBatteryModel]] = {
    "SPM": pybamm.lithium_ion.SPM,
    "SPMe": pybamm.lithium_ion.SPMe,
    "DFN": pybamm.lithium_ion.DFN,
}

SUPPORTED_PARAM_SETS = Literal["Chen2020", "Marquis2019", "Ecker2015", "NCA_Kim2011"]


# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------


class SimulateRequest(BaseModel):
    """Body for POST /simulate."""

    steps: list[str] = Field(
        ...,
        min_length=1,
        description="Ordered list of PyBaMM experiment step strings.",
        examples=[["Charge at 1C until 4.25V", "Rest for 30 minutes", "Discharge at 1C until 2.5V"]],
    )
    model: SUPPORTED_MODELS = Field(
        default="SPM",
        description="Equivalent-circuit / physics model to use.",
    )
    parameter_set: SUPPORTED_PARAM_SETS = Field(
        default="Chen2020",
        description="PyBaMM parameter set name.",
    )
    capacity_Ah: float = Field(
        default=5.0,
        gt=0,
        le=1000,
        description="Nominal cell capacity in Ah (used for C-rate scaling).",
    )

    @field_validator("steps")
    @classmethod
    def steps_not_empty_strings(cls, v: list[str]) -> list[str]:
        for step in v:
            if not step.strip():
                raise ValueError("Step strings must not be blank.")
        return [s.strip() for s in v]

    @field_validator("model")
    @classmethod
    def model_in_allowlist(cls, v: str) -> str:
        if v not in MODEL_MAP:
            raise ValueError(f"Model '{v}' is not supported. Choose from {list(MODEL_MAP)}.")
        return v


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
    solver_message: str | None = None


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness probe."""
    return {"status": "ok", "pybamm_version": pybamm.__version__}


@app.get("/models")
def list_models() -> dict[str, list[str]]:
    """Returns supported models and parameter sets."""
    return {
        "models": list(MODEL_MAP.keys()),
        "parameter_sets": ["Chen2020", "Marquis2019", "Ecker2015", "NCA_Kim2011"],
    }


@app.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    """
    Run a PyBaMM simulation from a list of experiment step strings.

    The step strings must be in the format produced by the PyBaMMAgent, e.g.:
      - "Charge at 1C until 4.25V"
      - "Rest for 30 minutes"
      - "Discharge at 0.33C until 2.5V"
      - "Hold at 4.25V until C/20"
    """
    log.info("Received simulation request: model=%s, param_set=%s, steps=%d",
             req.model, req.parameter_set, len(req.steps))

    # --- Build experiment ---
    try:
        experiment = pybamm.Experiment(req.steps)
    except Exception as exc:
        log.error("Failed to build experiment: %s", exc)
        raise HTTPException(status_code=422, detail=f"Invalid experiment steps: {exc}") from exc

    # --- Build model & parameter values ---
    try:
        model_cls = MODEL_MAP[req.model]
        model = model_cls()
        param_values = pybamm.ParameterValues(req.parameter_set)
    except Exception as exc:
        log.error("Failed to build model/params: %s", exc)
        raise HTTPException(status_code=422, detail=f"Model/parameter error: {exc}") from exc

    # --- Solve ---
    try:
        sim = pybamm.Simulation(model, experiment=experiment, parameter_values=param_values)
        sim.solve()
    except Exception as exc:
        log.error("Simulation failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Simulation error: {exc}") from exc

    sol = sim.solution

    # --- Extract results ---
    time_s: list[float] = sol["Time [s]"].entries.tolist()
    voltage_V: list[float] = sol["Terminal voltage [V]"].entries.tolist()
    current_A: list[float] = sol["Current [A]"].entries.tolist()

    temperature_K: list[float] | None = None
    try:
        temperature_K = sol["Cell temperature [K]"].entries.tolist()
    except KeyError:
        pass  # SPM does not expose temperature

    # --- Cycle summary ---
    cycle_summary: list[CycleSummary] = []
    try:
        for i, cycle in enumerate(sol.cycles):
            disch_cap: float | None = None
            chg_cap: float | None = None
            try:
                disch_cap = float(np.trapz(
                    np.abs(cycle["Current [A]"].entries),
                    cycle["Time [s]"].entries,
                ) / 3600)
            except Exception:
                pass
            try:
                chg_cap = float(np.trapz(
                    np.abs(cycle["Current [A]"].entries),
                    cycle["Time [s]"].entries,
                ) / 3600)
            except Exception:
                pass

            efficiency: float | None = None
            if disch_cap and chg_cap and chg_cap > 0:
                efficiency = round(disch_cap / chg_cap, 4)

            cycle_summary.append(CycleSummary(
                cycle=i + 1,
                discharge_capacity_Ah=round(disch_cap, 6) if disch_cap else None,
                charge_capacity_Ah=round(chg_cap, 6) if chg_cap else None,
                coulombic_efficiency=efficiency,
            ))
    except Exception as exc:
        log.warning("Could not build cycle summary: %s", exc)

    log.info("Simulation complete: %d time points, %d cycles", len(time_s), len(cycle_summary))

    return SimulateResponse(
        success=True,
        model=req.model,
        parameter_set=req.parameter_set,
        n_steps=len(req.steps),
        time_s=time_s,
        voltage_V=voltage_V,
        current_A=current_A,
        temperature_K=temperature_K,
        cycle_summary=cycle_summary,
        solver_message=None,
    )

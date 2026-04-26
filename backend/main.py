from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
import json
from pathlib import Path

app = FastAPI(title="bioctl API")

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path(os.path.expanduser("~/bioctl/data/runs"))

class Step(BaseModel):
    id: str
    name: str
    status: str
    command: Optional[str] = None
    start_time: Optional[float] = None
    end_time: Optional[float] = None
    exit_code: Optional[int] = None
    logs: Optional[str] = None

class Run(BaseModel):
    id: str
    status: str
    start_time: float
    end_time: Optional[float] = None
    pipeline_config: str
    steps: List[Step] = []

@app.get("/runs")
async def get_runs():
    runs = []
    if not DATA_DIR.exists():
        return []
    for run_dir in DATA_DIR.iterdir():
        if run_dir.is_dir():
            metadata_file = run_dir / "metadata.json"
            if metadata_file.exists():
                with open(metadata_file, "r") as f:
                    runs.append(json.load(f))
    return sorted(runs, key=lambda x: x['start_time'], reverse=True)

@app.get("/runs/{run_id}")
async def get_run(run_id: str):
    run_dir = DATA_DIR / run_id
    metadata_file = run_dir / "metadata.json"
    if not metadata_file.exists():
        raise HTTPException(status_code=404, detail="Run not found")
    with open(metadata_file, "r") as f:
        return json.load(f)

@app.get("/runs/{run_id}/dag")
async def get_dag(run_id: str):
    dag_file = DATA_DIR / run_id / "dag.json"
    if not dag_file.exists():
        raise HTTPException(status_code=404, detail="DAG not found")
    with open(dag_file, "r") as f:
        return json.load(f)

@app.get("/runs/{run_id}/logs")
async def get_logs(run_id: str):
    logs_file = DATA_DIR / run_id / "logs.json"
    if not logs_file.exists():
        raise HTTPException(status_code=404, detail="Logs not found")
    with open(logs_file, "r") as f:
        return json.load(f)

@app.get("/runs/{run_id}/debug")
async def debug_run(run_id: str):
    run_dir = DATA_DIR / run_id
    metadata_file = run_dir / "metadata.json"
    if not metadata_file.exists():
        raise HTTPException(status_code=404, detail="Run not found")
    
    with open(metadata_file, "r") as f:
        data = json.load(f)
    
    failed_steps = [s for s in data.get("steps", []) if s["status"] == "failed"]
    
    analysis = []
    for step in failed_steps:
        error_type = "Unknown"
        cause = "Internal tool error"
        fix = "Check logs for more details"
        
        logs = step.get("logs", "").lower()
        if "oom" in logs or "out of memory" in logs:
            error_type = "OOM (Out of Memory)"
            cause = "Process exceeded allocated memory"
            fix = "Increase memory allocation in config"
        elif "not found" in logs or "no such file" in logs:
            error_type = "Missing File"
            cause = "Input file or reference index is missing"
            fix = "Verify file paths and existence"
        elif "permission denied" in logs:
            error_type = "Permission Error"
            cause = "Insufficient read/write access"
            fix = "Check file permissions"

        analysis.append({
            "step": step["name"],
            "error_type": error_type,
            "cause": cause,
            "fix": fix
        })
    
    return analysis

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

import click
import json
import uuid
import time
import subprocess
import os
from pathlib import Path
import requests

DATA_DIR = Path(os.path.expanduser("~/bioctl/data/runs"))

class PipelineRunner:
    def __init__(self, config):
        self.config = config
        self.run_id = str(uuid.uuid4())
        self.run_dir = DATA_DIR / self.run_id
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.start_time = time.time()
        self.steps = []
        self.status = "running"

    def run_step(self, name, command):
        print(f"[*] Running step: {name}")
        step_id = str(uuid.uuid4())
        start = time.time()
        
        try:
            # In a real scenario, this would execute nextflow/snakemake
            # For this demo, we simulate execution
            process = subprocess.run(command, shell=True, capture_output=True, text=True)
            end = time.time()
            
            step_data = {
                "id": step_id,
                "name": name,
                "command": command,
                "start_time": start,
                "end_time": end,
                "exit_code": process.returncode,
                "status": "success" if process.returncode == 0 else "failed",
                "logs": process.stdout + process.stderr
            }
        except Exception as e:
            end = time.time()
            step_data = {
                "id": step_id,
                "name": name,
                "command": command,
                "start_time": start,
                "end_time": end,
                "exit_code": 1,
                "status": "failed",
                "logs": str(e)
            }
        
        self.steps.append(step_data)
        return step_data["status"] == "success"

    def finalize(self):
        self.status = "success" if all(s["status"] == "success" for s in self.steps) else "failed"
        self.end_time = time.time()
        
        metadata = {
            "id": self.run_id,
            "status": self.status,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "pipeline_config": self.config,
            "steps": self.steps
        }
        
        # Build a simple linear DAG for demo
        dag = {
            "nodes": [{"id": s["id"], "data": {"label": s["name"]}, "status": s["status"]} for s in self.steps],
            "edges": [{"id": f"e{i}", "source": self.steps[i]["id"], "target": self.steps[i+1]["id"]} for i in range(len(self.steps)-1)]
        }
        
        with open(self.run_dir / "metadata.json", "w") as f:
            json.dump(metadata, f, indent=2)
        with open(self.run_dir / "dag.json", "w") as f:
            json.dump(dag, f, indent=2)
        with open(self.run_dir / "logs.json", "w") as f:
            json.dump({s["name"]: s["logs"] for s in self.steps}, f, indent=2)
            
        print(f"[+] Run completed: {self.run_id} Status: {self.status}")

@click.group()
def cli():
    pass

@cli.command()
@click.argument('config')
def run(config):
    """Execute a pipeline configuration."""
    runner = PipelineRunner(config)
    
    # Mock pipeline steps based on config name
    if "fail" in config:
        runner.run_step("FastQC", "echo 'Running FastQC...'; sleep 1")
        runner.run_step("Alignment", "echo 'Error: Out of Memory during alignment'; exit 1")
    else:
        runner.run_step("FastQC", "echo 'Quality check complete'; sleep 1")
        runner.run_step("Alignment", "echo 'Mapping reads to reference...'; sleep 2")
        runner.run_step("VariantCalling", "echo 'Identifying variants...'; sleep 1")
        
    runner.finalize()

@cli.command()
def serve():
    """Start the bioctl backend API server."""
    os.system("python3 ~/bioctl/backend/main.py")

if __name__ == '__main__':
    cli()

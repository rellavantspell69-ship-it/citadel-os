"""Isolated synthetic research runs. No Citadel ledger or EVM dependencies."""
import asyncio
import json
from collections import OrderedDict
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, Query
from pydantic import BaseModel, Field, ValidationError

ROOT = Path(__file__).resolve().parents[2]
Experiment = Literal["configured", "uniform", "zipfian", "hotspot", "burst", "scale", "latency", "threshold"]


class ResearchConfig(BaseModel):
    mode: Literal["baseline", "static", "adaptive"] = "adaptive"
    shards: int = Field(default=4, ge=2, le=8)
    rate: int = Field(default=650, ge=0, le=1200)
    capacity: int = Field(default=1000, ge=10, le=2000)
    threshold: int = Field(default=75, ge=20, le=99)
    migration: int = Field(default=10, ge=1, le=40)
    latency: int = Field(default=80, ge=0, le=2000)
    seed: int = Field(default=42, ge=0, le=4294967295)
    ticks: int = Field(default=100, ge=1, le=160)
    workload: Literal["uniform", "zipfian", "burst", "hotspot"] = "hotspot"


class BenchmarkCommand(BaseModel):
    config: ResearchConfig
    experiment: Experiment = "configured"
    seedCount: int = Field(default=1, ge=1, le=5)


def research_router(sessions, origins):
    router = APIRouter(prefix="/api/sessions/{session_id}/research")
    runs = OrderedDict()
    gate = asyncio.Semaphore(2)

    def authenticated(session_id):
        if session_id not in sessions:
            raise HTTPException(404, "Training session not found.")

    async def simulate(config, benchmark=False, experiment="configured", seed_count=1):
        async with gate:
            try:
                process = await asyncio.create_subprocess_exec(
                    "node", "--import", "tsx", "shardflow/worker.ts", cwd=ROOT,
                    stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
            except OSError as error:
                raise HTTPException(503, "ShardFlow worker is unavailable.") from error
            try:
                stdout, _ = await asyncio.wait_for(process.communicate(json.dumps({
                    "config": config.model_dump(), "benchmark": benchmark, "experiment": experiment, "seedCount": seed_count,
                }).encode()), 25)
            except (asyncio.TimeoutError, asyncio.CancelledError) as error:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
                if isinstance(error, asyncio.TimeoutError):
                    raise HTTPException(503, "ShardFlow exceeded its execution limit.") from error
                raise
            if process.returncode:
                raise HTTPException(503, "ShardFlow worker could not complete the experiment.")
            return json.loads(stdout)

    @router.post("/runs")
    async def create(session_id: str, config: ResearchConfig):
        authenticated(session_id)
        result = await simulate(config)
        run_id = uuid4().hex
        runs[run_id] = (session_id, result["frames"])
        while len(runs) > 12:
            runs.popitem(last=False)
        return {"id": run_id, "ticks": config.ticks}

    @router.post("/benchmarks")
    async def compare(session_id: str, config: ResearchConfig,
                      experiment: Experiment = "configured", seed_count: int = Query(1, ge=1, le=5)):
        authenticated(session_id)
        run_id = uuid4().hex
        rows = await simulate(config, True, experiment, seed_count)
        return {"id": run_id, "rows": rows, "events": [
            {"type": "BENCHMARK_STARTED", "simulationId": run_id, "tick": 0, "detail": experiment},
            {"type": "BENCHMARK_COMPLETED", "simulationId": run_id, "tick": config.ticks, "detail": f"{len(rows)} measured runs"},
        ]}

    @router.websocket("/benchmarks/stream")
    async def stream_benchmark(ws: WebSocket, session_id: str):
        origin = ws.headers.get("origin")
        if session_id not in sessions or (origin and origin not in origins):
            await ws.close(code=1008)
            return
        await ws.accept()
        run_id = uuid4().hex
        try:
            command = BenchmarkCommand.model_validate(await ws.receive_json())
            await ws.send_json({"type": "BENCHMARK_STARTED", "simulationId": run_id, "tick": 0, "detail": command.experiment})
            rows = await simulate(command.config, True, command.experiment, command.seedCount)
            await ws.send_json({"type": "BENCHMARK_COMPLETED", "simulationId": run_id, "tick": command.config.ticks,
                                "detail": f"{len(rows)} measured runs", "rows": rows})
        except WebSocketDisconnect:
            return
        except (ValidationError, ValueError, HTTPException):
            await ws.send_json({"error": "ShardFlow could not complete this benchmark. Check the configuration."})
        await ws.close()

    @router.websocket("/runs/{run_id}/stream")
    async def stream(ws: WebSocket, session_id: str, run_id: str):
        record = runs.get(run_id)
        origin = ws.headers.get("origin")
        if not record or record[0] != session_id or session_id not in sessions or (origin and origin not in origins):
            await ws.close(code=1008)
            return
        await ws.accept()
        try:
            while True:
                command = await ws.receive_json()
                tick = command.get("tick") if isinstance(command, dict) else None
                if type(tick) is not int or not 0 <= tick < len(record[1]):
                    await ws.send_json({"error": "Tick is outside the recorded run."})
                    continue
                frame = record[1][tick]
                await ws.send_json({**frame, "simulationId": run_id, "events": [
                    {**event, "simulationId": run_id, "tick": tick} for event in frame["events"]
                ]})
        except WebSocketDisconnect:
            pass

    return router

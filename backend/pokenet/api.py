import asyncio
from contextlib import asynccontextmanager
import os
import re
from urllib.parse import urlsplit

from fastapi import FastAPI, Header, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .education import exercise
from .ledger import TRAINER, resolve_recipient
from .models import ExerciseRequest, Intent, LabRequest, Mode, Operation, TRAINING_BANK, units
from .service import Service, SubmissionConflict
from .shardflow import research_router

HOSTS = ["127.0.0.1", "localhost", "[::1]", "testserver"]
ORIGINS = {f"http://{host}:{port}" for host in ("127.0.0.1", "localhost", "[::1]") for port in (5173, 4173, 8000)}


def create_app(service: Service | None = None) -> FastAPI:
    service = service or Service()
    frontend = os.environ.get("CITADEL_PUBLIC_FRONTEND", "").rstrip("/")
    public_host = os.environ.get("CITADEL_PUBLIC_API_HOST", "")
    hosted = bool(frontend or public_host)
    if hosted:
        parsed = urlsplit(frontend)
        if parsed.scheme != "https" or not parsed.hostname or parsed.netloc != parsed.hostname or parsed.path or parsed.query or parsed.fragment:
            raise ValueError("CITADEL_PUBLIC_FRONTEND must be an HTTPS origin.")
        if not re.fullmatch(r"[a-z0-9.-]+", public_host):
            raise ValueError("CITADEL_PUBLIC_API_HOST must be a hostname.")
    origins = {frontend} if hosted else ORIGINS

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        yield
        tasks = [task for session in service.sessions.values() for task in session.tasks]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    app = FastAPI(title="Citadel Protocol Local Education API", version="1.0", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[*HOSTS, public_host] if hosted else HOSTS)
    if hosted:
        app.add_middleware(CORSMiddleware, allow_origins=[frontend], allow_methods=["GET", "POST"],
                           allow_headers=["Content-Type", "Idempotency-Key"])

    @app.middleware("http")
    async def loopback_origin(request: Request, call_next):
        origin = request.headers.get("origin")
        if origin and origin not in origins:
            return JSONResponse({"detail": "Use the configured Citadel OS frontend."}, status_code=403)
        if hosted and "/local/" in request.url.path:
            return JSONResponse({"detail": "Hardhat execution is available in local development."}, status_code=403)
        return await call_next(request)

    def session_or_error(session_id: str):
        session = service.sessions.get(session_id)
        if not session:
            raise HTTPException(404, "Training session not found. Start a new local session.")
        return session

    app.include_router(research_router(service.sessions, origins))

    @app.get("/api/health")
    async def health():
        return {"status": "ready", "simulation": "ready", "localExecution": "verified on connection"}

    @app.post("/api/sessions", status_code=201)
    async def create_session():
        return service.create().view()

    @app.get("/api/sessions/{session_id}")
    async def session_state(session_id: str):
        return session_or_error(session_id).view()

    @app.get("/api/sessions/{session_id}/events")
    async def event_history(session_id: str, after: int = Query(0, ge=0)):
        return session_or_error(session_id).log.events[after:]

    @app.post("/api/sessions/{session_id}/transactions", status_code=202)
    async def submit(
        session_id: str, intent: Intent,
        idempotency_key: str = Header(min_length=16, max_length=80, pattern=r"^[A-Za-z0-9_-]+$"),
    ):
        session = session_or_error(session_id)
        if intent.operation == Operation.APPROVAL and intent.mode != Mode.LOCAL:
            raise HTTPException(422, "Token approvals are available on local Hardhat.")
        if intent.mode == Mode.LOCAL and session.local_state is None:
            raise HTTPException(409, "Connect to the disposable Hardhat account first.")
        try:
            return service.submit(session, intent, key=idempotency_key).describe()
        except SubmissionConflict as error:
            raise HTTPException(409, str(error)) from error
        except ValueError as error:
            raise HTTPException(422, str(error)) from error

    @app.post("/api/sessions/{session_id}/preview")
    async def preview(session_id: str, intent: Intent):
        session = session_or_error(session_id)
        try:
            amount = units(intent.amount)
            if intent.mode == Mode.LOCAL:
                if not session.local_state:
                    raise ValueError("Connect the disposable Hardhat account first.")
                _, recipient, _, _, _ = await asyncio.to_thread(service.ethereum._prepare, intent.operation, amount, intent.recipient)
            else:
                if intent.operation == Operation.APPROVAL:
                    raise ValueError("Token approvals are available on local Hardhat.")
                recipient = resolve_recipient(intent.operation, intent.recipient, TRAINER, TRAINING_BANK)
                session.sim.ledger.validate(intent.operation, TRAINER, amount)
            return {"valid": True, "recipient": recipient, "amount": str(amount), "origin": intent.mode}
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        except Exception as error:
            raise HTTPException(503, "The backend could not verify the selected network.") from error

    @app.post("/api/sessions/{session_id}/lab", status_code=202)
    async def lab(session_id: str, request: LabRequest):
        return service.lab(session_or_error(session_id), request.scenario).describe()

    @app.get("/api/sessions/{session_id}/transactions/{transaction_id}")
    async def inspect(session_id: str, transaction_id: str):
        tx = session_or_error(session_id).transactions.get(transaction_id)
        if not tx:
            raise HTTPException(404, "Transaction not found.")
        return tx.describe(replay=True)

    @app.post("/api/sessions/{session_id}/exercises")
    async def run_exercise(session_id: str, request: ExerciseRequest):
        try:
            return await exercise(service, session_or_error(session_id), request)
        except ValueError as error:
            raise HTTPException(409, str(error)) from error

    @app.post("/api/sessions/{session_id}/local/connect")
    async def connect(session_id: str):
        session = session_or_error(session_id)
        try:
            await service.local_status(session)
            return session.view()
        except (OSError, ValueError, KeyError) as error:
            raise HTTPException(503, "Run the unified local command to start and deploy Hardhat.") from error
        except Exception as error:
            raise HTTPException(503, "The backend could not verify the local Hardhat deployment.") from error

    @app.post("/api/sessions/{session_id}/local/estimate")
    async def estimate(session_id: str, intent: Intent):
        if not session_or_error(session_id).local_state or intent.mode != Mode.LOCAL:
            raise HTTPException(409, "Connect the local chain before estimating a network fee.")
        try:
            value = await asyncio.to_thread(service.ethereum.estimate, intent.operation, units(intent.amount), intent.recipient)
            return {**value, "origin": Mode.LOCAL}
        except Exception as error:
            raise HTTPException(422, "The Hardhat node could not estimate this action.") from error

    @app.get("/api/sessions/{session_id}/local/receipts/{tx_hash}")
    async def receipt(session_id: str, tx_hash: str):
        session = session_or_error(session_id)
        if not re.fullmatch(r"0x[0-9a-fA-F]{64}", tx_hash):
            raise HTTPException(422, "Enter a transaction hash.")
        if not any(tx.origin == Mode.LOCAL and tx.hash == tx_hash for tx in session.transactions.values()):
            raise HTTPException(404, "No local transaction with that hash was submitted in this session.")
        try:
            return await asyncio.to_thread(service.ethereum.receipt, tx_hash)
        except Exception as error:
            raise HTTPException(404, "The local receipt is unavailable.") from error

    @app.websocket("/api/sessions/{session_id}/stream")
    async def stream(ws: WebSocket, session_id: str, after: int = Query(0, ge=0)):
        session = service.sessions.get(session_id)
        origin = ws.headers.get("origin")
        if session is None or (origin and origin not in origins) or after > len(session.log.events):
            await ws.close(code=1008)
            return
        await ws.accept()
        cursor = after
        incoming = asyncio.create_task(ws.receive())
        try:
            while True:
                outgoing = asyncio.create_task(session.log.after(cursor))
                done, _ = await asyncio.wait({incoming, outgoing}, return_when=asyncio.FIRST_COMPLETED)
                if incoming in done:
                    outgoing.cancel()
                    await asyncio.gather(outgoing, return_exceptions=True)
                    if incoming.result()["type"] == "websocket.disconnect":
                        break
                    incoming = asyncio.create_task(ws.receive())
                    continue
                for event in outgoing.result():
                    await ws.send_json(event)
                    cursor = event["seq"]
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            incoming.cancel()
            await asyncio.gather(incoming, return_exceptions=True)

    return app


app = create_app()

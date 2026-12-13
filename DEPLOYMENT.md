# Public demo deployment

Deploy the repository root to Vercel using its Vite preset. Set `VITE_CITADEL_API_ORIGIN` to the HTTPS origin of the FastAPI service and redeploy after changing it. The frontend uses this origin for REST and its `wss://` equivalent for live events.

Run `Dockerfile.backend` on a container host that supports WebSocket upgrades. Set `CITADEL_PUBLIC_FRONTEND` to the exact production Vercel HTTPS origin and `CITADEL_PUBLIC_API_HOST` to the API hostname. The container listens on `$PORT` (default `8000`). Its health check is `/api/health`.

Use a single running container and worker because training state lives in memory. Restarting the service clears sessions. Local Hardhat routes are disabled in the public deployment. Use `npm run local` for contract execution on the disposable development chain.

After deployment, open Orientation and run the guided transfer. Verify that Reality Scanner reaches confirmation, displays the wrong-network rejection, and confirms the corrected transfer over the live stream.

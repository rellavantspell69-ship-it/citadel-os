# Multiverse Nexus 2.0 · Stage 1

Start the isolated stack with `npm run local`. Open `/#multiverse-nexus` and choose **3D observatory** or **2D plate**. The Academy’s Relay Station continues to use the compact 2D plate.

## Repository audit

Before Stage 1, `src/Nexus.tsx` combined SVG drawing, transaction selection, replay, and backend event interpretation. The simulator’s peer graph was already part of the session view. Live events came from the existing FastAPI WebSocket, with recorded transaction events available through the existing inspection endpoint. The local Hardhat execution path already had a separate origin. React and React DOM are both 18.3.1. React Three Fiber 8.18 accepts React 18, and the scene uses Three.js 0.179.1 with its bundled OrbitControls.

Nexus still owns the selected transaction and replay cursor. Both renderers, the inspector, and the monitor counters read the same frame from [`src/nexus/frame.ts`](src/nexus/frame.ts). The projector receives the backend topology and the event prefix at the current replay position. The backend owns the topology, sequence, transaction outcomes, and receipts. Display coordinates and conceptual connections belong to the visualization.

## Event mapping

| Backend evidence | Observatory response |
| --- | --- |
| `transaction.validated` | Green validation wave. Later admission can return the status indicator to amber while the transaction is still pending. |
| `transaction.pooled` and other in-progress stages | Amber transaction status. The mempool indicator is active at admission. |
| `peer.received` | Mark the recorded directed connection and send a packet along it when that event enters the visible timeline. |
| `peer.offline` | Mark the peer and interrupt its incident links for the selected transaction. |
| `consensus.vote` | Increment the vote count and show the event in the relevant inspector. |
| `consensus.branches` | Display the two proposals from the event payload with separate identifiers and branches. |
| `block.formed` | Mark the block whose hash matches backend inclusion and emit an orbital wave. |
| Rejected, dropped, reverted, or unverified execution | Use the red diagnostic indicator and retain the backend explanation in the journal. |
| Hardhat submission and inclusion | Display account, contract, and receipt. The local execution graph omits simulated relay edges. |

A mode change redraws the current frame without replaying historical effects. Stepping or playing the timeline animates newly visible recorded events. Peer state describes observations for the selected transaction. An idle detector displays configured links with no recorded traffic.

## Interaction and rendering

Drag to orbit, right-drag to pan, and scroll or pinch to zoom in 3D. The monitor also supplies labelled buttons for orbit, pan, zoom, fit, selected-node focus, reset, and fullscreen. The DOM node buttons and inspector provide keyboard access independently of the canvas. The 2D plate retains keyboard node selection and drag-to-pan.

The 3D scene loads only in 3D mode. It uses shared procedural geometry, disposes its own textures and line resources, and requests frames on interaction or while an event animation is active. It caps device pixel ratio and temporarily lowers it during orbit interaction. Reduced motion keeps the status, connection, and node changes visible while omitting the traveling packets and waves. Browsers without WebGL 2 and scenes that lose their graphics context fall back to the 2D plate.

## Verification

Run `npm test` for the contract and frontend suites, including the frame projection cases. Run `npm run build` for the production bundle. Browser checks cover the six simulator scenarios, renderer switching during replay, the inspector, camera controls, fullscreen, and the WebGL-disabled fallback. The screenshot comparison includes desktop and mobile idle, competing-proposal, and no-quorum states.

The 3D bundle is a separate request. The production build currently reports a size warning for that chunk, which is about 234 kB compressed. The npm audit returned the same advisory set before and after the renderer dependencies were added.

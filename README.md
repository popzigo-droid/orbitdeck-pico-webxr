# OrbitDeck Spatial AI

> **Zero-Dependency 3D WebGL 2 + W3C WebXR + PICO OS 6 WebSpatial Workstation for Multi-Agent AI Workflows**

[![License: MIT](https://img.shields.io/badge/License-MIT-34d399.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20npm%20%7C%200%20CDN-38e8ff.svg)](#architecture)
[![WebXR 1.0 + PICO OS 6](https://img.shields.io/badge/WebXR-AR%20Passthrough%20%7C%20VR%20Stereo-a78bfa.svg)](#quick-start-0-npm-install)

- **Live HTTPS WebXR App:** https://orbitdeck-spatial.pages.dev/
- **Demo Video (1080p, 2:03, Unlisted):** https://youtu.be/DkkNCNAPA6Q
- **WebSpatial Manifest:** https://orbitdeck-spatial.pages.dev/manifest.webmanifest
- **PICO Spatial Descriptor:** https://orbitdeck-spatial.pages.dev/pico-spatial.json

## 60-Second Judge Quick-Verify

1. Open **https://orbitdeck-spatial.pages.dev/** in desktop browser, **PICO Browser**, or **PICO Emulator** (no install, no login, no cookies).
2. Aim or click **RUN ALL** on the tilted 3D **Spatial Tool Dock** to watch wave-by-wave DAG photon pulses across curved glass panels.
3. Click **LINK MODE** and try wiring a backward edge to verify the real-time **DFS Cycle Guard** (`CYCLE_BLOCKED`).
4. Run `npm run check && npm test` locally -> **`27/27 PASS (EXIT=0)`** with `0` npm dependencies.

```mermaid
flowchart LR
  Input["PICO 6DoF Ray / Hand Pinch / Desktop WASD"] --> Ray["math3d.mjs<br/>Analytical Ray-Sphere & Ray-Cylinder"]
  Ray --> Dock["spatial-panels.mjs<br/>Curved Glass Panels + 3D Dock"]
  Dock --> Engine["workflow-engine.mjs<br/>DAG Waves + DFS Cycle Guard + RAM-Only BYOK"]
  Engine --> Render["webgl2-renderer.mjs<br/>GLSL ES 3.00 Stereo WebGL 2 + Canvas2D Fallback"]
  Render --> XR["webxr-bridge.mjs<br/>immersive-ar / immersive-vr / Desktop 6DoF"]
```

**OrbitDeck Spatial AI** transforms opaque multi-agent AI pipelines into an interactive **6DoF 3D spatial command deck**. Instead of scrolling through flat logs in a 2D chat tab, engineers stand inside an orbital semi-circle of curved glass spatial panels, inspect floating 3D agent orbs, drag agents across 3D space, wire new directed links protected by a real-time **Cycle Guard**, and watch data pulses flow wave-by-wave across the DAG with auditable cryptographic-style trace hashes.

---

## Key Capabilities

- **True 6DoF Spatial Engine (`0` External Libraries):** Custom WebGL 2 GLSL ES 3.00 renderer with curved cylindrical glass panels, Blinn-Phong + Fresnel 3D agent spheres, Bezier data-flow streams, travelling photon packets, rotating geodetic **Live Telemetry Sphere**, and an automatic Canvas2D 3D fallback if WebGL 2 is unavailable.
- **Native W3C WebXR (`navigator.xr`) + PICO OS 6 WebSpatial:**
  - Supports **`immersive-ar`** (transparent passthrough room overlay on PICO 4 Ultra / PICO OS 6) and **`immersive-vr`** (90Hz stereo rendering on PICO Browser & PICO Emulator).
  - Ships with a WebSpatial-ready [`manifest.webmanifest`](./manifest.webmanifest) (`xr_main_scene` + `display_override`) and [`pico-spatial.json`](./pico-spatial.json) capability descriptor.
  - Full 6DoF desktop & emulator fallback (`WASD` / `Q` / `E` + mouse look + drag-to-move 3D orbs).
- **Spatial Raycast, Pinch & Direct 3D Dock Manipulation:**
  - Analytical ray-sphere and ray-cylinder intersection lets you aim with a PICO 6DoF controller, hand pinch, gaze, or desktop cursor directly at 3D agent nodes and the tilted 3D **Spatial Tool Dock** (`RUN ALL`, `STEP WAVE`, `LINK MODE`, `+ AGENT`, `SCENARIO`, `RESET`).
- **Auditable Multi-Agent Workflow DAG Engine (Offline + Memory-Only BYOK):**
  - **4 Spatial Presets:** *Spatial Code Reviewer*, *Multi-Doc Research Orbit*, *3D Telemetry Incident Room*, and *Robotics Fleet Planner*.
  - **Strict DFS Cycle Guard:** Prevents self-loops and cyclic dependencies in real time and logs every blocked attempt (`CYCLE_BLOCKED`) in the Decision Trace panel.
  - **Deterministic Offline Mode + Optional RAM-Only BYOK:** Runs 100% offline out-of-the-box, or accepts any HTTPS OpenAI-compatible endpoint held strictly in a private JavaScript RAM field (`0` bytes in cookies, `localStorage`, `sessionStorage`, or `indexedDB`).

---

## Architecture

```text
├── index.html                  # Strict CSP entry (0 CDN, 0 inline scripts)
├── manifest.webmanifest        # PWA + PICO OS 6 WebSpatial manifest (xr_main_scene)
├── pico-spatial.json           # PICO OS 6 / WebXR runtime capability specification
├── _headers                    # Cloudflare Pages CSP + Permissions-Policy (xr-spatial-tracking)
├── assets/icon.svg             # Vector app icon
├── styles/orbitdeck.css        # Spatial glassmorphism HUD styling
├── src/
│   ├── math3d.mjs              # Column-major Mat4, Quat, Vec3, Bezier, Ray-Sphere & Ray-Cylinder
│   ├── spatial-panels.mjs      # Curved 3D panel meshes, 3D dock hit-zones, hi-DPI texture painter
│   ├── webgl2-renderer.mjs     # GLSL ES 3.00 stereo WebGL 2 renderer + Canvas2D 3D fallback
│   ├── webxr-bridge.mjs        # navigator.xr session lifecycle, controller rays & 6DoF Desktop rig
│   ├── workflow-engine.mjs     # Multi-agent DAG waves, DFS Cycle Guard, offline + RAM-only BYOK
│   └── app.mjs                 # Main loop, raycast routing, drag/link interaction & audit export
└── tests/
    └── orbitdeck.test.mjs      # 27 automated Node.js unit & compliance tests (EXIT=0)
```

---

## Quick Start (0 npm install)

### 1. Run Verification Suite
```bash
npm run check
npm test
```

### 2. Run Locally (Desktop 6DoF or Local Emulator)
Serve the repository root with any static HTTP server (Python or Node):
```bash
python -m http.server 8080
# Open http://localhost:8080
```

### 3. One-Click HTTPS Deploy (Cloudflare Pages — Required for WebXR)
WebXR (`navigator.xr`) requires a secure `https://` origin (or `localhost`).
1. Push this repository to GitHub (or upload the folder directly in **Cloudflare Pages**).
2. Build command: *(leave empty)* | Output directory: `.`
3. Cloudflare Pages automatically applies [`_headers`](./_headers) with `Permissions-Policy: xr-spatial-tracking=(self)` and strict `Content-Security-Policy`.
4. Open the `https://<your-site>.pages.dev` URL inside **PICO Browser**, **PICO OS 6 WebSpatial**, or **PICO Emulator**.

---

## Controls

| Input | Desktop / Emulator | PICO Controller / Hand Tracking |
| --- | --- | --- |
| **Inspect Agent Node** | Click 3D orb | Aim laser + Trigger / Pinch |
| **Reposition Node in 3D** | Drag 3D orb across orbital arc | Hold Trigger / Pinch on orb & move |
| **Wire Directed Edge** | Click `LINK MODE`, pick Source -> Target | Click `LINK MODE` on 3D Dock, pinch Source -> Target |
| **6DoF Navigation** | `WASD` / Arrows, `Q`/`E` (down/up), Drag background to look, `R` reset | Native 6DoF headset tracking |
| **Step Execution Wave** | `Space` or click `STEP WAVE` on 3D Dock | Grip / Squeeze or aim at `STEP WAVE` |

---

## Privacy & Security Guarantee

- **0** external CDN links, **0** third-party scripts, **0** web fonts.
- **0** cookies, **0** `localStorage`, **0** `sessionStorage`, **0** `indexedDB`.
- **Memory-Only BYOK:** API keys never leave private JS memory and are excluded from snapshots and exported audit JSON reports.

---

## License

Released under the [MIT License](./LICENSE).

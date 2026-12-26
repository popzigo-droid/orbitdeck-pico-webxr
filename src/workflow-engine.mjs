/**
 * OrbitDeck Spatial AI — Multi-Agent Workflow DAG Engine
 * Features:
 *  - 4 spatial multi-agent presets
 *  - Topological wave scheduler + strict DFS Cycle Guard
 *  - Deterministic offline executor with auditable Decision Trace hashes
 *  - Optional memory-only BYOK (OpenAI-compatible) executor with zero persistent storage
 */

export const AGENT_ROLES = Object.freeze({
  INGEST: { color: [0.22, 0.86, 1.0], hex: '#38dcff', badge: 'ING' },
  ANALYST: { color: [0.38, 0.65, 1.0], hex: '#60a5fa', badge: 'ANL' },
  CRITIC: { color: [0.98, 0.75, 0.14], hex: '#fbbf24', badge: 'CRT' },
  SYNTH: { color: [0.68, 0.51, 0.99], hex: '#a78bfa', badge: 'SYN' },
  GUARD: { color: [0.2, 0.83, 0.6], hex: '#34d399', badge: 'GRD' },
});

function fnv1aHex(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

function orbitPos(yawDeg, y, radius = 2.05) {
  const rad = (yawDeg * Math.PI) / 180;
  return [
    Number((radius * Math.sin(rad)).toFixed(3)),
    Number(y.toFixed(3)),
    Number((-radius * Math.cos(rad)).toFixed(3)),
  ];
}

export const WORKFLOW_SCENARIOS = [
  {
    id: 'spatial-code-reviewer',
    name: 'Spatial Code Reviewer',
    category: 'Security & XR Engineering',
    summary: 'Audits WebGL 2 shaders, WebXR frame timing, CSP headers, and zero-storage guarantees across 5 cooperating agents.',
    nodes: [
      {
        id: 'ast-scan',
        label: 'AST Scanner',
        role: 'INGEST',
        pos: orbitPos(-28, 1.78),
        prompt: 'Parse ESM modules and shader ASTs for unsafe sinks and allocations.',
        offlineOutput: 'Parsed 6 ESM modules (1,940 LOC), 3 GLSL ES 3.00 shaders, 0 eval/innerHTML sinks.',
        confidence: 0.98,
        latencyMs: 145,
      },
      {
        id: 'sec-audit',
        label: 'Security Auditor',
        role: 'CRITIC',
        pos: orbitPos(-10, 1.98),
        prompt: 'Verify CSP, Permissions-Policy, BYOK memory isolation, and supply-chain purity.',
        offlineOutput: 'CSP strict self-only verified; 0 CDN URLs; 0 cookies or web storage; BYOK key isolated in RAM.',
        confidence: 0.99,
        latencyMs: 210,
      },
      {
        id: 'perf-prof',
        label: 'XR Perf Profiler',
        role: 'ANALYST',
        pos: orbitPos(-10, 1.48),
        prompt: 'Measure stereo draw calls and 90Hz frame budget for PICO OS 6.',
        offlineOutput: 'Stereo frame budget 4.2 ms / 11.1 ms (90Hz ready); 14 draw calls, zero GC thrash.',
        confidence: 0.96,
        latencyMs: 185,
      },
      {
        id: 'patch-synth',
        label: 'Patch Synthesizer',
        role: 'SYNTH',
        pos: orbitPos(12, 1.74),
        prompt: 'Merge security and performance findings into actionable diff recommendations.',
        offlineOutput: 'Synthesized 2 micro-optimizations: batched Bezier VBO upload + XRWebGLLayer framebuffer scaling.',
        confidence: 0.95,
        latencyMs: 230,
      },
      {
        id: 'policy-gate',
        label: 'Policy Gatekeeper',
        role: 'GUARD',
        pos: orbitPos(28, 1.62),
        prompt: 'Issue final release verdict with reproducible audit signature.',
        offlineOutput: 'PASS — Ship Gate cleared (0 P0, 0 P1, 90Hz stereo compliant, MIT clean).',
        confidence: 0.99,
        latencyMs: 120,
      },
    ],
    edges: [
      { from: 'ast-scan', to: 'sec-audit' },
      { from: 'ast-scan', to: 'perf-prof' },
      { from: 'sec-audit', to: 'patch-synth' },
      { from: 'perf-prof', to: 'patch-synth' },
      { from: 'patch-synth', to: 'policy-gate' },
    ],
  },
  {
    id: 'multi-doc-research',
    name: 'Multi-Doc Research Orbit',
    category: 'Evidence Synthesis',
    summary: 'Cross-examines technical RFCs, extracts verifiable claims, runs adversarial counter-checks, and builds citation trees.',
    nodes: [
      {
        id: 'corpus-in',
        label: 'Corpus Ingestor',
        role: 'INGEST',
        pos: orbitPos(-30, 1.68),
        prompt: 'Chunk multi-document corpus into verifiable paragraph spans.',
        offlineOutput: 'Indexed 4 technical specs (W3C WebXR 1.0, WebSpatial Manifest, GLSL ES 3.0, PICO Input).',
        confidence: 0.97,
        latencyMs: 160,
      },
      {
        id: 'claim-ext',
        label: 'Claim Extractor',
        role: 'ANALYST',
        pos: orbitPos(-11, 1.98),
        prompt: 'Extract quantitative requirements and API support matrices.',
        offlineOutput: 'Extracted 19 normative requirements; flagged immersive-ar alpha passthrough rule.',
        confidence: 0.94,
        latencyMs: 205,
      },
      {
        id: 'counter-crit',
        label: 'Counter Critic',
        role: 'CRITIC',
        pos: orbitPos(-11, 1.44),
        prompt: 'Challenge unverified assumptions and fallback edge cases.',
        offlineOutput: 'Challenged 3 unsupported assumptions; mandated headless Canvas 2D fallback when WebGL2 absent.',
        confidence: 0.96,
        latencyMs: 240,
      },
      {
        id: 'cite-graph',
        label: 'Citation Grapher',
        role: 'SYNTH',
        pos: orbitPos(11, 1.82),
        prompt: 'Link every claim to exact spec sections and conflict resolution.',
        offlineOutput: 'Built 14 verified claim-to-spec links with 100% provenance coverage.',
        confidence: 0.97,
        latencyMs: 175,
      },
      {
        id: 'exec-brief',
        label: 'Brief Verifier',
        role: 'GUARD',
        pos: orbitPos(29, 1.62),
        prompt: 'Approve final spatial research brief with hallucination score.',
        offlineOutput: 'VERIFIED — 0 unsupported claims; citation density 1.00; ready for spatial presentation.',
        confidence: 0.98,
        latencyMs: 135,
      },
    ],
    edges: [
      { from: 'corpus-in', to: 'claim-ext' },
      { from: 'corpus-in', to: 'counter-crit' },
      { from: 'claim-ext', to: 'cite-graph' },
      { from: 'counter-crit', to: 'cite-graph' },
      { from: 'cite-graph', to: 'exec-brief' },
    ],
  },
  {
    id: 'telemetry-incident',
    name: '3D Telemetry Incident Room',
    category: 'SRE & Operations',
    summary: 'Correlates latency spikes on the Live Telemetry Sphere, maps blast radius, drafts runbooks, and verifies rollback safety.',
    nodes: [
      {
        id: 'anomaly-rad',
        label: 'Anomaly Radar',
        role: 'INGEST',
        pos: orbitPos(-29, 1.72),
        prompt: 'Detect p99 latency excursions across edge nodes.',
        offlineOutput: 'Detected p99 jump (+340ms) in EU-West inference shard at t-42s; error rate 1.8%.',
        confidence: 0.99,
        latencyMs: 115,
      },
      {
        id: 'log-corr',
        label: 'Log Correlator',
        role: 'ANALYST',
        pos: orbitPos(-10, 2.0),
        prompt: 'Correlate deployment hashes with structured error traces.',
        offlineOutput: 'Matched 94% of timeouts to connection-pool saturation after v2.14.3 canary.',
        confidence: 0.95,
        latencyMs: 195,
      },
      {
        id: 'blast-map',
        label: 'Blast Mapper',
        role: 'CRITIC',
        pos: orbitPos(-10, 1.44),
        prompt: 'Identify downstream services impacted by degraded shard.',
        offlineOutput: 'Blast radius contained to 2 read-only endpoints; billing & auth unaffected (0% drop).',
        confidence: 0.97,
        latencyMs: 170,
      },
      {
        id: 'runbook-plan',
        label: 'Runbook Planner',
        role: 'SYNTH',
        pos: orbitPos(11, 1.76),
        prompt: 'Generate deterministic traffic-shift and canary rollback sequence.',
        offlineOutput: 'Prepared 3-step mitigation: drain canary 100%, restore v2.14.2 pool cap=128, re-probe.',
        confidence: 0.96,
        latencyMs: 180,
      },
      {
        id: 'rollback-chk',
        label: 'Rollback Guard',
        role: 'GUARD',
        pos: orbitPos(29, 1.62),
        prompt: 'Validate SLA recovery and close incident with postmortem hash.',
        offlineOutput: 'MITIGATED — Simulated p99 restored to 38ms; rollback idempotent & approved.',
        confidence: 0.99,
        latencyMs: 125,
      },
    ],
    edges: [
      { from: 'anomaly-rad', to: 'log-corr' },
      { from: 'anomaly-rad', to: 'blast-map' },
      { from: 'log-corr', to: 'runbook-plan' },
      { from: 'blast-map', to: 'runbook-plan' },
      { from: 'runbook-plan', to: 'rollback-chk' },
    ],
  },
  {
    id: 'robotics-fleet',
    name: 'Robotics Fleet Planner',
    category: 'Spatial Robotics & Autonomy',
    summary: 'Fuses 3D warehouse occupancy grids, resolves multi-AMR paths, balances battery budgets, and enforces safety watchdogs.',
    nodes: [
      {
        id: 'map-fusion',
        label: 'Spatial Map Fusion',
        role: 'INGEST',
        pos: orbitPos(-29, 1.72),
        prompt: 'Fuse lidar occupancy voxels and dynamic human safety zones.',
        offlineOutput: 'Fused 12 AMR poses + 2 human exclusion zones (1.5m clearance halo) at 30Hz.',
        confidence: 0.98,
        latencyMs: 130,
      },
      {
        id: 'coll-solver',
        label: 'Collision Solver',
        role: 'ANALYST',
        pos: orbitPos(-10, 1.98),
        prompt: 'Compute conflict-free velocity obstacles in 3D corridors.',
        offlineOutput: 'Resolved 3 aisle deadlocks via staggered priority slots; min separation 0.85m.',
        confidence: 0.97,
        latencyMs: 215,
      },
      {
        id: 'batt-sched',
        label: 'Battery Scheduler',
        role: 'CRITIC',
        pos: orbitPos(-10, 1.44),
        prompt: 'Audit state-of-charge reserves against mission energy profiles.',
        offlineOutput: 'Rerouted AMR-07 (19% SoC) to dock B2; remaining 11 units maintain >34% reserve.',
        confidence: 0.96,
        latencyMs: 165,
      },
      {
        id: 'task-alloc',
        label: 'Task Allocator',
        role: 'SYNTH',
        pos: orbitPos(11, 1.76),
        prompt: 'Assign optimal pick/place manifests across healthy fleet units.',
        offlineOutput: 'Allocated 28 orders across 11 AMRs; predicted cycle-time reduction 18.4%.',
        confidence: 0.95,
        latencyMs: 190,
      },
      {
        id: 'safety-dog',
        label: 'Safety Watchdog',
        role: 'GUARD',
        pos: orbitPos(29, 1.62),
        prompt: 'Verify ISO-3691 speed envelopes and emergency-stop readiness.',
        offlineOutput: 'CLEARED — All trajectories within 1.2 m/s safe envelope; E-stop latency < 12ms.',
        confidence: 0.99,
        latencyMs: 110,
      },
    ],
    edges: [
      { from: 'map-fusion', to: 'coll-solver' },
      { from: 'map-fusion', to: 'batt-sched' },
      { from: 'coll-solver', to: 'task-alloc' },
      { from: 'batt-sched', to: 'task-alloc' },
      { from: 'task-alloc', to: 'safety-dog' },
    ],
  },
];

export class AgenticWorkflowEngine {
  #byokConfig = null; // Strictly RAM-only private field; never serialized to disk/storage

  constructor(initialScenarioId = WORKFLOW_SCENARIOS[0].id) {
    this.scenarioId = initialScenarioId;
    this.nodes = [];
    this.edges = [];
    this.trace = [];
    this.selectedNodeId = null;
    this.runCount = 0;
    this.isRunning = false;
    this.activeWaveIndex = -1;
    this.waves = [];
    this.telemetry = {
      throughputOps: 0,
      avgConfidence: 0,
      activePulses: 0,
      totalLatencyMs: 0,
      cycleBlocks: 0,
    };
    this.loadScenario(initialScenarioId);
  }

  getScenarioMeta() {
    return WORKFLOW_SCENARIOS.find((s) => s.id === this.scenarioId) || WORKFLOW_SCENARIOS[0];
  }

  listScenarios() {
    return WORKFLOW_SCENARIOS.map(({ id, name, category, summary }) => ({
      id,
      name,
      category,
      summary,
    }));
  }

  loadScenario(scenarioId) {
    const preset = WORKFLOW_SCENARIOS.find((s) => s.id === scenarioId);
    if (!preset) throw new Error(`Unknown scenario: ${scenarioId}`);
    this.scenarioId = preset.id;
    this.nodes = preset.nodes.map((n) => ({
      ...n,
      pos: [...n.pos],
      status: 'idle',
      lastOutput: '',
      lastHash: '',
    }));
    this.edges = preset.edges.map((e) => ({
      ...e,
      pulse: 0,
      active: false,
    }));
    this.selectedNodeId = this.nodes[0]?.id ?? null;
    this.isRunning = false;
    this.activeWaveIndex = -1;
    this.waves = this.computeExecutionWaves().waves;
    this.trace = [];
    this.recordTrace('SYSTEM', `Loaded scenario "${preset.name}" (${this.nodes.length} agents, ${this.edges.length} links)`, 'INFO', 1.0);
    return this.getSnapshot();
  }

  recordTrace(agentId, message, level = 'INFO', confidence = 1.0) {
    const seq = this.trace.length + 1;
    const timestamp = new Date().toISOString().slice(11, 23);
    const sig = fnv1aHex(`${this.scenarioId}|${seq}|${agentId}|${level}|${message}`);
    const entry = { seq, timestamp, agentId, level, confidence, message, hash: sig };
    this.trace.push(entry);
    if (this.trace.length > 80) this.trace.shift();
    return entry;
  }

  getNode(nodeId) {
    return this.nodes.find((n) => n.id === nodeId) || null;
  }

  selectNode(nodeId) {
    if (nodeId === null) {
      this.selectedNodeId = null;
      return null;
    }
    const found = this.getNode(nodeId);
    if (!found) return null;
    this.selectedNodeId = found.id;
    return found;
  }

  moveNode(nodeId, pos3D) {
    const node = this.getNode(nodeId);
    if (!node) return false;
    if (!Array.isArray(pos3D) && !(pos3D instanceof Float32Array)) return false;
    if (pos3D.length < 3 || pos3D.some((v) => !Number.isFinite(v))) return false;
    node.pos = [
      Number(pos3D[0].toFixed(3)),
      Number(Math.min(2.35, Math.max(0.65, pos3D[1])).toFixed(3)),
      Number(pos3D[2].toFixed(3)),
    ];
    return true;
  }

  addNode({ id, label, role = 'ANALYST', pos } = {}) {
    const cleanRole = AGENT_ROLES[role] ? role : 'ANALYST';
    const nextIdx = this.nodes.length + 1;
    const nodeId = id || `agent-${nextIdx}-${fnv1aHex(String(nextIdx + this.edges.length)).slice(0, 4).toLowerCase()}`;
    if (this.getNode(nodeId)) {
      return { ok: false, reason: 'DUPLICATE_NODE_ID' };
    }
    const angleDeg = ((nextIdx * 17) % 52) - 26;
    const defaultPos = pos || orbitPos(angleDeg, 1.35 + ((nextIdx % 3) * 0.24));
    const node = {
      id: nodeId,
      label: label || `Custom Agent ${nextIdx}`,
      role: cleanRole,
      pos: [defaultPos[0], defaultPos[1], defaultPos[2]],
      prompt: 'Evaluate upstream agent context and emit verified spatial artifact.',
      offlineOutput: `Custom ${cleanRole} node verified upstream payloads with zero schema drift.`,
      confidence: 0.94,
      latencyMs: 155,
      status: 'idle',
      lastOutput: '',
      lastHash: '',
    };
    this.nodes.push(node);
    this.selectedNodeId = node.id;
    this.waves = this.computeExecutionWaves().waves;
    this.recordTrace(node.id, `Spawned 3D agent "${node.label}" [${cleanRole}]`, 'SPAWN', 1.0);
    return { ok: true, node };
  }

  /**
   * Strict DFS Cycle Guard: verifies whether adding edge (fromId -> toId) introduces a cycle.
   */
  wouldCreateCycle(fromId, toId) {
    if (fromId === toId) return true;
    const adj = new Map();
    for (const n of this.nodes) adj.set(n.id, []);
    for (const e of this.edges) {
      if (adj.has(e.from)) adj.get(e.from).push(e.to);
    }
    // Check if fromId is already reachable starting from toId
    const visited = new Set();
    const stack = [toId];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === fromId) return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      const nexts = adj.get(curr) || [];
      for (const nx of nexts) stack.push(nx);
    }
    return false;
  }

  connectNodes(fromId, toId) {
    if (!this.getNode(fromId) || !this.getNode(toId)) {
      return { ok: false, reason: 'MISSING_NODE' };
    }
    if (fromId === toId) {
      this.telemetry.cycleBlocks += 1;
      this.recordTrace(fromId, `Blocked self-loop ${fromId} -> ${toId}`, 'CYCLE_BLOCKED', 1.0);
      return { ok: false, reason: 'SELF_LOOP' };
    }
    const exists = this.edges.some((e) => e.from === fromId && e.to === toId);
    if (exists) {
      return { ok: false, reason: 'DUPLICATE_EDGE' };
    }
    if (this.wouldCreateCycle(fromId, toId)) {
      this.telemetry.cycleBlocks += 1;
      this.recordTrace(fromId, `Cycle Guard blocked ${fromId} -> ${toId} (DAG invariant protected)`, 'CYCLE_BLOCKED', 1.0);
      return { ok: false, reason: 'CYCLE_DETECTED' };
    }
    this.edges.push({ from: fromId, to: toId, pulse: 0, active: false });
    this.waves = this.computeExecutionWaves().waves;
    this.recordTrace(fromId, `Linked ${fromId} -> ${toId}`, 'LINK', 1.0);
    return { ok: true };
  }

  disconnectNodes(fromId, toId) {
    const before = this.edges.length;
    this.edges = this.edges.filter((e) => !(e.from === fromId && e.to === toId));
    if (this.edges.length === before) return { ok: false, reason: 'NOT_FOUND' };
    this.waves = this.computeExecutionWaves().waves;
    this.recordTrace(fromId, `Unlinked ${fromId} -> ${toId}`, 'UNLINK', 1.0);
    return { ok: true };
  }

  /**
   * Kahn topological wave decomposition (returns parallel execution stages).
   */
  computeExecutionWaves() {
    const inDeg = new Map();
    const adj = new Map();
    for (const n of this.nodes) {
      inDeg.set(n.id, 0);
      adj.set(n.id, []);
    }
    for (const e of this.edges) {
      if (adj.has(e.from) && inDeg.has(e.to)) {
        adj.get(e.from).push(e.to);
        inDeg.set(e.to, inDeg.get(e.to) + 1);
      }
    }

    const waves = [];
    let frontier = [...inDeg.entries()].filter(([, d]) => d === 0).map(([id]) => id);
    let visitedCount = 0;

    while (frontier.length > 0) {
      waves.push([...frontier]);
      const nextFrontier = [];
      for (const u of frontier) {
        visitedCount += 1;
        for (const v of adj.get(u) || []) {
          const nd = inDeg.get(v) - 1;
          inDeg.set(v, nd);
          if (nd === 0) nextFrontier.push(v);
        }
      }
      frontier = nextFrontier;
    }

    const acyclic = visitedCount === this.nodes.length;
    return { acyclic, waves, ordered: waves.flat() };
  }

  /**
   * Memory-only BYOK configuration. Never persists keys to browser storage or cookies.
   */
  setByokCredentials({ endpoint, apiKey, model } = {}) {
    if (!endpoint || !apiKey) {
      this.#byokConfig = null;
      return { enabled: false, mode: 'offline' };
    }
    let parsed;
    try {
      parsed = new URL(endpoint);
    } catch {
      throw new Error('Invalid BYOK endpoint URL');
    }
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      throw new Error('BYOK endpoint must use HTTPS (or localhost for local development)');
    }
    this.#byokConfig = Object.freeze({
      endpoint: parsed.toString(),
      apiKey: String(apiKey),
      model: String(model || 'gpt-4o-mini'),
    });
    this.recordTrace('SYSTEM', `BYOK RAM-only endpoint armed (${parsed.host}, model=${this.#byokConfig.model})`, 'BYOK', 1.0);
    return { enabled: true, mode: 'byok-memory-only', host: parsed.host, model: this.#byokConfig.model };
  }

  clearByokCredentials() {
    this.#byokConfig = null;
    this.recordTrace('SYSTEM', 'BYOK RAM credentials wiped; returned to deterministic offline mode', 'BYOK', 1.0);
    return { enabled: false, mode: 'offline' };
  }

  getByokStatus() {
    if (!this.#byokConfig) {
      return { enabled: false, mode: 'offline-deterministic', host: null, model: null };
    }
    const host = new URL(this.#byokConfig.endpoint).host;
    return {
      enabled: true,
      mode: 'byok-memory-only',
      host,
      model: this.#byokConfig.model,
    };
  }

  resetExecutionState() {
    for (const n of this.nodes) {
      n.status = 'idle';
      n.lastOutput = '';
      n.lastHash = '';
    }
    for (const e of this.edges) {
      e.active = false;
      e.pulse = 0;
    }
    this.activeWaveIndex = -1;
    this.isRunning = false;
  }

  async #executeSingleNode(node, upstreamSummaries, fetchImpl = globalThis.fetch) {
    const startMs = Date.now();
    if (this.#byokConfig && typeof fetchImpl === 'function') {
      try {
        const res = await fetchImpl(this.#byokConfig.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.#byokConfig.apiKey}`,
          },
          body: JSON.stringify({
            model: this.#byokConfig.model,
            temperature: 0.2,
            max_tokens: 140,
            messages: [
              {
                role: 'system',
                content: `You are ${node.label} (${node.role}) inside OrbitDeck Spatial AI. Respond in 1 concise technical sentence.`,
              },
              {
                role: 'user',
                content: `Task: ${node.prompt}\nUpstream context: ${upstreamSummaries.join(' | ') || 'None'}`,
              },
            ],
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            output: text,
            confidence: 0.95,
            latencyMs: Math.max(1, Date.now() - startMs),
            mode: 'byok',
          };
        }
      } catch (err) {
        this.recordTrace(node.id, `BYOK fallback to deterministic engine (${err.message})`, 'WARN', 0.9);
      }
    }

    const depTag = upstreamSummaries.length > 0 ? ` [${upstreamSummaries.length} upstream verified]` : '';
    return {
      output: `${node.offlineOutput}${depTag}`,
      confidence: node.confidence,
      latencyMs: node.latencyMs,
      mode: 'offline',
    };
  }

  /**
   * Execute a single topological wave (great for step-by-step spatial demos & XR narration).
   */
  async stepWave(fetchImpl = globalThis.fetch) {
    const plan = this.computeExecutionWaves();
    if (!plan.acyclic) {
      throw new Error('Workflow graph contains a cycle and cannot execute');
    }
    this.waves = plan.waves;
    if (this.activeWaveIndex < 0) {
      this.resetExecutionState();
    }
    const nextWave = this.activeWaveIndex + 1;
    if (nextWave >= this.waves.length) {
      this.isRunning = false;
      return { done: true, waveIndex: this.activeWaveIndex, executed: [] };
    }

    this.isRunning = true;
    this.activeWaveIndex = nextWave;
    const waveIds = this.waves[nextWave];

    for (const id of waveIds) {
      const node = this.getNode(id);
      if (node) node.status = 'running';
    }
    for (const e of this.edges) {
      e.active = waveIds.includes(e.to) || waveIds.includes(e.from);
    }

    const executed = [];
    for (const id of waveIds) {
      const node = this.getNode(id);
      if (!node) continue;
      const upstream = this.edges
        .filter((e) => e.to === id)
        .map((e) => this.getNode(e.from)?.lastOutput)
        .filter(Boolean);

      const res = await this.#executeSingleNode(node, upstream, fetchImpl);
      node.status = 'done';
      node.lastOutput = res.output;
      node.lastHash = fnv1aHex(`${node.id}|${res.output}|${this.runCount}`);
      this.recordTrace(node.id, res.output, res.mode === 'byok' ? 'BYOK_OK' : 'AGENT_OK', res.confidence);
      executed.push({ nodeId: node.id, ...res, hash: node.lastHash });
    }

    const doneNodes = this.nodes.filter((n) => n.status === 'done');
    const avgConf = doneNodes.length
      ? doneNodes.reduce((acc, n) => acc + n.confidence, 0) / doneNodes.length
      : 0;
    const totalLatency = doneNodes.reduce((acc, n) => acc + n.latencyMs, 0);

    this.telemetry.avgConfidence = Number(avgConf.toFixed(3));
    this.telemetry.totalLatencyMs = totalLatency;
    this.telemetry.activePulses = this.edges.filter((e) => e.active).length;
    this.telemetry.throughputOps = Number(((doneNodes.length / Math.max(totalLatency, 1)) * 1000).toFixed(1));

    const finished = nextWave === this.waves.length - 1;
    if (finished) {
      this.isRunning = false;
      this.runCount += 1;
      this.recordTrace(
        'SYSTEM',
        `Run #${this.runCount} completed (${this.nodes.length} agents, ${this.waves.length} waves, avg conf ${(avgConf * 100).toFixed(1)}%)`,
        'COMPLETE',
        avgConf,
      );
    }

    return { done: finished, waveIndex: nextWave, executed };
  }

  /**
   * Execute the full workflow graph wave-by-wave.
   */
  async runAll({ stepDelayMs = 0, fetchImpl = globalThis.fetch, onWave = null } = {}) {
    this.resetExecutionState();
    const results = [];
    while (true) {
      const step = await this.stepWave(fetchImpl);
      results.push(step);
      if (typeof onWave === 'function') onWave(step);
      if (step.done) break;
      if (stepDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, stepDelayMs));
      }
    }
    return {
      runCount: this.runCount,
      wavesExecuted: results.length,
      telemetry: { ...this.telemetry },
      traceCount: this.trace.length,
    };
  }

  exportAuditReport() {
    return {
      schema: 'orbitdeck-audit/v1',
      exportedAt: new Date().toISOString(),
      scenario: this.getScenarioMeta().id,
      byokMode: this.getByokStatus().mode,
      runCount: this.runCount,
      telemetry: { ...this.telemetry },
      nodes: this.nodes.map((n) => ({
        id: n.id,
        label: n.label,
        role: n.role,
        pos: n.pos,
        status: n.status,
        confidence: n.confidence,
        lastHash: n.lastHash,
        lastOutput: n.lastOutput,
      })),
      edges: this.edges.map((e) => ({ from: e.from, to: e.to })),
      trace: [...this.trace],
    };
  }

  getSnapshot() {
    return {
      scenario: this.getScenarioMeta(),
      nodes: this.nodes,
      edges: this.edges,
      trace: this.trace,
      selectedNodeId: this.selectedNodeId,
      waves: this.waves,
      activeWaveIndex: this.activeWaveIndex,
      isRunning: this.isRunning,
      runCount: this.runCount,
      telemetry: { ...this.telemetry },
      byok: this.getByokStatus(),
    };
  }
}

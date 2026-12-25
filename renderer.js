/**
 * renderer.js — HTML5 Canvas Dark-Mode Schematic Renderer & Live Current Animator
 *
 * Renders the grid, components (DC Source, Resistor, Wire, Switch, Ground),
 * interactive hover/drag previews, selection/error highlights, live node voltage
 * & branch current labels, and animated glowing current dots.
 */
(function (global) {
  "use strict";

  const DARK_COLORS = {
    bg: "#0f172a",
    minorGridLine: "rgba(51, 65, 85, 0.24)",
    majorGridLine: "rgba(56, 189, 248, 0.12)",
    originCrosshair: "rgba(56, 189, 248, 0.35)",
    originText: "rgba(56, 189, 248, 0.45)",
    gridDot: "#475569",
    gridDotHover: "#38bdf8",
    ground: "#2dd4bf",
    wire: "#cbd5e1",
    resistor: "#f59e0b",
    source: "#38bdf8",
    acSource: "#fb7185",
    currentSource: "#a78bfa",
    acCurrentSource: "#c084fc",
    ammeter: "#34d399",
    voltmeter: "#60a5fa",
    switchClosed: "#34d399",
    switchOpen: "#fbbf24",
    opamp: "#ec4899",
    selected: "#38bdf8",
    error: "#ef4444",
    label: "#e2e8f0",
    labelBg: "rgba(15, 23, 42, 0.85)",
    badgeBg: "#0f766e",
    badgeText: "#f0fdfa",
    pulseBadgeBg: "rgba(15, 23, 42, 0.94)",
    pulseBadgeText: "#f8fafc",
    legendBg: "rgba(15, 23, 42, 0.9)",
    legendBorder: "#334155",
    legendText: "#e2e8f0",
    currentBadge: "#38bdf8",
    dotGlow: "#fde047",
    dotCore: "#fef9c3",
    acDotGlow: "#c084fc",
    acDotCore: "#f3e8ff",
    pulseDotCore: "#ffffff",
    pulseDotStroke: null,
    preview: "rgba(56, 189, 248, 0.48)",
  };

  const LIGHT_COLORS = {
    bg: "#f8fafc",
    minorGridLine: "rgba(148, 163, 184, 0.32)",
    majorGridLine: "rgba(2, 132, 199, 0.18)",
    originCrosshair: "rgba(2, 132, 199, 0.55)",
    originText: "rgba(2, 132, 199, 0.72)",
    gridDot: "#94a3b8",
    gridDotHover: "#0284c7",
    ground: "#0d9488",
    wire: "#334155",
    resistor: "#d97706",
    source: "#0284c7",
    acSource: "#e11d48",
    currentSource: "#7c3aed",
    acCurrentSource: "#9333ea",
    ammeter: "#059669",
    voltmeter: "#2563eb",
    switchClosed: "#059669",
    switchOpen: "#d97706",
    opamp: "#db2777",
    selected: "#0284c7",
    error: "#dc2626",
    label: "#0f172a",
    labelBg: "rgba(248, 250, 252, 0.88)",
    badgeBg: "#0f766e",
    badgeText: "#ffffff",
    pulseBadgeBg: "rgba(255, 255, 255, 0.96)",
    pulseBadgeText: "#0f172a",
    legendBg: "rgba(255, 255, 255, 0.94)",
    legendBorder: "#cbd5e1",
    legendText: "#0f172a",
    currentBadge: "#0284c7",
    dotGlow: "rgba(217, 119, 6, 0.55)",
    dotCore: "#d97706",
    acDotGlow: "rgba(126, 34, 206, 0.5)",
    acDotCore: "#7e22ce",
    pulseDotCore: "#0f172a",
    pulseDotStroke: "#ffffff",
    preview: "rgba(2, 132, 199, 0.48)",
  };

  function getThemeColors() {
    const isLight =
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "light";
    return isLight ? LIGHT_COLORS : DARK_COLORS;
  }

  let rafId = null;

  /**
   * Group series edges into contiguous branch chains between junctions and compute
   * longest-path topological levels so parallel branches split & merge together.
   */
  function computePulseSchedule(edges, edgeFlows) {
    const outAdj = new Map();
    const inDeg = new Map();
    const outDeg = new Map();
    const roots = new Set();
    const sinks = new Set();

    const inc = (map, k) => map.set(k, (map.get(k) || 0) + 1);

    for (const [key, flow] of edgeFlows.entries()) {
      const mag = Math.abs(flow.current);
      if (mag < 1e-6) continue;
      const u = flow.current >= 0 ? flow.n1 : flow.n2;
      const v = flow.current >= 0 ? flow.n2 : flow.n1;
      const comp = edges.get(key);
      if (comp && (comp.type === "source" || comp.type === "current_source")) {
        // Inside voltage/current source, flow goes '-' -> '+'; external circuit starts at '+' (v)
        roots.add(v);
        sinks.add(u);
        continue;
      }
      const item = { key, u, v, mag };
      if (!outAdj.has(u)) outAdj.set(u, []);
      outAdj.get(u).push(item);
      inc(outDeg, u);
      inc(inDeg, v);
      if (!inDeg.has(u)) inDeg.set(u, 0);
      if (!outDeg.has(v)) outDeg.set(v, 0);
    }

    if (roots.size === 0 && outAdj.size > 0) {
      roots.add(outAdj.keys().next().value);
    }

    // Identify junction nodes (sources, sinks, splits, merges)
    const junctions = new Set([...roots, ...sinks]);
    for (const node of new Set([...inDeg.keys(), ...outDeg.keys()])) {
      if ((inDeg.get(node) || 0) !== 1 || (outDeg.get(node) || 0) !== 1) {
        junctions.add(node);
      }
    }

    // Trace contiguous non-branching chains A -> ... -> B between junctions
    const branches = [];
    const jOutAdj = new Map();
    const jInDeg = new Map();

    for (const startNode of junctions) {
      for (const e0 of outAdj.get(startNode) || []) {
        const points = [startNode, e0.v];
        const keys = [e0.key];
        let curr = e0.v;
        const seen = new Set([startNode, curr]);

        while (!junctions.has(curr)) {
          const nextEdges = outAdj.get(curr) || [];
          if (nextEdges.length !== 1) break;
          const ne = nextEdges[0];
          if (seen.has(ne.v) && ne.v !== startNode) break;
          seen.add(ne.v);
          points.push(ne.v);
          keys.push(ne.key);
          curr = ne.v;
          if (curr === startNode) break;
        }

        const branch = { from: startNode, to: curr, points, keys, mag: e0.mag };
        branches.push(branch);
        if (!jOutAdj.has(startNode)) jOutAdj.set(startNode, []);
        jOutAdj.get(startNode).push(branch);
        jInDeg.set(curr, (jInDeg.get(curr) || 0) + 1);
        if (!jInDeg.has(startNode)) jInDeg.set(startNode, jInDeg.get(startNode) || 0);
      }
    }

    // Longest-path topological levels on the reduced junction DAG
    const level = new Map();
    for (const r of roots) level.set(r, 0);

    const topoQueue = [];
    const remIn = new Map(jInDeg);
    for (const [node, deg] of remIn.entries()) {
      if (deg === 0 || roots.has(node)) {
        if (!level.has(node)) level.set(node, 0);
        if (deg === 0) topoQueue.push(node);
      }
    }
    for (const r of roots) {
      if (!topoQueue.includes(r)) topoQueue.push(r);
    }

    const processed = new Set();
    while (topoQueue.length > 0) {
      const u = topoQueue.shift();
      if (processed.has(u)) continue;
      processed.add(u);
      const lu = level.get(u) ?? 0;

      for (const br of jOutAdj.get(u) || []) {
        const prevL = level.get(br.to) ?? 0;
        if (lu + 1 > prevL) level.set(br.to, lu + 1);
        const nextDeg = (remIn.get(br.to) || 1) - 1;
        remIn.set(br.to, nextDeg);
        if (nextDeg <= 0 && !processed.has(br.to)) {
          topoQueue.push(br.to);
        }
      }
    }

    let maxLevel = 1;
    for (const l of level.values()) {
      if (l > maxLevel) maxLevel = l;
    }

    return { branches, level, maxLevel };
  }

  function formatPulseBadge(amps) {
    const abs = Math.abs(amps);
    if (abs < 1e-3) return `${(abs * 1e6).toFixed(0)}µA`;
    if (abs < 1) return `${(abs * 1e3).toFixed(1)}mA`;
    return `${abs.toFixed(1)}A`;
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }

  /**
   * Map voltage magnitude [0..vMax] to:
   *   0.00 -> cool blue (#38bdf8)
   *   0.33 -> cyan (#2dd4bf)
   *   0.66 -> amber (#f59e0b)
   *   1.00 -> hot red (#ef4444)
   */
  function voltageToHeatmapColor(vMag, vMax) {
    const t = vMax > 1e-9 ? Math.max(0, Math.min(1, vMag / vMax)) : 0;
    const stops = [
      [56, 189, 248],  // #38bdf8
      [45, 212, 191],  // #2dd4bf
      [245, 158, 11],  // #f59e0b
      [239, 68, 68],   // #ef4444
    ];
    if (t <= 0.33) return lerpColor(stops[0], stops[1], t / 0.33);
    if (t <= 0.66) return lerpColor(stops[1], stops[2], (t - 0.33) / 0.33);
    return lerpColor(stops[2], stops[3], (t - 0.66) / 0.34);
  }

  function formatCompactPower(watts) {
    const abs = Math.abs(watts);
    if (abs < 1e-3) return `${(watts * 1e6).toFixed(0)} µW`;
    if (abs < 1) return `${(watts * 1e3).toFixed(1)} mW`;
    return `${watts.toFixed(2)} W`;
  }

  function powerToHeatmapColor(ratio) {
    const t = Math.max(0, Math.min(1, ratio));
    const stops = [
      [56, 189, 248],  // #38bdf8 Cool Blue
      [16, 185, 129],  // #10b981 Teal/Green
      [245, 158, 11],  // #f59e0b Amber
      [239, 68, 68],   // #ef4444 Hot Red
    ];
    if (t <= 0.33) return lerpColor(stops[0], stops[1], t / 0.33);
    if (t <= 0.66) return lerpColor(stops[1], stops[2], (t - 0.33) / 0.33);
    return lerpColor(stops[2], stops[3], (t - 0.66) / 0.34);
  }

  function drawHeatmapLegend(ctx, vMax, logicalHeight) {
    const COLORS = getThemeColors();
    const x = 14;
    const y = logicalHeight - 46;
    const w = 196;
    const h = 34;

    ctx.save();
    ctx.fillStyle = COLORS.legendBg;
    ctx.strokeStyle = COLORS.legendBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, 6);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();

    const grad = ctx.createLinearGradient(x + 36, 0, x + w - 42, 0);
    grad.addColorStop(0, "#38bdf8");
    grad.addColorStop(0.33, "#10b981");
    grad.addColorStop(0.66, "#f59e0b");
    grad.addColorStop(1, "#ef4444");
    ctx.fillStyle = grad;
    ctx.fillRect(x + 34, y + 7, w - 76, 7);

    ctx.fillStyle = COLORS.legendText;
    ctx.font = "600 10px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("0V", x + 8, y + 11);
    ctx.textAlign = "right";
    ctx.fillText(`${vMax.toFixed(1)}V`, x + w - 8, y + 11);

    ctx.textAlign = "center";
    ctx.font = "600 9.5px Inter, system-ui, sans-serif";
    ctx.fillText("Cool → Hot (Resistor P = I²R)", x + w / 2, y + 25);
    ctx.restore();
  }

  function setupHiDPI(canvas, logicalWidth, logicalHeight) {
    const dpr = global.devicePixelRatio || 1;
    const targetW = Math.round(logicalWidth * dpr);
    const targetH = Math.round(logicalHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function parseKey(key) {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  }

  function formatCurrent(amps) {
    const abs = Math.abs(amps);
    if (abs < 1e-9) return "0.00 A";
    if (abs < 1e-4) return `${(amps * 1e6).toFixed(1)} µA`;
    if (abs < 1) return `${(amps * 1e3).toFixed(2)} mA`;
    return `${amps.toFixed(3)} A`;
  }

  function formatCompactResistance(ohms) {
    if (ohms >= 1e6) return `${Number((ohms / 1e6).toFixed(2))}MΩ`;
    if (ohms >= 1e3) return `${Number((ohms / 1e3).toFixed(2))}kΩ`;
    return `${ohms}Ω`;
  }

  function boxesOverlap(a, b, pad = 3) {
    return !(
      a.x + a.w + pad <= b.x ||
      b.x + b.w + pad <= a.x ||
      a.y + a.h + pad <= b.y ||
      b.y + b.h + pad <= a.y
    );
  }

  function formatVoltage(volts) {
    const abs = Math.abs(volts);
    if (abs < 1e-9) return "0.00V";
    if (abs < 1e-4) return `${(volts * 1e6).toFixed(1)}µV`;
    if (abs < 1) return `${(volts * 1e3).toFixed(2)}mV`;
    return `${volts.toFixed(2)}V`;
  }

  /**
   * Compute current flow (from n1 -> n2) for EVERY edge in the schematic,
   * including wires and closed switches via post-order DFS KCL propagation.
   * Uses complex phasor { re, im } so both DC and AC circuits propagate accurately.
   */
  function computeEdgeFlows(edges, solution) {
    const flows = new Map();
    if (!solution || solution.error) return flows;

    const branchByLabel = new Map();
    for (const b of solution.branchCurrents) {
      branchByLabel.set(b.label, {
        re: b.re !== undefined ? b.re : b.current,
        im: b.im || 0,
      });
    }

    const isShort = (c) => c.type === "wire" || (c.type === "switch" && c.closed !== false);

    const netInjection = new Map();
    const addInj = (key, re, im) => {
      const prev = netInjection.get(key) || { re: 0, im: 0 };
      netInjection.set(key, { re: prev.re + re, im: prev.im + im });
    };

    const toScalar = (ph) => (solution.isAC ? Math.hypot(ph.re, ph.im) : ph.re);

    for (const [key, comp] of edges.entries()) {
      if (isShort(comp) || comp.type === "voltmeter") {
        if (comp.type === "voltmeter") {
          flows.set(key, { n1: comp.n1, n2: comp.n2, current: 0, re: 0, im: 0 });
        }
        continue;
      }

      const ph = branchByLabel.get(comp.label) || { re: 0, im: 0 };
      if (comp.type === "opamp") {
        flows.set(key, {
          n1: comp.nPlus,
          n2: comp.nOut,
          current: toScalar(ph),
          re: ph.re,
          im: ph.im,
          skipDots: true,
        });
        addInj(comp.nOut, +ph.re, +ph.im);
      } else if (comp.type === "source" || comp.type === "ac_source") {
        flows.set(key, {
          n1: comp.n2,
          n2: comp.n1,
          current: toScalar(ph),
          re: ph.re,
          im: ph.im,
        });
        addInj(comp.n2, -ph.re, -ph.im);
        addInj(comp.n1, +ph.re, +ph.im);
      } else {
        flows.set(key, {
          n1: comp.n1,
          n2: comp.n2,
          current: toScalar(ph),
          re: ph.re,
          im: ph.im,
        });
        addInj(comp.n1, -ph.re, -ph.im);
        addInj(comp.n2, +ph.re, +ph.im);
      }
    }

    const adj = new Map();
    for (const [key, comp] of edges.entries()) {
      if (!isShort(comp)) continue;
      if (!adj.has(comp.n1)) adj.set(comp.n1, []);
      if (!adj.has(comp.n2)) adj.set(comp.n2, []);
      adj.get(comp.n1).push({ neighbor: comp.n2, key });
      adj.get(comp.n2).push({ neighbor: comp.n1, key });
    }

    const visited = new Set();
    for (const startNode of adj.keys()) {
      if (visited.has(startNode)) continue;

      const dfs = (u, parentKey, parentEdgeKey) => {
        visited.add(u);
        const inj = netInjection.get(u) || { re: 0, im: 0 };
        let sumRe = inj.re;
        let sumIm = inj.im;
        for (const edge of adj.get(u) || []) {
          if (!visited.has(edge.neighbor)) {
            const child = dfs(edge.neighbor, u, edge.key);
            sumRe += child.re;
            sumIm += child.im;
          }
        }
        if (parentKey !== null) {
          const ph = { re: sumRe, im: sumIm };
          flows.set(parentEdgeKey, {
            n1: u,
            n2: parentKey,
            current: toScalar(ph),
            re: sumRe,
            im: sumIm,
          });
        }
        return { re: sumRe, im: sumIm };
      };

      dfs(startNode, null, null);
    }

    return flows;
  }

  function renderFrame(canvas, state, config, timestampSec = 0) {
    const COLORS = getThemeColors();
    const { cols, rows, cellSize, padding, logicalWidth, logicalHeight } = config;
    const ctx = setupHiDPI(canvas, logicalWidth, logicalHeight);

    const toPx = (gx, gy) => ({
      x: padding + gx * cellSize,
      y: padding + gy * cellSize,
    });

    // 1. Background (drawn in screen space so it fills the entire canvas)
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Apply Camera Transform (pan + zoom) for crisp vector rendering at any zoom
    const cam = state.camera || { zoom: 1, panX: 0, panY: 0 };
    ctx.save();
    ctx.translate(cam.panX, cam.panY);
    ctx.scale(cam.zoom, cam.zoom);

    // Compute visible world grid bounds for the infinite grid
    const worldMinX = (0 - cam.panX) / cam.zoom;
    const worldMaxX = (logicalWidth - cam.panX) / cam.zoom;
    const worldMinY = (0 - cam.panY) / cam.zoom;
    const worldMaxY = (logicalHeight - cam.panY) / cam.zoom;
    const minGx = Math.floor((worldMinX - padding) / cellSize) - 1;
    const maxGx = Math.ceil((worldMaxX - padding) / cellSize) + 1;
    const minGy = Math.floor((worldMinY - padding) / cellSize) - 1;
    const maxGy = Math.ceil((worldMaxY - padding) / cellSize) + 1;

    // 2. Major / Minor engineering grid lines + faint origin (0,0) crosshair
    ctx.strokeStyle = COLORS.minorGridLine;
    ctx.lineWidth = 1 / Math.max(0.5, cam.zoom);
    ctx.beginPath();
    for (let x = minGx; x <= maxGx; x++) {
      if (x % 5 === 0) continue;
      const p1 = toPx(x, minGy);
      const p2 = toPx(x, maxGy);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    }
    for (let y = minGy; y <= maxGy; y++) {
      if (y % 5 === 0) continue;
      const p1 = toPx(minGx, y);
      const p2 = toPx(maxGx, y);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    }
    ctx.stroke();

    // Major gridlines every 5 cells
    ctx.strokeStyle = COLORS.majorGridLine;
    ctx.lineWidth = 1.35 / Math.max(0.5, cam.zoom);
    ctx.beginPath();
    for (let x = minGx; x <= maxGx; x++) {
      if (x % 5 !== 0) continue;
      const p1 = toPx(x, minGy);
      const p2 = toPx(x, maxGy);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    }
    for (let y = minGy; y <= maxGy; y++) {
      if (y % 5 !== 0) continue;
      const p1 = toPx(minGx, y);
      const p2 = toPx(maxGx, y);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    }
    ctx.stroke();

    // Faint origin (0, 0) crosshair
    const orig = toPx(0, 0);
    ctx.save();
    ctx.strokeStyle = COLORS.originCrosshair;
    ctx.lineWidth = 1.5 / Math.max(0.5, cam.zoom);
    ctx.beginPath();
    ctx.moveTo(orig.x - 10, orig.y);
    ctx.lineTo(orig.x + 10, orig.y);
    ctx.moveTo(orig.x, orig.y - 10);
    ctx.lineTo(orig.x, orig.y + 10);
    ctx.stroke();
    ctx.fillStyle = COLORS.originText;
    ctx.font = "600 9px Inter, system-ui, sans-serif";
    ctx.fillText("0,0", orig.x + 6, orig.y + 11);
    ctx.restore();

    // 3. Orthogonal wire drag preview OR hover edge preview
    if (state.wirePreview && state.wirePreview.length > 0) {
      ctx.save();
      ctx.strokeStyle = COLORS.preview;
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const seg of state.wirePreview) {
        const a = parseKey(seg.n1);
        const b = parseKey(seg.n2);
        const p1 = toPx(a.x, a.y);
        const p2 = toPx(b.x, b.y);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();
      ctx.restore();
    } else if (state.hoverOpAmp && state.tool === "opamp") {
      drawOpAmp(ctx, state.hoverOpAmp, toPx, false, false, null, null, true);
    } else if (
      state.hoverEdge &&
      state.tool !== "select" &&
      state.tool !== "ground" &&
      state.tool !== "delete" &&
      state.tool !== "opamp"
    ) {
      const a = parseKey(state.hoverEdge.n1);
      const b = parseKey(state.hoverEdge.n2);
      const p1 = toPx(a.x, a.y);
      const p2 = toPx(b.x, b.y);
      ctx.save();
      ctx.strokeStyle = COLORS.preview;
      ctx.lineWidth = 4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    const edgeFlows = state.lastSolution
      ? computeEdgeFlows(state.edges, state.lastSolution)
      : null;

    const vmMap = new Map();
    if (state.lastSolution && state.lastSolution.voltmeterReadings) {
      for (const vm of state.lastSolution.voltmeterReadings) {
        vmMap.set(vm.id, vm);
      }
    }

    // Precompute Heatmap voltage scale & resistor thermal power ratio (P = I^2 * R)
    const heatmapActive = Boolean(
      state.heatmapMode && state.lastSolution && !state.lastSolution.error
    );
    const nodeMagByName = new Map();
    let vMax = 1;
    let pMin = Infinity;
    let pMax = 0;
    const resistorHeat = new Map();

    if (heatmapActive) {
      let maxFoundV = 0;
      for (const nv of state.lastSolution.nodeVoltages) {
        const mag = nv.mag !== undefined ? nv.mag : Math.abs(nv.voltage);
        nodeMagByName.set(nv.name, mag);
        if (mag > maxFoundV) maxFoundV = mag;
      }
      vMax = maxFoundV > 1e-9 ? maxFoundV : 1;

      for (const [key, comp] of state.edges.entries()) {
        if (comp.type !== "resistor") continue;
        const flow = edgeFlows ? edgeFlows.get(key) : null;
        const iMag = flow ? Math.abs(flow.current) : 0;
        const power = iMag * iMag * comp.value;
        resistorHeat.set(key, power);
        if (power < pMin) pMin = power;
        if (power > pMax) pMax = power;
      }
      if (!Number.isFinite(pMin)) pMin = 0;
    }

    // Build per-vertex edge adjacency for smart badge placement
    const nodeAdj = new Map();
    const ensureAdj = (k) => {
      if (!nodeAdj.has(k)) nodeAdj.set(k, { up: false, down: false, left: false, right: false, count: 0 });
      return nodeAdj.get(k);
    };
    for (const comp of state.edges.values()) {
      if (comp.type === "opamp") {
        ensureAdj(comp.nPlus).count++;
        ensureAdj(comp.nMinus).count++;
        ensureAdj(comp.nOut).count++;
        continue;
      }
      const a = parseKey(comp.n1);
      const b = parseKey(comp.n2);
      const adjA = ensureAdj(comp.n1);
      const adjB = ensureAdj(comp.n2);
      adjA.count++;
      adjB.count++;
      if (b.x > a.x) { adjA.right = true; adjB.left = true; }
      else if (b.x < a.x) { adjA.left = true; adjB.right = true; }
      if (b.y > a.y) { adjA.down = true; adjB.up = true; }
      else if (b.y < a.y) { adjA.up = true; adjB.down = true; }
    }

    const placedBoxes = [];

    // 4. Placed components + branch current labels
    for (const [key, comp] of state.edges.entries()) {
      const isSelected = state.selectedEdgeKey === key;
      const isError = state.errorEdges.has(key);
      const flow = edgeFlows ? edgeFlows.get(key) : null;

      if (comp.type === "opamp") {
        drawOpAmp(ctx, comp, toPx, isSelected, isError, flow, placedBoxes, false);
        continue;
      }

      const n1 = parseKey(comp.n1);
      const n2 = parseKey(comp.n2);
      const p1 = toPx(n1.x, n1.y);
      const p2 = toPx(n2.x, n2.y);
      const vmReading = vmMap.get(key) || null;

      let heatmapColor = null;
      if (heatmapActive && (comp.type === "wire" || (comp.type === "switch" && comp.closed !== false))) {
        const nodeName = state.lastSolution.nodeMap.get(comp.n1);
        const vMag = nodeMagByName.get(nodeName) ?? 0;
        heatmapColor = voltageToHeatmapColor(vMag, vMax);
      }
      let heatRatio = null;
      let heatPower = null;
      if (heatmapActive && comp.type === "resistor") {
        const power = resistorHeat.get(key) || 0;
        heatPower = power;
        if (pMax - pMin > 1e-12) {
          heatRatio = (power - pMin) / (pMax - pMin);
        } else {
          heatRatio = pMax > 1e-12 ? 0.5 : 0;
        }
      }

      drawComponent(ctx, comp, p1, p2, isSelected, isError, flow, vmReading, heatmapColor, heatRatio, placedBoxes, heatPower);
    }

    // 5. Animated glowing current dots (or splitting/recombining pulse badges in Demo mode)
    if (edgeFlows) {
      const isAC = Boolean(state.lastSolution && state.lastSolution.isAC);
      const omegaVisual = 2 * Math.PI * 0.85;

      if (state.demoMode && !isAC) {
        const { branches, level, maxLevel } = computePulseSchedule(state.edges, edgeFlows);
        const phase = state.demoPaused
          ? state.demoFrozenPhase || 0
          : ((timestampSec * 0.12) % 1);
        state.demoCurrentPhase = phase;

        for (const br of branches) {
          const lFrom = level.get(br.from);
          const lTo = level.get(br.to);
          if (lFrom === undefined || lTo === undefined || lTo <= lFrom) continue;

          const t0 = lFrom / maxLevel;
          const t1 = lTo / maxLevel;
          if (phase < t0 || phase > t1) continue;

          const localT = (phase - t0) / (t1 - t0);
          const segCount = br.points.length - 1;
          const scaled = localT * segCount;
          const segIdx = Math.min(segCount - 1, Math.floor(scaled));
          const segT = scaled - segIdx;

          const pA = parseKey(br.points[segIdx]);
          const pB = parseKey(br.points[segIdx + 1]);
          const pStart = toPx(pA.x, pA.y);
          const pEnd = toPx(pB.x, pB.y);
          const dx = pStart.x + (pEnd.x - pStart.x) * segT;
          const dy = pStart.y + (pEnd.y - pStart.y) * segT;

          const comp = state.edges.get(br.keys[segIdx]);
          const pulseColor = (comp && comp.colorOverride) || "#38bdf8";

          ctx.save();
          ctx.shadowColor = pulseColor;
          ctx.shadowBlur = 14;
          ctx.fillStyle = COLORS.pulseDotCore;
          ctx.beginPath();
          ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          if (COLORS.pulseDotStroke) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = COLORS.pulseDotStroke;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // Floating current pill badge attached to moving pulse
          const badge = formatPulseBadge(br.mag);
          ctx.shadowBlur = 0;
          ctx.font = "700 10px Inter, system-ui, sans-serif";
          const bw = ctx.measureText(badge).width + 10;
          const bh = 16;
          const bx = dx + 8;
          const by = dy - 18;
          ctx.fillStyle = COLORS.pulseBadgeBg;
          ctx.strokeStyle = pulseColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (typeof ctx.roundRect === "function") ctx.roundRect(bx, by, bw, bh, 4);
          else ctx.rect(bx, by, bw, bh);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = COLORS.pulseBadgeText;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(badge, bx + 5, by + bh / 2);
          ctx.restore();
        }
      } else {
        let iMax = 0;
        for (const flow of edgeFlows.values()) {
          if (flow.skipDots) continue;
          const m = Math.abs(flow.current);
          if (m > iMax) iMax = m;
        }

        for (const flow of edgeFlows.values()) {
        if (flow.skipDots) continue;
        const mag = Math.abs(flow.current);
        if (mag < 1e-9) continue;

        const rel = iMax > 1e-12 ? mag / iMax : 0;
        const logMag = Math.max(0, Math.log10(mag * 1e6));
        const baseRadius = Math.min(5.2, 2.0 + 0.42 * logMag);
        const dotCount = 2;

        ctx.save();
        ctx.shadowColor = isAC ? COLORS.acDotGlow : COLORS.dotGlow;
        ctx.shadowBlur = 10;
        ctx.fillStyle = isAC ? COLORS.acDotCore : COLORS.dotCore;

        if (isAC) {
          const pA = parseKey(flow.n1);
          const pB = parseKey(flow.n2);
          const pStart = toPx(pA.x, pA.y);
          const pEnd = toPx(pB.x, pB.y);
          const phaseRad = Math.atan2(flow.im || 0, flow.re || 0);
          const osc = Math.sin(timestampSec * omegaVisual + phaseRad);
          const ampFrac = Math.min(0.28, 0.05 + 0.22 * Math.pow(rel, 0.7));
          const rNow = baseRadius * (0.65 + 0.35 * Math.abs(osc));

          for (let i = 0; i < dotCount; i++) {
            const center = (i + 0.5) / dotCount;
            const t = Math.max(0.05, Math.min(0.95, center + ampFrac * osc));
            const dx = pStart.x + (pEnd.x - pStart.x) * t;
            const dy = pStart.y + (pEnd.y - pStart.y) * t;
            ctx.beginPath();
            ctx.arc(dx, dy, rNow, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const fromPt = parseKey(flow.current >= 0 ? flow.n1 : flow.n2);
          const toPt = parseKey(flow.current >= 0 ? flow.n2 : flow.n1);
          const pStart = toPx(fromPt.x, fromPt.y);
          const pEnd = toPx(toPt.x, toPt.y);
          const speed = 0.14 + 0.12 * logMag + 1.35 * Math.pow(rel, 0.7); // cells per second

          for (let i = 0; i < dotCount; i++) {
            const t = (timestampSec * speed + i / dotCount) % 1;
            const dx = pStart.x + (pEnd.x - pStart.x) * t;
            const dy = pStart.y + (pEnd.y - pStart.y) * t;
            ctx.beginPath();
            ctx.arc(dx, dy, baseRadius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        }
      }
    }

    // 6. Grid dots, ground symbols, and live node voltage badges (one badge per unique nodeName)
    const nodeVoltageInfo = new Map();
    const bestNodeKeyByName = new Map();
    if (state.lastSolution) {
      for (const nv of state.lastSolution.nodeVoltages) {
        nodeVoltageInfo.set(nv.name, nv);
      }
      for (const [key, nodeName] of state.lastSolution.nodeMap.entries()) {
        const prevKey = bestNodeKeyByName.get(nodeName);
        if (!prevKey) {
          bestNodeKeyByName.set(nodeName, key);
          continue;
        }
        const currGrounded = state.grounds.has(key);
        const prevGrounded = state.grounds.has(prevKey);
        if (currGrounded && !prevGrounded) {
          bestNodeKeyByName.set(nodeName, key);
          continue;
        }
        if (currGrounded === prevGrounded) {
          const currDeg = (nodeAdj.get(key) && nodeAdj.get(key).count) || 0;
          const prevDeg = (nodeAdj.get(prevKey) && nodeAdj.get(prevKey).count) || 0;
          if (currDeg < prevDeg) {
            bestNodeKeyByName.set(nodeName, key);
          }
        }
      }
    }

    for (let y = minGy; y <= maxGy; y++) {
      for (let x = minGx; x <= maxGx; x++) {
        const key = `${x},${y}`;
        const p = toPx(x, y);
        const isGrounded = state.grounds.has(key);
        const isErrorNode = state.errorNodes.has(key);
        const isHoverDot = state.hoverNode === key;

        if (isGrounded) {
          drawGroundSymbol(ctx, p.x, p.y, isErrorNode);
        }

        ctx.save();
        if (isErrorNode) {
          ctx.fillStyle = COLORS.error;
          ctx.shadowColor = COLORS.error;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          let dotColor = isHoverDot
            ? COLORS.gridDotHover
            : isGrounded
            ? COLORS.ground
            : COLORS.gridDot;
          if (heatmapActive && state.lastSolution.nodeMap.has(key) && !isHoverDot) {
            const nName = state.lastSolution.nodeMap.get(key);
            dotColor = voltageToHeatmapColor(nodeMagByName.get(nName) ?? 0, vMax);
          }
          ctx.fillStyle = dotColor;
          ctx.beginPath();
          ctx.arc(p.x, p.y, isGrounded || isHoverDot ? 5.5 : heatmapActive ? 4.5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (state.lastSolution && state.lastSolution.nodeMap.has(key)) {
          const nodeName = state.lastSolution.nodeMap.get(key);
          if (bestNodeKeyByName.get(nodeName) === key) {
            const nv = nodeVoltageInfo.get(nodeName);
            let badgeText = nodeName;
            if (nv) {
              badgeText = state.lastSolution.isAC
                ? `${nodeName}: ${nv.mag.toFixed(2)}V ∠${nv.phaseDeg.toFixed(0)}°`
                : `${nodeName}: ${formatVoltage(nv.voltage)}`;
            }
            ctx.save();
            ctx.font = "700 10px Inter, system-ui, sans-serif";
            const bw = ctx.measureText(badgeText).width + 8;
            const bh = 15;
            ctx.restore();

            const adj = nodeAdj.get(key) || { up: false, down: false, left: false, right: false };
            const candidates = [
              { x: p.x + 8, y: p.y - 8 - bh, pen: (adj.up ? 3 : 0) + (adj.right ? 3 : 0) },
              { x: p.x - 8 - bw, y: p.y - 8 - bh, pen: (adj.up ? 3 : 0) + (adj.left ? 3 : 0) },
              { x: p.x + 8, y: p.y + 8, pen: (adj.down || isGrounded ? 4 : 0) + (adj.right ? 3 : 0) },
              { x: p.x - 8 - bw, y: p.y + 8, pen: (adj.down || isGrounded ? 4 : 0) + (adj.left ? 3 : 0) },
            ];
            let best = candidates[0];
            let bestScore = Infinity;
            for (const cand of candidates) {
              const box = { x: cand.x, y: cand.y, w: bw, h: bh };
              let overlaps = 0;
              for (const existing of placedBoxes) {
                if (boxesOverlap(box, existing, 3)) overlaps++;
              }
              const score = cand.pen + overlaps * 20;
              if (score < bestScore) {
                bestScore = score;
                best = cand;
              }
            }
            drawNodeBadge(ctx, best.x, best.y, badgeText);
            placedBoxes.push({ x: best.x, y: best.y, w: bw, h: bh });
          }
        }
      }
    }

    ctx.restore(); // Restore camera transform

    if (state.edges.size === 0 && state.grounds.size === 0) {
      ctx.save();
      ctx.fillStyle = "rgba(148, 163, 184, 0.52)";
      ctx.font = "500 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Click an edge to place · Drag with Wire · Load from Learning Lab",
        logicalWidth / 2,
        logicalHeight / 2
      );
      ctx.restore();
    }

    if (heatmapActive) {
      drawHeatmapLegend(ctx, vMax, logicalHeight);
    }
  }

  function render(canvas, state, config) {
    if (state.lastSolution && !state.lastSolution.error) {
      if (!rafId) {
        const loop = (now) => {
          if (!state.lastSolution || state.lastSolution.error) {
            rafId = null;
            return;
          }
          renderFrame(canvas, state, config, now * 0.001);
          rafId = global.requestAnimationFrame(loop);
        };
        rafId = global.requestAnimationFrame(loop);
      }
      return;
    }

    if (rafId) {
      global.cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderFrame(canvas, state, config, 0);
  }

  function drawOpAmp(ctx, comp, toPx, isSelected, isError, flow, placedBoxes = null, isPreview = false) {
    const COLORS = getThemeColors();
    const gP = parseKey(comp.nPlus);
    const gM = parseKey(comp.nMinus);
    const gO = parseKey(comp.nOut);
    const pP = toPx(gP.x, gP.y);
    const pM = toPx(gM.x, gM.y);
    const pO = toPx(gO.x, gO.y);

    const inMidX = (pP.x + pM.x) / 2;
    const inMidY = (pP.y + pM.y) / 2;
    const dxIn = pM.x - pP.x;
    const dyIn = pM.y - pP.y;
    const cell = Math.hypot(dxIn, dyIn) || 84;

    let fx = 0;
    let fy = 0;
    if (Math.abs(dyIn) >= Math.abs(dxIn)) {
      fx = Math.sign(pO.x - inMidX) || 1;
    } else {
      fy = Math.sign(pO.y - inMidY) || 1;
    }

    const ux = (pP.x - inMidX) / (cell * 0.5);
    const uy = (pP.y - inMidY) / (cell * 0.5);

    const baseDist = cell * 0.22;
    const tipDist = cell * 0.78;
    const bx = inMidX + fx * baseDist;
    const by = inMidY + fy * baseDist;
    const tx = inMidX + fx * tipDist;
    const ty = inMidY + fy * tipDist;
    const hw = cell * 0.36;

    const vPlusCorner = { x: bx + ux * hw, y: by + uy * hw };
    const vMinusCorner = { x: bx - ux * hw, y: by - uy * hw };

    const pinP = { x: bx + ux * (hw * 0.5), y: by + uy * (hw * 0.5) };
    const pinM = { x: bx - ux * (hw * 0.5), y: by - uy * (hw * 0.5) };
    const elbowP = { x: inMidX + ux * (hw * 0.5), y: inMidY + uy * (hw * 0.5) };
    const elbowM = { x: inMidX - ux * (hw * 0.5), y: inMidY - uy * (hw * 0.5) };
    const elbowOut = fx !== 0 ? { x: pO.x, y: ty } : { x: tx, y: pO.y };

    ctx.save();
    if (isPreview) ctx.globalAlpha = 0.55;
    let strokeColor = isPreview ? COLORS.preview : COLORS.opamp;
    if (isError) strokeColor = COLORS.error;

    if (isSelected || isError) {
      ctx.shadowColor = isError ? COLORS.error : COLORS.selected;
      ctx.shadowBlur = 14;
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isSelected || isError ? 3.2 : 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Input & output leads
    ctx.beginPath();
    ctx.moveTo(pP.x, pP.y);
    ctx.lineTo(elbowP.x, elbowP.y);
    ctx.lineTo(pinP.x, pinP.y);
    ctx.moveTo(pM.x, pM.y);
    ctx.lineTo(elbowM.x, elbowM.y);
    ctx.lineTo(pinM.x, pinM.y);
    ctx.moveTo(tx, ty);
    ctx.lineTo(elbowOut.x, elbowOut.y);
    ctx.lineTo(pO.x, pO.y);
    ctx.stroke();

    // Triangle body
    ctx.fillStyle = COLORS.bg;
    ctx.beginPath();
    ctx.moveTo(vPlusCorner.x, vPlusCorner.y);
    ctx.lineTo(vMinusCorner.x, vMinusCorner.y);
    ctx.lineTo(tx, ty);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // + and - markers inside triangle
    ctx.shadowBlur = 0;
    ctx.font = "bold 12px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isError ? COLORS.error : "#34d399";
    ctx.fillText("+", pinP.x + fx * 11, pinP.y + fy * 11);
    ctx.fillStyle = isError ? COLORS.error : "#f87171";
    ctx.fillText("−", pinM.x + fx * 11, pinM.y + fy * 11);

    if (!isPreview) {
      const cx = (bx + tx) / 2;
      const cy = (by + ty) / 2;
      const currentLine = flow ? `Iout: ${formatCurrent(Math.abs(flow.current))}` : "";
      drawLabel(
        ctx,
        `${comp.label || "U1"} (Ideal)`,
        currentLine,
        cx,
        cy,
        true,
        isError ? COLORS.error : COLORS.label,
        true,
        placedBoxes
      );
    }

    ctx.restore();
  }

  function drawComponent(ctx, comp, p1, p2, isSelected, isError, flow, vmReading, heatmapColor, heatRatio, placedBoxes = null, heatPower = null) {
    const COLORS = getThemeColors();
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const horizontal = Math.abs(dy) < 1;

    const pt = (along, perp = 0) => ({
      x: mx + ux * along + px * perp,
      y: my + uy * along + py * perp,
    });

    let strokeColor = COLORS.wire;
    if (comp.type === "resistor") strokeColor = COLORS.resistor;
    else if (comp.type === "source") strokeColor = COLORS.source;
    else if (comp.type === "ac_source") strokeColor = COLORS.acSource;
    else if (comp.type === "current_source") strokeColor = COLORS.currentSource;
    else if (comp.type === "ac_current_source") strokeColor = COLORS.acCurrentSource;
    else if (comp.type === "ammeter") strokeColor = COLORS.ammeter;
    else if (comp.type === "voltmeter") strokeColor = COLORS.voltmeter;
    else if (comp.type === "switch") {
      strokeColor = comp.closed !== false ? COLORS.switchClosed : COLORS.switchOpen;
    }
    if (comp.colorOverride) strokeColor = comp.colorOverride;
    if (heatmapColor) strokeColor = heatmapColor;
    if (heatRatio !== null && heatRatio !== undefined && comp.type === "resistor" && !isError) {
      strokeColor = powerToHeatmapColor(heatRatio);
    }

    if (isError) strokeColor = COLORS.error;

    ctx.save();
    ctx.strokeStyle = strokeColor;
    const heatWidth =
      heatRatio !== null && heatRatio !== undefined && comp.type === "resistor"
        ? 2.4 + 1.6 * heatRatio
        : 2.4;
    ctx.lineWidth = isSelected || isError ? Math.max(3.2, heatWidth) : heatWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (isSelected) {
      ctx.shadowColor = COLORS.selected;
      ctx.shadowBlur = 10;
    } else if (isError) {
      ctx.shadowColor = COLORS.error;
      ctx.shadowBlur = 10;
    } else if (heatRatio !== null && heatRatio !== undefined && comp.type === "resistor" && heatRatio > 0.02) {
      ctx.shadowColor = strokeColor;
      ctx.shadowBlur = 5 + 18 * heatRatio;
    }

    if (comp.type === "wire") {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const currentLine = flow ? formatCurrent(Math.abs(flow.current)) : "";

    if (comp.type === "resistor") {
      const s1 = pt(-len / 2);
      const e1 = pt(-18);
      const s2 = pt(18);
      const e2 = pt(len / 2);

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(e1.x, e1.y);
      const zigzag = [
        pt(-13, -8),
        pt(-7, 8),
        pt(-1, -8),
        pt(5, 8),
        pt(11, -8),
        pt(15, 8),
        pt(18, 0),
      ];
      for (const z of zigzag) ctx.lineTo(z.x, z.y);
      ctx.moveTo(s2.x, s2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      const resLine2 =
        heatPower !== null && heatPower !== undefined
          ? `${currentLine ? `${currentLine} · ` : ""}${formatCompactPower(heatPower)}`
          : currentLine;
      drawLabel(
        ctx,
        `${comp.label} (${formatCompactResistance(comp.value)})`,
        resLine2,
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        false,
        placedBoxes
      );
    } else if (comp.type === "source") {
      const s1 = pt(-len / 2);
      const e1 = pt(-6);
      const s2 = pt(6);
      const e2 = pt(len / 2);

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(e1.x, e1.y);
      ctx.moveTo(s2.x, s2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      const pA = pt(-6, -13);
      const pB = pt(-6, 13);
      const nA = pt(6, -7);
      const nB = pt(6, 7);

      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      ctx.lineWidth = isSelected || isError ? 4.2 : 3.5;
      ctx.beginPath();
      ctx.moveTo(nA.x, nA.y);
      ctx.lineTo(nB.x, nB.y);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = "bold 12px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const plusPos = pt(-16, -14);
      const minusPos = pt(16, -14);
      ctx.fillStyle = isError ? COLORS.error : "#34d399";
      ctx.fillText("+", plusPos.x, plusPos.y);
      ctx.fillStyle = isError ? COLORS.error : "#f87171";
      ctx.fillText("−", minusPos.x, minusPos.y);

      drawLabel(
        ctx,
        `${comp.label} (${comp.value}V)`,
        currentLine,
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        true,
        placedBoxes
      );
    } else if (comp.type === "switch") {
      const isClosed = comp.closed !== false;
      const s1 = pt(-len / 2);
      const c1 = pt(-14);
      const c2 = pt(14);
      const e2 = pt(len / 2);

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(c1.x, c1.y);
      ctx.moveTo(c2.x, c2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      const tip = isClosed ? c2 : pt(11, -14);
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      ctx.fillStyle = COLORS.bg;
      for (const c of [c1, c2]) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      drawLabel(
        ctx,
        `${comp.label} (${isClosed ? "Closed" : "Open"})`,
        currentLine,
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        false,
        placedBoxes
      );
    } else if (comp.type === "current_source") {
      const r = 14;
      const s1 = pt(-len / 2);
      const e1 = pt(-r);
      const s2 = pt(r);
      const e2 = pt(len / 2);

      // Leads + circle
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(e1.x, e1.y);
      ctx.moveTo(s2.x, s2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      ctx.fillStyle = COLORS.bg;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Direction arrow from n1 (- tail) to n2 (+ head)
      const aTail = pt(-8);
      const aHead = pt(8);
      const aWing1 = pt(2, -5);
      const aWing2 = pt(2, 5);
      ctx.beginPath();
      ctx.moveTo(aTail.x, aTail.y);
      ctx.lineTo(aHead.x, aHead.y);
      ctx.moveTo(aWing1.x, aWing1.y);
      ctx.lineTo(aHead.x, aHead.y);
      ctx.lineTo(aWing2.x, aWing2.y);
      ctx.stroke();

      // Polarity markers (- at n1 tail, + at n2 head)
      ctx.shadowBlur = 0;
      ctx.font = "bold 12px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const minusPos = pt(-20, -14);
      const plusPos = pt(20, -14);
      ctx.fillStyle = isError ? COLORS.error : "#f87171";
      ctx.fillText("−", minusPos.x, minusPos.y);
      ctx.fillStyle = isError ? COLORS.error : "#34d399";
      ctx.fillText("+", plusPos.x, plusPos.y);

      drawLabel(
        ctx,
        `${comp.label} (${formatCurrent(comp.value)})`,
        "",
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        true,
        placedBoxes
      );
    } else if (comp.type === "ammeter" || comp.type === "voltmeter") {
      const r = 14;
      const s1 = pt(-len / 2);
      const e1 = pt(-r);
      const s2 = pt(r);
      const e2 = pt(len / 2);

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(e1.x, e1.y);
      ctx.moveTo(s2.x, s2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      ctx.fillStyle = COLORS.bg;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = "bold 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = strokeColor;
      ctx.fillText(comp.type === "ammeter" ? "A" : "V", mx, my + 0.5);

      // + at n1, - at n2
      ctx.font = "bold 11px Inter, system-ui, sans-serif";
      const plusPos = pt(-20, -13);
      const minusPos = pt(20, -13);
      ctx.fillStyle = isError ? COLORS.error : "#34d399";
      ctx.fillText("+", plusPos.x, plusPos.y);
      ctx.fillStyle = isError ? COLORS.error : "#f87171";
      ctx.fillText("−", minusPos.x, minusPos.y);

      let readingLine = "";
      if (comp.type === "ammeter" && flow) {
        const sign = flow.current < -1e-9 ? "-" : "";
        readingLine = `${sign}${formatCurrent(Math.abs(flow.current))}`;
      } else if (comp.type === "voltmeter" && vmReading) {
        readingLine = vmReading.floating
          ? "---"
          : formatVoltage(vmReading.reading);
      }

      drawLabel(
        ctx,
        comp.label,
        readingLine,
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        true,
        placedBoxes
      );
    } else if (comp.type === "ac_source" || comp.type === "ac_current_source") {
      const r = 14;
      const s1 = pt(-len / 2);
      const e1 = pt(-r);
      const s2 = pt(r);
      const e2 = pt(len / 2);

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(e1.x, e1.y);
      ctx.moveTo(s2.x, s2.y);
      ctx.lineTo(e2.x, e2.y);
      ctx.stroke();

      ctx.fillStyle = COLORS.bg;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw sine wave inside circle (screen-aligned for readability)
      ctx.save();
      ctx.beginPath();
      const waveY = comp.type === "ac_current_source" ? my + 4 : my;
      ctx.moveTo(mx - 8, waveY);
      ctx.bezierCurveTo(mx - 4, waveY - 7, mx - 1, waveY - 7, mx, waveY);
      ctx.bezierCurveTo(mx + 1, waveY + 7, mx + 4, waveY + 7, mx + 8, waveY);
      ctx.stroke();

      // For AC current source, add direction arrow above sine wave (n1 -> n2)
      if (comp.type === "ac_current_source") {
        const aTail = pt(-7, -5);
        const aHead = pt(7, -5);
        const w1 = pt(2, -9);
        const w2 = pt(2, -1);
        ctx.beginPath();
        ctx.moveTo(aTail.x, aTail.y);
        ctx.lineTo(aHead.x, aHead.y);
        ctx.moveTo(w1.x, w1.y);
        ctx.lineTo(aHead.x, aHead.y);
        ctx.lineTo(w2.x, w2.y);
        ctx.stroke();
      }
      ctx.restore();

      // Polarity markers
      ctx.shadowBlur = 0;
      ctx.font = "bold 12px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const p1Pos = pt(-20, -14);
      const p2Pos = pt(20, -14);
      const isVolt = comp.type === "ac_source";
      ctx.fillStyle = isError ? COLORS.error : isVolt ? "#34d399" : "#f87171";
      ctx.fillText(isVolt ? "+" : "−", p1Pos.x, p1Pos.y);
      ctx.fillStyle = isError ? COLORS.error : isVolt ? "#f87171" : "#34d399";
      ctx.fillText(isVolt ? "−" : "+", p2Pos.x, p2Pos.y);

      const phaseStr = `∠${comp.phase || 0}°`;
      const valStr = isVolt ? `${comp.value}V ${phaseStr}` : `${formatCurrent(comp.value)} ${phaseStr}`;
      drawLabel(
        ctx,
        `${comp.label} (${valStr})`,
        currentLine,
        mx,
        my,
        horizontal,
        isError ? COLORS.error : COLORS.label,
        true,
        placedBoxes
      );
    }

    ctx.restore();
  }

  function drawLabel(ctx, line1, line2, mx, my, horizontal, color, defaultBelow = false, placedBoxes = null) {
    const COLORS = getThemeColors();
    ctx.save();
    ctx.shadowBlur = 0;

    ctx.font = "600 11px Inter, system-ui, sans-serif";
    const w1 = ctx.measureText(line1).width;
    let w2 = 0;
    if (line2) {
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      w2 = ctx.measureText(line2).width;
    }
    const w = Math.max(w1, w2) + 10;
    const h = line2 ? 27 : 16;

    const candidates = horizontal
      ? [
          { x: mx - w / 2, y: defaultBelow ? my + 14 : my - 14 - h },
          { x: mx - w / 2, y: defaultBelow ? my - 14 - h : my + 14 },
          { x: mx - w / 2, y: defaultBelow ? my + 32 : my - 32 - h },
        ]
      : [
          { x: mx + 14, y: my - h / 2 },
          { x: mx - 14 - w, y: my - h / 2 },
          { x: mx + 14, y: my - h - 6 },
          { x: mx - 14 - w, y: my + 6 },
        ];

    let chosen = candidates[0];
    if (placedBoxes && placedBoxes.length > 0) {
      let bestOverlaps = Infinity;
      for (const cand of candidates) {
        const box = { x: cand.x, y: cand.y, w, h };
        let overlaps = 0;
        for (const existing of placedBoxes) {
          if (boxesOverlap(box, existing, 3)) overlaps++;
        }
        if (overlaps < bestOverlaps) {
          bestOverlaps = overlaps;
          chosen = cand;
          if (overlaps === 0) break;
        }
      }
    }

    if (placedBoxes) {
      placedBoxes.push({ x: chosen.x, y: chosen.y, w, h });
    }

    ctx.fillStyle = COLORS.labelBg;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(chosen.x, chosen.y, w, h, 4);
    } else {
      ctx.rect(chosen.x, chosen.y, w, h);
    }
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = chosen.x + w / 2;

    ctx.fillStyle = color;
    ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.fillText(line1, cx, line2 ? chosen.y + 8 : chosen.y + h / 2);

    if (line2) {
      ctx.fillStyle = COLORS.currentBadge;
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.fillText(line2, cx, chosen.y + 20);
    }
    ctx.restore();
  }

  function drawGroundSymbol(ctx, px, py, isError) {
    const COLORS = getThemeColors();
    ctx.save();
    ctx.strokeStyle = isError ? COLORS.error : COLORS.ground;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px, py + 5);
    ctx.lineTo(px, py + 14);
    ctx.moveTo(px - 10, py + 14);
    ctx.lineTo(px + 10, py + 14);
    ctx.moveTo(px - 6, py + 19);
    ctx.lineTo(px + 6, py + 19);
    ctx.moveTo(px - 2, py + 24);
    ctx.lineTo(px + 2, py + 24);
    ctx.stroke();
    ctx.restore();
  }

  function drawNodeBadge(ctx, x, y, text) {
    const COLORS = getThemeColors();
    ctx.save();
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    const w = ctx.measureText(text).width + 8;
    const h = 15;
    ctx.fillStyle = COLORS.badgeBg;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, 4);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fill();
    ctx.fillStyle = COLORS.badgeText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 4, y + h / 2);
    ctx.restore();
  }

  function exportPNG(canvas, filename = "circuit-schematic.png") {
    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  global.CircuitRenderer = {
    render,
    exportPNG,
    computeEdgeFlows,
  };
})(typeof window !== "undefined" ? window : globalThis);

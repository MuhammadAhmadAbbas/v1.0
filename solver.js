/**
 * solver.js — Modified Nodal Analysis (MNA) DC & AC Phasor Circuit Solver
 *
 * Solves linear DC and single-frequency AC phasor circuits composed of:
 *   - Ideal wires (0 Ω shorts, collapsed into single electrical nodes)
 *   - Resistors (conductance G = 1 / R)
 *   - Ideal DC / AC voltage sources (V_plus - V_minus = V_s ∠ θ)
 *   - Ideal DC / AC current sources (I_s ∠ θ from '-' tail to '+' head)
 *   - Ideal Ammeters (0 V voltage branches) & Voltmeters (∞ Ω open circuits)
 *   - Switches (closed = 0 Ω wire, open = 1e10 Ω air-gap)
 *   - Ground reference points (V = 0 V, assigned node index 0)
 *
 * The MNA system has the block form:
 *
 *   [ G   B ] [ V ]   [ I ]
 *   [ C   D ] [ J ] = [ E ]
 */
(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // Complex Number Helpers (for AC Phasor MNA)
  // --------------------------------------------------------------------------
  const c = (re, im = 0) => ({ re, im });
  const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
  const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
  const cMul = (a, b) => ({
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  });
  const cDiv = (a, b) => {
    const denom = b.re * b.re + b.im * b.im;
    return {
      re: (a.re * b.re + a.im * b.im) / denom,
      im: (a.im * b.re - a.re * b.im) / denom,
    };
  };
  const cAbs = (a) => Math.hypot(a.re, a.im);
  const cPhaseDeg = (a) =>
    cAbs(a) < 1e-12 ? 0 : (Math.atan2(a.im, a.re) * 180) / Math.PI;
  const fromPolar = (mag, deg = 0) => {
    const rad = (deg * Math.PI) / 180;
    return { re: mag * Math.cos(rad), im: mag * Math.sin(rad) };
  };

  /**
   * Build a standardized validation error response with optional UI highlights.
   */
  function makeError(message, errorEdges = [], errorNodes = []) {
    return {
      error: message,
      errorEdges: Array.from(new Set(errorEdges)),
      errorNodes: Array.from(new Set(errorNodes)),
    };
  }

  /**
   * Solve a DC or AC phasor circuit using Modified Nodal Analysis (MNA).
   *
   * @param {Map<string, Object>} edges   Map of edgeKey -> { id, type, n1, n2, value, phase?, freq?, label }
   * @param {Set<string>} grounds         Set of grid point keys ('x,y') marked as Ground (0 V)
   * @returns {Object} Either { error, errorEdges, errorNodes } or solved results
   */
  function solveCircuit(edges, grounds) {
    // ------------------------------------------------------------------------
    // Step 0: Basic presence & component value validation
    // ------------------------------------------------------------------------
    if (!grounds || grounds.size === 0) {
      return makeError(
        "Missing Ground: Place at least one Ground (0V) on the grid before running."
      );
    }

    const components = Array.from(edges.values());
    const isShort = (cItem) =>
      cItem.type === "wire" || (cItem.type === "switch" && cItem.closed !== false);
    const nonWireComponents = components.filter((cItem) => !isShort(cItem));

    const resistors = nonWireComponents.filter((cItem) => cItem.type === "resistor");
    const openSwitches = nonWireComponents.filter(
      (cItem) => cItem.type === "switch" && cItem.closed === false
    );
    const dcVoltageSources = nonWireComponents.filter((cItem) => cItem.type === "source");
    const acVoltageSources = nonWireComponents.filter((cItem) => cItem.type === "ac_source");
    const dcCurrentSources = nonWireComponents.filter(
      (cItem) => cItem.type === "current_source"
    );
    const acCurrentSources = nonWireComponents.filter(
      (cItem) => cItem.type === "ac_current_source"
    );
    const ammeters = nonWireComponents.filter((cItem) => cItem.type === "ammeter");
    const voltmeters = nonWireComponents.filter((cItem) => cItem.type === "voltmeter");
    const opamps = nonWireComponents.filter((cItem) => cItem.type === "opamp");

    const allVoltageSources = [...dcVoltageSources, ...acVoltageSources];
    const allCurrentSources = [...dcCurrentSources, ...acCurrentSources];
    const acSources = [...acVoltageSources, ...acCurrentSources];
    const dcSources = [...dcVoltageSources, ...dcCurrentSources];

    const conductingComponents = nonWireComponents.filter(
      (cItem) => cItem.type !== "voltmeter"
    );

    if (conductingComponents.length === 0) {
      return makeError(
        "Empty circuit: Add at least one Source and Resistor to solve."
      );
    }

    // Validate resistor values
    const invalidResistors = resistors.filter(
      (r) => !Number.isFinite(r.value) || r.value <= 0
    );
    if (invalidResistors.length > 0) {
      const desc = invalidResistors
        .map((r) => `${r.label} (${r.value} Ω)`)
        .join(", ");
      return makeError(
        `Invalid resistor value: ${desc}. All resistors must be greater than 0 Ω.`,
        invalidResistors.map((r) => r.id)
      );
    }

    // Validate source amplitudes, phases, and frequencies
    const invalidVoltage = allVoltageSources.filter(
      (s) => !Number.isFinite(s.value) || (s.phase !== undefined && !Number.isFinite(s.phase))
    );
    if (invalidVoltage.length > 0) {
      return makeError(
        `Invalid voltage source value on: ${invalidVoltage.map((s) => s.label).join(", ")}.`,
        invalidVoltage.map((s) => s.id)
      );
    }

    const invalidCurrent = allCurrentSources.filter(
      (s) => !Number.isFinite(s.value) || (s.phase !== undefined && !Number.isFinite(s.phase))
    );
    if (invalidCurrent.length > 0) {
      return makeError(
        `Invalid current source value on: ${invalidCurrent.map((s) => s.label).join(", ")}.`,
        invalidCurrent.map((s) => s.id)
      );
    }

    // Validate AC vs DC mixing and AC frequency consistency
    const isAC = acSources.length > 0;
    let frequency = 0;
    if (isAC) {
      if (dcSources.length > 0) {
        return makeError(
          "Cannot mix DC (0 Hz) and AC sources in a single phasor solve. Use either DC or AC sources at one frequency.",
          [...dcSources, ...acSources].map((s) => s.id)
        );
      }
      const freqs = new Set(acSources.map((s) => (Number.isFinite(s.freq) && s.freq > 0 ? s.freq : 50)));
      if (freqs.size > 1) {
        return makeError(
          "Multiple AC frequencies detected. Set all AC sources to the same frequency (e.g., 50 Hz) for phasor analysis.",
          acSources.map((s) => s.id)
        );
      }
      frequency = Array.from(freqs)[0];
    }

    // ------------------------------------------------------------------------
    // Step 1: Merge connected wire segments into electrical nodes (Union-Find)
    // ------------------------------------------------------------------------
    const parent = new Map();

    const find = (key) => {
      if (!parent.has(key)) parent.set(key, key);
      if (parent.get(key) !== key) {
        parent.set(key, find(parent.get(key)));
      }
      return parent.get(key);
    };

    const union = (a, b) => {
      const rootA = find(a);
      const rootB = find(b);
      if (rootA !== rootB) parent.set(rootA, rootB);
    };

    for (const g of grounds) find(g);
    for (const comp of components) {
      if (comp.type === "opamp") {
        find(comp.nPlus);
        find(comp.nMinus);
        find(comp.nOut);
        continue;
      }
      find(comp.n1);
      find(comp.n2);
      if (isShort(comp)) {
        union(comp.n1, comp.n2);
      }
    }

    const groundRoots = new Set([...grounds].map(find));
    const rootToNodeIndex = new Map();
    let nodeCount = 0;

    for (const key of parent.keys()) {
      const root = find(key);
      if (rootToNodeIndex.has(root)) continue;

      if (groundRoots.has(root)) {
        rootToNodeIndex.set(root, 0);
      } else {
        nodeCount += 1;
        rootToNodeIndex.set(root, nodeCount);
      }
    }

    const getNodeIdx = (gridKey) => rootToNodeIndex.get(find(gridKey));

    const nodeMap = new Map();
    const nodeToGridKeys = new Map();
    for (const key of parent.keys()) {
      const idx = getNodeIdx(key);
      nodeMap.set(key, idx === 0 ? "GND" : `N${idx}`);
      if (!nodeToGridKeys.has(idx)) nodeToGridKeys.set(idx, []);
      nodeToGridKeys.get(idx).push(key);
    }

    // ------------------------------------------------------------------------
    // Step 1b: Validate voltage branches (self-shorted & parallel)
    // ------------------------------------------------------------------------
    const voltageBranches = [...allVoltageSources, ...ammeters];
    const selfShorted = voltageBranches.filter(
      (s) => getNodeIdx(s.n1) === getNodeIdx(s.n2)
    );
    if (selfShorted.length > 0) {
      const desc = selfShorted
        .map((s) => `${s.label} (across ${nodeMap.get(s.n1)})`)
        .join(", ");
      const errNodes = selfShorted.flatMap((s) => [s.n1, s.n2]);
      return makeError(
        `Shorted voltage source: ${desc} has both terminals connected to the same electrical node.`,
        selfShorted.map((s) => s.id),
        errNodes
      );
    }

    const getBranchPhasor = (s) => {
      if (s.type === "ammeter") return c(0, 0);
      if (s.type === "ac_source") return fromPolar(s.value, s.phase || 0);
      return c(s.value, 0);
    };

    const pairMap = new Map();
    for (const s of voltageBranches) {
      const p = getNodeIdx(s.n1);
      const n = getNodeIdx(s.n2);
      const lo = Math.min(p, n);
      const hi = Math.max(p, n);
      const pairKey = `${lo}|${hi}`;
      const ph = getBranchPhasor(s);
      const vLoToHi = p === hi ? ph : c(-ph.re, -ph.im);

      if (pairMap.has(pairKey)) {
        const prev = pairMap.get(pairKey);
        const nodeA = p === 0 ? "GND" : `N${p}`;
        const nodeB = n === 0 ? "GND" : `N${n}`;
        if (cAbs(cSub(prev.vLoToHi, vLoToHi)) > 1e-9) {
          return makeError(
            `Shorted voltage source: ${prev.s.label} and ${s.label} are unequal voltage branches connected in parallel across ${nodeA} and ${nodeB}.`,
            [prev.s.id, s.id],
            [s.n1, s.n2, prev.s.n1, prev.s.n2]
          );
        }
        return makeError(
          `Redundant parallel voltage sources: ${prev.s.label} and ${s.label} are connected in parallel across ${nodeA} and ${nodeB}, making their individual currents indeterminate.`,
          [prev.s.id, s.id],
          [s.n1, s.n2, prev.s.n1, prev.s.n2]
        );
      }
      pairMap.set(pairKey, { s, vLoToHi });
    }

    // ------------------------------------------------------------------------
    // Step 1b-opamp: Validate Ideal Op-Amp terminals
    // ------------------------------------------------------------------------
    const nonOpampTouchedNodes = new Set();
    for (const comp of components) {
      if (comp.type === "opamp" || comp.type === "voltmeter") continue;
      nonOpampTouchedNodes.add(getNodeIdx(comp.n1));
      nonOpampTouchedNodes.add(getNodeIdx(comp.n2));
    }
    const opampTerminalNodes = new Set();
    for (const op of opamps) {
      const pIdx = getNodeIdx(op.nPlus);
      const mIdx = getNodeIdx(op.nMinus);
      const oIdx = getNodeIdx(op.nOut);
      opampTerminalNodes.add(pIdx);
      opampTerminalNodes.add(mIdx);
      opampTerminalNodes.add(oIdx);

      if (pIdx !== 0 && !nonOpampTouchedNodes.has(pIdx)) {
        return makeError(
          `Floating Op-Amp input: ${op.label} has an unconnected '+' input. Connect it to a signal or Ground.`,
          [op.id],
          [op.nPlus]
        );
      }
      if (mIdx !== 0 && !nonOpampTouchedNodes.has(mIdx)) {
        return makeError(
          `Floating Op-Amp input: ${op.label} has an unconnected '−' input. Connect feedback or Ground.`,
          [op.id],
          [op.nMinus]
        );
      }
      if (pIdx === mIdx) {
        return makeError(
          `Shorted Op-Amp inputs: ${op.label} has both '+' and '−' inputs connected to the same electrical node (${nodeMap.get(op.nPlus)}).`,
          [op.id],
          [op.nPlus, op.nMinus]
        );
      }
      if (oIdx === 0) {
        return makeError(
          `Op-Amp output shorted to Ground: ${op.label} output cannot be connected directly to GND.`,
          [op.id],
          [op.nOut]
        );
      }
    }

    // ------------------------------------------------------------------------
    // Step 1c: Validate connectivity (floating / disconnected nodes & branches)
    // ------------------------------------------------------------------------
    const adj = new Map();
    for (let i = 0; i <= nodeCount; i++) adj.set(i, []);

    for (const comp of conductingComponents) {
      if (comp.type === "opamp") {
        const p = getNodeIdx(comp.nPlus);
        const m = getNodeIdx(comp.nMinus);
        const o = getNodeIdx(comp.nOut);
        adj.get(p).push({ neighbor: o, comp });
        adj.get(o).push({ neighbor: p, comp });
        adj.get(m).push({ neighbor: o, comp });
        adj.get(o).push({ neighbor: m, comp });
        continue;
      }
      const a = getNodeIdx(comp.n1);
      const b = getNodeIdx(comp.n2);
      adj.get(a).push({ neighbor: b, comp });
      adj.get(b).push({ neighbor: a, comp });
    }

    const visited = new Set([0]);
    const queue = [0];
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const edge of adj.get(curr)) {
        if (!visited.has(edge.neighbor)) {
          visited.add(edge.neighbor);
          queue.push(edge.neighbor);
        }
      }
    }

    const disconnectedComps = conductingComponents.filter((cItem) => {
      if (cItem.type === "opamp") {
        return (
          !visited.has(getNodeIdx(cItem.nPlus)) ||
          !visited.has(getNodeIdx(cItem.nMinus)) ||
          !visited.has(getNodeIdx(cItem.nOut))
        );
      }
      return !visited.has(getNodeIdx(cItem.n1)) || !visited.has(getNodeIdx(cItem.n2));
    });
    if (disconnectedComps.length > 0) {
      const unvisitedNodes = [];
      for (let i = 1; i <= nodeCount; i++) {
        if (!visited.has(i)) {
          unvisitedNodes.push(...(nodeToGridKeys.get(i) || []));
        }
      }
      const hasCS = disconnectedComps.some(
        (cItem) => cItem.type === "current_source" || cItem.type === "ac_current_source"
      );
      const desc = disconnectedComps.map((cItem) => cItem.label).join(", ");
      const prefix = hasCS
        ? "Open-circuited current source"
        : "Floating / disconnected circuit";
      return makeError(
        `${prefix}: ${desc} ${disconnectedComps.length === 1 ? "has" : "have"} no closed path to Ground.`,
        disconnectedComps.map((cItem) => cItem.id),
        unvisitedNodes
      );
    }

    const danglingNodes = [];
    const danglingComps = [];
    for (let i = 1; i <= nodeCount; i++) {
      if (opampTerminalNodes.has(i)) continue;
      const incident = adj.get(i);
      if (incident.length === 1) {
        danglingNodes.push(...(nodeToGridKeys.get(i) || []));
        danglingComps.push(incident[0].comp);
      }
    }
    if (danglingComps.length > 0) {
      const hasCS = danglingComps.some(
        (cItem) => cItem.type === "current_source" || cItem.type === "ac_current_source"
      );
      const desc = danglingComps.map((cItem) => cItem.label).join(", ");
      const prefix = hasCS
        ? "Open-circuited current source"
        : "Floating node / open circuit";
      return makeError(
        `${prefix}: ${desc} ends at an open node with no closed path to Ground.`,
        danglingComps.map((cItem) => cItem.id),
        danglingNodes
      );
    }

    // ------------------------------------------------------------------------
    // Step 2: Assemble the Complex MNA system  A * x = z
    // ------------------------------------------------------------------------
    const activeNodeMap = new Map();
    let activeNodeCount = 0;
    for (let i = 1; i <= nodeCount; i++) {
      if (adj.get(i).length > 0) {
        activeNodeCount += 1;
        activeNodeMap.set(i, activeNodeCount);
      }
    }
    const getActiveIdx = (gridKey) => {
      const raw = getNodeIdx(gridKey);
      return raw === 0 ? 0 : activeNodeMap.get(raw) || 0;
    };

    const N = activeNodeCount;
    const M = voltageBranches.length;
    const P = opamps.length;
    const size = N + M + P;

    if (size === 0) {
      return makeError("All nodes are connected to ground.");
    }

    const A = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => c(0, 0))
    );
    const z = Array.from({ length: size }, () => c(0, 0));

    const unknownLabels = [];
    for (let i = 1; i <= N; i++) unknownLabels.push(`V(N${i})`);
    for (const s of voltageBranches) unknownLabels.push(`I(${s.label})`);
    for (const op of opamps) unknownLabels.push(`I(${op.label})`);

    const stampConductance = (n1Key, n2Key, gVal) => {
      const a = getActiveIdx(n1Key);
      const b = getActiveIdx(n2Key);
      if (a > 0) A[a - 1][a - 1].re += gVal;
      if (b > 0) A[b - 1][b - 1].re += gVal;
      if (a > 0 && b > 0) {
        A[a - 1][b - 1].re -= gVal;
        A[b - 1][a - 1].re -= gVal;
      }
    };

    for (const r of resistors) stampConductance(r.n1, r.n2, 1 / r.value);
    for (const sw of openSwitches) stampConductance(sw.n1, sw.n2, 1e-10);

    // Stamp DC/AC voltage sources & 0V ammeters
    voltageBranches.forEach((s, k) => {
      const m = N + k;
      const p = getActiveIdx(s.n1);
      const n = getActiveIdx(s.n2);

      if (p > 0) {
        A[p - 1][m].re += 1;
        A[m][p - 1].re += 1;
      }
      if (n > 0) {
        A[n - 1][m].re -= 1;
        A[m][n - 1].re -= 1;
      }
      z[m] = getBranchPhasor(s);
    });

    // Stamp DC/AC current sources into RHS I vector (z)
    for (const cs of allCurrentSources) {
      const from = getActiveIdx(cs.n1);
      const to = getActiveIdx(cs.n2);
      const ph =
        cs.type === "ac_current_source"
          ? fromPolar(cs.value, cs.phase || 0)
          : c(cs.value, 0);

      if (from > 0) z[from - 1] = cSub(z[from - 1], ph);
      if (to > 0) z[to - 1] = cAdd(z[to - 1], ph);
    }

    // Stamp Ideal Op-Amps: +I_out in KCL at nOut, and V(+) - V(-) = 0 constraint row
    opamps.forEach((op, k) => {
      const m = N + M + k;
      const p = getActiveIdx(op.nPlus);
      const n = getActiveIdx(op.nMinus);
      const o = getActiveIdx(op.nOut);

      if (o > 0) A[o - 1][m].re += 1;
      if (p > 0) A[m][p - 1].re += 1;
      if (n > 0) A[m][n - 1].re -= 1;
      z[m] = c(0, 0);
    });

    // ------------------------------------------------------------------------
    // Step 3: Solve A * x = z using Complex Gauss-Jordan with partial pivoting
    // ------------------------------------------------------------------------
    const x = gaussianEliminationComplex(A, z);
    if (
      !x ||
      x.some((val) => !Number.isFinite(val.re) || !Number.isFinite(val.im))
    ) {
      const msg =
        opamps.length > 0
          ? "Circuit could not be solved (singular matrix). Check for an Op-Amp missing negative feedback / ground reference, or conflicting voltage source loops."
          : "Circuit could not be solved (singular matrix). Check for conflicting voltage source loops or floating subcircuits.";
      return makeError(msg, [...allVoltageSources, ...opamps].map((s) => s.id));
    }

    // ------------------------------------------------------------------------
    // Step 4: Extract node voltages and branch currents (DC & AC phasors)
    // ------------------------------------------------------------------------
    const nodeVoltages = [
      { name: "GND", index: 0, voltage: 0, mag: 0, phaseDeg: 0, re: 0, im: 0 },
    ];
    for (let i = 1; i <= nodeCount; i++) {
      if (activeNodeMap.has(i)) {
        const ph = x[activeNodeMap.get(i) - 1];
        const mag = cAbs(ph);
        nodeVoltages.push({
          name: `N${i}`,
          index: i,
          voltage: isAC ? mag : ph.re,
          mag,
          phaseDeg: cPhaseDeg(ph),
          re: ph.re,
          im: ph.im,
        });
      }
    }

    const phasorOf = (activeIdx) => (activeIdx === 0 ? c(0, 0) : x[activeIdx - 1]);
    const branchCurrents = [];

    for (const r of resistors) {
      const va = phasorOf(getActiveIdx(r.n1));
      const vb = phasorOf(getActiveIdx(r.n2));
      const diff = cSub(va, vb);
      const iPh = c(diff.re / r.value, diff.im / r.value);
      const mag = cAbs(iPh);
      if (!Number.isFinite(mag)) {
        return makeError(`Numerical error computing current for ${r.label}.`, [r.id]);
      }

      branchCurrents.push({
        label: r.label,
        type: "Resistor",
        from: nodeMap.get(r.n1),
        to: nodeMap.get(r.n2),
        current: isAC ? mag : iPh.re,
        mag,
        phaseDeg: cPhaseDeg(iPh),
        re: iPh.re,
        im: iPh.im,
      });
    }

    for (const sw of openSwitches) {
      const va = phasorOf(getActiveIdx(sw.n1));
      const vb = phasorOf(getActiveIdx(sw.n2));
      const diff = cSub(va, vb);
      const iPh = c(diff.re * 1e-10, diff.im * 1e-10);
      const mag = cAbs(iPh);
      branchCurrents.push({
        label: sw.label,
        type: "Switch (Open)",
        from: nodeMap.get(sw.n1),
        to: nodeMap.get(sw.n2),
        current: isAC ? mag : iPh.re,
        mag,
        phaseDeg: cPhaseDeg(iPh),
        re: iPh.re,
        im: iPh.im,
      });
    }

    for (const cs of allCurrentSources) {
      const iPh =
        cs.type === "ac_current_source"
          ? fromPolar(cs.value, cs.phase || 0)
          : c(cs.value, 0);
      const mag = cAbs(iPh);
      branchCurrents.push({
        label: cs.label,
        type: cs.type === "ac_current_source" ? "AC Current Source" : "DC Current Source",
        from: `${nodeMap.get(cs.n1)} (-)`,
        to: `${nodeMap.get(cs.n2)} (+)`,
        current: isAC ? mag : iPh.re,
        mag,
        phaseDeg: cPhaseDeg(iPh),
        re: iPh.re,
        im: iPh.im,
      });
    }

    voltageBranches.forEach((s, k) => {
      const iRaw = x[N + k];
      if (s.type === "ammeter") {
        const mag = cAbs(iRaw);
        branchCurrents.push({
          label: s.label,
          type: "Ammeter",
          from: `${nodeMap.get(s.n1)} (+)`,
          to: `${nodeMap.get(s.n2)} (-)`,
          current: isAC ? mag : iRaw.re,
          mag,
          phaseDeg: cPhaseDeg(iRaw),
          re: iRaw.re,
          im: iRaw.im,
        });
      } else {
        const iDeliv = c(-iRaw.re, -iRaw.im);
        const mag = cAbs(iDeliv);
        branchCurrents.push({
          label: s.label,
          type: s.type === "ac_source" ? "AC Source" : "DC Source",
          from: `${nodeMap.get(s.n2)} (-)`,
          to: `${nodeMap.get(s.n1)} (+)`,
          current: isAC ? mag : iDeliv.re,
          mag,
          phaseDeg: cPhaseDeg(iDeliv),
          re: iDeliv.re,
          im: iDeliv.im,
        });
      }
    });

    opamps.forEach((op, k) => {
      const iRaw = x[N + M + k];
      const iOut = c(-iRaw.re, -iRaw.im);
      const mag = cAbs(iOut);
      branchCurrents.push({
        label: op.label,
        type: "Ideal Op-Amp",
        from: "Internal",
        to: nodeMap.get(op.nOut),
        current: isAC ? mag : iOut.re,
        mag,
        phaseDeg: cPhaseDeg(iOut),
        re: iOut.re,
        im: iOut.im,
      });
    });

    const isConnectedToSolved = (gridKey) => {
      const raw = getNodeIdx(gridKey);
      return raw === 0 || (adj.get(raw) && adj.get(raw).length > 0);
    };

    const voltmeterReadings = voltmeters.map((vm) => {
      const ok = isConnectedToSolved(vm.n1) && isConnectedToSolved(vm.n2);
      if (!ok) {
        return { label: vm.label, id: vm.id, reading: null, floating: true };
      }
      const diff = cSub(phasorOf(getActiveIdx(vm.n1)), phasorOf(getActiveIdx(vm.n2)));
      const mag = cAbs(diff);
      return {
        label: vm.label,
        id: vm.id,
        reading: isAC ? mag : diff.re,
        mag,
        phaseDeg: cPhaseDeg(diff),
        re: diff.re,
        im: diff.im,
        floating: false,
      };
    });

    return {
      isAC,
      frequency,
      nodeMap,
      nodeVoltages,
      branchCurrents,
      voltmeterReadings,
      unknownLabels,
      A: A.map((row) => row.map((v) => v.re)),
      z: z.map((v) => v.re),
      x: x.map((v) => (isAC ? cAbs(v) : v.re)),
      A_complex: A,
      z_complex: z,
      x_complex: x,
    };
  }

  /**
   * Solve a dense complex linear system A * x = b using Gauss-Jordan elimination
   * with partial pivoting. Does not mutate the input matrix A or vector b.
   */
  function gaussianEliminationComplex(A, b) {
    const n = b.length;
    const aug = A.map((row, i) => [...row.map((v) => c(v.re, v.im)), c(b[i].re, b[i].im)]);

    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      for (let r = col + 1; r < n; r++) {
        if (cAbs(aug[r][col]) > cAbs(aug[pivotRow][col])) {
          pivotRow = r;
        }
      }

      if (cAbs(aug[pivotRow][col]) < 1e-12) {
        return null;
      }

      if (pivotRow !== col) {
        [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
      }

      const pivot = aug[col][col];
      for (let cIdx = col; cIdx <= n; cIdx++) {
        aug[col][cIdx] = cDiv(aug[col][cIdx], pivot);
      }

      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = aug[r][col];
        if (cAbs(factor) === 0) continue;
        for (let cIdx = col; cIdx <= n; cIdx++) {
          aug[r][cIdx] = cSub(aug[r][cIdx], cMul(factor, aug[col][cIdx]));
        }
      }
    }

    return aug.map((row) => row[n]);
  }

  /**
   * Real-valued wrapper kept for backwards compatibility.
   */
  function gaussianElimination(A, b) {
    const res = gaussianEliminationComplex(
      A.map((row) => row.map((v) => c(v, 0))),
      b.map((v) => c(v, 0))
    );
    return res ? res.map((v) => v.re) : null;
  }

  /**
   * Compute Thevenin & Norton equivalent + Maximum Power Transfer for a chosen Load Resistor R_L.
   *
   * @param {Map<string, Object>} edges
   * @param {Set<string>} grounds
   * @param {string} loadLabel  Label of the chosen resistor (e.g. "R2")
   */
  function computeTheveninNorton(edges, grounds, loadLabel) {
    if (!loadLabel) {
      return { error: "Please select which resistor is your Load Resistor (RL) first." };
    }

    let loadKey = null;
    let loadComp = null;
    for (const [k, comp] of edges.entries()) {
      if (comp.label === loadLabel && comp.type === "resistor") {
        loadKey = k;
        loadComp = comp;
        break;
      }
    }
    if (!loadComp) {
      return { error: `Load Resistor "${loadLabel}" was not found in the circuit.` };
    }

    // 1. Solve original circuit for current P_L
    const baseRes = solveCircuit(edges, grounds);
    if (baseRes.error) return { error: baseRes.error };

    const loadBranch = baseRes.branchCurrents.find((b) => b.label === loadLabel);
    const iLoadMag = loadBranch ? (loadBranch.mag ?? Math.abs(loadBranch.current)) : 0;
    const pLoad = iLoadMag * iLoadMag * loadComp.value;

    // 2. Open-Circuit Voltage V_th (replace R_L with 1e12 Ω probe so series branches stay connected)
    const ocEdges = new Map();
    for (const [k, comp] of edges.entries()) {
      ocEdges.set(k, k === loadKey ? { ...comp, value: 1e12 } : { ...comp });
    }
    const ocRes = solveCircuit(ocEdges, grounds);
    if (ocRes.error) return { error: ocRes.error };

    const ocNodeInfo = new Map();
    for (const nv of ocRes.nodeVoltages) {
      ocNodeInfo.set(nv.name, c(nv.re ?? nv.voltage, nv.im || 0));
    }
    const v1 = ocNodeInfo.get(ocRes.nodeMap.get(loadComp.n1)) || c(0, 0);
    const v2 = ocNodeInfo.get(ocRes.nodeMap.get(loadComp.n2)) || c(0, 0);
    const vThPh = cSub(v1, v2);
    const vThMag = cAbs(vThPh);
    const vThSigned = ocRes.isAC ? vThMag : vThPh.re;

    // 3. Short-Circuit Current I_N (replace R_L with 0 V ideal ammeter)
    const scEdges = new Map();
    for (const [k, comp] of edges.entries()) {
      scEdges.set(
        k,
        k === loadKey
          ? { ...comp, type: "ammeter", value: 0, label: "__TH_AMM__" }
          : { ...comp }
      );
    }
    const scRes = solveCircuit(scEdges, grounds);

    if (scRes.error) {
      // Ideal voltage source directly across R_L => R_th = 0 Ω, I_N = ∞
      if (/shorted|parallel/i.test(scRes.error)) {
        return {
          isAC: baseRes.isAC,
          frequency: baseRes.frequency,
          loadLabel,
          rLoad: loadComp.value,
          pLoad,
          iLoadMag,
          vTh: vThSigned,
          vThMag,
          vThPhaseDeg: cPhaseDeg(vThPh),
          iN: Infinity,
          iNMag: Infinity,
          iNPhaseDeg: 0,
          rTh: 0,
          pMax: Infinity,
          isIdealVoltagePort: true,
          isMatched: false,
        };
      }
      return { error: scRes.error };
    }

    const ammBranch = scRes.branchCurrents.find((b) => b.label === "__TH_AMM__");
    const iNPh = c(
      ammBranch ? ammBranch.re ?? ammBranch.current : 0,
      ammBranch ? ammBranch.im || 0 : 0
    );
    const iNMag = cAbs(iNPh);
    const iNSigned = baseRes.isAC ? iNMag : iNPh.re;

    if (iNMag < 1e-12) {
      return {
        isAC: baseRes.isAC,
        frequency: baseRes.frequency,
        loadLabel,
        rLoad: loadComp.value,
        pLoad,
        iLoadMag,
        vTh: vThSigned,
        vThMag,
        vThPhaseDeg: cPhaseDeg(vThPh),
        iN: 0,
        iNMag: 0,
        iNPhaseDeg: 0,
        rTh: Infinity,
        pMax: 0,
        isOpenPort: true,
        isMatched: false,
      };
    }

    const rTh = vThMag / iNMag;
    const pMax = (vThMag * vThMag) / (4 * rTh);
    const isMatched = Math.abs(loadComp.value - rTh) / Math.max(rTh, 1e-9) < 0.01;

    return {
      isAC: baseRes.isAC,
      frequency: baseRes.frequency,
      loadLabel,
      rLoad: loadComp.value,
      pLoad,
      iLoadMag,
      vTh: vThSigned,
      vThMag,
      vThPhaseDeg: cPhaseDeg(vThPh),
      iN: iNSigned,
      iNMag,
      iNPhaseDeg: cPhaseDeg(iNPh),
      rTh,
      pMax,
      isMatched,
    };
  }

  global.CircuitSolver = {
    solveCircuit,
    computeTheveninNorton,
    gaussianElimination,
    gaussianEliminationComplex,
  };
})(typeof window !== "undefined" ? window : globalThis);

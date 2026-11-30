/**
 * solver.js — Modified Nodal Analysis (MNA) DC Circuit Solver
 *
 * Solves linear DC circuits composed of:
 *   - Ideal wires (0 Ω shorts, collapsed into single electrical nodes)
 *   - Resistors (conductance G = 1 / R)
 *   - Ideal DC voltage sources (V_plus - V_minus = V_s)
 *   - Ground reference points (V = 0 V, assigned node index 0)
 *
 * The MNA system has the block form:
 *
 *   [ G   B ] [ V ]   [ I ]
 *   [ C   D ] [ J ] = [ E ]
 *
 * where:
 *   - G (N x N): nodal conductance matrix for the N non-ground nodes
 *   - B (N x M): incidence matrix coupling M voltage-source currents into KCL
 *   - C (M x N): transpose of B, enforcing V(n+) - V(n-) = V_s for each source
 *   - D (M x M): zero matrix (ideal voltage sources have no internal resistance)
 *   - V (N x 1): unknown node voltages [V_1, ..., V_N]^T
 *   - J (M x 1): unknown currents [I_V1, ..., I_VM]^T entering '+' and leaving '-'
 *   - I (N x 1): independent current injections (0 here, no current sources yet)
 *   - E (M x 1): DC source voltages [V_s1, ..., V_sM]^T
 */
(function (global) {
  "use strict";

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
   * Solve a DC circuit using Modified Nodal Analysis (MNA).
   *
   * @param {Map<string, Object>} edges   Map of edgeKey -> { id, type, n1, n2, value, label }
   * @param {Set<string>} grounds         Set of grid point keys ('x,y') marked as Ground (0 V)
   * @returns {Object} Either { error, errorEdges, errorNodes } or:
   *   - nodeMap: Map<string, string>      gridKey ('x,y') -> node name ('GND', 'N1', ...)
   *   - nodeVoltages: Array<Object>       [{ name, index, voltage }]
   *   - branchCurrents: Array<Object>     [{ label, type, from, to, current }]
   *   - unknownLabels: Array<string>      human-readable labels for each entry of x
   *   - A: number[][]                     raw MNA system matrix (N+M x N+M)
   *   - z: number[]                       raw RHS vector (N+M)
   *   - x: number[]                       raw solution vector (N+M)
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
    // Closed switches act as ideal wires (0 Ω); open switches act as high-impedance gaps (1e10 Ω)
    const isShort = (c) => c.type === "wire" || (c.type === "switch" && c.closed !== false);
    const nonWireComponents = components.filter((c) => !isShort(c));

    if (nonWireComponents.length === 0) {
      return makeError(
        "Empty circuit: Add at least one DC Voltage Source and Resistor to solve."
      );
    }

    const resistors = nonWireComponents.filter((c) => c.type === "resistor");
    const openSwitches = nonWireComponents.filter((c) => c.type === "switch" && c.closed === false);
    const sources = nonWireComponents.filter((c) => c.type === "source");
    const currentSources = nonWireComponents.filter((c) => c.type === "current_source");
    const ammeters = nonWireComponents.filter((c) => c.type === "ammeter");
    const voltmeters = nonWireComponents.filter((c) => c.type === "voltmeter");

    // Conducting components participate in MNA & connectivity checks (voltmeters are ∞ Ω open circuits)
    const conductingComponents = nonWireComponents.filter((c) => c.type !== "voltmeter");

    if (conductingComponents.length === 0) {
      return makeError(
        "Empty circuit: Add at least one Source and Resistor to solve."
      );
    }

    // Check for zero-ohm, negative, or non-finite resistor values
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

    // Check for non-finite voltage source values
    const invalidSources = sources.filter((s) => !Number.isFinite(s.value));
    if (invalidSources.length > 0) {
      const desc = invalidSources.map((s) => s.label).join(", ");
      return makeError(
        `Invalid DC source value on: ${desc}. Enter a finite voltage.`,
        invalidSources.map((s) => s.id)
      );
    }

    // Check for non-finite current source values
    const invalidCurrentSources = currentSources.filter((s) => !Number.isFinite(s.value));
    if (invalidCurrentSources.length > 0) {
      const desc = invalidCurrentSources.map((s) => s.label).join(", ");
      return makeError(
        `Invalid DC current source value on: ${desc}. Enter a finite current.`,
        invalidCurrentSources.map((s) => s.id)
      );
    }

    // ------------------------------------------------------------------------
    // Step 1: Merge connected wire segments into electrical nodes (Union-Find)
    // ------------------------------------------------------------------------
    const parent = new Map();

    const find = (key) => {
      if (!parent.has(key)) parent.set(key, key);
      if (parent.get(key) !== key) {
        parent.set(key, find(parent.get(key))); // Path compression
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
      find(comp.n1);
      find(comp.n2);
      if (isShort(comp)) {
        union(comp.n1, comp.n2);
      }
    }

    // Collect all roots containing a Ground; all of them become node 0 (GND).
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

    // Map every grid point to its electrical node name ('GND', 'N1', 'N2', ...)
    // and keep reverse lookup from node index -> grid keys for error highlights.
    const nodeMap = new Map();
    const nodeToGridKeys = new Map();
    for (const key of parent.keys()) {
      const idx = getNodeIdx(key);
      nodeMap.set(key, idx === 0 ? "GND" : `N${idx}`);
      if (!nodeToGridKeys.has(idx)) nodeToGridKeys.set(idx, []);
      nodeToGridKeys.get(idx).push(key);
    }

    // ------------------------------------------------------------------------
    // Step 1b: Validate voltage sources & ammeters (0 V voltage branches)
    // ------------------------------------------------------------------------
    const voltageBranches = [...sources, ...ammeters];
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

    // Check for parallel voltage branches (sources / 0V ammeters) between same pair of nodes
    const pairMap = new Map(); // "minIdx|maxIdx" -> first branch { s, signedV }
    for (const s of voltageBranches) {
      const p = getNodeIdx(s.n1);
      const n = getNodeIdx(s.n2);
      const lo = Math.min(p, n);
      const hi = Math.max(p, n);
      const pairKey = `${lo}|${hi}`;
      const val = s.type === "ammeter" ? 0 : s.value;
      const vLoToHi = p === hi ? val : -val;

      if (pairMap.has(pairKey)) {
        const prev = pairMap.get(pairKey);
        const nodeA = p === 0 ? "GND" : `N${p}`;
        const nodeB = n === 0 ? "GND" : `N${n}`;
        if (Math.abs(prev.vLoToHi - vLoToHi) > 1e-9) {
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
    // Step 1c: Validate connectivity (floating / disconnected nodes & branches)
    // ------------------------------------------------------------------------
    // Build adjacency list of electrical nodes connected by conducting components
    const adj = new Map();
    for (let i = 0; i <= nodeCount; i++) adj.set(i, []);

    for (const comp of conductingComponents) {
      const a = getNodeIdx(comp.n1);
      const b = getNodeIdx(comp.n2);
      adj.get(a).push({ neighbor: b, comp });
      adj.get(b).push({ neighbor: a, comp });
    }

    // BFS from Ground (node 0) to find all nodes with a path to Ground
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

    // Any conducting component touching an unvisited node is disconnected from Ground
    const disconnectedComps = conductingComponents.filter(
      (c) => !visited.has(getNodeIdx(c.n1)) || !visited.has(getNodeIdx(c.n2))
    );
    if (disconnectedComps.length > 0) {
      const unvisitedNodes = [];
      for (let i = 1; i <= nodeCount; i++) {
        if (!visited.has(i)) {
          unvisitedNodes.push(...(nodeToGridKeys.get(i) || []));
        }
      }
      const hasCS = disconnectedComps.some((c) => c.type === "current_source");
      const desc = disconnectedComps.map((c) => c.label).join(", ");
      const prefix = hasCS
        ? "Open-circuited current source"
        : "Floating / disconnected circuit";
      return makeError(
        `${prefix}: ${desc} ${disconnectedComps.length === 1 ? "has" : "have"} no closed path to Ground.`,
        disconnectedComps.map((c) => c.id),
        unvisitedNodes
      );
    }

    // Any non-ground node with degree < 2 in conducting graph is a dangling open node
    const danglingNodes = [];
    const danglingComps = [];
    for (let i = 1; i <= nodeCount; i++) {
      const incident = adj.get(i);
      if (incident.length === 1) {
        danglingNodes.push(...(nodeToGridKeys.get(i) || []));
        danglingComps.push(incident[0].comp);
      }
    }
    if (danglingComps.length > 0) {
      const hasCS = danglingComps.some((c) => c.type === "current_source");
      const desc = danglingComps.map((c) => c.label).join(", ");
      const prefix = hasCS
        ? "Open-circuited current source"
        : "Floating node / open circuit";
      return makeError(
        `${prefix}: ${desc} ends at an open node with no closed path to Ground.`,
        danglingComps.map((c) => c.id),
        danglingNodes
      );
    }

    // ------------------------------------------------------------------------
    // Step 2: Assemble the MNA system  A * x = z
    // ------------------------------------------------------------------------
    // Exclude nodes that only touch voltmeters (no conducting edges) from MNA matrix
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

    const N = activeNodeCount;         // Number of active non-ground nodes
    const M = voltageBranches.length;  // Number of DC sources + 0V ammeters
    const size = N + M;

    if (size === 0) {
      return makeError("All nodes are connected to ground.");
    }

    const A = Array.from({ length: size }, () => Array(size).fill(0));
    const z = Array(size).fill(0);

    const unknownLabels = [];
    for (let i = 1; i <= N; i++) unknownLabels.push(`V(N${i})`);
    for (const s of voltageBranches) unknownLabels.push(`I(${s.label})`);

    // 2a. Stamp resistors (and open switches as 1e10 Ω air-gaps) into conductance block G
    for (const r of resistors) {
      const a = getActiveIdx(r.n1);
      const b = getActiveIdx(r.n2);
      const g = 1 / r.value;

      if (a > 0) A[a - 1][a - 1] += g;
      if (b > 0) A[b - 1][b - 1] += g;
      if (a > 0 && b > 0) {
        A[a - 1][b - 1] -= g;
        A[b - 1][a - 1] -= g;
      }
    }

    for (const sw of openSwitches) {
      const a = getActiveIdx(sw.n1);
      const b = getActiveIdx(sw.n2);
      const g = 1e-10; // 10 GΩ open contact
      if (a > 0) A[a - 1][a - 1] += g;
      if (b > 0) A[b - 1][b - 1] += g;
      if (a > 0 && b > 0) {
        A[a - 1][b - 1] -= g;
        A[b - 1][a - 1] -= g;
      }
    }

    // 2b. Stamp ideal DC voltage sources and 0V ammeters into B, C, and z
    voltageBranches.forEach((s, k) => {
      const m = N + k;
      const p = getActiveIdx(s.n1); // '+' terminal
      const n = getActiveIdx(s.n2); // '-' terminal

      if (p > 0) {
        A[p - 1][m] += 1;
        A[m][p - 1] += 1;
      }
      if (n > 0) {
        A[n - 1][m] -= 1;
        A[m][n - 1] -= 1;
      }
      z[m] = s.type === "ammeter" ? 0 : s.value;
    });

    // 2c. Stamp ideal DC current sources directly into RHS I vector (z)
    //     Conventional current flows from n1 ('-' tail) -> n2 ('+' head):
    //       - Leaves n1 -> -Is in z[n1 - 1]
    //       - Enters n2 -> +Is in z[n2 - 1]
    for (const cs of currentSources) {
      const from = getActiveIdx(cs.n1);
      const to = getActiveIdx(cs.n2);
      if (from > 0) z[from - 1] -= cs.value;
      if (to > 0) z[to - 1] += cs.value;
    }

    // ------------------------------------------------------------------------
    // Step 3: Solve A * x = z using Gaussian elimination with partial pivoting
    // ------------------------------------------------------------------------
    const x = gaussianElimination(A, z);
    if (!x || x.some((val) => !Number.isFinite(val))) {
      return makeError(
        "Circuit could not be solved (singular matrix). Check for conflicting voltage source loops or floating subcircuits.",
        sources.map((s) => s.id)
      );
    }

    // ------------------------------------------------------------------------
    // Step 4: Extract node voltages and signed branch currents
    // ------------------------------------------------------------------------
    const nodeVoltages = [{ name: "GND", index: 0, voltage: 0 }];
    for (let i = 1; i <= nodeCount; i++) {
      if (activeNodeMap.has(i)) {
        nodeVoltages.push({
          name: `N${i}`,
          index: i,
          voltage: x[activeNodeMap.get(i) - 1],
        });
      }
    }

    const voltageOf = (activeIdx) => (activeIdx === 0 ? 0 : x[activeIdx - 1]);
    const branchCurrents = [];

    for (const r of resistors) {
      const va = voltageOf(getActiveIdx(r.n1));
      const vb = voltageOf(getActiveIdx(r.n2));
      const current = (va - vb) / r.value;
      if (!Number.isFinite(current)) {
        return makeError(`Numerical error computing current for ${r.label}.`, [r.id]);
      }

      branchCurrents.push({
        label: r.label,
        type: "Resistor",
        from: nodeMap.get(r.n1),
        to: nodeMap.get(r.n2),
        current,
      });
    }

    for (const sw of openSwitches) {
      const va = voltageOf(getActiveIdx(sw.n1));
      const vb = voltageOf(getActiveIdx(sw.n2));
      branchCurrents.push({
        label: sw.label,
        type: "Switch (Open)",
        from: nodeMap.get(sw.n1),
        to: nodeMap.get(sw.n2),
        current: (va - vb) * 1e-10,
      });
    }

    for (const cs of currentSources) {
      branchCurrents.push({
        label: cs.label,
        type: "DC Current Source",
        from: `${nodeMap.get(cs.n1)} (-)`,
        to: `${nodeMap.get(cs.n2)} (+)`,
        current: cs.value,
      });
    }

    voltageBranches.forEach((s, k) => {
      if (s.type === "ammeter") {
        // MNA variable x[N + k] enters '+' (n1) and leaves '-' (n2): exact ammeter reading
        branchCurrents.push({
          label: s.label,
          type: "Ammeter",
          from: `${nodeMap.get(s.n1)} (+)`,
          to: `${nodeMap.get(s.n2)} (-)`,
          current: x[N + k],
        });
      } else {
        const currentDelivered = -x[N + k];
        branchCurrents.push({
          label: s.label,
          type: "DC Source",
          from: `${nodeMap.get(s.n2)} (-)`,
          to: `${nodeMap.get(s.n1)} (+)`,
          current: currentDelivered,
        });
      }
    });

    // Compute voltmeter readings (∞ Ω open circuit: V(+) - V(-)), flagging floating terminals
    const isConnectedToSolved = (gridKey) => {
      const raw = getNodeIdx(gridKey);
      return raw === 0 || (adj.get(raw) && adj.get(raw).length > 0);
    };

    const voltmeterReadings = voltmeters.map((vm) => {
      const ok = isConnectedToSolved(vm.n1) && isConnectedToSolved(vm.n2);
      if (!ok) {
        return { label: vm.label, id: vm.id, reading: null, floating: true };
      }
      const vp = voltageOf(getActiveIdx(vm.n1));
      const vn = voltageOf(getActiveIdx(vm.n2));
      return { label: vm.label, id: vm.id, reading: vp - vn, floating: false };
    });

    return {
      nodeMap,
      nodeVoltages,
      branchCurrents,
      voltmeterReadings,
      unknownLabels,
      A,
      z,
      x,
    };
  }

  /**
   * Solve a dense linear system A * x = b using Gauss-Jordan elimination
   * with partial pivoting. Does not mutate the input matrix A or vector b.
   *
   * @param {number[][]} A  Square matrix (n x n)
   * @param {number[]}   b  Right-hand side vector (length n)
   * @returns {number[]|null} Solution vector x, or null if matrix is singular
   */
  function gaussianElimination(A, b) {
    const n = b.length;
    const aug = A.map((row, i) => [...row, b[i]]);

    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) {
          pivotRow = r;
        }
      }

      if (Math.abs(aug[pivotRow][col]) < 1e-12) {
        return null;
      }

      if (pivotRow !== col) {
        [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
      }

      const pivot = aug[col][col];
      for (let c = col; c <= n; c++) {
        aug[col][c] /= pivot;
      }

      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = aug[r][col];
        if (factor === 0) continue;
        for (let c = col; c <= n; c++) {
          aug[r][c] -= factor * aug[col][c];
        }
      }
    }

    return aug.map((row) => row[n]);
  }

  global.CircuitSolver = {
    solveCircuit,
    gaussianElimination,
  };
})(typeof window !== "undefined" ? window : globalThis);

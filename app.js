/**
 * app.js — Application Controller
 *
 * Connects the HTML5 Canvas schematic editor (editor.js), renderer (renderer.js),
 * MNA solver (solver.js), self-tests (tests.js), and Learning Lab features.
 */
(function () {
  "use strict";

  const canvas = document.getElementById("circuit-canvas");
  const toolList = document.getElementById("tool-list");
  const orientationLabel = document.getElementById("orientation-label");
  const inspectorContent = document.getElementById("inspector-content");
  const resultsContent = document.getElementById("results-content");

  const btnUndo = document.getElementById("btn-undo");
  const btnRedo = document.getElementById("btn-redo");
  const zoomLabel = document.getElementById("zoom-label");
  const fileLoadInput = document.getElementById("file-load-json");

  // Learning Lab elements
  const learningPanel = document.getElementById("learning-panel");
  const btnCollapseLearning = document.getElementById("btn-collapse-learning");
  const btnLearningToggle = document.getElementById("btn-learning-toggle");
  const librarySelect = document.getElementById("library-select");
  const libraryDesc = document.getElementById("library-desc");
  const quizType = document.getElementById("quiz-type");
  const quizTarget = document.getElementById("quiz-target");
  const quizAnswer = document.getElementById("quiz-answer");
  const quizFeedback = document.getElementById("quiz-feedback");
  const mathContent = document.getElementById("math-content");
  const probeTooltip = document.getElementById("probe-tooltip");
  const helpModal = document.getElementById("help-modal");

  // --------------------------------------------------------------------------
  // Course Circuit Library (8 Prebuilt Circuits)
  // --------------------------------------------------------------------------
  const COURSE_LIBRARY = [
    {
      id: "series",
      name: "1. Series Circuit (12V + two 1kΩ)",
      desc: "Two equal 1 kΩ resistors in series with 12 V (6 mA total, 6 V midpoint).",
      edges: [
        ["source", "2,1", "2,2", 12],
        ["resistor", "2,1", "3,1", 1000],
        ["resistor", "3,1", "3,2", 1000],
        ["wire", "3,2", "2,2"],
      ],
      grounds: ["2,2"],
    },
    {
      id: "divider",
      name: "2. Voltage Divider (10V, 2kΩ + 3kΩ)",
      desc: "Classic 2 kΩ / 3 kΩ voltage divider producing 6.00 V at the center node.",
      edges: [
        ["source", "2,1", "2,2", 10],
        ["resistor", "2,1", "3,1", 2000],
        ["resistor", "3,1", "3,2", 3000],
        ["wire", "3,2", "2,2"],
      ],
      grounds: ["2,2"],
    },
    {
      id: "parallel",
      name: "3. Parallel Resistors (12V, 3Ω || 6Ω)",
      desc: "12 V across 3 Ω (4 A) and 6 Ω (2 A) in parallel — 6 A total source current.",
      edges: [
        ["source", "1,1", "1,2", 12],
        ["wire", "1,1", "2,1"],
        ["wire", "2,1", "3,1"],
        ["resistor", "2,1", "2,2", 3],
        ["resistor", "3,1", "3,2", 6],
        ["wire", "3,2", "2,2"],
        ["wire", "2,2", "1,2"],
      ],
      grounds: ["1,2"],
    },
    {
      id: "mixed",
      name: "4. Mixed Series-Parallel (18V, 2Ω + 6Ω||12Ω)",
      desc: "Equivalent resistance is 2 + (6 || 12) = 6 Ω; 3 A splits into 2 A and 1 A.",
      edges: [
        ["source", "1,1", "1,2", 18],
        ["resistor", "1,1", "2,1", 2],
        ["resistor", "2,1", "2,2", 6],
        ["wire", "2,1", "3,1"],
        ["resistor", "3,1", "3,2", 12],
        ["wire", "3,2", "2,2"],
        ["wire", "2,2", "1,2"],
      ],
      grounds: ["1,2"],
    },
    {
      id: "wheatstone-balanced",
      name: "5. Balanced Wheatstone Bridge (0 A)",
      desc: "Ratio 100/200 Ω equals 150/300 Ω, so bridge resistor Rb carries 0 A.",
      edges: [
        ["source", "1,1", "1,2", 10],
        ["wire", "1,2", "1,3"],
        ["wire", "1,1", "2,1"],
        ["wire", "2,1", "3,1"],
        ["wire", "3,1", "4,1"],
        ["resistor", "2,1", "2,2", 100],
        ["resistor", "2,2", "2,3", 200],
        ["resistor", "4,1", "4,2", 150],
        ["resistor", "4,2", "4,3", 300],
        ["resistor", "2,2", "3,2", 500],
        ["wire", "3,2", "4,2"],
        ["wire", "1,3", "2,3"],
        ["wire", "2,3", "3,3"],
        ["wire", "3,3", "4,3"],
      ],
      grounds: ["1,3"],
    },
    {
      id: "wheatstone-unbalanced",
      name: "6. Unbalanced Wheatstone Bridge (14V)",
      desc: "14 V bridge with 2/4 Ω vs 4/2 Ω arms; 1.00 A flows through the 2 Ω bridge.",
      edges: [
        ["source", "1,1", "1,2", 14],
        ["wire", "1,2", "1,3"],
        ["wire", "1,1", "2,1"],
        ["wire", "2,1", "3,1"],
        ["wire", "3,1", "4,1"],
        ["resistor", "2,1", "2,2", 2],
        ["resistor", "2,2", "2,3", 4],
        ["resistor", "4,1", "4,2", 4],
        ["resistor", "4,2", "4,3", 2],
        ["resistor", "2,2", "3,2", 2],
        ["wire", "3,2", "4,2"],
        ["wire", "1,3", "2,3"],
        ["wire", "2,3", "3,3"],
        ["wire", "3,3", "4,3"],
      ],
      grounds: ["1,3"],
    },
    {
      id: "multi-source",
      name: "7. Multi-Source Superposition (12V & 6V)",
      desc: "Two DC sources (12 V & 6 V) feeding a T-network; center node settles at 6.00 V.",
      edges: [
        ["source", "1,1", "1,2", 12],
        ["resistor", "1,1", "2,1", 4],
        ["resistor", "2,1", "2,2", 4],
        ["resistor", "2,1", "3,1", 2],
        ["source", "3,1", "3,2", 6],
        ["wire", "1,2", "2,2"],
        ["wire", "2,2", "3,2"],
      ],
      grounds: ["2,2"],
    },
    {
      id: "switched",
      name: "8. Switched Series Circuit (10V + Switch)",
      desc: "10 V + two 100 Ω resistors with a live Switch you can toggle while running.",
      edges: [
        ["source", "2,1", "2,2", 10],
        ["resistor", "2,1", "3,1", 100],
        ["resistor", "3,1", "4,1", 100],
        ["switch", "4,1", "4,2", 0, true],
        ["wire", "4,2", "3,2"],
        ["wire", "3,2", "2,2"],
      ],
      grounds: ["2,2"],
    },
  ];

  COURSE_LIBRARY.forEach((item, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = item.name;
    librarySelect.appendChild(opt);
  });
  libraryDesc.textContent = COURSE_LIBRARY[0].desc;

  librarySelect.addEventListener("change", () => {
    const item = COURSE_LIBRARY[Number(librarySelect.value)];
    libraryDesc.textContent = item ? item.desc : "";
  });

  // --------------------------------------------------------------------------
  // Editor Initialization
  // --------------------------------------------------------------------------
  const editor = window.CircuitEditor.createEditor(canvas, {
    onSelectionChange: renderInspector,
    onHistoryChange: (canUndo, canRedo) => {
      btnUndo.disabled = !canUndo;
      btnRedo.disabled = !canRedo;
    },
    onOrientationChange: (deg) => {
      orientationLabel.textContent = `${deg}°`;
    },
    onCameraChange: (cam) => {
      zoomLabel.textContent = `${Math.round(cam.zoom * 100)}%`;
    },
    onLiveSwitchToggle: () => {
      runSimulation();
      renderInspector(
        editor.state.selectedEdgeKey
          ? editor.state.edges.get(editor.state.selectedEdgeKey)
          : null
      );
    },
    onHoverProbe: handleHoverProbe,
  });

  // --------------------------------------------------------------------------
  // Tool Palette
  // --------------------------------------------------------------------------
  toolList.addEventListener("click", (e) => {
    const btn = e.target.closest(".tool-btn");
    if (!btn) return;
    editor.setTool(btn.dataset.tool);
    for (const el of toolList.querySelectorAll(".tool-btn")) {
      el.classList.toggle("active", el === btn);
    }
  });

  // --------------------------------------------------------------------------
  // Inspector Panel
  // --------------------------------------------------------------------------
  function renderInspector(comp) {
    if (!comp) {
      inspectorContent.innerHTML = `<p class="muted">Click a component on the canvas to inspect or edit its value.</p>`;
      return;
    }

    const unit =
      comp.type === "resistor"
        ? "Ohms (Ω)"
        : comp.type === "source"
        ? "Volts (V)"
        : comp.type === "current_source"
        ? "Amps (A)"
        : null;

    let html = `<p><strong>${comp.label}</strong> (${comp.type.replace("_", " ")})</p>`;
    if (unit) {
      html += `
        <div class="field">
          <label for="comp-value">${unit}</label>
          <input id="comp-value" type="number" step="any" value="${comp.value}" />
        </div>
      `;
    }

    if (comp.type === "switch") {
      const stateText = comp.closed !== false ? "Closed (0 Ω)" : "Open (∞ Ω)";
      html += `<p class="muted">State: <strong>${stateText}</strong></p>`;
    }

    html += `<div class="inspector-actions">`;
    if (
      comp.type === "source" ||
      comp.type === "current_source" ||
      comp.type === "ammeter" ||
      comp.type === "voltmeter"
    ) {
      html += `<button id="btn-flip" class="btn" type="button">Flip Polarity (+/-)</button>`;
    }
    if (comp.type === "switch") {
      html += `<button id="btn-toggle-sw" class="btn btn-primary" type="button">Toggle Switch</button>`;
    }
    html += `<button id="btn-del-comp" class="btn btn-danger" type="button">Delete</button>`;
    html += `</div>`;

    inspectorContent.innerHTML = html;

    const valInput = document.getElementById("comp-value");
    if (valInput) {
      valInput.addEventListener("change", () => {
        const parsed = parseFloat(valInput.value);
        if (!Number.isNaN(parsed)) {
          editor.updateSelectedValue(parsed);
        }
      });
    }

    const flipBtn = document.getElementById("btn-flip");
    if (flipBtn) {
      flipBtn.addEventListener("click", () => editor.flipSelectedSource());
    }

    const toggleSwBtn = document.getElementById("btn-toggle-sw");
    if (toggleSwBtn) {
      toggleSwBtn.addEventListener("click", () => editor.toggleSelectedSwitch());
    }

    document.getElementById("btn-del-comp").addEventListener("click", () => {
      editor.deleteSelected();
    });
  }

  // --------------------------------------------------------------------------
  // Results, Quiz Target Sync & Live MNA Matrix Inspector
  // --------------------------------------------------------------------------
  function formatNum(val, unit) {
    const clean = Math.abs(val) < 1e-10 ? 0 : val;
    return `${clean.toFixed(4)} ${unit}`;
  }

  function formatCurrentSmart(amps) {
    const abs = Math.abs(amps);
    if (abs < 1e-9) return "0.00 mA";
    if (abs < 1e-3) return `${(amps * 1e6).toFixed(2)} µA`;
    if (abs < 1) return `${(amps * 1e3).toFixed(2)} mA`;
    return `${amps.toFixed(3)} A`;
  }

  function formatPower(watts) {
    const abs = Math.abs(watts);
    if (abs < 1e-9) return "0.00 mW";
    if (abs < 1e-3) return `${(watts * 1e6).toFixed(2)} µW`;
    if (abs < 1) return `${(watts * 1e3).toFixed(2)} mW`;
    return `${watts.toFixed(3)} W`;
  }

  function buildPowerAnalysis(result) {
    const voltageByName = new Map();
    for (const nv of result.nodeVoltages) {
      voltageByName.set(nv.name, nv.voltage);
    }

    const edgeFlows = window.CircuitRenderer.computeEdgeFlows(editor.state.edges, result);
    const rows = [];
    let totalSupplied = 0;
    let totalDissipated = 0;

    for (const [key, comp] of editor.state.edges.entries()) {
      if (comp.type === "wire" || comp.type === "voltmeter") continue;

      const flow = edgeFlows.get(key);
      const iSigned = flow ? flow.current : 0;
      const iMag = Math.abs(iSigned);

      if (comp.type === "source") {
        const vDrop = Math.abs(comp.value);
        // iSigned is current flowing from n2 (-) -> n1 (+) inside source
        const pSigned = comp.value * iSigned;
        if (pSigned >= 0) totalSupplied += pSigned;
        else totalDissipated += Math.abs(pSigned);

        rows.push({
          label: comp.label,
          role: pSigned >= 0 ? "Supplied" : "Absorbed",
          vDrop,
          current: iMag,
          power: Math.abs(pSigned),
        });
      } else if (comp.type === "current_source") {
        const n1Name = result.nodeMap.get(comp.n1);
        const n2Name = result.nodeMap.get(comp.n2);
        const vTail = voltageByName.get(n1Name) ?? 0;
        const vHead = voltageByName.get(n2Name) ?? 0;
        const vRise = vHead - vTail;
        const pSigned = vRise * comp.value;
        if (pSigned >= 0) totalSupplied += pSigned;
        else totalDissipated += Math.abs(pSigned);

        rows.push({
          label: comp.label,
          role: pSigned >= 0 ? "Supplied" : "Absorbed",
          vDrop: Math.abs(vRise),
          current: iMag,
          power: Math.abs(pSigned),
        });
      } else {
        const n1Name = result.nodeMap.get(comp.n1);
        const n2Name = result.nodeMap.get(comp.n2);
        const v1 = voltageByName.get(n1Name) ?? 0;
        const v2 = voltageByName.get(n2Name) ?? 0;
        const vDrop = Math.abs(v1 - v2);
        const power = vDrop * iMag;
        totalDissipated += power;

        rows.push({
          label: comp.label,
          role: "Dissipated",
          vDrop,
          current: iMag,
          power,
        });
      }
    }

    const errorPct =
      totalSupplied > 1e-12
        ? (Math.abs(totalSupplied - totalDissipated) / totalSupplied) * 100
        : 0;

    return { rows, totalSupplied, totalDissipated, errorPct };
  }

  function handleHoverProbe(info) {
    const sol = editor.state.lastSolution;
    if (!info || !sol || sol.error) {
      probeTooltip.hidden = true;
      return;
    }

    const voltageByName = new Map();
    for (const nv of sol.nodeVoltages) {
      voltageByName.set(nv.name, nv.voltage);
    }

    let html = "";
    if (info.dot && sol.nodeMap.has(info.dot)) {
      const nodeName = sol.nodeMap.get(info.dot);
      const v = voltageByName.get(nodeName) ?? 0;
      html += `<div class="probe-title">Node ${nodeName}</div>`;
      html += `<div>Voltage: <strong>${v.toFixed(4)} V</strong></div>`;
    } else if (info.edge) {
      const a = info.edge.n1;
      const b = info.edge.n2;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const comp = editor.state.edges.get(key);
      if (comp) {
        const edgeFlows = window.CircuitRenderer.computeEdgeFlows(editor.state.edges, sol);
        const flow = edgeFlows.get(key);
        const cur = flow ? Math.abs(flow.current) : 0;
        const n1Name = sol.nodeMap.get(comp.n1);
        const n2Name = sol.nodeMap.get(comp.n2);
        const v1 = voltageByName.get(n1Name) ?? 0;
        const v2 = voltageByName.get(n2Name) ?? 0;

        html += `<div class="probe-title">${comp.label} (${comp.type})</div>`;
        if (comp.type === "wire") {
          html += `<div>Node ${n1Name}: <strong>${v1.toFixed(4)} V</strong></div>`;
        } else {
          html += `<div>Nodes: <strong>${n1Name}</strong> (${v1.toFixed(2)}V) → <strong>${n2Name}</strong> (${v2.toFixed(2)}V)</div>`;
        }
        html += `<div>Current: <strong>${formatCurrentSmart(cur)}</strong></div>`;
      }
    }

    if (!html) {
      probeTooltip.hidden = true;
      return;
    }

    probeTooltip.innerHTML = html;
    probeTooltip.hidden = false;
    probeTooltip.style.left = `${info.clientX + 14}px`;
    probeTooltip.style.top = `${info.clientY + 14}px`;
  }

  function renderResults(result) {
    if (result.error) {
      resultsContent.innerHTML = `<div class="error-box">${result.error}</div>`;
      mathContent.innerHTML = `<div class="error-box">${result.error}</div>`;
      quizTarget.innerHTML = "";
      return;
    }

    const nodeRows = result.nodeVoltages
      .map(
        (n) => `
        <tr>
          <td><strong>${n.name}</strong></td>
          <td>${formatNum(n.voltage, "V")}</td>
        </tr>`
      )
      .join("");

    const branchRows = result.branchCurrents
      .map(
        (b) => `
        <tr>
          <td><strong>${b.label}</strong></td>
          <td>${b.from} → ${b.to}</td>
          <td>${formatNum(b.current, "A")}</td>
        </tr>`
      )
      .join("");

    const powerInfo = buildPowerAnalysis(result);
    const powerRows = powerInfo.rows
      .map(
        (p) => `
        <tr>
          <td><strong>${p.label}</strong></td>
          <td>${p.vDrop.toFixed(2)} V</td>
          <td>${formatCurrentSmart(p.current)}</td>
          <td>${formatPower(p.power)}</td>
        </tr>`
      )
      .join("");

    const vmSection =
      result.voltmeterReadings && result.voltmeterReadings.length > 0
        ? `<div class="result-group">
            <h3>Voltmeters (∞ Ω)</h3>
            <table class="result-table">
              <thead><tr><th>Meter</th><th>Reading</th></tr></thead>
              <tbody>${result.voltmeterReadings
                .map((vm) =>
                  vm.floating
                    ? `<tr><td><strong>${vm.label}</strong></td><td style="color:#fca5a5">--- (floating terminal)</td></tr>`
                    : `<tr><td><strong>${vm.label}</strong></td><td>${formatNum(vm.reading, "V")}</td></tr>`
                )
                .join("")}</tbody>
            </table>
          </div>`
        : "";

    resultsContent.innerHTML = `
      <div class="result-group">
        <h3>Node Voltages</h3>
        <table class="result-table">
          <thead><tr><th>Node</th><th>Voltage</th></tr></thead>
          <tbody>${nodeRows}</tbody>
        </table>
      </div>
      <div class="result-group">
        <h3>Branch Currents</h3>
        <table class="result-table">
          <thead><tr><th>Branch</th><th>Direction</th><th>Current</th></tr></thead>
          <tbody>${branchRows}</tbody>
        </table>
      </div>
      ${vmSection}
      <div class="result-group">
        <h3>Power Analysis (P = V · I)</h3>
        <table class="result-table">
          <thead><tr><th>Part</th><th>ΔV</th><th>I</th><th>Power</th></tr></thead>
          <tbody>${powerRows}</tbody>
        </table>
        <div class="power-summary">
          <div>Total Supplied: <strong>${formatPower(powerInfo.totalSupplied)}</strong></div>
          <div>Total Dissipated: <strong>${formatPower(powerInfo.totalDissipated)}</strong></div>
          <div>Conservation Error: <span class="power-ok">${powerInfo.errorPct.toFixed(2)}%</span></div>
        </div>
      </div>
    `;

    syncQuizTargets(result);
    renderSolverMath(result);
  }

  function syncQuizTargets(result) {
    quizTarget.innerHTML = "";
    if (!result || result.error) return;

    if (quizType.value === "voltage") {
      for (const nv of result.nodeVoltages) {
        if (nv.index === 0) continue;
        const opt = document.createElement("option");
        opt.value = nv.name;
        opt.textContent = `Node ${nv.name}`;
        quizTarget.appendChild(opt);
      }
    } else {
      for (const bc of result.branchCurrents) {
        if (bc.type !== "Resistor") continue;
        const opt = document.createElement("option");
        opt.value = bc.label;
        opt.textContent = `${bc.label} (${bc.from} → ${bc.to})`;
        quizTarget.appendChild(opt);
      }
    }
  }

  function renderSolverMath(result) {
    if (!result || result.error) {
      mathContent.innerHTML = `<p class="muted">Run a valid circuit to inspect the MNA matrix.</p>`;
      return;
    }

    const { A, z, x, unknownLabels, nodeVoltages } = result;
    const fmt = (v) => (Math.abs(v) < 1e-10 ? 0 : v).toFixed(3).padStart(7, " ");

    const lines = A.map((row, i) => {
      const aStr = `[ ${row.map(fmt).join(" ")} ]`;
      const xStr = `[ ${unknownLabels[i].padEnd(6, " ")} ]`;
      const zStr = `[ ${fmt(z[i])} ]`;
      return `${aStr} ${i === Math.floor(A.length / 2) ? "·" : " "} ${xStr} ${i === Math.floor(A.length / 2) ? "=" : " "} ${zStr}`;
    });

    const stepItems = [];
    stepItems.push(
      `<li><strong>Reference:</strong> Ground assigned as <code>GND = 0.0000 V</code>.</li>`
    );
    for (let i = 0; i < x.length; i++) {
      const unit = unknownLabels[i].startsWith("V(") ? "V" : "A";
      stepItems.push(
        `<li><code>${unknownLabels[i]}</code> = <strong>${formatNum(x[i], unit)}</strong></li>`
      );
    }
    const summaryNodes = nodeVoltages
      .map((n) => `${n.name}: ${n.voltage.toFixed(2)}V`)
      .join(", ");

    mathContent.innerHTML = `
      <div class="muted"><strong>MNA System (A · x = z):</strong></div>
      <div class="matrix-scroll">${lines.join("\n")}</div>
      <div class="muted"><strong>Step-by-Step Solution:</strong></div>
      <ol class="math-steps">
        ${stepItems.join("")}
        <li><strong>Node Summary:</strong> ${summaryNodes}</li>
      </ol>
    `;
  }

  // --------------------------------------------------------------------------
  // Learning Lab Interactions (Collapse, Tabs, Library Load, Check My Answer)
  // --------------------------------------------------------------------------
  function toggleLearningPanel() {
    const collapsed = learningPanel.classList.toggle("learning-collapsed");
    btnCollapseLearning.textContent = collapsed ? "+" : "−";
    btnLearningToggle.textContent = collapsed ? "Learning Lab ▸" : "Learning Lab ▾";
  }

  btnCollapseLearning.addEventListener("click", toggleLearningPanel);
  btnLearningToggle.addEventListener("click", toggleLearningPanel);

  for (const tabBtn of document.querySelectorAll(".tab-btn")) {
    tabBtn.addEventListener("click", () => {
      const targetId = `tab-${tabBtn.dataset.tab}`;
      for (const b of document.querySelectorAll(".tab-btn")) {
        b.classList.toggle("active", b === tabBtn);
      }
      for (const p of document.querySelectorAll(".tab-pane")) {
        p.classList.toggle("active", p.id === targetId);
      }
    });
  }

  document.getElementById("btn-load-library").addEventListener("click", () => {
    const spec = COURSE_LIBRARY[Number(librarySelect.value)];
    if (!spec) return;
    editor.loadCircuitSpec(spec);
    quizFeedback.innerHTML = "";
    runSimulation();
  });

  quizType.addEventListener("change", () => {
    if (editor.state.lastSolution) {
      syncQuizTargets(editor.state.lastSolution);
    }
  });

  document.getElementById("btn-check-answer").addEventListener("click", () => {
    if (!editor.state.lastSolution) {
      runSimulation();
    }
    const sol = editor.state.lastSolution;
    if (!sol || sol.error) {
      quizFeedback.innerHTML = `<div class="quiz-fail">Solve a valid circuit first.</div>`;
      return;
    }

    const userVal = parseFloat(quizAnswer.value);
    if (Number.isNaN(userVal)) {
      quizFeedback.innerHTML = `<div class="quiz-fail">Enter a numeric value first.</div>`;
      return;
    }

    if (!quizTarget.value) {
      quizFeedback.innerHTML = `<div class="quiz-fail">No valid target available for this circuit.</div>`;
      return;
    }

    let trueVal;
    let unit;
    if (quizType.value === "voltage") {
      const nv = sol.nodeVoltages.find((n) => n.name === quizTarget.value);
      if (!nv) return;
      trueVal = nv.voltage;
      unit = "V";
    } else {
      const bc = sol.branchCurrents.find((b) => b.label === quizTarget.value);
      if (!bc) return;
      trueVal = bc.current;
      unit = "A";
    }

    const tol = Math.abs(trueVal) < 1e-6 ? 1e-4 : Math.abs(trueVal) * 0.01;
    const isCorrect = Math.abs(userVal - trueVal) <= tol;

    if (isCorrect) {
      quizFeedback.innerHTML = `<div class="quiz-pass">✅ <strong>Correct!</strong> True value: ${formatNum(trueVal, unit)}</div>`;
    } else {
      quizFeedback.innerHTML = `<div class="quiz-fail">❌ <strong>Try Again</strong> — True value: ${formatNum(trueVal, unit)}</div>`;
    }
  });

  // --------------------------------------------------------------------------
  // Topbar Actions
  // --------------------------------------------------------------------------
  btnUndo.addEventListener("click", () => editor.undo());
  btnRedo.addEventListener("click", () => editor.redo());

  document.getElementById("btn-zoom-in").addEventListener("click", () => editor.zoomIn());
  document.getElementById("btn-zoom-out").addEventListener("click", () => editor.zoomOut());
  document.getElementById("btn-zoom-reset").addEventListener("click", () => editor.resetView());

  function runSimulation() {
    const result = window.CircuitSolver.solveCircuit(editor.state.edges, editor.state.grounds);
    editor.setSolution(result);
    renderResults(result);
  }

  function stopSimulation() {
    editor.setSolution(null);
    probeTooltip.hidden = true;
  }

  document.getElementById("btn-run").addEventListener("click", runSimulation);

  document.getElementById("btn-clear").addEventListener("click", () => {
    editor.clearAll();
    probeTooltip.hidden = true;
    resultsContent.innerHTML = `<p class="muted">Build a circuit with a Ground and click <strong>Run</strong>.</p>`;
    mathContent.innerHTML = `<p class="muted">Run a circuit to inspect the live MNA matrix equation <code>A · x = z</code> and step-by-step solution.</p>`;
    quizTarget.innerHTML = "";
    quizFeedback.innerHTML = "";
  });

  document.getElementById("btn-example").addEventListener("click", () => {
    editor.loadSeriesExample();
    probeTooltip.hidden = true;
    quizFeedback.innerHTML = "";
    resultsContent.innerHTML = `<p class="muted">Example loaded (10V source, two 100Ω resistors, and a closed switch). Click <strong>Run</strong>.</p>`;
  });

  // Help Modal & Global Shortcuts (Space = Run/Stop, Esc = Close Help, Resize)
  document.getElementById("btn-help").addEventListener("click", () => {
    helpModal.hidden = false;
  });
  document.getElementById("btn-close-help").addEventListener("click", () => {
    helpModal.hidden = true;
  });
  helpModal.addEventListener("click", (e) => {
    if (e.target === helpModal) helpModal.hidden = true;
  });

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (e.key === "Escape" && !helpModal.hidden) {
      helpModal.hidden = true;
      return;
    }
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.code === "Space") {
      e.preventDefault(); // Prevent page scroll while holding Space to pan
    }
  });

  window.addEventListener("keyup", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.code === "Space" && !editor.consumeSpacePan()) {
      if (editor.state.lastSolution) stopSimulation();
      else runSimulation();
    }
  });

  window.addEventListener("resize", () => {
    editor.render();
  });

  document.getElementById("btn-tests").addEventListener("click", () => {
    const report = window.CircuitTests.runAll();
    const rows = report.results
      .map(
        (r) => `
        <tr>
          <td><strong style="color:${r.pass ? "#34d399" : "#ef4444"}">${r.pass ? "PASS" : "FAIL"}</strong></td>
          <td>
            <div><strong>${r.name}</strong></div>
            <div class="muted">Expected: ${r.expected}</div>
            <div class="muted">Simulated: ${r.simulated}</div>
          </td>
        </tr>`
      )
      .join("");

    resultsContent.innerHTML = `
      <div class="result-group">
        <h3>Self-Tests: ${report.passed} / ${report.total} Passed</h3>
        <table class="result-table">
          <thead><tr><th>Status</th><th>Case</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  });

  // Save JSON
  document.getElementById("btn-save-json").addEventListener("click", () => {
    const blob = new Blob([editor.toJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "circuit.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Load JSON
  document.getElementById("btn-load-json").addEventListener("click", () => {
    fileLoadInput.click();
  });

  fileLoadInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        editor.loadFromJSON(String(reader.result));
        resultsContent.innerHTML = `<p class="muted">Circuit loaded from <strong>${file.name}</strong>. Click <strong>Run</strong>.</p>`;
      } catch (err) {
        resultsContent.innerHTML = `<div class="error-box">Failed to load JSON: ${err.message}</div>`;
      }
    };
    reader.readAsText(file);
    fileLoadInput.value = "";
  });

  // Export PNG
  document.getElementById("btn-export-png").addEventListener("click", () => {
    window.CircuitRenderer.exportPNG(canvas, "circuit-schematic.png");
  });
})();

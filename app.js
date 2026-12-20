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
  const hudZoomLabel = document.getElementById("hud-zoom-label");
  const statusCoords = document.getElementById("status-coords");
  const statusTool = document.getElementById("status-tool");
  const statusAngle = document.getElementById("status-angle");
  const statusSolver = document.getElementById("status-solver");
  const toastContainer = document.getElementById("toast-container");

  function showToast(message, type = "info") {
    if (!toastContainer) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 220);
    }, 2500);
  }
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
  const graphBranchSelect = document.getElementById("graph-branch-select");
  const graphAcModeRow = document.getElementById("graph-ac-mode-row");
  const graphAcMode = document.getElementById("graph-ac-mode");
  const graphCanvas = document.getElementById("graph-canvas");
  const graphReadout = document.getElementById("graph-readout");
  const demoStepsCard = document.getElementById("demo-steps-card");
  const demoStepsBody = document.getElementById("demo-steps-body");
  const btnDemoPlay = document.getElementById("btn-demo-play");
  const btnPulseMode = document.getElementById("btn-pulse-mode");
  const btnHeatmap = document.getElementById("btn-heatmap");
  const btnViGraph = document.getElementById("btn-vi-graph");
  const btnFocus = document.getElementById("btn-focus");
  const workspaceEl = document.querySelector(".workspace");
  const graphFsModal = document.getElementById("graph-fullscreen-modal");
  const graphFsCanvas = document.getElementById("graph-fs-canvas");
  const graphFsBranchSelect = document.getElementById("graph-fs-branch-select");
  const graphFsAcMode = document.getElementById("graph-fs-ac-mode");
  const graphFsReadout = document.getElementById("graph-fs-readout");
  const graphCyclesRow = document.getElementById("graph-cycles-row");
  const graphCycles = document.getElementById("graph-cycles");
  const graphFsCycles = document.getElementById("graph-fs-cycles");
  const btnGraphReset = document.getElementById("btn-graph-reset");
  const btnFsGraphReset = document.getElementById("btn-fs-graph-reset");
  const graphView = { zoom: 1, panX: 0, panY: 0 };
  const graphHover = { canvas: null, x: null, y: null, pinned: false };
  const theveninRlSelect = document.getElementById("thevenin-rl-select");
  const theveninResult = document.getElementById("thevenin-result");
  const theveninCanvas = document.getElementById("thevenin-canvas");
  const btnTheme = document.getElementById("btn-theme");
  const THEME_STORAGE_KEY = "circuitlab-theme";
  let lastTheveninResult = null;

  function isLightTheme() {
    return document.documentElement.dataset.theme === "light";
  }

  function applyTheme(theme) {
    const resolved = theme === "light" ? "light" : "dark";
    if (resolved === "light") {
      document.documentElement.dataset.theme = "light";
    } else {
      delete document.documentElement.dataset.theme;
    }
    if (btnTheme) {
      btnTheme.textContent = resolved === "light" ? "🌙 Dark" : "☀ Light";
      btnTheme.setAttribute("aria-pressed", resolved === "light" ? "true" : "false");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  const savedTheme = (() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY);
    } catch (_) {
      return null;
    }
  })();
  applyTheme(savedTheme === "light" ? "light" : "dark");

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
    {
      id: "ac-divider",
      name: "9. AC Voltage Divider (10V∠0°, 50Hz, 2kΩ + 3kΩ)",
      desc: "10 V ∠ 0° (50 Hz) across 2 kΩ + 3 kΩ producing 6.00 V ∠ 0° at the midpoint.",
      edges: [
        ["ac_source", "2,1", "2,2", 10, { freq: 50, phase: 0 }],
        ["resistor", "2,1", "3,1", 2000],
        ["resistor", "3,1", "3,2", 3000],
        ["wire", "3,2", "2,2"],
      ],
      grounds: ["2,2"],
    },
    {
      id: "ac-current-parallel",
      name: "10. AC Current Source Parallel (2A∠0°, 3Ω || 6Ω)",
      desc: "2 A ∠ 0° (50 Hz) splits across 3 Ω (1.333 A) and 6 Ω (0.667 A).",
      edges: [
        ["ac_current_source", "1,2", "1,1", 2, { freq: 50, phase: 0 }],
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
      id: "ac-phasor-sum",
      name: "11. Two Out-of-Phase AC Sources (0° & 90°)",
      desc: "10 V ∠ 0° and 10 V ∠ 90° (50 Hz) with two 10 Ω resistors → 7.071 V ∠ 45° midpoint.",
      edges: [
        ["ac_source", "1,1", "1,2", 10, { freq: 50, phase: 0 }],
        ["resistor", "1,1", "2,1", 10],
        ["resistor", "2,1", "3,1", 10],
        ["ac_source", "3,1", "3,2", 10, { freq: 50, phase: 90 }],
        ["wire", "1,2", "2,2"],
        ["wire", "2,2", "3,2"],
      ],
      grounds: ["2,2"],
    },
    {
      id: "current-division-24v",
      name: "12. 24V Current Division Puzzle (8 Resistors)",
      desc: "24 V, 8-resistor network with 3Ω||6Ω (1.6A/0.8A), 4Ω||4Ω (1.2A/1.2A), and shorted 0A branch.",
      demoMode: true,
      edges: [
        ["source", "1,2", "1,3", 24, { colorOverride: "#38bdf8" }],
        ["wire", "1,1", "1,2", 0, { colorOverride: "#34d399" }],
        ["wire", "1,3", "1,4", 0, { colorOverride: "#34d399" }],
        ["resistor", "1,1", "2,1", 3, { colorOverride: "#34d399" }],
        ["wire", "2,1", "3,1", 0, { colorOverride: "#34d399" }],
        ["resistor", "3,1", "3,2", 3, { colorOverride: "#fb7185" }],
        ["resistor", "3,1", "4,1", 6, { colorOverride: "#a78bfa" }],
        ["wire", "4,1", "4,2", 0, { colorOverride: "#a78bfa" }],
        ["wire", "4,2", "3,2", 0, { colorOverride: "#a78bfa" }],
        ["wire", "4,1", "5,1", 0, { colorOverride: "#475569" }],
        ["resistor", "5,1", "5,2", 3, { colorOverride: "#475569" }],
        ["resistor", "5,2", "5,3", 3, { colorOverride: "#475569" }],
        ["wire", "5,3", "4,3", 0, { colorOverride: "#475569" }],
        ["wire", "4,2", "4,3", 0, { colorOverride: "#f59e0b" }],
        ["resistor", "3,2", "3,3", 4, { colorOverride: "#38bdf8" }],
        ["wire", "3,3", "3,4", 0, { colorOverride: "#38bdf8" }],
        ["resistor", "4,3", "4,4", 4, { colorOverride: "#f59e0b" }],
        ["wire", "4,4", "3,4", 0, { colorOverride: "#f59e0b" }],
        ["wire", "3,4", "2,4", 0, { colorOverride: "#34d399" }],
        ["resistor", "2,4", "1,4", 3, { colorOverride: "#34d399" }],
      ],
      grounds: ["1,4"],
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
  let editor = null;
  editor = window.CircuitEditor.createEditor(canvas, {
    onSelectionChange: (comp) => {
      renderInspector(comp);
      if (editor) syncTheveninSelect();
      if (comp && editor && editor.state.lastSolution && !editor.state.lastSolution.error) {
        const opt = Array.from(graphBranchSelect.options).find((o) => o.value === comp.label);
        if (opt) {
          graphBranchSelect.value = comp.label;
          renderGraph();
        }
      }
    },
    onHistoryChange: (canUndo, canRedo) => {
      btnUndo.disabled = !canUndo;
      btnRedo.disabled = !canRedo;
    },
    onOrientationChange: (deg) => {
      orientationLabel.textContent = `${deg}°`;
      statusAngle.textContent = `Angle: ${deg}°`;
    },
    onCameraChange: (cam) => {
      const pct = `${Math.round(cam.zoom * 100)}%`;
      if (zoomLabel) zoomLabel.textContent = pct;
      hudZoomLabel.textContent = pct;
    },
    onHoverCoords: (coords) => {
      statusCoords.textContent = coords ? `Grid: (${coords.gx}, ${coords.gy})` : "Grid: (—, —)";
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
    const labelSpan = btn.querySelector("span");
    statusTool.textContent = `Tool: ${labelSpan ? labelSpan.textContent : btn.dataset.tool}`;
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
        : comp.type === "ac_source"
        ? "Volts RMS (V)"
        : comp.type === "current_source"
        ? "Amps (A)"
        : comp.type === "ac_current_source"
        ? "Amps RMS (A)"
        : null;

    let html = `<p><strong>${comp.label}</strong> (${comp.type.replace(/_/g, " ")})</p>`;
    if (unit) {
      const isRes = comp.type === "resistor";
      const sMin = isRes ? 1 : 0;
      const sMax = isRes
        ? Math.max(10000, Math.ceil(comp.value))
        : Math.max(50, Math.ceil(Math.abs(comp.value)));
      const sStep = isRes ? 1 : comp.type.includes("current") ? 0.1 : 0.5;
      const sVal = Math.max(sMin, Math.min(sMax, comp.value));

      html += `
        <div class="field">
          <label for="comp-value">${unit}</label>
          <input id="comp-value" type="number" step="any" value="${comp.value}" />
          <input id="comp-slider" type="range" min="${sMin}" max="${sMax}" step="${sStep}" value="${sVal}" />
        </div>
      `;
    }

    if (comp.type === "ac_source" || comp.type === "ac_current_source") {
      html += `
        <div class="field">
          <label for="comp-freq">Frequency (Hz)</label>
          <input id="comp-freq" type="number" step="any" min="0.1" value="${comp.freq ?? 50}" />
        </div>
        <div class="field">
          <label for="comp-phase">Phase (°)</label>
          <input id="comp-phase" type="number" step="any" value="${comp.phase ?? 0}" />
        </div>
      `;
    }

    if (comp.type === "switch") {
      const stateText = comp.closed !== false ? "Closed (0 Ω)" : "Open (∞ Ω)";
      html += `<p class="muted">State: <strong>${stateText}</strong></p>`;
    }

    if (comp.type === "opamp") {
      html += `
        <p class="muted">Model: <strong>Ideal Op-Amp</strong> (A<sub>OL</sub> = ∞, V<sub>+</sub> = V<sub>−</sub>, I<sub>in</sub> = 0)</p>
        <p class="muted">Terminals: <strong>+</strong> (${comp.nPlus}) · <strong>−</strong> (${comp.nMinus}) · <strong>Out</strong> (${comp.nOut})</p>
        <p class="muted">Tip: Press <kbd>R</kbd> to flip + / − inputs.</p>
      `;
    }

    html += `<div class="inspector-actions">`;
    if (
      comp.type === "source" ||
      comp.type === "ac_source" ||
      comp.type === "current_source" ||
      comp.type === "ac_current_source" ||
      comp.type === "ammeter" ||
      comp.type === "voltmeter"
    ) {
      html += `<button id="btn-flip" class="btn" type="button">Flip Polarity (+/-)</button>`;
    }
    if (comp.type === "switch") {
      html += `<button id="btn-toggle-sw" class="btn btn-primary" type="button">Toggle Switch</button>`;
    }
    if (comp.type === "resistor") {
      html += `<button id="btn-use-as-rl" class="btn" type="button">Use as R<sub>L</sub> → Thevenin</button>`;
    }
    html += `<button id="btn-del-comp" class="btn btn-danger" type="button">Delete</button>`;
    html += `</div>`;

    inspectorContent.innerHTML = html;

    const valInput = document.getElementById("comp-value");
    const sliderInput = document.getElementById("comp-slider");

    if (valInput) {
      valInput.addEventListener("change", () => {
        const parsed = parseFloat(valInput.value);
        if (!Number.isNaN(parsed)) {
          const wasRunning = Boolean(editor.state.lastSolution);
          if (sliderInput) {
            if (parsed > parseFloat(sliderInput.max)) sliderInput.max = String(Math.ceil(parsed));
            sliderInput.value = String(parsed);
          }
          editor.updateSelectedValue(parsed, true);
          if (wasRunning) runSimulation();
        }
      });
    }

    if (sliderInput) {
      sliderInput.addEventListener("input", () => {
        const parsed = parseFloat(sliderInput.value);
        if (Number.isNaN(parsed)) return;
        if (valInput) valInput.value = String(parsed);
        const wasRunning = Boolean(editor.state.lastSolution);
        editor.updateSelectedValue(parsed, false);
        if (wasRunning) runSimulation();
      });

      sliderInput.addEventListener("change", () => {
        const parsed = parseFloat(sliderInput.value);
        if (Number.isNaN(parsed)) return;
        const wasRunning = Boolean(editor.state.lastSolution);
        editor.updateSelectedValue(parsed, true);
        if (wasRunning) runSimulation();
      });
    }

    const freqInput = document.getElementById("comp-freq");
    if (freqInput) {
      freqInput.addEventListener("change", () => {
        const parsed = parseFloat(freqInput.value);
        if (!Number.isNaN(parsed) && parsed > 0) {
          editor.updateSelectedProps({ freq: parsed });
        }
      });
    }

    const phaseInput = document.getElementById("comp-phase");
    if (phaseInput) {
      phaseInput.addEventListener("change", () => {
        const parsed = parseFloat(phaseInput.value);
        if (!Number.isNaN(parsed)) {
          editor.updateSelectedProps({ phase: parsed });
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

    const useAsRlBtn = document.getElementById("btn-use-as-rl");
    if (useAsRlBtn) {
      useAsRlBtn.addEventListener("click", () => {
        syncTheveninSelect();
        theveninRlSelect.value = comp.label;
        if (learningPanel.classList.contains("learning-collapsed")) {
          toggleLearningPanel();
        }
        activateLearningTab("thevenin");
        runTheveninAnalysis();
      });
    }

    document.getElementById("btn-del-comp").addEventListener("click", () => {
      editor.deleteSelected();
    });
  }

  // --------------------------------------------------------------------------
  // Results, Quiz Target Sync & Live MNA Matrix Inspector
  // --------------------------------------------------------------------------
  function formatVoltageSmart(volts) {
    const abs = Math.abs(volts);
    if (abs < 1e-9) return "0.00 V";
    if (abs < 1e-4) return `${(volts * 1e6).toFixed(2)} µV`;
    if (abs < 1) return `${(volts * 1e3).toFixed(2)} mV`;
    return `${volts.toFixed(3)} V`;
  }

  function formatNum(val, unit) {
    if (unit === "V") return formatVoltageSmart(val);
    if (unit === "A") return formatCurrentSmart(val);
    const clean = Math.abs(val) < 1e-10 ? 0 : val;
    return `${clean.toFixed(4)} ${unit}`;
  }

  function formatCurrentSmart(amps) {
    const abs = Math.abs(amps);
    if (abs < 1e-9) return "0.00 mA";
    if (abs < 1e-4) return `${(amps * 1e6).toFixed(2)} µA`;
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
    const nodeInfo = new Map();
    for (const nv of result.nodeVoltages) {
      nodeInfo.set(nv.name, {
        re: nv.re !== undefined ? nv.re : nv.voltage,
        im: nv.im || 0,
      });
    }

    const edgeFlows = window.CircuitRenderer.computeEdgeFlows(editor.state.edges, result);
    const rows = [];
    let totalSupplied = 0;
    let totalDissipated = 0;

    for (const [key, comp] of editor.state.edges.entries()) {
      if (comp.type === "wire" || comp.type === "voltmeter") continue;

      const flow = edgeFlows.get(key);
      const iRe = flow && flow.re !== undefined ? flow.re : flow ? flow.current : 0;
      const iIm = flow && flow.im !== undefined ? flow.im : 0;
      const iMag = Math.hypot(iRe, iIm);

      if (comp.type === "source" || comp.type === "ac_source") {
        const rad = ((comp.phase || 0) * Math.PI) / 180;
        const vRe = comp.type === "ac_source" ? comp.value * Math.cos(rad) : comp.value;
        const vIm = comp.type === "ac_source" ? comp.value * Math.sin(rad) : 0;
        const vDrop = Math.hypot(vRe, vIm);
        // Real power P = Re(V * conj(I))
        const pSigned = vRe * iRe + vIm * iIm;
        if (pSigned >= 0) totalSupplied += pSigned;
        else totalDissipated += Math.abs(pSigned);

        rows.push({
          label: comp.label,
          role: pSigned >= 0 ? "Supplied" : "Absorbed",
          vDrop,
          current: iMag,
          power: Math.abs(pSigned),
        });
      } else if (comp.type === "current_source" || comp.type === "ac_current_source") {
        const n1Name = result.nodeMap.get(comp.n1);
        const n2Name = result.nodeMap.get(comp.n2);
        const v1 = nodeInfo.get(n1Name) || { re: 0, im: 0 };
        const v2 = nodeInfo.get(n2Name) || { re: 0, im: 0 };
        const dvRe = v2.re - v1.re;
        const dvIm = v2.im - v1.im;
        const pSigned = dvRe * iRe + dvIm * iIm;
        if (pSigned >= 0) totalSupplied += pSigned;
        else totalDissipated += Math.abs(pSigned);

        rows.push({
          label: comp.label,
          role: pSigned >= 0 ? "Supplied" : "Absorbed",
          vDrop: Math.hypot(dvRe, dvIm),
          current: iMag,
          power: Math.abs(pSigned),
        });
      } else {
        const n1Name = result.nodeMap.get(comp.n1);
        const n2Name = result.nodeMap.get(comp.n2);
        const v1 = nodeInfo.get(n1Name) || { re: 0, im: 0 };
        const v2 = nodeInfo.get(n2Name) || { re: 0, im: 0 };
        const dvRe = v1.re - v2.re;
        const dvIm = v1.im - v2.im;
        const power = dvRe * iRe + dvIm * iIm;
        totalDissipated += Math.abs(power);

        rows.push({
          label: comp.label,
          role: "Dissipated",
          vDrop: Math.hypot(dvRe, dvIm),
          current: iMag,
          power: Math.abs(power),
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
      html += `<div>Voltage: <strong>${formatVoltageSmart(v)}</strong></div>`;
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
          html += `<div>Node ${n1Name}: <strong>${formatVoltageSmart(v1)}</strong></div>`;
        } else {
          html += `<div>Nodes: <strong>${n1Name}</strong> (${formatVoltageSmart(v1)}) → <strong>${n2Name}</strong> (${formatVoltageSmart(v2)})</div>`;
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

    const fmtPhasor = (mag, phaseDeg, unitStr) => {
      const cleanMag = Math.abs(mag) < 1e-10 ? 0 : mag;
      const cleanAng = Math.abs(phaseDeg) < 1e-6 || cleanMag === 0 ? 0 : phaseDeg;
      const magText =
        unitStr === "V"
          ? formatVoltageSmart(cleanMag)
          : unitStr === "A"
          ? formatCurrentSmart(cleanMag)
          : `${cleanMag.toFixed(4)} ${unitStr}`;
      return `${magText} ∠ ${cleanAng.toFixed(2)}°`;
    };

    const nodeRows = result.nodeVoltages
      .map(
        (n) => `
        <tr>
          <td><strong>${n.name}</strong></td>
          <td>${result.isAC ? fmtPhasor(n.mag, n.phaseDeg, "V") : formatNum(n.voltage, "V")}</td>
        </tr>`
      )
      .join("");

    const branchRows = result.branchCurrents
      .map(
        (b) => `
        <tr>
          <td><strong>${b.label}</strong></td>
          <td>${b.from} → ${b.to}</td>
          <td>${
            result.isAC
              ? `${formatCurrentSmart(b.mag)} ∠ ${(Math.abs(b.phaseDeg) < 1e-6 ? 0 : b.phaseDeg).toFixed(2)}°`
              : formatCurrentSmart(b.current)
          }</td>
        </tr>`
      )
      .join("");

    const powerInfo = buildPowerAnalysis(result);
    const powerRows = powerInfo.rows
      .map(
        (p) => `
        <tr>
          <td><strong>${p.label}</strong></td>
          <td>${formatVoltageSmart(p.vDrop)}</td>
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
                    : `<tr><td><strong>${vm.label}</strong></td><td>${
                        result.isAC
                          ? fmtPhasor(vm.mag, vm.phaseDeg, "V")
                          : formatNum(vm.reading, "V")
                      }</td></tr>`
                )
                .join("")}</tbody>
            </table>
          </div>`
        : "";

    const modeLabel = result.isAC ? `AC ${result.frequency} Hz` : "DC";

    resultsContent.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-tile">
          <span class="kpi-label">Nodes</span>
          <span class="kpi-value">${result.nodeVoltages.length}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Total Power</span>
          <span class="kpi-value">${formatPower(powerInfo.totalSupplied)}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Mode</span>
          <span class="kpi-value">${modeLabel}</span>
        </div>
      </div>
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
    syncGraphBranches(result);
    syncTheveninSelect();
    renderGraph();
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

  // --------------------------------------------------------------------------
  // V–I & Waveform Graph Renderer (DC V–I Curve & AC Time-Domain / Lissajous)
  // --------------------------------------------------------------------------
  function syncGraphBranches(result) {
    const prev = graphBranchSelect.value;
    graphBranchSelect.innerHTML = "";
    if (!result || result.error) {
      graphAcModeRow.hidden = true;
      return;
    }

    const graphableTypes = new Set([
      "resistor",
      "source",
      "ac_source",
      "current_source",
      "ac_current_source",
    ]);

    for (const comp of editor.state.edges.values()) {
      if (!graphableTypes.has(comp.type)) continue;
      const opt = document.createElement("option");
      opt.value = comp.label;
      opt.textContent = `${comp.label} (${comp.type.replace(/_/g, " ")})`;
      graphBranchSelect.appendChild(opt);
    }

    const selectedKey = editor.state.selectedEdgeKey;
    const selectedComp = selectedKey ? editor.state.edges.get(selectedKey) : null;
    if (selectedComp && graphableTypes.has(selectedComp.type)) {
      graphBranchSelect.value = selectedComp.label;
    } else if (Array.from(graphBranchSelect.options).some((o) => o.value === prev)) {
      graphBranchSelect.value = prev;
    }

    graphAcModeRow.hidden = !result.isAC;
    if (graphCyclesRow) graphCyclesRow.hidden = !result.isAC || graphAcMode.value !== "time";
    graphFsBranchSelect.innerHTML = graphBranchSelect.innerHTML;
    graphFsBranchSelect.value = graphBranchSelect.value;
    graphFsAcMode.hidden = !result.isAC;
    graphFsAcMode.value = graphAcMode.value;
    if (graphFsCycles) {
      graphFsCycles.hidden = !result.isAC || graphAcMode.value !== "time";
      if (graphCycles) graphFsCycles.value = graphCycles.value;
    }
  }

  function resetGraphView() {
    graphView.zoom = 1;
    graphView.panX = 0;
    graphView.panY = 0;
    graphHover.pinned = false;
    renderGraph();
  }

  function getGraphPad(W) {
    const compact = W < 360;
    return { l: compact ? 48 : 64, r: compact ? 14 : 24, t: compact ? 38 : 30, b: 32 };
  }

  function renderGraph() {
    const cw = Math.max(200, Math.floor(graphCanvas.clientWidth || graphCanvas.parentElement?.clientWidth || 220));
    const ch = Math.max(190, Math.round(cw * 0.88));
    renderGraphTo(graphCanvas, graphReadout, cw, ch);
    if (!graphFsModal.hidden) {
      const box = graphFsCanvas.parentElement.getBoundingClientRect();
      const fw = Math.max(320, Math.floor(box.width));
      const fh = Math.max(240, Math.floor(box.height));
      renderGraphTo(graphFsCanvas, graphFsReadout, fw, fh);
    }
  }

  function renderGraphTo(targetCanvas, targetReadout, W, H) {
    const dpr = window.devicePixelRatio || 1;
    targetCanvas.width = Math.round(W * dpr);
    targetCanvas.height = Math.round(H * dpr);
    const ctx = targetCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = isLightTheme();
    const bg = isLight ? "#f8fafc" : "#0f172a";
    const gridColor = isLight ? "rgba(148, 163, 184, 0.45)" : "rgba(51, 65, 85, 0.45)";
    const axisColor = isLight ? "#64748b" : "#475569";
    const tickColor = isLight ? "#475569" : "#94a3b8";
    const labelColor = isLight ? "#0f172a" : "#e2e8f0";
    const curveColor = isLight ? "#0284c7" : "#38bdf8";
    const currentColor = isLight ? "#d97706" : "#f59e0b";
    const lissajousColor = isLight ? "#9333ea" : "#c084fc";
    const opPointColor = isLight ? "#d97706" : "#fde047";
    const crosshairColor = isLight ? "rgba(15, 23, 42, 0.45)" : "rgba(226, 232, 240, 0.45)";

    // Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const sol = editor.state.lastSolution;
    if (!sol || sol.error || !graphBranchSelect.value) {
      ctx.fillStyle = tickColor;
      ctx.font = "13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Run a circuit to view graph", W / 2, H / 2);
      targetReadout.textContent = "Run a circuit to plot V–I characteristics or AC waveforms.";
      return;
    }

    const comp = Array.from(editor.state.edges.values()).find(
      (c) => c.label === graphBranchSelect.value
    );
    if (!comp) return;

    const pad = getGraphPad(W);
    const pw = Math.max(40, W - pad.l - pad.r);
    const ph = Math.max(40, H - pad.t - pad.b);

    // Normalized [0..1] plot-space <-> screen pixel mapping with pan & zoom
    const toPxU = (u) => pad.l + ((u - 0.5) * graphView.zoom + 0.5 + graphView.panX) * pw;
    const toPyV = (v) => pad.t + ((v - 0.5) * graphView.zoom + 0.5 + graphView.panY) * ph;
    const fromPxX = (mx) => ((mx - pad.l) / pw - 0.5 - graphView.panX) / graphView.zoom + 0.5;
    const fromPxY = (my) => ((my - pad.t) / ph - 0.5 - graphView.panY) / graphView.zoom + 0.5;

    const uMin = fromPxX(pad.l);
    const uMax = fromPxX(pad.l + pw);
    const vMin = fromPxY(pad.t);
    const vMaxPlot = fromPxY(pad.t + ph);

    const isHovering =
      graphHover.canvas === targetCanvas &&
      graphHover.x !== null &&
      graphHover.x >= pad.l &&
      graphHover.x <= pad.l + pw &&
      graphHover.y >= pad.t &&
      graphHover.y <= pad.t + ph;

    // Gridlines & border inside plot area
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const gx = pad.l + (pw * i) / 4;
      const gy = pad.t + (ph * i) / 4;
      ctx.moveTo(gx, pad.t);
      ctx.lineTo(gx, pad.t + ph);
      ctx.moveTo(pad.l, gy);
      ctx.lineTo(pad.l + pw, gy);
    }
    ctx.stroke();

    // Node phasors & branch current phasor
    const nodePh = new Map();
    for (const nv of sol.nodeVoltages) {
      nodePh.set(nv.name, { re: nv.re ?? nv.voltage, im: nv.im || 0 });
    }
    const n1Ph = nodePh.get(sol.nodeMap.get(comp.n1)) || { re: 0, im: 0 };
    const n2Ph = nodePh.get(sol.nodeMap.get(comp.n2)) || { re: 0, im: 0 };

    const isSource = comp.type === "source" || comp.type === "ac_source";
    const isCurrentSrc = comp.type === "current_source" || comp.type === "ac_current_source";

    // Voltage across component
    const dvRe = isCurrentSrc ? n2Ph.re - n1Ph.re : n1Ph.re - n2Ph.re;
    const dvIm = isCurrentSrc ? n2Ph.im - n1Ph.im : n1Ph.im - n2Ph.im;
    const bc = sol.branchCurrents.find((b) => b.label === comp.label);
    const iRe = bc ? bc.re ?? bc.current : 0;
    const iIm = bc ? bc.im || 0 : 0;

    const drawCrosshair = (hx, hy) => {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = crosshairColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, pad.t);
      ctx.lineTo(hx, pad.t + ph);
      ctx.moveTo(pad.l, hy);
      ctx.lineTo(pad.l + pw, hy);
      ctx.stroke();
      ctx.restore();
    };

    const drawDot = (dx, dy, color, r = 4.5) => {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (!sol.isAC) {
      // DC V-I Characteristic Curve
      const vOp = dvRe;
      const iOp = iRe;
      const vMax = Math.max(Math.abs(vOp) * 1.4, comp.type === "resistor" ? 10 : Math.abs(vOp) + 2, 1);
      const iMax = Math.max(
        Math.abs(iOp) * 1.4,
        comp.type === "resistor" ? vMax / comp.value : Math.abs(iOp) + 0.01,
        1e-4
      );

      const uOfV = (v) => 0.5 + v / (2 * vMax);
      const vOfI = (i) => 0.5 - i / (2 * iMax);
      const vAtU = (u) => (u - 0.5) * 2 * vMax;
      const iAtV = (v) => (0.5 - v) * 2 * iMax;
      const toX = (v) => toPxU(uOfV(v));
      const toY = (i) => toPyV(vOfI(i));

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.l, pad.t, pw, ph);
      ctx.clip();

      // Center axes (V=0, I=0)
      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(0));
      ctx.lineTo(pad.l + pw, toY(0));
      ctx.moveTo(toX(0), pad.t);
      ctx.lineTo(toX(0), pad.t + ph);
      ctx.stroke();

      // Characteristic line across visible range
      const vStart = vAtU(uMin);
      const vEnd = vAtU(uMax);
      ctx.strokeStyle = curveColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (comp.type === "resistor") {
        ctx.moveTo(toX(vStart), toY(vStart / comp.value));
        ctx.lineTo(toX(vEnd), toY(vEnd / comp.value));
      } else if (isSource) {
        const vx = toX(vOp);
        ctx.moveTo(vx, pad.t);
        ctx.lineTo(vx, pad.t + ph);
      } else {
        const iy = toY(iOp);
        ctx.moveTo(pad.l, iy);
        ctx.lineTo(pad.l + pw, iy);
      }
      ctx.stroke();

      // Operating point marker (V_op, I_op)
      drawDot(toX(vOp), toY(iOp), opPointColor, 5);

      let hoverText = "";
      if (isHovering) {
        const uH = fromPxX(graphHover.x);
        const vH = fromPxY(graphHover.y);
        let hv = vAtU(uH);
        let hi = iAtV(vH);
        if (comp.type === "resistor") {
          hi = hv / comp.value;
        } else if (isSource) {
          hv = vOp;
        } else {
          hi = iOp;
        }
        const hx = toX(hv);
        const hy = toY(hi);
        drawCrosshair(hx, hy);
        drawDot(hx, hy, curveColor, 4.5);
        const pinTag = graphHover.pinned ? " [Pinned]" : "";
        hoverText = ` · Cursor${pinTag}: <strong>${formatVoltageSmart(hv)}</strong>, <strong>${formatCurrentSmart(hi)}</strong>`;
      }
      ctx.restore();

      // Unclipped Axis Ticks
      ctx.fillStyle = tickColor;
      ctx.font = "10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(formatVoltageSmart(vAtU(uMin)), pad.l, pad.t + ph + 14);
      ctx.textAlign = "center";
      ctx.fillText(formatVoltageSmart(vAtU((uMin + uMax) / 2)), pad.l + pw / 2, pad.t + ph + 14);
      ctx.textAlign = "right";
      ctx.fillText(formatVoltageSmart(vAtU(uMax)), pad.l + pw, pad.t + ph + 14);
      ctx.fillText(formatCurrentSmart(iAtV(vMin)), pad.l - 4, pad.t + 8);
      ctx.fillText(formatCurrentSmart(iAtV(vMaxPlot)), pad.l - 4, pad.t + ph);

      // Legend
      ctx.fillStyle = labelColor;
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`DC V–I: ${comp.label}  ● Op. Point`, pad.l, 14);

      targetReadout.innerHTML = `<strong>${comp.label}</strong> Op: <strong>${formatVoltageSmart(vOp)}</strong>, <strong>${formatCurrentSmart(iOp)}</strong>${hoverText}`;
      return;
    }

    // AC Graphs: Time-Domain v(t) & i(t) OR V-I Lissajous Curve
    const vRms = Math.hypot(dvRe, dvIm);
    const iRms = Math.hypot(iRe, iIm);
    const vPeak = Math.SQRT2 * vRms;
    const iPeak = Math.SQRT2 * iRms;
    const thetaV = Math.atan2(dvIm, dvRe);
    const thetaI = Math.atan2(iIm, iRe);
    const freq = sol.frequency || 50;
    const periodMs = (1 / freq) * 1000;
    const deltaDeg = (((thetaV - thetaI) * 180) / Math.PI + 540) % 360 - 180;

    if (graphAcMode.value === "time") {
      const cycles = Math.max(1, Number(graphCycles?.value) || 2);
      const totalMs = cycles * periodMs;
      const tAtU = (u) => u * totalMs;
      const vScale = vPeak > 1e-12 ? vPeak : 1;
      const iScale = iPeak > 1e-12 ? iPeak : 1;
      const yMargin = 0.08;
      const valAtV = (v) => (0.5 - v) / (0.5 - yMargin);

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.l, pad.t, pw, ph);
      ctx.clip();

      // Zero axis
      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, toPyV(0.5));
      ctx.lineTo(pad.l + pw, toPyV(0.5));
      ctx.moveTo(toPxU(0), pad.t);
      ctx.lineTo(toPxU(0), pad.t + ph);
      ctx.stroke();

      const steps = 240;
      const vFracToPlotV = (normVal) => 0.5 - normVal * (0.5 - yMargin);

      // v(t) in sky blue
      ctx.strokeStyle = curveColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = uMin + (uMax - uMin) * (s / steps);
        const ang = 2 * Math.PI * cycles * u + thetaV;
        const yVal = (vPeak * Math.sin(ang)) / vScale;
        const px = toPxU(u);
        const py = toPyV(vFracToPlotV(yVal));
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // i(t) in amber
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = uMin + (uMax - uMin) * (s / steps);
        const ang = 2 * Math.PI * cycles * u + thetaI;
        const yVal = (iPeak * Math.sin(ang)) / iScale;
        const px = toPxU(u);
        const py = toPyV(vFracToPlotV(yVal));
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      let hoverText = "";
      if (isHovering) {
        const uH = fromPxX(graphHover.x);
        const tMs = tAtU(uH);
        const baseAng = 2 * Math.PI * cycles * uH;
        const vInst = vPeak * Math.sin(baseAng + thetaV);
        const iInst = iPeak * Math.sin(baseAng + thetaI);
        const pyV = toPyV(vFracToPlotV(vInst / vScale));
        const pyI = toPyV(vFracToPlotV(iInst / iScale));
        drawCrosshair(graphHover.x, graphHover.y);
        drawDot(graphHover.x, pyV, curveColor, 4.5);
        drawDot(graphHover.x, pyI, currentColor, 4.5);
        const pinTag = graphHover.pinned ? " [Pinned]" : "";
        hoverText = ` ·${pinTag} t=<strong>${tMs.toFixed(2)} ms</strong>, v=<strong>${formatVoltageSmart(vInst)}</strong>, i=<strong>${formatCurrentSmart(iInst)}</strong>`;
      }
      ctx.restore();

      // Unclipped Time & Amplitude Ticks
      ctx.fillStyle = tickColor;
      ctx.font = "10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${tAtU(uMin).toFixed(1)} ms`, pad.l, pad.t + ph + 14);
      ctx.textAlign = "center";
      ctx.fillText(`${tAtU((uMin + uMax) / 2).toFixed(1)} ms`, pad.l + pw / 2, pad.t + ph + 14);
      ctx.textAlign = "right";
      ctx.fillText(`${tAtU(uMax).toFixed(1)} ms`, pad.l + pw, pad.t + ph + 14);
      ctx.fillText(`+${formatVoltageSmart(vPeak * valAtV(vMin))}`, pad.l - 4, pad.t + 8);
      ctx.fillText(formatVoltageSmart(vPeak * valAtV(vMaxPlot)), pad.l - 4, pad.t + ph);

      // Unclipped Legend (2 lines on narrow canvas, 1 line on wide canvas)
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      if (W < 360) {
        ctx.fillStyle = curveColor;
        ctx.fillText(`— v(t) (${formatVoltageSmart(vPeak)}p)`, pad.l, 12);
        ctx.fillStyle = currentColor;
        ctx.fillText(`— i(t) (${formatCurrentSmart(iPeak)}p)`, pad.l, 25);
      } else {
        ctx.fillStyle = curveColor;
        ctx.fillText(`— v(t) (${formatVoltageSmart(vPeak)}p)`, pad.l, 14);
        ctx.fillStyle = currentColor;
        ctx.fillText(`— i(t) (${formatCurrentSmart(iPeak)}p)`, pad.l + 135, 14);
      }

      targetReadout.innerHTML = `<strong>${comp.label}</strong>: ${formatVoltageSmart(vRms)} rms, ${formatCurrentSmart(iRms)} rms · <strong>f=${freq} Hz</strong>${hoverText}`;
      return;
    } else {
      // V-I Lissajous Curve
      const vScale = vPeak > 1e-12 ? vPeak : 1;
      const iScale = iPeak > 1e-12 ? iPeak : 1;
      const vAtU = (u) => (u - 0.5) * 2 * vScale / 0.85;
      const iAtV = (v) => (0.5 - v) * 2 * iScale / 0.85;
      const uOfVNorm = (vn) => 0.5 + vn * 0.425;
      const vOfINorm = (inorm) => 0.5 - inorm * 0.425;

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.l, pad.t, pw, ph);
      ctx.clip();

      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, toPyV(0.5));
      ctx.lineTo(pad.l + pw, toPyV(0.5));
      ctx.moveTo(toPxU(0.5), pad.t);
      ctx.lineTo(toPxU(0.5), pad.t + ph);
      ctx.stroke();

      const steps = 240;
      ctx.strokeStyle = lissajousColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const ang = (2 * Math.PI * s) / steps;
        const vn = (vPeak * Math.sin(ang + thetaV)) / vScale;
        const inorm = (iPeak * Math.sin(ang + thetaI)) / iScale;
        const px = toPxU(uOfVNorm(vn));
        const py = toPyV(vOfINorm(inorm));
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      let hoverText = "";
      if (isHovering) {
        let bestDist = Infinity;
        let bestPt = { px: 0, py: 0, vInst: 0, iInst: 0, deg: 0 };
        for (let s = 0; s < 360; s++) {
          const ang = (2 * Math.PI * s) / 360;
          const vInst = vPeak * Math.sin(ang + thetaV);
          const iInst = iPeak * Math.sin(ang + thetaI);
          const px = toPxU(uOfVNorm(vInst / vScale));
          const py = toPyV(vOfINorm(iInst / iScale));
          const d = Math.hypot(px - graphHover.x, py - graphHover.y);
          if (d < bestDist) {
            bestDist = d;
            bestPt = { px, py, vInst, iInst, deg: s };
          }
        }
        drawCrosshair(bestPt.px, bestPt.py);
        drawDot(bestPt.px, bestPt.py, lissajousColor, 5);
        const pinTag = graphHover.pinned ? " [Pinned]" : "";
        hoverText = ` ·${pinTag} θ=${bestPt.deg}°, v=<strong>${formatVoltageSmart(bestPt.vInst)}</strong>, i=<strong>${formatCurrentSmart(bestPt.iInst)}</strong>`;
      }
      ctx.restore();

      // Unclipped Ticks
      ctx.fillStyle = tickColor;
      ctx.font = "10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(formatVoltageSmart(vAtU(uMin)), pad.l, pad.t + ph + 14);
      ctx.textAlign = "right";
      ctx.fillText(formatVoltageSmart(vAtU(uMax)), pad.l + pw, pad.t + ph + 14);
      ctx.fillText(formatCurrentSmart(iAtV(vMin)), pad.l - 4, pad.t + 8);
      ctx.fillText(formatCurrentSmart(iAtV(vMaxPlot)), pad.l - 4, pad.t + ph);

      ctx.fillStyle = labelColor;
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`AC V–I Lissajous: ${comp.label} (Δθ = ${deltaDeg.toFixed(1)}°)`, pad.l, 14);

      targetReadout.innerHTML = `<strong>${comp.label}</strong>: ${formatVoltageSmart(vRms)} rms, ${formatCurrentSmart(iRms)} rms · Δθ=${deltaDeg.toFixed(1)}°${hoverText}`;
      return;
    }
  }

  function attachGraphInteraction(canvasEl) {
    let pointerDownPos = null;
    let dragStarted = false;
    let lastX = 0;
    let lastY = 0;

    canvasEl.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      dragStarted = false;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener("mousemove", (e) => {
      if (!pointerDownPos) return;
      if (!dragStarted) {
        if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) < 4) {
          return;
        }
        dragStarted = true;
        canvasEl.style.cursor = "grabbing";
      }
      const rect = canvasEl.getBoundingClientRect();
      const pad = getGraphPad(rect.width || 240);
      const pw = Math.max(40, rect.width - pad.l - pad.r);
      const ph = Math.max(40, rect.height - pad.t - pad.b);
      graphView.panX += ((e.clientX - lastX) * 0.65) / pw;
      graphView.panY += ((e.clientY - lastY) * 0.65) / ph;
      lastX = e.clientX;
      lastY = e.clientY;
      renderGraph();
    });

    window.addEventListener("mouseup", (e) => {
      if (!pointerDownPos) return;
      const wasClick = !dragStarted;
      pointerDownPos = null;
      dragStarted = false;
      canvasEl.style.cursor = "crosshair";

      if (wasClick) {
        const rect = canvasEl.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
          if (graphHover.pinned && graphHover.canvas === canvasEl) {
            graphHover.pinned = false;
          } else {
            graphHover.canvas = canvasEl;
            graphHover.x = lx;
            graphHover.y = ly;
            graphHover.pinned = true;
          }
          renderGraph();
        }
      }
    });

    canvasEl.addEventListener("mousemove", (e) => {
      if (pointerDownPos || graphHover.pinned) return;
      const rect = canvasEl.getBoundingClientRect();
      const targetX = e.clientX - rect.left;
      const targetY = e.clientY - rect.top;
      if (graphHover.canvas === canvasEl && graphHover.x !== null) {
        const gain = e.shiftKey ? 0.25 : 0.45;
        graphHover.x += (targetX - graphHover.x) * gain;
        graphHover.y += (targetY - graphHover.y) * gain;
      } else {
        graphHover.canvas = canvasEl;
        graphHover.x = targetX;
        graphHover.y = targetY;
      }
      renderGraph();
    });

    canvasEl.addEventListener("mouseleave", () => {
      if (!graphHover.pinned && graphHover.canvas === canvasEl) {
        graphHover.canvas = null;
        graphHover.x = null;
        graphHover.y = null;
        renderGraph();
      }
    });

    canvasEl.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = canvasEl.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const pad = getGraphPad(rect.width || 240);
        const pw = Math.max(40, rect.width - pad.l - pad.r);
        const ph = Math.max(40, rect.height - pad.t - pad.b);

        const u0 = ((mx - pad.l) / pw - 0.5 - graphView.panX) / graphView.zoom + 0.5;
        const v0 = ((my - pad.t) / ph - 0.5 - graphView.panY) / graphView.zoom + 0.5;
        const factor = e.deltaY < 0 ? 1.06 : 1 / 1.06;
        const newZoom = Math.max(0.5, Math.min(12, graphView.zoom * factor));
        graphView.panX = (mx - pad.l) / pw - 0.5 - (u0 - 0.5) * newZoom;
        graphView.panY = (my - pad.t) / ph - 0.5 - (v0 - 0.5) * newZoom;
        graphView.zoom = newZoom;
        renderGraph();
      },
      { passive: false }
    );
  }

  attachGraphInteraction(graphCanvas);
  attachGraphInteraction(graphFsCanvas);

  if (btnGraphReset) btnGraphReset.addEventListener("click", resetGraphView);
  if (btnFsGraphReset) btnFsGraphReset.addEventListener("click", resetGraphView);

  if (graphCycles) {
    graphCycles.addEventListener("change", () => {
      if (graphFsCycles) graphFsCycles.value = graphCycles.value;
      renderGraph();
    });
  }
  if (graphFsCycles) {
    graphFsCycles.addEventListener("change", () => {
      if (graphCycles) graphCycles.value = graphFsCycles.value;
      renderGraph();
    });
  }

  graphBranchSelect.addEventListener("change", () => {
    graphFsBranchSelect.value = graphBranchSelect.value;
    renderGraph();
  });
  graphAcMode.addEventListener("change", () => {
    graphFsAcMode.value = graphAcMode.value;
    const isTime = Boolean(editor.state.lastSolution?.isAC) && graphAcMode.value === "time";
    if (graphCyclesRow) graphCyclesRow.hidden = !isTime;
    if (graphFsCycles) graphFsCycles.hidden = !isTime;
    renderGraph();
  });
  graphFsBranchSelect.addEventListener("change", () => {
    graphBranchSelect.value = graphFsBranchSelect.value;
    renderGraph();
  });
  graphFsAcMode.addEventListener("change", () => {
    graphAcMode.value = graphFsAcMode.value;
    const isTime = Boolean(editor.state.lastSolution?.isAC) && graphAcMode.value === "time";
    if (graphCyclesRow) graphCyclesRow.hidden = !isTime;
    if (graphFsCycles) graphFsCycles.hidden = !isTime;
    renderGraph();
  });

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
      .map((n) => `${n.name}: ${formatVoltageSmart(n.voltage)}`)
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
  // Thevenin / Norton Equivalent & Maximum Power Transfer Analyzer
  // --------------------------------------------------------------------------
  function syncTheveninSelect() {
    if (!editor) return;
    const prev = theveninRlSelect.value;
    theveninRlSelect.innerHTML = `<option value="">— Choose Load Resistor (RL) —</option>`;
    for (const comp of editor.state.edges.values()) {
      if (comp.type !== "resistor") continue;
      const opt = document.createElement("option");
      opt.value = comp.label;
      opt.textContent = `${comp.label} (${comp.value} Ω)`;
      theveninRlSelect.appendChild(opt);
    }
    if (prev && Array.from(theveninRlSelect.options).some((o) => o.value === prev)) {
      theveninRlSelect.value = prev;
    } else {
      theveninRlSelect.value = "";
    }
  }

  function renderMaxPowerCurve(th) {
    if (!th || th.error || th.isIdealVoltagePort || th.isOpenPort || !Number.isFinite(th.rTh)) {
      lastTheveninResult = null;
      theveninCanvas.hidden = true;
      return;
    }

    lastTheveninResult = th;
    theveninCanvas.hidden = false;
    const W = 280;
    const H = 190;
    const dpr = window.devicePixelRatio || 1;
    theveninCanvas.width = Math.round(W * dpr);
    theveninCanvas.height = Math.round(H * dpr);
    const ctx = theveninCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = isLightTheme();
    const bg = isLight ? "#f8fafc" : "#0f172a";
    const gridColor = isLight ? "rgba(148, 163, 184, 0.45)" : "rgba(51, 65, 85, 0.45)";
    const axisColor = isLight ? "#64748b" : "#475569";
    const tickColor = isLight ? "#475569" : "#94a3b8";
    const curveColor = isLight ? "#0284c7" : "#38bdf8";
    const peakColor = isLight ? "#059669" : "#34d399";
    const peakGuideColor = isLight ? "rgba(5, 150, 105, 0.55)" : "rgba(52, 211, 153, 0.55)";
    const opColor = isLight ? "#d97706" : "#fde047";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const pad = { l: 44, r: 14, t: 24, b: 26 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const rMax = Math.max(3 * th.rTh, th.rLoad * 1.15, 1);
    const pPeak = Math.max(th.pMax, 1e-12);

    const toX = (r) => pad.l + (r / rMax) * pw;
    const toY = (p) => pad.t + ph - (p / (pPeak * 1.15)) * ph;

    // Gridlines
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const gx = pad.l + (pw * i) / 4;
      const gy = pad.t + (ph * i) / 4;
      ctx.moveTo(gx, pad.t);
      ctx.lineTo(gx, pad.t + ph);
      ctx.moveTo(pad.l, gy);
      ctx.lineTo(pad.l + pw, gy);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = axisColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(pad.l + pw, pad.t + ph);
    ctx.stroke();

    // P_L(R) curve
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const r = (rMax * i) / steps;
      const p = (th.vThMag * th.vThMag * r) / Math.pow(th.rTh + r, 2);
      const px = toX(r);
      const py = toY(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Peak marker (R_th, P_max)
    const pkX = toX(th.rTh);
    const pkY = toY(th.pMax);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = peakGuideColor;
    ctx.beginPath();
    ctx.moveTo(pkX, pad.t + ph);
    ctx.lineTo(pkX, pkY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = peakColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = peakColor;
    ctx.beginPath();
    ctx.arc(pkX, pkY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Operating point (R_L, P_L)
    const opX = toX(th.rLoad);
    const opY = toY(th.pLoad);
    ctx.save();
    ctx.shadowColor = opColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = opColor;
    ctx.beginPath();
    ctx.arc(opX, opY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Labels & legend
    ctx.fillStyle = tickColor;
    ctx.font = "10px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("0Ω", pad.l, pad.t + ph + 14);
    ctx.fillText(`${th.rTh.toFixed(1)}Ω`, pkX, pad.t + ph + 14);
    ctx.fillText(`${rMax.toFixed(0)}Ω`, pad.l + pw - 10, pad.t + ph + 14);
    ctx.textAlign = "right";
    ctx.fillText(formatPower(pPeak), pad.l - 4, pkY + 3);

    ctx.textAlign = "left";
    ctx.fillStyle = peakColor;
    ctx.fillText("● Pmax (Rth)", pad.l, 13);
    ctx.fillStyle = opColor;
    ctx.fillText("● Your RL", pad.l + 92, 13);
  }

  function runTheveninAnalysis() {
    const loadLabel = theveninRlSelect.value;
    if (!loadLabel) {
      theveninResult.innerHTML = `<div class="error-box">Please select which resistor is your Load Resistor (<strong>R<sub>L</sub></strong>) first.</div>`;
      theveninCanvas.hidden = true;
      showToast("Please choose a Load Resistor (RL) first", "error");
      return;
    }

    const th = window.CircuitSolver.computeTheveninNorton(
      editor.state.edges,
      editor.state.grounds,
      loadLabel
    );

    if (th.error) {
      theveninResult.innerHTML = `<div class="error-box">${th.error}</div>`;
      theveninCanvas.hidden = true;
      return;
    }

    const vStr = th.isAC
      ? `${formatVoltageSmart(th.vThMag)} ∠ ${th.vThPhaseDeg.toFixed(2)}°`
      : formatVoltageSmart(th.vTh);
    const iNStr = !Number.isFinite(th.iNMag)
      ? "∞ A (Ideal Voltage Port)"
      : th.isAC
      ? `${formatCurrentSmart(th.iNMag)} ∠ ${th.iNPhaseDeg.toFixed(2)}°`
      : formatCurrentSmart(th.iN);
    const rThStr = !Number.isFinite(th.rTh) ? "∞ Ω (Open Port)" : `${th.rTh.toFixed(4)} Ω`;
    const pMaxStr = !Number.isFinite(th.pMax) ? "∞ W" : formatPower(th.pMax);

    let note = "";
    if (th.isIdealVoltagePort) {
      note = `<div class="muted" style="margin-top:6px;">An ideal voltage source is directly across <strong>${th.loadLabel}</strong>, so R<sub>th</sub> = 0 Ω and short-circuit current is unbounded.</div>`;
    } else if (th.isOpenPort) {
      note = `<div class="muted" style="margin-top:6px;">Port across <strong>${th.loadLabel}</strong> has zero short-circuit current (open/balanced port).</div>`;
    } else {
      note = th.isMatched
        ? `<div class="quiz-pass" style="margin-top:6px;">✅ Maximum Power Transfer matched (R<sub>L</sub> ≈ R<sub>th</sub>)!</div>`
        : `<div class="muted" style="margin-top:6px;">Set <strong>${th.loadLabel} = ${th.rTh.toFixed(2)} Ω</strong> to achieve P<sub>max</sub>.</div>`;
    }

    theveninResult.innerHTML = `
      <div class="thevenin-grid">
        <div class="thevenin-card">
          <strong>Thevenin Equivalent</strong>
          <div>V<sub>th</sub>: ${vStr}</div>
          <div>R<sub>th</sub>: ${rThStr}</div>
        </div>
        <div class="thevenin-card">
          <strong>Norton Equivalent</strong>
          <div>I<sub>N</sub>: ${iNStr}</div>
          <div>R<sub>N</sub>: ${rThStr}</div>
        </div>
      </div>
      <div class="power-summary">
        <div>Selected Load: <strong>${th.loadLabel} = ${th.rLoad} Ω</strong></div>
        <div>Current P<sub>L</sub>: <strong>${formatPower(th.pLoad)}</strong></div>
        <div>Max Power P<sub>max</sub>: <span class="power-ok">${pMaxStr}</span></div>
      </div>
      ${note}
    `;

    renderMaxPowerCurve(th);
    showToast(`Computed Thevenin/Norton for ${loadLabel}`, "success");
  }

  document.getElementById("btn-compute-thevenin").addEventListener("click", runTheveninAnalysis);

  function activateLearningTab(tabName) {
    const targetId = `tab-${tabName}`;
    for (const b of document.querySelectorAll(".tab-btn")) {
      b.classList.toggle("active", b.dataset.tab === tabName);
    }
    for (const p of document.querySelectorAll(".tab-pane")) {
      p.classList.toggle("active", p.id === targetId);
    }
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
      activateLearningTab(tabBtn.dataset.tab);
      if (tabBtn.dataset.tab === "thevenin") syncTheveninSelect();
      if (tabBtn.dataset.tab === "graph") renderGraph();
    });
  }

  document.getElementById("btn-load-library").addEventListener("click", () => {
    const spec = COURSE_LIBRARY[Number(librarySelect.value)];
    if (!spec) return;
    editor.loadCircuitSpec(spec);
    quizFeedback.innerHTML = "";
    runSimulation(true);
    showToast(`Loaded ${spec.name}`, "success");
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

  document.getElementById("btn-zoom-in")?.addEventListener("click", () => editor.zoomIn());
  document.getElementById("btn-zoom-out")?.addEventListener("click", () => editor.zoomOut());
  document.getElementById("btn-zoom-reset")?.addEventListener("click", () => editor.resetView());
  document.getElementById("btn-hud-zoom-in").addEventListener("click", () => editor.zoomIn());
  document.getElementById("btn-hud-zoom-out").addEventListener("click", () => editor.zoomOut());
  document.getElementById("btn-hud-zoom-reset").addEventListener("click", () => editor.resetView());

  function syncPulseButtonUI() {
    btnPulseMode.classList.toggle("btn-primary", Boolean(editor.state.demoMode));
  }

  function runSimulation(silentToast = false) {
    const result = window.CircuitSolver.solveCircuit(editor.state.edges, editor.state.grounds);
    editor.setSolution(result);
    renderResults(result);
    if (learningPanel.classList.contains("learning-collapsed")) {
      toggleLearningPanel();
    }
    activateLearningTab("results");
    statusSolver.className = "status-badge";
    if (result.error) {
      statusSolver.classList.add("err");
      statusSolver.textContent = "Error";
      if (!silentToast) showToast("Circuit validation error", "error");
    } else {
      statusSolver.classList.add("ok");
      statusSolver.textContent = result.isAC ? `AC ${result.frequency} Hz Solved` : "DC Solved";
      if (!silentToast) {
        showToast(
          result.isAC ? `Circuit solved (AC ${result.frequency} Hz)` : "Circuit solved (DC)",
          "success"
        );
      }
    }
    if (!result.error && editor.state.demoMode && !result.isAC) {
      demoStepsCard.hidden = false;
      renderDemoSteps(0, result);
      startDemoStepSync();
    } else if (result.error || result.isAC) {
      demoStepsCard.hidden = true;
    }
  }

  function stopSimulation() {
    editor.setSolution(null);
    probeTooltip.hidden = true;
    demoStepsCard.hidden = true;
    statusSolver.className = "status-badge";
    statusSolver.textContent = "Ready";
    renderGraph();
  }

  document.getElementById("btn-run").addEventListener("click", () => runSimulation(false));

  btnHeatmap.addEventListener("click", () => {
    editor.state.heatmapMode = !editor.state.heatmapMode;
    btnHeatmap.classList.toggle("btn-primary", editor.state.heatmapMode);
    if (editor.state.heatmapMode && (!editor.state.lastSolution || editor.state.lastSolution.error)) {
      runSimulation();
    } else {
      editor.render();
    }
  });

  function setViGraphOpen(open) {
    if (open) {
      const topbarRect = document.querySelector(".topbar").getBoundingClientRect();
      graphFsModal.style.top = `${Math.ceil(topbarRect.bottom)}px`;
      graphFsModal.hidden = false;
      btnViGraph.classList.add("btn-primary");
      if (!editor.state.lastSolution || editor.state.lastSolution.error) {
        runSimulation();
      } else {
        renderGraph();
      }
    } else {
      graphFsModal.hidden = true;
      btnViGraph.classList.remove("btn-primary");
    }
  }

  btnViGraph.addEventListener("click", () => {
    setViGraphOpen(graphFsModal.hidden);
  });

  function toggleFocusMode() {
    const isFocus = workspaceEl.classList.toggle("focus-mode");
    btnFocus.classList.toggle("btn-primary", isFocus);
    editor.render();
  }

  btnFocus.addEventListener("click", toggleFocusMode);

  document.getElementById("btn-close-vi-graph").addEventListener("click", () => {
    setViGraphOpen(false);
  });

  btnPulseMode.addEventListener("click", () => {
    editor.state.demoMode = !editor.state.demoMode;
    editor.state.demoPaused = false;
    btnDemoPlay.textContent = "Pause";
    syncPulseButtonUI();

    const sol = editor.state.lastSolution;
    if (editor.state.demoMode) {
      if (!sol || sol.error) {
        runSimulation();
      } else if (!sol.isAC) {
        demoStepsCard.hidden = false;
        renderDemoSteps(0, sol);
        startDemoStepSync();
        editor.render();
      }
    } else {
      demoStepsCard.hidden = true;
      editor.render();
    }
  });

  document.getElementById("btn-clear").addEventListener("click", () => {
    editor.clearAll();
    syncPulseButtonUI();
    probeTooltip.hidden = true;
    demoStepsCard.hidden = true;
    statusSolver.className = "status-badge";
    statusSolver.textContent = "Ready";
    resultsContent.innerHTML = `<p class="muted">Build a circuit with a Ground and click <strong>Run</strong>.</p>`;
    mathContent.innerHTML = `<p class="muted">Run a circuit to inspect the live MNA matrix equation <code>A · x = z</code> and step-by-step solution.</p>`;
    quizTarget.innerHTML = "";
    quizFeedback.innerHTML = "";
    graphBranchSelect.innerHTML = "";
    syncTheveninSelect();
    theveninResult.innerHTML = `Choose a Load Resistor (R<sub>L</sub>) above and click <strong>Compute Thevenin / Norton</strong>.`;
    theveninCanvas.hidden = true;
    renderGraph();
  });

  document.getElementById("btn-example").addEventListener("click", () => {
    editor.loadSeriesExample();
    syncPulseButtonUI();
    if (!editor.state.demoMode) demoStepsCard.hidden = true;
    probeTooltip.hidden = true;
    quizFeedback.innerHTML = "";
    resultsContent.innerHTML = `<p class="muted">Example loaded (10V source, two 100Ω resistors, and a closed switch). Click <strong>Run</strong>.</p>`;
  });

  // --------------------------------------------------------------------------
  // Current Division Demo Mode (24V, 8-Resistor Circuit Puzzle)
  // --------------------------------------------------------------------------
  const CURRENT_DIVISION_DEMO = {
    demoMode: true,
    edges: [
      ["source", "1,2", "1,3", 24, { colorOverride: "#38bdf8" }],
      ["wire", "1,1", "1,2", 0, { colorOverride: "#34d399" }],
      ["wire", "1,3", "1,4", 0, { colorOverride: "#34d399" }],
      ["resistor", "1,1", "2,1", 3, { colorOverride: "#34d399" }],
      ["wire", "2,1", "3,1", 0, { colorOverride: "#34d399" }],
      // First split: 3Ω || 6Ω
      ["resistor", "3,1", "3,2", 3, { colorOverride: "#fb7185" }],
      ["resistor", "3,1", "4,1", 6, { colorOverride: "#a78bfa" }],
      // Center-right shorting bus (12.0 V) + shorted 3Ω + 3Ω branch (0 A)
      ["wire", "4,1", "4,2", 0, { colorOverride: "#a78bfa" }],
      ["wire", "4,2", "3,2", 0, { colorOverride: "#a78bfa" }],
      ["wire", "4,1", "5,1", 0, { colorOverride: "#475569" }],
      ["resistor", "5,1", "5,2", 3, { colorOverride: "#475569" }],
      ["resistor", "5,2", "5,3", 3, { colorOverride: "#475569" }],
      ["wire", "5,3", "4,3", 0, { colorOverride: "#475569" }],
      ["wire", "4,2", "4,3", 0, { colorOverride: "#f59e0b" }],
      // Second split: 4Ω || 4Ω
      ["resistor", "3,2", "3,3", 4, { colorOverride: "#38bdf8" }],
      ["wire", "3,3", "3,4", 0, { colorOverride: "#38bdf8" }],
      ["resistor", "4,3", "4,4", 4, { colorOverride: "#f59e0b" }],
      ["wire", "4,4", "3,4", 0, { colorOverride: "#f59e0b" }],
      // Return to '-'
      ["wire", "3,4", "2,4", 0, { colorOverride: "#34d399" }],
      ["resistor", "2,4", "1,4", 3, { colorOverride: "#34d399" }],
    ],
    grounds: ["1,4"],
  };

  function buildDynamicCalculationSteps(edges, solution) {
    if (!solution || solution.error) return [];

    // Step 1: Active nodes & shorted / 0A branches
    const nodeSummary = solution.nodeVoltages
      .map((n) => `${n.name} (${n.voltage.toFixed(2)}V)`)
      .join(", ");
    const zeroBranches = solution.branchCurrents
      .filter((b) => Math.abs(b.current) < 1e-6)
      .map((b) => b.label);
    const zeroStr = zeroBranches.length > 0 ? zeroBranches.join(", ") : "None";

    // Step 2: Sources & current-division junctions
    const sourcesList = solution.branchCurrents
      .filter((b) => b.type === "DC Source" || b.type === "DC Current Source")
      .map((b) => `${b.label} = <strong>${formatCurrentSmart(Math.abs(b.current))}</strong>`)
      .join(", ") || "—";

    const edgeFlows = window.CircuitRenderer.computeEdgeFlows(edges, solution);
    const outByDot = new Map();
    const inByDot = new Map();
    for (const [key, flow] of edgeFlows.entries()) {
      const mag = Math.abs(flow.current);
      if (mag < 1e-6) continue;
      const u = flow.current >= 0 ? flow.n1 : flow.n2;
      const v = flow.current >= 0 ? flow.n2 : flow.n1;
      const comp = edges.get(key);
      if (!outByDot.has(u)) outByDot.set(u, []);
      if (!inByDot.has(v)) inByDot.set(v, []);
      outByDot.get(u).push({ label: comp ? comp.label : key, mag });
      inByDot.get(v).push({ label: comp ? comp.label : key, mag });
    }

    const splits = [];
    for (const [dot, outs] of outByDot.entries()) {
      if (outs.length >= 2) {
        const ins = inByDot.get(dot) || [];
        const totalIn = ins.reduce((s, x) => s + x.mag, 0) || outs.reduce((s, x) => s + x.mag, 0);
        const nodeName = solution.nodeMap.get(dot) || dot;
        const parts = outs.map((o) => formatCurrentSmart(o.mag)).join(" + ");
        splits.push(`${nodeName}: ${formatCurrentSmart(totalIn)} → ${parts}`);
      }
    }
    const splitStr = splits.length > 0 ? splits.join("<br/>") : "Single series path (no splits).";

    // Step 3: Branch currents & voltage drops
    const powerInfo = buildPowerAnalysis(solution);
    const loadLines = powerInfo.rows
      .filter((r) => r.role === "Dissipated")
      .slice(0, 6)
      .map((r) => `${r.label}: ${formatCurrentSmart(r.current)} (ΔV=${formatVoltageSmart(r.vDrop)})`)
      .join(" · ") || "—";

    // Step 4: Power conservation
    return [
      {
        title: "Step 1: Nodes & 0A Branches",
        body: `0A branches: <strong>${zeroStr}</strong><br/>Nodes: ${nodeSummary}`,
      },
      {
        title: "Step 2: Sources & Current Splits",
        body: `Sources: ${sourcesList}<br/>${splitStr}`,
      },
      {
        title: "Step 3: Branch Currents & ΔV",
        body: loadLines,
      },
      {
        title: "Step 4: Power Conservation Check",
        body: `Supplied: <strong>${formatPower(powerInfo.totalSupplied)}</strong> · Dissipated: <strong>${formatPower(powerInfo.totalDissipated)}</strong><br/>Error: <span class="power-ok">${powerInfo.errorPct.toFixed(2)}%</span>`,
      },
    ];
  }

  function renderDemoSteps(activeIdx, solution) {
    const steps = buildDynamicCalculationSteps(editor.state.edges, solution || editor.state.lastSolution);
    demoStepsBody.innerHTML = steps
      .map(
        (s, i) => `
      <div class="demo-step ${i === activeIdx ? "active" : ""}">
        <strong>${s.title}</strong>
        <div>${s.body}</div>
      </div>`
      )
      .join("");
  }

  let demoStepTimer = null;
  function startDemoStepSync() {
    if (demoStepTimer) clearInterval(demoStepTimer);
    demoStepTimer = setInterval(() => {
      if (demoStepsCard.hidden || !editor.state.demoMode || !editor.state.lastSolution) {
        clearInterval(demoStepTimer);
        demoStepTimer = null;
        return;
      }
      const p = editor.state.demoCurrentPhase || 0;
      const idx = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3;
      const nodes = demoStepsBody.querySelectorAll(".demo-step");
      nodes.forEach((el, i) => el.classList.toggle("active", i === idx));
    }, 150);
  }

  document.getElementById("btn-current-demo").addEventListener("click", () => {
    // Keep the user's drawn circuit intact; only load the 24V fallback if grid is empty
    if (editor.state.edges.size === 0) {
      editor.loadCircuitSpec(CURRENT_DIVISION_DEMO);
    }
    editor.state.demoMode = true;
    editor.state.demoPaused = false;
    editor.state.demoFrozenPhase = 0;
    btnDemoPlay.textContent = "Pause";
    syncPulseButtonUI();
    runSimulation();
  });

  btnDemoPlay.addEventListener("click", () => {
    if (!editor.state.demoMode) return;
    if (editor.state.demoPaused) {
      editor.state.demoPaused = false;
      btnDemoPlay.textContent = "Pause";
    } else {
      editor.state.demoPaused = true;
      editor.state.demoFrozenPhase = editor.state.demoCurrentPhase || 0;
      btnDemoPlay.textContent = "Play";
    }
  });

  document.getElementById("btn-demo-replay").addEventListener("click", () => {
    editor.state.demoMode = true;
    editor.state.demoPaused = false;
    editor.state.demoFrozenPhase = 0;
    btnDemoPlay.textContent = "Pause";
    syncPulseButtonUI();
    runSimulation();
  });

  document.getElementById("btn-demo-close").addEventListener("click", () => {
    demoStepsCard.hidden = true;
    editor.state.demoMode = false;
    syncPulseButtonUI();
    editor.render();
  });

  // Theme Toggle (Light / Dark)
  if (btnTheme) {
    btnTheme.addEventListener("click", () => {
      const next = isLightTheme() ? "dark" : "light";
      applyTheme(next);
      editor.render();
      renderGraph();
      if (!theveninCanvas.hidden && lastTheveninResult) {
        renderMaxPowerCurve(lastTheveninResult);
      }
    });
  }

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
    if (e.key === "Escape") {
      if (!helpModal.hidden) {
        helpModal.hidden = true;
        return;
      }
      if (!graphFsModal.hidden) {
        setViGraphOpen(false);
        return;
      }
    }
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.code === "Space") {
      e.preventDefault(); // Prevent page scroll while holding Space to pan
    } else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      toggleFocusMode();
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
    if (!graphFsModal.hidden) {
      const topbarRect = document.querySelector(".topbar").getBoundingClientRect();
      graphFsModal.style.top = `${Math.ceil(topbarRect.bottom)}px`;
      renderGraph();
    }
  });

  let lastTestReport = null;

  document.getElementById("btn-tests").addEventListener("click", () => {
    const report = window.CircuitTests.runAll();
    lastTestReport = report;
    if (learningPanel.classList.contains("learning-collapsed")) {
      toggleLearningPanel();
    }
    activateLearningTab("results");
    const rows = report.results
      .map(
        (r, idx) => `
        <tr class="test-row" data-test-idx="${idx}" title="Click to load and simulate on grid">
          <td><strong style="color:${r.pass ? "#34d399" : "#ef4444"}">${r.pass ? "PASS" : "FAIL"}</strong></td>
          <td>
            <div><strong>${r.name}</strong></div>
            <div class="muted">Expected: ${r.expected}</div>
            <div class="muted">Simulated: ${r.simulated}</div>
            <div class="test-hint">Click to load &amp; simulate →</div>
          </td>
        </tr>`
      )
      .join("");

    resultsContent.innerHTML = `
      <div class="result-group">
        <h3>Self-Tests: ${report.passed} / ${report.total} Passed (Click any row to load)</h3>
        <table class="result-table">
          <thead><tr><th>Status</th><th>Case</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  });

  resultsContent.addEventListener("click", (e) => {
    const row = e.target.closest(".test-row");
    if (!row || !lastTestReport) return;
    const idx = Number(row.dataset.testIdx);
    const item = lastTestReport.results[idx];
    if (!item || !item.circuit) return;
    editor.loadTestCircuit(item.circuit);
    quizFeedback.innerHTML = "";
    probeTooltip.hidden = true;
    runSimulation(true);
    showToast(`Loaded Test #${idx + 1}`, "info");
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
    showToast("Saved circuit.json", "success");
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
        showToast(`Loaded ${file.name}`, "success");
      } catch (err) {
        resultsContent.innerHTML = `<div class="error-box">Failed to load JSON: ${err.message}</div>`;
        showToast("Failed to load JSON", "error");
      }
    };
    reader.readAsText(file);
    fileLoadInput.value = "";
  });

  // Export PNG
  document.getElementById("btn-export-png").addEventListener("click", () => {
    window.CircuitRenderer.exportPNG(canvas, "circuit-schematic.png");
    showToast("Exported circuit-schematic.png", "success");
  });
})();

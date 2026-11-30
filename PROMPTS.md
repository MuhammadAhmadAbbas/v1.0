# Prompt Log — DC Circuit Nodal Analyzer

A clean, phase-wise log of all project prompts, outcomes, and verified requirements.

---

## Prompt Index

| Phase | Title | Key Files |
| :--- | :--- | :--- |
| Phase 1 | 1.1 Initial Single-Page Grid & Nodal Analysis Prototype | `index.html`, `style.css`, `app.js` |
| Phase 1 | 1.2 Modularize App & Complete MNA Solver | `index.html`, `style.css`, `solver.js`, `app.js` |
| Phase 1 | 1.3 Circuit Validation & UI Error Highlighting | `solver.js`, `app.js`, `style.css` |
| Phase 2 | 2.1 Interactive HTML5 Canvas Schematic Editor & Dark-Mode Theme | `editor.js`, `renderer.js`, `solver.js`, `app.js`, `index.html`, `style.css` |
| Phase 2 | 2.2 Zoom In, Zoom Out & Pan Canvas Support | `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js` |
| Phase 2 | 2.3 Ideal DC Current Source, Ammeter & Voltmeter | `solver.js`, `renderer.js`, `editor.js`, `index.html`, `app.js` |
| Phase 2 | 2.4 Real-Time Simulation Animation & Live Switch Toggling | `renderer.js`, `editor.js`, `app.js` |
| Phase 3 | 3.1 Learning Lab Panel (Library, Check My Answer, & MNA Math Inspector) | `index.html`, `style.css`, `editor.js`, `app.js` |
| Phase 3 | 3.2 Power Table & Interactive Hover Probe | `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js` |
| Phase 3 | 3.3 Self-Test Suite (10 DC Test Circuits) | `tests.js`, `index.html`, `app.js` |
| Phase 4 | 4.1 UI Polish, Help Modal & Edge-Case Review | `index.html`, `style.css`, `renderer.js`, `editor.js`, `app.js` |
| Phase 4 | 4.2 Viva & Teacher Presentation Guides | `solver.js`, `index.html`, `style.css`, `renderer.js`, `editor.js`, `tests.js`, `app.js` |

---

## Phase 1: Core Architecture, MNA Solver & Validation

### 1.1 Initial Single-Page Grid & Nodal Analysis Prototype
- **Goal:** Build the initial plain HTML/CSS/JS schematic grid and nodal analysis solver supporting one DC source and two resistors in series.
- **Context / Files:** `index.html`, `style.css`, `app.js`
- **Prompt:**
  > Build a single-page web app in plain HTML, CSS and JavaScript. Show a grid where I can place a DC voltage source, resistors, a ground and wires, connect them, and set their values. Add a Run button that solves the circuit with nodal analysis and prints every node voltage and branch current. Start with the simplest version that works for one source and two resistors in series, and explain the code structure before writing it.
- **Outcome:** Built the initial plain HTML/CSS/JS app with an interactive 9×6 grid, component inspector, Union-Find wire merging, Modified Nodal Analysis solver, and **Load Series Example** button.

### 1.2 Modularize App & Complete MNA Solver
- **Goal:** Split the app into modular files and implement a well-commented Modified Nodal Analysis (MNA) solver that exposes raw matrix/vector outputs.
- **Context / Files:** `index.html`, `style.css`, `solver.js`, `app.js`
- **Prompt:**
  > Refactor the code into modular files: index.html, style.css, solver.js, and app.js. In solver.js, implement a complete Modified Nodal Analysis (MNA) solver (G * V = I extended for ideal DC voltage sources) using Gaussian elimination with partial pivoting.
  >
  > Merge connected wire segments into electrical nodes using BFS/Union-Find, assigning Ground as node 0.
  > Return every node voltage, every branch current (with sign/direction), and the raw A (conductance/MNA) matrix, z (RHS) vector, and x (solution) vector so we can inspect them later.
  > Keep the code well-commented so I can explain every step of the solver.
- **Outcome:** Extracted the solver into `solver.js` (`window.CircuitSolver`) with Union-Find node merging, MNA matrix stamping, Gauss-Jordan elimination with partial pivoting, and raw `A`, `z`, `x`, and `unknownLabels` outputs.

### 1.3 Circuit Validation & UI Error Highlighting
- **Goal:** Validate circuits before solving and highlight problematic components/nodes in the UI instead of crashing or outputting `NaN`/`Infinity`.
- **Context / Files:** `solver.js`, `app.js`, `style.css`
- **Prompt:**
  > Update solver.js to validate the circuit before solving and return clear, human-readable error messages (and highlight the problematic components/nodes in the UI) for these cases:
  >
  > Missing ground (no Ground component in the circuit).
  > Floating or disconnected nodes/components that have no closed path to ground.
  > Shorted voltage source (a voltage source connected directly across itself/ground, or two unequal voltage sources connected in parallel).
  > Zero-ohm or negative resistor values. Do not crash or output NaN/Infinity on invalid circuits.
- **Outcome:** Added pre-solve validation in `solver.js` (missing ground, invalid/non-positive resistors, self-shorted and parallel voltage sources, BFS + degree checks for floating/disconnected nodes, and finite-value guards) returning `errorEdges` and `errorNodes` for red UI highlighting.

---

## Phase 2: Interactive Canvas Editor, Components & Simulation Animation

### 2.1 Interactive HTML5 Canvas Schematic Editor & Dark-Mode Theme
- **Goal:** Upgrade the grid into an interactive HTML5 Canvas schematic editor with dark-mode engineering styling, switch support, Undo/Redo, and JSON/PNG export.
- **Context / Files:** `editor.js`, `renderer.js`, `solver.js`, `app.js`, `index.html`, `style.css`
- **Prompt:**
  > Build editor.js and renderer.js to upgrade the grid into an interactive HTML5 Canvas schematic editor with a clean dark-mode engineering theme:
  >
  > Components: DC Voltage Source (+ / - clearly marked), Resistor (zig-zag symbol), Wire, Ground, and Switch (open/closed).
  > Click-to-place on grid, drag to draw orthogonal wires, press R to rotate 90°, Delete/Backspace to delete selected component, and click a component to edit its value (V or Ω) or toggle a switch.
  > Add Undo/Redo (Ctrl+Z / Ctrl+Y) with a history stack, plus Save JSON, Load JSON, and Export PNG buttons.
- **Outcome:** Created `renderer.js` (HiDPI Canvas rendering, dark-mode theme, schematic symbols, node badges, PNG export) and `editor.js` (click-to-place, orthogonal wire dragging, `R` rotation, `Delete`/`Backspace`, `Ctrl+Z`/`Ctrl+Y` history stack, JSON save/load); updated `solver.js` for open/closed switches.

### 2.2 Zoom In, Zoom Out & Pan Canvas Support
- **Goal:** Add smooth camera zoom (`0.4x`–`3.0x`) and pan controls to the schematic canvas with accurate world/screen coordinate conversion.
- **Context / Files:** `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js`
- **Prompt:**
  > Update renderer.js and editor.js to add smooth Zoom In, Zoom Out, and Pan support on the schematic canvas:
  >
  > Camera Transform (zoom and panX, panY):
  > Support mouse wheel zoom centered on the mouse cursor position (clamped between 0.4x and 3.0x).
  > Add Zoom In (+), Zoom Out (-), and Reset View (100%) buttons in the top toolbar, along with a live zoom percentage indicator (e.g., 125%).
  > Support panning by dragging with the middle mouse button or holding Space + Left-Click drag (or a Pan tool toggle).
  > Accurate Coordinate Conversion:
  > Create helper functions screenToWorld(x, y) and worldToScreen(x, y) so placing components, drawing wires, selecting/hovering items, and snap-to-grid continue to work accurately at every zoom level.
  > Scale stroke widths, grid dots/lines, and labels cleanly so circuits remain sharp when zoomed in (support window.devicePixelRatio if not already enabled).
  >
  > Keep all existing editing, simulation, and animation features working without breaking mouse hit-testing.
- **Outcome:** Added `state.camera` (`zoom`, `panX`, `panY`), `screenToWorld`, `worldToScreen`, cursor-anchored wheel zoom, middle-mouse/`Space`+drag/Pan-tool panning, and zoom-scaled hit-testing in `editor.js`; applied camera transform on top of HiDPI scaling in `renderer.js`; added `+`, `−`, `Reset`, live `%` badge, and Pan tool in `index.html`, `style.css`, and `app.js`.

### 2.3 Ideal DC Current Source, Ammeter & Voltmeter
- **Goal:** Add Ideal DC Current Source, Ideal Ammeter (0 Ω), and Ideal Voltmeter (∞ Ω) to the MNA solver, canvas renderer, and schematic editor.
- **Context / Files:** `solver.js`, `renderer.js`, `editor.js`, `index.html`, `app.js`
- **Prompt:**
  > Add three new placeable components to both solver.js (MNA solver) and editor.js / renderer.js (schematic editor & canvas):
  >
  > Ideal DC Current Source:
  > Draw an IEC/IEEE circle symbol with a clear direction arrow showing conventional current flow (from − tail to + head) and an editable value in Amps / mA.
  > In solver.js, stamp it directly into the MNA right-hand-side I vector (-Is at the leaving node, +Is at the entering node).
  > Validation: if either terminal is floating or the current source has no closed return path, show a clear error (e.g., "Open-circuited current source") instead of NaN.
  > Ideal Ammeter (0 Ω, placed in series):
  > Draw a circle labeled A with + and − terminals.
  > In solver.js, model it as a 0 V ideal voltage source in MNA so it introduces zero voltage drop and directly solves for the exact branch current I_ammeter.
  > Display the live signed current reading (e.g., 6.00 mA) directly on/next to the ammeter when the simulation runs.
  > Ideal Voltmeter (∞ Ω, placed in parallel):
  > Draw a circle labeled V with + and − terminals.
  > In solver.js, model it as an open circuit (draws 0 A and does not affect the circuit), and compute its reading as V(+) - V(-) from the solved node voltages.
  > Display the live voltage reading (e.g., 6.00 V) directly on/next to the voltmeter when the simulation runs.
  > Validation: if either terminal is unconnected/floating, display --- or a clear warning.
  >
  > Keep all existing components (DC Voltage Source, Resistor, Wire, Ground, Switch), undo/redo, save/load, and error checks working
- **Outcome:** Added RHS `z` stamping and open-circuit validation for `current_source`, `0 V` MNA branch modeling for `ammeter`, and `∞ Ω` open-circuit node-difference readings (with `---` floating warning) for `voltmeter` in `solver.js`; added IEC/IEEE symbols, live readings, and tool/inspector support in `renderer.js`, `editor.js`, `index.html`, and `app.js`.

### 2.4 Real-Time Simulation Animation & Live Switch Toggling
- **Goal:** Animate conventional current flow along all wires and components, display live node voltages and branch currents, and support toggling switches mid-simulation.
- **Context / Files:** `renderer.js`, `editor.js`, `app.js`
- **Prompt:**
  > In renderer.js and app.js, add real-time simulation animation when the circuit is solved:
  >
  > Draw moving glowing dots along all wires and components showing conventional current direction (+ to -) and speed/size scaled logarithmically to current magnitude (so both mA and A are clearly visible).
  > Show live voltage labels at every node and current labels on every branch.
  > Allow clicking any Switch while the simulation is running to toggle it open/closed and immediately re-solve and update the animation without stopping.
- **Outcome:** Added `computeEdgeFlows` (post-order DFS KCL propagation across wires) and a `requestAnimationFrame` loop in `renderer.js` with logarithmically scaled glowing current dots, live node voltage badges, and branch current labels; added `onLiveSwitchToggle` in `editor.js` and `app.js` to re-solve and update the animation live.

---

## Phase 3: Learning Features, Power Analysis & Automated Testing

### 3.1 Learning Lab Panel (Library, Check My Answer, & MNA Math Inspector)
- **Goal:** Add a collapsible Learning Lab panel with prebuilt course circuits, a 1%-tolerance answer checker, and a live MNA matrix inspector.
- **Context / Files:** `index.html`, `style.css`, `editor.js`, `app.js`
- **Prompt:**
  > Add three cohesive learning features in a collapsible side panel:
  >
  > Course Circuit Library: A dropdown of 6–10 prebuilt circuits (Series, Parallel, Voltage Divider, Wheatstone Bridge, Multi-Source) that load directly onto the grid.
  > "Check My Answer" Mode: Lets the user enter their hand-calculated voltage for a selected node or current for a selected resistor, checks it within 1% tolerance, and shows ✅ Correct or ❌ Try Again with the true value.
  > Live MNA Matrix Inspector: A "Show Solver Math" tab that renders the exact G·V = I (MNA) matrix equations and step-by-step node voltages for the currently running circuit.
- **Outcome:** Added `loadCircuitSpec` in `editor.js` and built the collapsible **Learning Lab** card in `index.html`, `style.css`, and `app.js` with an 8-circuit Course Circuit Library, 1%-tolerance `Check My Answer` quiz mode, and `Show Solver Math` tab displaying `A · x = z` and step-by-step results.

### 3.2 Power Table & Interactive Hover Probe
- **Goal:** Add a live Power Analysis table verifying conservation of power and an interactive floating multimeter hover probe.
- **Context / Files:** `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js`
- **Prompt:**
  > Add a Power & Probe feature:
  >
  > A live Power Table listing each component, its voltage drop (V), current (mA/A), and power (mW/W via P = V * I). At the bottom, show Total Power Supplied vs. Total Power Dissipated to verify conservation of power (0.00% error).
  > An interactive Hover Probe: hovering the mouse over any wire or node displays a floating multimeter tooltip with its exact node voltage (relative to Ground) and branch current.
- **Outcome:** Exported `computeEdgeFlows` from `renderer.js`, added `buildPowerAnalysis` in `app.js` to display per-component `ΔV`, `I`, `P`, and `Total Supplied vs. Total Dissipated` (`0.00%` error), and wired `onHoverProbe` in `editor.js` + `#probe-tooltip` in `index.html`/`style.css`/`app.js`.

### 3.3 Self-Test Suite (10 DC Test Circuits)
- **Goal:** Create an automated self-test suite with 10 hand-calculated DC circuits and error cases runnable from the UI or console.
- **Context / Files:** `tests.js`, `index.html`, `app.js`
- **Prompt:**
  > Create a tests.js file (runnable from a "Run Self-Tests" button in the browser console or UI) containing 10 DC test circuits with known hand-calculated expected values:
  >
  > 12 V + two 1 kΩ resistors in series (6 mA)
  > Voltage divider (10 V, 2 kΩ + 3 kΩ → 6 V)
  > Parallel resistors (12 V across 3 Ω and 6 Ω → 4 A, 2 A, 6 A total)
  > Mixed series-parallel network
  > Balanced Wheatstone bridge (0 A across bridge resistor)
  > Unbalanced Wheatstone bridge
  > Two voltage sources in the same circuit (superposition case)
  > Circuit with an open switch (0 A) vs closed switch
  > Error test: missing ground
  > Error test: shorted voltage source Print PASS/FAIL for each with expected vs simulated values.
- **Outcome:** Created `tests.js` (`window.CircuitTests.runAll()`) with all 10 verified test cases and wired the **Run Self-Tests** button in `index.html` and `app.js` to print PASS/FAIL with expected vs. simulated values in both the console and Results panel.

---

## Phase 4: UI Polish, Documentation & Viva Preparation

### 4.1 UI Polish, Help Modal & Edge-Case Review
- **Goal:** Ensure responsive canvas resizing, add a keyboard shortcuts help modal with `Space` Run/Stop support, and harden UI edge cases without altering solver logic.
- **Context / Files:** `index.html`, `style.css`, `renderer.js`, `editor.js`, `app.js`
- **Prompt:**
  > Review all files for UI polish and edge cases: ensure the canvas resizes cleanly, keyboard shortcuts (R, Delete, Ctrl+Z, Space to Run/Stop) are listed in a small help modal, and no console errors appear when loading, clearing, or editing circuits. Keep all existing solver logic intact.
- **Outcome:** Added `min-width: 0; overflow: hidden;` on `.canvas-panel`, `window.resize` re-rendering, a `ctx.rect` fallback for `ctx.roundRect`, a **? Help** modal (`#help-modal`) with `Space` Run/Stop and `Esc` close support, and guards for `<select>` focus, empty quiz targets, and tooltip cleanup on Clear/Load.

### 4.2 Viva & Teacher Presentation Guides
- **Goal:** Document plain-English explanations of the MNA solver, likely viva questions, and every UI/module function for teacher presentation.
- **Context / Files:** `solver.js`, `index.html`, `style.css`, `renderer.js`, `editor.js`, `tests.js`, `app.js`
- **Prompt:**
  > read my solver.js file and prepare me for my 10-minute viva... / now with reference to the webpade we developed explain each and every component of the website all functions so that i can explain all the features to my teacher
- **Outcome:** Produced a structured viva walkthrough of `solver.js` (Union-Find node merging, MNA stamping, Gauss-Jordan partial pivoting, validation, and 5 Q&As) plus a full component-by-component and function-by-function presentation guide across all files.

---

## Project Requirements Verification

| Requirement | Status | Verified In |
| :--- | :---: | :--- |
| Plain HTML, CSS & JS modular architecture (no external frameworks) | ✅ | `index.html`, `style.css`, `solver.js`, `renderer.js`, `editor.js`, `tests.js`, `app.js` |
| Complete MNA solver ($Ax = z$) with Gauss-Jordan partial pivoting & raw outputs | ✅ | `solver.js` (`solveCircuit`, `gaussianElimination`) |
| Wire merging via Union-Find with Ground assigned as node `0` | ✅ | `solver.js` (`find`, `union`, `groundRoots`) |
| Pre-solve validation (missing ground, floating nodes, shorted/parallel sources, `R <= 0`) | ✅ | `solver.js` (`makeError`, BFS + degree check) |
| Interactive Dark-Mode HTML5 Canvas with HiDPI, Zoom (`0.4x–3.0x`) & Pan | ✅ | `renderer.js`, `editor.js` (`screenToWorld`, `worldToScreen`) |
| Components: Wire, Ground, Resistor, DC Voltage/Current Source, Switch, Ammeter, Voltmeter | ✅ | `solver.js`, `renderer.js`, `editor.js`, `index.html`, `app.js` |
| Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), Save/Load JSON, Export PNG, Rotate (`R`), Delete, Help Modal | ✅ | `editor.js`, `renderer.js`, `index.html`, `app.js` |
| Real-time logarithmic current-dot animation & live Switch toggling | ✅ | `renderer.js` (`computeEdgeFlows`, `requestAnimationFrame`), `editor.js`, `app.js` |
| Learning Lab (8-circuit Library, 1% Check My Answer, Live MNA Matrix Inspector) | ✅ | `index.html`, `style.css`, `editor.js`, `app.js` |
| Power Table ($P = V \cdot I$, 0.00% conservation check) & Hover Probe tooltip | ✅ | `app.js` (`buildPowerAnalysis`, `handleHoverProbe`), `renderer.js`, `editor.js` |
| 10-circuit Self-Test Suite with expected vs. simulated `PASS`/`FAIL` | ✅ | `tests.js` (`CircuitTests.runAll`), `app.js` |

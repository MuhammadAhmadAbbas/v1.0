# DC & AC Circuit Nodal Analyzer — Project Features & Viva Guide

A complete reference covering every feature, module, electrical model, and viva preparation topic for the **DC & AC Circuit Nodal Analyzer** web application.

---

## 1. Architecture & File Structure

The application is built in plain HTML, CSS, and JavaScript with zero external libraries or build tools:

| File | Role | Key Exports / Responsibilities |
| :--- | :--- | :--- |
| `index.html` | Layout & Structure | Top toolbar, component palette, `<canvas id="circuit-canvas">`, Inspector, Results, collapsible Learning Lab, and `#help-modal`. |
| `style.css` | Dark & Light Engineering UI | Slate/cyan dark theme (`#0b1120` / `#0f172a`) and `:root[data-theme="light"]` engineering-paper theme, compact 3-column grid, vertical right sidebar, and modal styles. |
| `solver.js` | MNA Circuit Solver | `window.CircuitSolver` (`solveCircuit`, `gaussianEliminationComplex`, `gaussianElimination`) — validates DC/AC/Op-Amp circuits, merges wires, assembles complex $Ax = z$, and solves for phasor/DC voltages & currents. |
| `renderer.js` | Canvas Renderer & Animator | `window.CircuitRenderer` (`render`, `exportPNG`, `computeEdgeFlows`) — HiDPI drawing, theme-aware palettes, smart non-overlapping 2-line labels, deduplicated node badges, camera zoom/pan, symbols (including Op-Amp), and DC/AC current animation. |
| `editor.js` | Interactive Schematic Editor | `window.CircuitEditor` (`createEditor`) — `screenToWorld`/`worldToScreen`, mouse/wheel/keyboard input, orthogonal wire dragging, 3-terminal Op-Amp placement, Undo/Redo, JSON save/load. |
| `tests.js` | Automated Self-Tests | `window.CircuitTests` (`runAll`) — 18 hand-calculated DC, AC, Op-Amp, and error validation tests. |
| `app.js` | Application Controller | Wires UI controls, Light/Dark theme toggle, Inspector, Results & Power Table, Hover Probe, Learning Lab (including interactive zoom/pan/hover V–I & Waveform Graph), and keyboard shortcuts. |

---

## 2. Important Features & Details

### A. Modified Nodal Analysis (MNA) Solver (`solver.js`)
- **Wire Merging (Union-Find):** Collapses all connected `wire` and closed `switch` segments into single electrical nodes using `find` (with path compression) and `union`. Ground-connected nodes are assigned index `0` (`GND`); remaining nodes are indexed `1..N` (`N1..Nn`).
- **Complex Phasor MNA System ($A \cdot x = z$):**
  - **Conductance block ($G$):** Resistors ($g = 1/R$) and open switches ($g = 10^{-10}\text{ S}$) are stamped with $+g$ on diagonals and $-g$ on off-diagonals.
  - **Voltage branches ($B, C, E$):** Ideal DC/AC voltage sources (`V_s ∠ θ`) and `0 V` ideal ammeters add an extra current unknown $I_k$ and enforce $V(n_+) - V(n_-) = \tilde{V}_s$.
  - **Ideal Op-Amps (`opamp`):** Each 3-terminal Op-Amp (`nPlus`, `nMinus`, `nOut`) adds an extra output-current unknown $I_{\text{out}}$ stamped into KCL at `nOut` (zero current enters `nPlus`/`nMinus`) and enforces the virtual-short constraint $V_+ - V_- = 0$.
  - **Current sources ($I$):** Ideal DC/AC current sources (`I_s ∠ θ`) stamp $-\tilde{I}_s$ at the leaving node (`n1`) and $+\tilde{I}_s$ at the entering node (`n2`) directly into the RHS vector $z$.
- **Linear Solver:** `gaussianEliminationComplex(A, b)` clones `[A | b]` and solves via complex Gauss-Jordan elimination with partial pivoting, preserving raw `A`, `z`, `x`, `A_complex`, `z_complex`, `x_complex`, and `unknownLabels`.

### B. Pre-Solve Validation & Error Highlighting (`solver.js`, `renderer.js`)
Before solving, `solveCircuit` catches invalid circuits and returns `errorEdges` and `errorNodes` to highlight offending parts in red:
1. **Missing Ground:** Requires at least one `Ground` (`0 V`) reference.
2. **Invalid Component Values:** Rejects resistors with `R <= 0` or non-finite values, and non-finite source values/phases.
3. **Mixed DC/AC & Frequency Mismatch:** Rejects mixing DC (`0 Hz`) with AC sources or mixing multiple AC frequencies in one phasor solve.
4. **Shorted / Parallel Voltage Branches:** Detects voltage sources or `0 V` ammeters with both terminals on the same node, or two voltage branches connected in parallel across the same node pair.
5. **Floating / Disconnected Nodes:** Runs BFS from `GND` (`0`) over conducting components to catch disconnected islands, and flags non-ground nodes with degree `1` (dangling open circuits / open-circuited current sources).
6. **Singularity & `NaN` Guards:** Rejects pivots `< 1e-12` and checks `Number.isFinite` on all outputs.

### C. Interactive Infinite HTML5 Canvas & EDA Studio UI (`editor.js`, `renderer.js`, `index.html`, `style.css`)
- **Infinite CAD Grid & HiDPI:** Unbounded integer grid `(x, y)` (`84px` cell spacing, `48px` padding in `editor.js`) with minor gridlines, 5-cell major gridlines, faint `(0, 0)` origin crosshair, centered empty-canvas hint, and crisp `window.devicePixelRatio` rendering across `minGx..maxGx`, `minGy..maxGy`.
- **Zoom, Pan & Floating HUD:**
  - Mouse-wheel zoom centered on the cursor (`0.4x` to `3.0x`).
  - Topbar zoom controls + floating bottom-right glassmorphic **Zoom HUD** (`− | 100% | + | Reset`).
  - Panning via **Middle-Mouse drag**, **`Space` + Left-Click drag**, or the **Pan Canvas** tool.
  - `screenToWorld(sx, sy)` and `worldToScreen(wx, wy)` keep hit-testing and grid snapping accurate at any zoom level.
- **EDA Studio Layout, Theme Toggle, Status Bar & Toasts:**
  - Single-row top toolbar with direct 1-click buttons (`Undo`, `Redo`, `▶ Run`, `Pulse Flow`, `Heatmap`, `V–I Graph`, `Current Division`, `Save`, `Load`, `PNG`, `Example`, `Self-Tests`, `Lab ▾`, `Clear`, `Focus`, `☀ Light / 🌙 Dark`, `?`), **Focus (`F`)** mode, 2-column categorized icon palette (**Tools**, **Sources**, **Elements & Meters**), maximized center grid, unified **Pinned Inspector + Vertical 5-Tab Analysis & Lab** (`Results`, `Library & Quiz`, `Solver Math`, `V–I Graph`, `Thevenin`), `28px` bottom **Status Bar**, vertical **KPI Summary Tiles**, and auto-fading **Toast Notifications** (`showToast`).
  - Smart non-overlapping 2-line component labels with background pills, deduplicated node voltage badges (`bestNodeKeyByName`), and automatic unit scaling (`mV`/`µV` and `mA`/`µA` for small values via `formatVoltageSmart`/`formatCurrentSmart` across all tables, badges, hover probes, graphs, and steps).
  - **Example** button (`loadSeriesExample`) loads a `12 V` DC source with two `1 kΩ` resistors (`6.00 V` midpoint, `6.00 mA` current).
- **Editing & History:**
  - Click-to-place on grid edges or dots; drag with **Wire** tool for L-shaped orthogonal wires.
  - `R` rotates placement by `90°` (and flips polarity on selected polarized components).
  - `Delete` / `Backspace` deletes the selected component.
  - **Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)** with up to 100 JSON state snapshots.
  - **Save JSON**, **Load JSON**, **Export PNG**, and **? Help** modal (`#help-modal`).

### D. Placeable Components (11 Total)
| Component | Symbol | Electrical Model |
| :--- | :--- | :--- |
| **Wire** | Solid line | `0 Ω` ideal short; merged by Union-Find. |
| **Ground** | 3-bar earth | Reference node `0` (`0 V`). |
| **Resistor** | Amber zig-zag | Conductance `g = 1 / R`. |
| **DC Voltage Source** | Long `+` / short `−` plates | MNA voltage constraint `V(n+) - V(n-) = Vs`. |
| **AC Voltage Source** | Circle with sine wave (`+` / `−`) | Complex phasor `Vs ∠ θ` at frequency `f` (Hz). |
| **DC Current Source** | Circle with arrow (`−` → `+`) | Stamped into RHS `z` (`-Is` leaving, `+Is` entering). |
| **AC Current Source** | Circle with sine wave + arrow | Complex phasor `Is ∠ θ` stamped into RHS `z`. |
| **Switch** | Lever contact (Closed / Open) | Closed = `0 Ω` short; Open = `1e10 Ω` air-gap. |
| **Ideal Ammeter** | Circle `A` (`+` / `−`) | Modeled as `0 V` source in MNA; reads exact signed `x[N + k]`. |
| **Ideal Voltmeter** | Circle `V` (`+` / `−`) | `∞ Ω` open circuit (draws `0 A`); reads `V(+) - V(-)`, or `---` if floating. |
| **Ideal Op-Amp** | Triangle (`+` / `−` / `Out`) | Virtual short `V(+) - V(-) = 0`, zero input current, `+I_out` stamped at `nOut`. |

### E. Real-Time Animation, Power Table & Hover Probe
- **Logarithmic DC & Oscillating AC Animation:** `computeEdgeFlows` propagates complex KCL currents `{ re, im }` across all wire trees via post-order DFS. For DC circuits, `requestAnimationFrame` animates glowing dots unidirectionally (`+` to `−`) with speed scaled by both logarithmic magnitude and relative current (`rel = |I| / iMax`) so small-current branches drift slowly and high-current branches flow briskly. For AC circuits, dots oscillate sinusoidally back and forth with phase `atan2(im, re)` and stroke amplitude scaled by `rel`.
- **Pulse Flow & Current Division Simulation (`computePulseSchedule`, `buildDynamicCalculationSteps`):** Toggling **Pulse Flow** or clicking **Simulate Current Division** collapses non-branching series chains into synchronized branch paths with longest-path topological levels (`0.12` cycles/sec) so parallel branches of different wire lengths always split and merge at the exact same instant, animated with glowing pulses and current pill badges (`2.4A`, `1.6A`, `0.8A`) alongside a 4-step **Calculation Steps** card (**Pause/Play**, **Replay**).
- **Live Switch Toggling:** Clicking any **Switch** while the simulation is running toggles it open/closed and immediately re-solves without stopping the animation.
- **Power Analysis Table (`buildPowerAnalysis`):** Lists each component's voltage drop (`ΔV`), current (`µA`/`mA`/`A`), and average real power ($P = \text{Re}(\tilde{V}\tilde{I}^*)$ in `µW`/`mW`/`W`), plus **Total Supplied**, **Total Dissipated**, and **Conservation Error (`0.00%`)**.
- **Hover Probe (`handleHoverProbe`):** Hovering over any solved node, wire, or component displays a floating multimeter tooltip (`#probe-tooltip`) with exact node voltage and branch current.
- **Voltage Heatmap & Resistor Thermal Glow (`#btn-heatmap`):** Maps node/wire voltages from `0 V` (cool blue `#38bdf8`) through cyan and amber to `Vmax` (hot red `#ef4444`), normalizes resistor power relative to `pMin..pMax` across a 4-stop thermal gradient (`powerToHeatmapColor` with scaled `2.4px–4.0px` stroke/glow and `P = I²R` label readout), and displays a `0V → Vmax` / `Cool → Hot (Resistor P = I²R)` legend.
- **Live Inspector Sliders (`#comp-slider`):** Synchronized range sliders (`1–10k Ω` / `0–50 V/A`) in the Inspector re-solve and animate the schematic, Heatmap, Power Table, and V–I Graph live on `input` while committing a single Undo snapshot on `change`.

### F. Learning Lab & Clickable Self-Test Suite
- **Course Circuit Library:** 12 prebuilt DC & AC circuits (Series, Voltage Divider, Parallel, Mixed Series-Parallel, Balanced & Unbalanced Wheatstone Bridges, Multi-Source Superposition, Switched Series, AC Voltage Divider, AC Current Parallel, Out-of-Phase AC Sources, and the 24 V 8-Resistor Current Division Puzzle).
- **Check My Answer Mode:** Verifies user-calculated node voltages or resistor currents within `1%` tolerance (`✅ Correct` / `❌ Try Again`).
- **Solver Math Tab:** Displays the live MNA matrix equation `A · x = z` and step-by-step solved values.
- **V–I & Waveform Graph Tab + Full-Screen Overlay (`renderGraphTo`, `#btn-vi-graph`):** Plots linear DC $V$–$I$ curves with a glowing $(V_{\text{op}}, I_{\text{op}})$ operating point, or AC time-domain $v(t)$ & $i(t)$ waveforms (`1`, `2`, `4`, or `8` cycles via `#graph-cycles`) and $V$–$I$ Lissajous curves in either the Learning Lab tab or the full-screen `#graph-fullscreen-modal` overlay, with gentle mouse-wheel zoom (`1.06x`), damped drag pan, **Reset View**, click-to-pin crosshair, and damped hover inspection (`Shift` for fine precision).
- **Thevenin / Norton & Max Power Transfer (`computeTheveninNorton`, `renderMaxPowerCurve`):** Requires explicit Load Resistor ($R_L$) selection via `#thevenin-rl-select` or **Use as $R_L$ → Thevenin** in the Resistor Inspector, solves $V_{\text{th}}$ (`1e12 Ω` probe) and $I_{\text{N}}$ (`0 V` ammeter), computes $R_{\text{th}}$ and $P_{\max}$, and plots $P_L(R)$ from $0$ to $3 R_{\text{th}}$.
- **Clickable Self-Test Suite (`tests.js`):** 18 hand-calculated DC, AC, Op-Amp (Inverting, Non-Inverting, Voltage Follower, Summing Amplifier), and error cases runnable via **Self-Tests** or `window.CircuitTests.runAll()`. Clicking any test row in the table loads that circuit onto the grid and simulates it live.

---

## 3. Viva Preparation Guide

### Part A: Explaining the Solver (`solver.js`) in 2 Minutes
1. **Node Merging:** Every grid dot is a vertex in a Union-Find structure. Wires and closed switches union their endpoints so connected segments collapse into one electrical node. Ground-connected roots become node `0` (`GND`), and all others become `N1..Nn`.
2. **Validation:** Before building matrices, the solver checks for a Ground, valid positive resistor values, self-shorted or parallel voltage branches, and floating/open nodes (using BFS from `GND` plus a degree-1 check).
3. **MNA Matrix Stamping:** We build an `(N + M) × (N + M)` system `A · x = z`, where `N` is active non-ground nodes and `M` is voltage branches (DC voltage sources + `0 V` ammeters). Resistors stamp `±1/R` into `G`, voltage branches stamp `±1` into `B`/`C` and `Vs` into `z`, and current sources stamp `∓Is` into `z`.
4. **Solving & Extracting:** `gaussianElimination` uses Gauss-Jordan elimination with partial pivoting (rejecting pivots `< 1e-12`). From `x`, we read node voltages directly, compute resistor currents via Ohm's law, negate `x[N + k]` for delivered DC source current, and read `x[N + k]` directly for ammeters.

### Part B: Explaining the Editor, Renderer & Power Analysis
- **Coordinate System:** Mouse events convert CSS pixels → logical canvas pixels → world coordinates via `screenToWorld(sx, sy)`. Hit-test tolerances divide by `camera.zoom` so clicking feels identical at `0.4x` and `3.0x`.
- **Wire Current Animation:** Because ideal wires have `0 V` drop, Ohm's law cannot find wire currents. Instead, `computeEdgeFlows` injects known component currents at each grid dot and runs a post-order DFS over wire trees to propagate exact KCL currents along every wire segment.
- **Conservation of Power:** `buildPowerAnalysis` sums power supplied by sources ($V \cdot I > 0$) and power dissipated by resistors/loads ($|V_1 - V_2| \cdot |I|$), verifying `0.00%` error.

---

### Part C: 10 Likely Viva Questions & Model Answers

1. **Why use Modified Nodal Analysis (MNA) instead of standard Nodal Analysis?**
   > Standard nodal analysis cannot directly represent an ideal voltage source or ideal ammeter because they have zero internal resistance ($G = \infty$). MNA adds one extra current unknown and one voltage constraint equation per voltage branch.

2. **Why is Ground (`node 0`) excluded from the matrix `A`?**
   > Ground is the `0 V` reference node. Excluding it removes a linearly dependent KCL equation and makes the MNA matrix invertible for valid circuits.

3. **How do you model an ideal Ammeter vs. an ideal Voltmeter in `solver.js`?**
   > An ideal Ammeter (`0 Ω`) is modeled as a `0 V` voltage source in MNA (`z[m] = 0`), so it causes zero voltage drop and `x[N + k]` directly gives its signed current. An ideal Voltmeter (`∞ Ω`) is excluded from `conductingComponents`, draws `0 A`, and reads `V(+) - V(-)`.

4. **How are DC Current Sources stamped into `A · x = z`?**
   > Our KCL equations sum currents *leaving* each node. A current source pushing `Is` from `n1` (`−` tail) to `n2` (`+` head) adds `+Is` leaving `n1` and `-Is` leaving `n2` on the LHS—so moving them to the RHS vector `z` subtracts `Is` at `n1` (`z[n1-1] -= Is`) and adds `Is` at `n2` (`z[n2-1] += Is`).

5. **How do you prevent `NaN` or `Infinity` on invalid circuits?**
   > Pre-solve checks catch missing ground, `R <= 0`, shorted/parallel voltage branches, and floating nodes (BFS + degree-1 check) before solving. Inside `gaussianElimination`, any pivot `< 1e-12` returns `null`, and `Number.isFinite` guards all results.

6. **How does your app know the current direction and magnitude along plain wires for animation?**
   > `computeEdgeFlows` in `renderer.js` records the net current entering each grid dot from resistors/sources/ammeters, then runs a post-order DFS over each wire-connected component so every wire segment carries the exact KCL-balanced current.

7. **Why did you scale the current-dot speed and size logarithmically?**
   > Circuit currents span orders of magnitude (from `µA`/`mA` to several `A`). Linear scaling would make `1 mA` dots appear frozen or `10 A` dots a blur; `Math.log10(|I| * 1e6)` keeps both clearly visible.

8. **How does cursor-centered zooming work in `editor.js`?**
   > Before updating `camera.zoom`, `setZoomAt` converts the cursor's screen position to world coordinates `(wx, wy)`. After clamping the new zoom (`0.4`–`3.0`), it updates `panX = sx - wx * newZoom` and `panY = sy - wy * newZoom` so `(wx, wy)` stays pinned under the cursor.

9. **How is Undo/Redo implemented?**
   > `editor.js` stores immutable JSON snapshots of `{ edges, grounds, nextId }` in a `history` array (up to 100 entries) with a `historyIndex` pointer, allowing instant `Ctrl+Z` / `Ctrl+Y` restoration.

10. **How do you verify that your solver is mathematically accurate?**
    > Two ways: (1) the **Power Analysis Table** checks `Total Power Supplied` vs. `Total Power Dissipated` (`0.00%` error), and (2) `tests.js` runs 14 hand-calculated DC and AC benchmark circuits (including out-of-phase `0°`/`90°` AC sources and error cases) comparing simulated values against exact analytical answers within `1e-6`.

11. **How does the solver handle AC sources with different phase angles (e.g., `0°` and `90°`)?**
    > Each AC source is converted from polar (`mag ∠ phase°`) to rectangular complex form `re + j·im` via `fromPolar`, and `gaussianEliminationComplex` solves $Ax = z$ in complex arithmetic so magnitudes and phase shifts (`atan2(im, re)`) are exact.

12. **How does the V–I & Waveform Graph work for DC vs. AC circuits?**
    > For DC circuits, `renderGraph` plots the linear $V$–$I$ characteristic ($I = V/R$ or source load line) and highlights the operating point $(V_{\text{op}}, I_{\text{op}})$. For AC circuits, it plots 2 cycles of $v(t) = \sqrt{2}V_{\text{rms}}\sin(2\pi f t + \theta_V)$ and $i(t) = \sqrt{2}I_{\text{rms}}\sin(2\pi f t + \theta_I)$, or switches to a $v(t)$ vs. $i(t)$ Lissajous curve.

13. **How do the Voltage Heatmap and Live Inspector Sliders work?**
    > `voltageToHeatmapColor` maps each node's solved voltage magnitude (`0..Vmax`) onto a blue-to-red gradient and scales resistor `shadowBlur` by $P / P_{\max}$ ($P = I^2 R$). Meanwhile, `#comp-slider` updates `comp.value` with `commitHistory = false` and re-runs `solveCircuit` on every `input` event, committing one clean Undo snapshot on `change`.

14. **How does the Thevenin / Norton analyzer compute $V_{\text{th}}$, $I_{\text{N}}$, and $R_{\text{th}}$?**
    > After the user explicitly selects Load Resistor $R_L$, `computeTheveninNorton` runs `solveCircuit` twice: first replacing $R_L$ with a `1e12 Ω` open-circuit probe to measure $V_{\text{th}} = V(n_1) - V(n_2)$, and second replacing $R_L$ with a `0 V` ideal ammeter to measure $I_{\text{N}} = I_{\text{sc}}$. Then $R_{\text{th}} = |V_{\text{th}}| / |I_{\text{N}}|$ and $P_{\max} = |V_{\text{th}}|^2 / (4 R_{\text{th}})$.

---

## 4. Simple Glossary of Web & Engineering Terms (Beginner-Friendly)

If someone is new to HTML, CSS, and web development, here is what each term in this project means in plain English:

- **UI (User Interface):** Everything the user sees and clicks on the screen—buttons, dropdowns, sliders, tables, and the drawing canvas.
- **EUI / EDA UI (Engineering / Electronic Design Automation User Interface):** A specialized UI designed for engineers and circuit designers (like CircuitLab or KiCad), featuring dark mode, schematic grids, zoom/pan, and live measurement readouts.
- **HTML (`index.html`):** The skeleton of the webpage. It creates the buttons, panels, dropdowns, and the `<canvas>` box, without styling or logic.
- **CSS (`style.css`):** The visual styling of the webpage—colors, dark-mode theme, spacing, borders, animations, and how panels arrange on desktop vs. laptop screens.
- **JavaScript / JS (`solver.js`, `renderer.js`, `editor.js`, `app.js`):** The programming language that runs inside the browser to make the page interactive—handling mouse clicks, solving circuit math, and drawing animations.
- **DOM (Document Object Model):** The live tree of HTML elements inside the browser that JavaScript reads and updates (e.g., changing a button's color or filling in the Results table).
- **HTML5 `<canvas>`:** A drawable pixel area in HTML where JavaScript draws the infinite grid, resistors, sources, graphs, and moving glowing current dots at 60 frames per second.
- **HiDPI / `devicePixelRatio`:** High-resolution screen scaling (used on Retina/4K displays) so lines and text on the canvas look razor-sharp instead of blurry.
- **JSON (JavaScript Object Notation):** A lightweight text format (`.json`) used here to save/load circuits and store Undo/Redo snapshots.
- **KPI Tiles:** Small summary cards at the top of Results showing key numbers at a glance (**Nodes**, **Total Power**, **Mode**).
- **Toast Notification:** A small pop-up pill message (bottom-right) that briefly confirms an action (like `"Saved circuit.json"`) and fades away automatically.
- **MNA (Modified Nodal Analysis):** The circuit-solving math method that writes KCL equations ($G \cdot V = I$) plus extra rows/columns for ideal voltage sources and ammeters.
- **Phasor:** A complex number (`magnitude ∠ angle°`) used in AC analysis to represent both the size and phase shift of a sine wave.
- **Union-Find & BFS:** Graph algorithms used in `solver.js`—Union-Find merges wire segments into single electrical nodes, and BFS (Breadth-First Search) checks that every component connects to Ground.

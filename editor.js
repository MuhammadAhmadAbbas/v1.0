/**
 * editor.js — Interactive Canvas Schematic Editor State, History, & Input
 *
 * Supports:
 *   - Click-to-place components on grid edges or dots (respecting R rotation)
 *   - Drag-to-draw orthogonal wire paths
 *   - R key to rotate 90° (or flip polarity of selected DC source)
 *   - Delete / Backspace to remove selected component
 *   - Undo / Redo (Ctrl+Z / Ctrl+Y) via immutable JSON snapshots
 *   - Save / Load JSON serialization
 */
(function (global) {
  "use strict";

  const CONFIG = {
    cols: 9,
    rows: 6,
    cellSize: 84,
    padding: 48,
    logicalWidth: 760,
    logicalHeight: 520,
  };

  function nodeKey(x, y) {
    return `${x},${y}`;
  }

  function parseNodeKey(key) {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  }

  function canonicalEdgeKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  function inBounds() {
    return true; // Infinite grid: all integer (x, y) coordinates are valid
  }

  const MIN_ZOOM = 0.4;
  const MAX_ZOOM = 3.0;

  function createEditor(canvas, callbacks) {
    const state = {
      tool: "select",
      orientation: 0, // 0, 90, 180, 270 degrees
      camera: { zoom: 1, panX: 0, panY: 0 },
      edges: new Map(),
      grounds: new Set(),
      selectedEdgeKey: null,
      lastSolution: null,
      errorEdges: new Set(),
      errorNodes: new Set(),
      hoverEdge: null,
      hoverNode: null,
      hoverOpAmp: null,
      wirePreview: null,
      demoMode: false,
      heatmapMode: false,
      demoPaused: false,
      demoFrozenPhase: 0,
      demoCurrentPhase: 0,
      nextId: { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1 },
    };

    const history = [];
    let historyIndex = -1;
    let dragStartNode = null;
    let dragAxisLock = null; // 'h' or 'v'
    let isPanning = false;
    let lastPanScreen = null;
    let spaceHeld = false;
    let spaceUsedForPan = false;

    function takeSnapshot() {
      return JSON.stringify({
        edges: Array.from(state.edges.entries()),
        grounds: Array.from(state.grounds),
        nextId: { ...state.nextId },
      });
    }

    function restoreSnapshot(jsonStr) {
      const snap = JSON.parse(jsonStr);
      state.edges = new Map(snap.edges);
      state.grounds = new Set(snap.grounds);
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, ...snap.nextId };
      if (state.selectedEdgeKey && !state.edges.has(state.selectedEdgeKey)) {
        state.selectedEdgeKey = null;
      }
      clearHighlights();
      notifyChange();
    }

    function pushHistory() {
      const snap = takeSnapshot();
      if (historyIndex >= 0 && history[historyIndex] === snap) return;
      history.splice(historyIndex + 1);
      history.push(snap);
      if (history.length > 100) history.shift();
      historyIndex = history.length - 1;
      callbacks.onHistoryChange(canUndo(), canRedo());
    }

    function canUndo() {
      return historyIndex > 0;
    }

    function canRedo() {
      return historyIndex < history.length - 1;
    }

    function undo() {
      if (!canUndo()) return;
      historyIndex -= 1;
      restoreSnapshot(history[historyIndex]);
      callbacks.onHistoryChange(canUndo(), canRedo());
    }

    function redo() {
      if (!canRedo()) return;
      historyIndex += 1;
      restoreSnapshot(history[historyIndex]);
      callbacks.onHistoryChange(canUndo(), canRedo());
    }

    function clearHighlights() {
      state.lastSolution = null;
      state.errorEdges.clear();
      state.errorNodes.clear();
    }

    function notifyChange() {
      global.CircuitRenderer.render(canvas, state, CONFIG);
      callbacks.onSelectionChange(
        state.selectedEdgeKey ? state.edges.get(state.selectedEdgeKey) : null
      );
      callbacks.onHistoryChange(canUndo(), canRedo());
    }

    // ----------------------------------------------------------------------
    // Camera & Coordinate Conversion Helpers
    // ----------------------------------------------------------------------
    function getScreenCoords(e) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = CONFIG.logicalWidth / rect.width;
      const scaleY = CONFIG.logicalHeight / rect.height;
      return {
        sx: (e.clientX - rect.left) * scaleX,
        sy: (e.clientY - rect.top) * scaleY,
      };
    }

    function screenToWorld(sx, sy) {
      return {
        x: (sx - state.camera.panX) / state.camera.zoom,
        y: (sy - state.camera.panY) / state.camera.zoom,
      };
    }

    function worldToScreen(wx, wy) {
      return {
        x: wx * state.camera.zoom + state.camera.panX,
        y: wy * state.camera.zoom + state.camera.panY,
      };
    }

    function setZoomAt(newZoom, anchorSx, anchorSy) {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
      const worldPt = screenToWorld(anchorSx, anchorSy);
      state.camera.zoom = clamped;
      state.camera.panX = anchorSx - worldPt.x * clamped;
      state.camera.panY = anchorSy - worldPt.y * clamped;
      if (callbacks.onCameraChange) callbacks.onCameraChange(state.camera);
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    function zoomIn() {
      setZoomAt(state.camera.zoom * 1.2, CONFIG.logicalWidth / 2, CONFIG.logicalHeight / 2);
    }

    function zoomOut() {
      setZoomAt(state.camera.zoom / 1.2, CONFIG.logicalWidth / 2, CONFIG.logicalHeight / 2);
    }

    function resetView() {
      state.camera = { zoom: 1, panX: 0, panY: 0 };
      if (callbacks.onCameraChange) callbacks.onCameraChange(state.camera);
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    function getLogicalCoords(e) {
      const { sx, sy } = getScreenCoords(e);
      const world = screenToWorld(sx, sy);
      return { px: world.x, py: world.y, sx, sy };
    }

    function findNearestDot(px, py, maxDist = 16) {
      const tol = maxDist / state.camera.zoom;
      const gx = Math.round((px - CONFIG.padding) / CONFIG.cellSize);
      const gy = Math.round((py - CONFIG.padding) / CONFIG.cellSize);
      if (!inBounds(gx, gy)) return null;
      const cx = CONFIG.padding + gx * CONFIG.cellSize;
      const cy = CONFIG.padding + gy * CONFIG.cellSize;
      if (Math.hypot(px - cx, py - cy) <= tol) {
        return nodeKey(gx, gy);
      }
      return null;
    }

    function findNearestEdge(px, py, maxDist = 20) {
      const tol = maxDist / state.camera.zoom;
      const fx = (px - CONFIG.padding) / CONFIG.cellSize;
      const fy = (py - CONFIG.padding) / CONFIG.cellSize;
      let best = null;
      let bestDist = tol;

      const check = (x1, y1, x2, y2) => {
        if (!inBounds(x1, y1) || !inBounds(x2, y2)) return;
        const p1x = CONFIG.padding + x1 * CONFIG.cellSize;
        const p1y = CONFIG.padding + y1 * CONFIG.cellSize;
        const p2x = CONFIG.padding + x2 * CONFIG.cellSize;
        const p2y = CONFIG.padding + y2 * CONFIG.cellSize;
        const dist = distToSegment(px, py, p1x, p1y, p2x, p2y);
        if (dist < bestDist) {
          bestDist = dist;
          best = { n1: nodeKey(x1, y1), n2: nodeKey(x2, y2) };
        }
      };

      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          check(ix + dx, iy + dy, ix + dx + 1, iy + dy);
          check(ix + dx, iy + dy, ix + dx, iy + dy + 1);
        }
      }
      return best;
    }

    function distToSegment(px, py, x1, y1, x2, y2) {
      const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      if (l2 === 0) return Math.hypot(px - x1, py - y1);
      let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
    }

    function opAmpFootprint(dotKey, orientation) {
      const { x, y } = parseNodeKey(dotKey);
      const ax = Math.max(0, Math.min(x, CONFIG.cols - 2));
      const ay = Math.max(0, Math.min(y, CONFIG.rows - 2));
      if (orientation === 90) {
        return {
          nPlus: nodeKey(ax + 1, ay),
          nMinus: nodeKey(ax, ay),
          nOut: nodeKey(ax + 1, ay + 1),
          orientation: 90,
        };
      }
      if (orientation === 180) {
        return {
          nPlus: nodeKey(ax + 1, ay + 1),
          nMinus: nodeKey(ax + 1, ay),
          nOut: nodeKey(ax, ay + 1),
          orientation: 180,
        };
      }
      if (orientation === 270) {
        return {
          nPlus: nodeKey(ax, ay + 1),
          nMinus: nodeKey(ax + 1, ay + 1),
          nOut: nodeKey(ax, ay),
          orientation: 270,
        };
      }
      return {
        nPlus: nodeKey(ax, ay),
        nMinus: nodeKey(ax, ay + 1),
        nOut: nodeKey(ax + 1, ay),
        orientation: 0,
      };
    }

    function findOpAmpAt(px, py) {
      let best = null;
      let bestDist = CONFIG.cellSize * 0.52;
      for (const comp of state.edges.values()) {
        if (comp.type !== "opamp") continue;
        const pts = [comp.nPlus, comp.nMinus, comp.nOut].map((k) => {
          const g = parseNodeKey(k);
          return {
            x: CONFIG.padding + g.x * CONFIG.cellSize,
            y: CONFIG.padding + g.y * CONFIG.cellSize,
          };
        });
        const cx = (pts[0].x + pts[1].x + pts[2].x) / 3;
        const cy = (pts[0].y + pts[1].y + pts[2].y) / 3;
        const d = Math.hypot(px - cx, py - cy);
        if (d < bestDist) {
          bestDist = d;
          best = comp;
        }
      }
      return best;
    }

    function placeOpAmp(dotKey) {
      const fp = opAmpFootprint(dotKey, state.orientation);
      const label = `U${state.nextId.U++}`;
      const key = `opamp|${label}`;
      const comp = {
        id: key,
        type: "opamp",
        n1: fp.nPlus,
        n2: fp.nOut,
        nPlus: fp.nPlus,
        nMinus: fp.nMinus,
        nOut: fp.nOut,
        orientation: fp.orientation,
        value: 1e6,
        label,
      };
      state.edges.set(key, comp);
      state.selectedEdgeKey = key;
      clearHighlights();
      pushHistory();
      notifyChange();
    }

    function orientedEdgeFromDot(dotKey) {
      const { x, y } = parseNodeKey(dotKey);
      const dirs = {
        0: [1, 0],
        90: [0, 1],
        180: [-1, 0],
        270: [0, -1],
      };
      const [dx, dy] = dirs[state.orientation];
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) return null;
      return { n1: dotKey, n2: nodeKey(nx, ny) };
    }

    function getPrefixAndDefault(type) {
      if (type === "resistor") return { prefix: "R", defaultValue: 100 };
      if (type === "source") return { prefix: "V", defaultValue: 10 };
      if (type === "ac_source") return { prefix: "ACV", defaultValue: 10, freq: 50, phase: 0 };
      if (type === "current_source") return { prefix: "I", defaultValue: 1 };
      if (type === "ac_current_source") return { prefix: "ACI", defaultValue: 1, freq: 50, phase: 0 };
      if (type === "ammeter") return { prefix: "A", defaultValue: 0 };
      if (type === "voltmeter") return { prefix: "VM", defaultValue: 0 };
      if (type === "switch") return { prefix: "SW", defaultValue: 0 };
      return { prefix: "W", defaultValue: 0 };
    }

    function placeComponent(n1, n2, type) {
      const key = canonicalEdgeKey(n1, n2);
      const { prefix, defaultValue, freq, phase } = getPrefixAndDefault(type);

      const comp = {
        id: key,
        type,
        n1,
        n2,
        value: defaultValue,
        label: `${prefix}${state.nextId[prefix]++}`,
      };
      if (type === "switch") comp.closed = true;
      if (freq !== undefined) comp.freq = freq;
      if (phase !== undefined) comp.phase = phase;

      state.edges.set(key, comp);
      state.selectedEdgeKey = key;
      clearHighlights();
      pushHistory();
      notifyChange();
    }



    function computeOrthogonalWire(startKey, endKey) {
      const a = parseNodeKey(startKey);
      const b = parseNodeKey(endKey);
      if (a.x === b.x && a.y === b.y) return [];

      const segments = [];
      const stepAlong = (x1, y1, x2, y2) => {
        let cx = x1;
        let cy = y1;
        while (cx !== x2) {
          const nx = cx + Math.sign(x2 - cx);
          segments.push({ n1: nodeKey(cx, cy), n2: nodeKey(nx, cy) });
          cx = nx;
        }
        while (cy !== y2) {
          const ny = cy + Math.sign(y2 - cy);
          segments.push({ n1: nodeKey(cx, cy), n2: nodeKey(cx, ny) });
          cy = ny;
        }
      };

      if (dragAxisLock === "v") {
        let cx = a.x;
        let cy = a.y;
        while (cy !== b.y) {
          const ny = cy + Math.sign(b.y - cy);
          segments.push({ n1: nodeKey(cx, cy), n2: nodeKey(cx, ny) });
          cy = ny;
        }
        while (cx !== b.x) {
          const nx = cx + Math.sign(b.x - cx);
          segments.push({ n1: nodeKey(cx, cy), n2: nodeKey(nx, cy) });
          cx = nx;
        }
      } else {
        stepAlong(a.x, a.y, b.x, b.y);
      }
      return segments;
    }

    // ----------------------------------------------------------------------
    // Mouse, Wheel & Keyboard Event Listeners
    // ----------------------------------------------------------------------
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const { sx, sy } = getScreenCoords(e);
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        setZoomAt(state.camera.zoom * factor, sx, sy);
      },
      { passive: false }
    );

    canvas.addEventListener("mousedown", (e) => {
      const { px, py, sx, sy } = getLogicalCoords(e);

      // Middle mouse button, Space+Left-Click, or Pan tool initiates canvas panning
      if (e.button === 1 || (e.button === 0 && (spaceHeld || state.tool === "pan"))) {
        e.preventDefault();
        isPanning = true;
        lastPanScreen = { sx, sy };
        if (spaceHeld) spaceUsedForPan = true;
        canvas.style.cursor = "grabbing";
        return;
      }

      if (e.button !== 0) return;

      const dot = findNearestDot(px, py);

      if (state.tool === "wire" && dot) {
        dragStartNode = dot;
        dragAxisLock = null;
        state.wirePreview = [];
        return;
      }

      if (state.tool === "ground" && dot) {
        if (state.grounds.has(dot)) state.grounds.delete(dot);
        else state.grounds.add(dot);
        clearHighlights();
        pushHistory();
        notifyChange();
        return;
      }

      if (state.tool === "delete") {
        const opHit = findOpAmpAt(px, py);
        if (opHit && state.edges.delete(opHit.id)) {
          if (state.selectedEdgeKey === opHit.id) state.selectedEdgeKey = null;
          clearHighlights();
          pushHistory();
          notifyChange();
          return;
        }
        if (dot && state.grounds.has(dot)) {
          state.grounds.delete(dot);
          clearHighlights();
          pushHistory();
          notifyChange();
          return;
        }
        const edge = findNearestEdge(px, py);
        if (edge) {
          const key = canonicalEdgeKey(edge.n1, edge.n2);
          if (state.edges.delete(key)) {
            if (state.selectedEdgeKey === key) state.selectedEdgeKey = null;
            clearHighlights();
            pushHistory();
            notifyChange();
          }
        }
        return;
      }

      if (state.tool === "select") {
        const opHit = findOpAmpAt(px, py);
        if (opHit) {
          state.selectedEdgeKey = opHit.id;
          notifyChange();
          return;
        }
        const edge = findNearestEdge(px, py);
        if (edge) {
          const key = canonicalEdgeKey(edge.n1, edge.n2);
          state.selectedEdgeKey = state.edges.has(key) ? key : null;
          // While simulation is running, clicking a Switch toggles it and re-solves live
          const comp = state.selectedEdgeKey ? state.edges.get(state.selectedEdgeKey) : null;
          if (comp && comp.type === "switch" && state.lastSolution) {
            comp.closed = comp.closed === false;
            pushHistory();
            if (callbacks.onLiveSwitchToggle) {
              callbacks.onLiveSwitchToggle();
              return;
            }
          }
        } else {
          state.selectedEdgeKey = null;
        }
        notifyChange();
        return;
      }

      if (state.tool === "opamp") {
        const anchor =
          dot ||
          nodeKey(
            Math.max(0, Math.min(CONFIG.cols - 2, Math.floor((px - CONFIG.padding) / CONFIG.cellSize))),
            Math.max(0, Math.min(CONFIG.rows - 2, Math.floor((py - CONFIG.padding) / CONFIG.cellSize)))
          );
        placeOpAmp(anchor);
        return;
      }

      // Click-to-place for Resistor, Source, Switch, or Wire (on edge)
      const edge = findNearestEdge(px, py);
      if (edge) {
        // Respect orientation flip (180 / 270) for DC Source polarity
        let n1 = edge.n1;
        let n2 = edge.n2;
        if (state.orientation === 180 || state.orientation === 270) {
          [n1, n2] = [n2, n1];
        }
        placeComponent(n1, n2, state.tool);
      } else if (dot) {
        const oriented = orientedEdgeFromDot(dot);
        if (oriented) {
          placeComponent(oriented.n1, oriented.n2, state.tool);
        }
      }
    });

    canvas.addEventListener("mousemove", (e) => {
      const { px, py, sx, sy } = getLogicalCoords(e);

      if (isPanning && lastPanScreen) {
        state.camera.panX += sx - lastPanScreen.sx;
        state.camera.panY += sy - lastPanScreen.sy;
        lastPanScreen = { sx, sy };
        if (callbacks.onHoverProbe) callbacks.onHoverProbe(null);
        global.CircuitRenderer.render(canvas, state, CONFIG);
        return;
      }

      const dot = findNearestDot(px, py);

      if (dragStartNode) {
        const targetDot =
          dot ||
          nodeKey(
            Math.round((px - CONFIG.padding) / CONFIG.cellSize),
            Math.round((py - CONFIG.padding) / CONFIG.cellSize)
          );
        const start = parseNodeKey(dragStartNode);
        const end = parseNodeKey(targetDot);
        if (!dragAxisLock && (start.x !== end.x || start.y !== end.y)) {
          dragAxisLock = Math.abs(end.y - start.y) > Math.abs(end.x - start.x) ? "v" : "h";
        }
        state.wirePreview = computeOrthogonalWire(dragStartNode, targetDot);
        state.hoverNode = targetDot;
        global.CircuitRenderer.render(canvas, state, CONFIG);
        return;
      }

      state.hoverNode = dot;
      if (state.tool === "opamp") {
        const anchor =
          dot ||
          nodeKey(
            Math.max(0, Math.min(CONFIG.cols - 2, Math.floor((px - CONFIG.padding) / CONFIG.cellSize))),
            Math.max(0, Math.min(CONFIG.rows - 2, Math.floor((py - CONFIG.padding) / CONFIG.cellSize)))
          );
        state.hoverOpAmp = opAmpFootprint(anchor, state.orientation);
        state.hoverEdge = null;
      } else {
        state.hoverOpAmp = null;
        state.hoverEdge = dot && state.tool === "wire" ? null : findNearestEdge(px, py);
      }
      if (callbacks.onHoverCoords) {
        const gx = Math.round((px - CONFIG.padding) / CONFIG.cellSize);
        const gy = Math.round((py - CONFIG.padding) / CONFIG.cellSize);
        callbacks.onHoverCoords({ gx, gy });
      }
      if (callbacks.onHoverProbe) {
        const edgeForProbe = findNearestEdge(px, py);
        callbacks.onHoverProbe({
          clientX: e.clientX,
          clientY: e.clientY,
          rect: canvas.getBoundingClientRect(),
          dot,
          edge: edgeForProbe,
        });
      }
      global.CircuitRenderer.render(canvas, state, CONFIG);
    });

    window.addEventListener("mouseup", () => {
      if (isPanning) {
        isPanning = false;
        lastPanScreen = null;
        canvas.style.cursor = state.tool === "pan" || spaceHeld ? "grab" : "crosshair";
        return;
      }

      if (!dragStartNode) return;
      const segments = state.wirePreview || [];
      dragStartNode = null;
      dragAxisLock = null;
      state.wirePreview = null;

      if (segments.length > 0) {
        for (const seg of segments) {
          const key = canonicalEdgeKey(seg.n1, seg.n2);
          if (!state.edges.has(key)) {
            state.edges.set(key, {
              id: key,
              type: "wire",
              n1: seg.n1,
              n2: seg.n2,
              value: 0,
              label: `W${state.nextId.W++}`,
            });
          }
        }
        clearHighlights();
        pushHistory();
      }
      notifyChange();
    });

    canvas.addEventListener("mouseleave", () => {
      state.hoverEdge = null;
      state.hoverNode = null;
      if (callbacks.onHoverCoords) callbacks.onHoverCoords(null);
      if (callbacks.onHoverProbe) callbacks.onHoverProbe(null);
      global.CircuitRenderer.render(canvas, state, CONFIG);
    });

    // Keyboard shortcuts: R (rotate 90°), Delete/Backspace, Ctrl+Z, Ctrl+Y, Space (pan hold)
    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        if (!spaceHeld) {
          spaceHeld = true;
          spaceUsedForPan = false;
          if (!isPanning) canvas.style.cursor = "grab";
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }

      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        state.orientation = (state.orientation + 90) % 360;
        callbacks.onOrientationChange(state.orientation);
        // Also flip polarity if a polarized component is currently selected
        if (state.selectedEdgeKey && state.edges.has(state.selectedEdgeKey)) {
          const comp = state.edges.get(state.selectedEdgeKey);
          if (comp.type === "opamp") {
            [comp.nPlus, comp.nMinus] = [comp.nMinus, comp.nPlus];
            comp.n1 = comp.nPlus;
            clearHighlights();
            pushHistory();
            notifyChange();
          } else if (
            comp.type === "source" ||
            comp.type === "ac_source" ||
            comp.type === "current_source" ||
            comp.type === "ac_current_source" ||
            comp.type === "ammeter" ||
            comp.type === "voltmeter"
          ) {
            [comp.n1, comp.n2] = [comp.n2, comp.n1];
            clearHighlights();
            pushHistory();
            notifyChange();
          }
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (state.selectedEdgeKey && state.edges.has(state.selectedEdgeKey)) {
          e.preventDefault();
          deleteSelected();
        }
      }
    });

    function deleteSelected() {
      if (!state.selectedEdgeKey) return;
      state.edges.delete(state.selectedEdgeKey);
      state.selectedEdgeKey = null;
      clearHighlights();
      pushHistory();
      notifyChange();
    }



    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") {
        spaceHeld = false;
        if (!isPanning) {
          canvas.style.cursor = state.tool === "pan" ? "grab" : "crosshair";
        }
      }
    });

    window.addEventListener("blur", () => {
      spaceHeld = false;
      isPanning = false;
      lastPanScreen = null;
    });

    function setTool(tool) {
      state.tool = tool;
      state.hoverEdge = null;
      canvas.style.cursor = tool === "pan" ? "grab" : "crosshair";
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    function updateSelectedValue(val, commitHistory = true) {
      if (!state.selectedEdgeKey || !state.edges.has(state.selectedEdgeKey)) return;
      const comp = state.edges.get(state.selectedEdgeKey);
      comp.value = val;
      if (commitHistory) {
        clearHighlights();
        pushHistory();
      }
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    function updateSelectedProps(patch) {
      if (!state.selectedEdgeKey || !state.edges.has(state.selectedEdgeKey)) return;
      const comp = state.edges.get(state.selectedEdgeKey);
      Object.assign(comp, patch);
      clearHighlights();
      pushHistory();
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    function flipSelectedSource() {
      if (!state.selectedEdgeKey || !state.edges.has(state.selectedEdgeKey)) return;
      const comp = state.edges.get(state.selectedEdgeKey);
      if (
        comp.type !== "source" &&
        comp.type !== "ac_source" &&
        comp.type !== "current_source" &&
        comp.type !== "ac_current_source" &&
        comp.type !== "ammeter" &&
        comp.type !== "voltmeter"
      ) {
        return;
      }
      [comp.n1, comp.n2] = [comp.n2, comp.n1];
      clearHighlights();
      pushHistory();
      notifyChange();
    }



    function toggleSelectedSwitch() {
      if (!state.selectedEdgeKey || !state.edges.has(state.selectedEdgeKey)) return;
      const comp = state.edges.get(state.selectedEdgeKey);
      if (comp.type !== "switch") return;
      const wasRunning = Boolean(state.lastSolution);
      comp.closed = comp.closed === false;
      pushHistory();
      if (wasRunning && callbacks.onLiveSwitchToggle) {
        callbacks.onLiveSwitchToggle();
        return;
      }
      clearHighlights();
      notifyChange();
    }

    function clearAll() {
      state.edges.clear();
      state.grounds.clear();
      state.selectedEdgeKey = null;
      state.demoMode = false;
      state.demoPaused = false;
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1 };
      clearHighlights();
      pushHistory();
      notifyChange();
    }



    function loadSeriesExample() {
      state.edges.clear();
      state.grounds.clear();
      state.selectedEdgeKey = null;
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1 };
      clearHighlights();

      const add = (type, a, b, value = 0) => {
        const prefix = type === "resistor" ? "R" : type === "source" ? "V" : type === "switch" ? "SW" : "W";
        const key = canonicalEdgeKey(a, b);
        const comp = {
          id: key,
          type,
          n1: a,
          n2: b,
          value,
          label: `${prefix}${state.nextId[prefix]++}`,
        };
        if (type === "switch") comp.closed = true;
        state.edges.set(key, comp);
      };

      add("source", "2,1", "2,2", 12);
      add("resistor", "2,1", "3,1", 1000);
      add("resistor", "3,1", "4,1", 1000);
      add("switch", "4,1", "4,2", 0);
      add("wire", "4,2", "3,2");
      add("wire", "3,2", "2,2");
      state.grounds.add("2,2");

      pushHistory();
      notifyChange();
    }


    function loadCircuitSpec(spec) {
      state.edges.clear();
      state.grounds.clear();
      state.selectedEdgeKey = null;
      if (spec.demoMode !== undefined) {
        state.demoMode = Boolean(spec.demoMode);
      }
      state.demoPaused = false;
      state.demoFrozenPhase = 0;
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1 };
      clearHighlights();

      for (const item of spec.edges) {
        const [type, a, b, value = 0, extra = true] = item;
        const { prefix } = getPrefixAndDefault(type);
        const key = canonicalEdgeKey(a, b);
        const comp = {
          id: key,
          type,
          n1: a,
          n2: b,
          value,
          label: `${prefix}${state.nextId[prefix]++}`,
        };
        if (type === "switch") comp.closed = typeof extra === "boolean" ? extra : true;
        if (typeof extra === "object" && extra !== null) {
          if (extra.freq !== undefined) comp.freq = extra.freq;
          if (extra.phase !== undefined) comp.phase = extra.phase;
          if (extra.colorOverride) comp.colorOverride = extra.colorOverride;
        } else if (type === "ac_source" || type === "ac_current_source") {
          comp.freq = 50;
          comp.phase = 0;
        }
        state.edges.set(key, comp);
      }

      for (const g of spec.grounds) {
        state.grounds.add(g);
      }

      pushHistory();
      notifyChange();
    }

    function loadTestCircuit(circuit) {
      state.edges.clear();
      state.grounds.clear();
      state.selectedEdgeKey = null;
      state.demoPaused = false;
      state.demoFrozenPhase = 0;
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1 };
      clearHighlights();

      for (const comp of circuit.edges) {
        state.edges.set(comp.id, { ...comp });
      }
      for (const g of circuit.grounds) {
        state.grounds.add(g);
      }

      // Reset camera so test circuits (starting around 0,0) are cleanly centered/visible
      state.camera = { zoom: 1, panX: 0, panY: 0 };
      if (callbacks.onCameraChange) callbacks.onCameraChange(state.camera);

      pushHistory();
      notifyChange();
    }



    function loadFromJSON(jsonText) {
      const data = JSON.parse(jsonText);
      if (!Array.isArray(data.edges) || !Array.isArray(data.grounds)) {
        throw new Error("Invalid circuit JSON format.");
      }
      state.edges = new Map(data.edges);
      state.grounds = new Set(data.grounds);
      state.nextId = { R: 1, V: 1, W: 1, SW: 1, I: 1, A: 1, VM: 1, ACV: 1, ACI: 1, U: 1, ...(data.nextId || {}) };
      state.selectedEdgeKey = null;
      clearHighlights();
      pushHistory();
      notifyChange();
    }



    function setSolution(result) {
      if (!result) {
        clearHighlights();
      } else if (result.error) {
        state.lastSolution = null;
        state.errorEdges = new Set(result.errorEdges || []);
        state.errorNodes = new Set(result.errorNodes || []);
      } else {
        state.lastSolution = result;
        state.errorEdges.clear();
        state.errorNodes.clear();
      }
      global.CircuitRenderer.render(canvas, state, CONFIG);
    }

    // Initialize history with empty state
    pushHistory();
    notifyChange();

    return {
      state,
      setTool,
      undo,
      redo,
      deleteSelected,
      updateSelectedValue,
      updateSelectedProps,
      flipSelectedSource,
      toggleSelectedSwitch,
      clearAll,
      loadSeriesExample,
      loadCircuitSpec,
      loadTestCircuit,
      loadFromJSON,
      toJSON: () => takeSnapshot(),
      setSolution,
      zoomIn,
      zoomOut,
      resetView,
      screenToWorld,
      worldToScreen,
      consumeSpacePan: () => {
        const used = spaceUsedForPan;
        spaceUsedForPan = false;
        return used;
      },
      render: () => global.CircuitRenderer.render(canvas, state, CONFIG),
    };
  }

  global.CircuitEditor = { createEditor };
})(typeof window !== "undefined" ? window : globalThis);

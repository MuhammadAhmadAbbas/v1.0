/**
 * tests.js — Self-Test Suite for Modified Nodal Analysis (MNA) Solver
 *
 * Contains 10 DC circuit test cases with hand-calculated expected values.
 * Can be run from the UI ("Run Self-Tests" button) or from the browser console:
 *   window.CircuitTests.runAll()
 */
(function (global) {
  "use strict";

  const TOL = 1e-6;

  function makeCircuit() {
    const edges = new Map();
    const grounds = new Set();

    const add = (type, n1, n2, value = 0, label = null, extra = {}) => {
      const key = n1 < n2 ? `${n1}|${n2}` : `${n2}|${n1}`;
      const prefix = type === "resistor" ? "R" : type === "source" ? "V" : "W";
      edges.set(key, {
        id: key,
        type,
        n1,
        n2,
        value,
        label: label || `${prefix}${edges.size + 1}`,
        ...extra,
      });
    };

    const addOpAmp = (nPlus, nMinus, nOut, label = "U1") => {
      const key = `opamp|${label}`;
      edges.set(key, {
        id: key,
        type: "opamp",
        n1: nPlus,
        n2: nOut,
        nPlus,
        nMinus,
        nOut,
        orientation: 0,
        value: 1e6,
        label,
      });
    };

    return { edges, grounds, add, addOpAmp };
  }

  function approx(actual, expected, tol = TOL) {
    return typeof actual === "number" && Number.isFinite(actual) && Math.abs(actual - expected) <= tol;
  }

  function getNodeVoltage(result, gridKey) {
    const name = result.nodeMap.get(gridKey);
    if (!name) return undefined;
    const entry = result.nodeVoltages.find((n) => n.name === name);
    return entry ? entry.voltage : undefined;
  }

  function getBranchCurrent(result, label) {
    const entry = result.branchCurrents.find((b) => b.label === label);
    return entry ? entry.current : undefined;
  }

  function snapshot(c) {
    return {
      edges: Array.from(c.edges.values()).map((e) => ({ ...e })),
      grounds: Array.from(c.grounds),
    };
  }

  function buildTests() {
    return [
      // ----------------------------------------------------------------------
      // 1. 12 V + two 1 kΩ resistors in series (6 mA)
      // ----------------------------------------------------------------------
      {
        name: "1. Series Circuit (12V + two 1kΩ → 6 mA)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 12, "V1");
          c.add("resistor", "0,0", "1,0", 1000, "R1");
          c.add("resistor", "1,0", "1,1", 1000, "R2");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vMid = getNodeVoltage(res, "1,0");
          const iR1 = getBranchCurrent(res, "R1");
          const iR2 = getBranchCurrent(res, "R2");
          const pass = !res.error && approx(vMid, 6) && approx(iR1, 0.006) && approx(iR2, 0.006);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(mid)=6.0000V, I(R1)=0.0060A, I(R2)=0.0060A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(mid)=${vMid?.toFixed(4)}V, I(R1)=${iR1?.toFixed(4)}A, I(R2)=${iR2?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 2. Voltage divider (10 V, 2 kΩ + 3 kΩ → 6 V)
      // ----------------------------------------------------------------------
      {
        name: "2. Voltage Divider (10V, 2kΩ + 3kΩ → 6V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 10, "V1");
          c.add("resistor", "0,0", "1,0", 2000, "R1");
          c.add("resistor", "1,0", "1,1", 3000, "R2");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "1,0");
          const iDiv = getBranchCurrent(res, "R1");
          const pass = !res.error && approx(vOut, 6) && approx(iDiv, 0.002);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(out)=6.0000V, I=0.0020A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(out)=${vOut?.toFixed(4)}V, I=${iDiv?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 3. Parallel resistors (12 V across 3 Ω and 6 Ω → 4 A, 2 A, 6 A total)
      // ----------------------------------------------------------------------
      {
        name: "3. Parallel Resistors (12V across 3Ω || 6Ω → 4A, 2A, 6A)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 12, "V1");
          c.add("wire", "0,0", "1,0");
          c.add("wire", "1,0", "2,0");
          c.add("resistor", "1,0", "1,1", 3, "R1");
          c.add("resistor", "2,0", "2,1", 6, "R2");
          c.add("wire", "2,1", "1,1");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const iR1 = getBranchCurrent(res, "R1");
          const iR2 = getBranchCurrent(res, "R2");
          const iV1 = getBranchCurrent(res, "V1");
          const pass = !res.error && approx(iR1, 4) && approx(iR2, 2) && approx(iV1, 6);

          return {
            pass,
            circuit: snapshot(c),
            expected: "I(R1)=4.0000A, I(R2)=2.0000A, I(V1)=6.0000A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `I(R1)=${iR1?.toFixed(4)}A, I(R2)=${iR2?.toFixed(4)}A, I(V1)=${iV1?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 4. Mixed series-parallel network (18V, R1=2Ω in series with 6Ω || 12Ω)
      // ----------------------------------------------------------------------
      {
        name: "4. Mixed Series-Parallel (18V, 2Ω + (6Ω || 12Ω))",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 18, "V1");
          c.add("resistor", "0,0", "1,0", 2, "R1");
          c.add("resistor", "1,0", "1,1", 6, "R2");
          c.add("wire", "1,0", "2,0");
          c.add("resistor", "2,0", "2,1", 12, "R3");
          c.add("wire", "2,1", "1,1");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vA = getNodeVoltage(res, "1,0");
          const iR1 = getBranchCurrent(res, "R1");
          const iR2 = getBranchCurrent(res, "R2");
          const iR3 = getBranchCurrent(res, "R3");
          const pass =
            !res.error &&
            approx(vA, 12) &&
            approx(iR1, 3) &&
            approx(iR2, 2) &&
            approx(iR3, 1);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(A)=12.0000V, I(R1)=3.0000A, I(R2)=2.0000A, I(R3)=1.0000A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(A)=${vA?.toFixed(4)}V, I(R1)=${iR1?.toFixed(4)}A, I(R2)=${iR2?.toFixed(4)}A, I(R3)=${iR3?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 5. Balanced Wheatstone bridge (0 A across bridge resistor)
      // ----------------------------------------------------------------------
      {
        name: "5. Balanced Wheatstone Bridge (0 A across bridge)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 10, "V1");
          c.add("wire", "0,1", "0,2");
          c.add("wire", "0,0", "1,0");
          c.add("wire", "1,0", "2,0");
          c.add("wire", "2,0", "3,0");
          c.add("resistor", "1,0", "1,1", 100, "R1");
          c.add("resistor", "1,1", "1,2", 200, "R2");
          c.add("resistor", "3,0", "3,1", 150, "R3");
          c.add("resistor", "3,1", "3,2", 300, "R4");
          c.add("resistor", "1,1", "2,1", 500, "Rb");
          c.add("wire", "2,1", "3,1");
          c.add("wire", "0,2", "1,2");
          c.add("wire", "1,2", "2,2");
          c.add("wire", "2,2", "3,2");
          c.grounds.add("0,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const iBridge = getBranchCurrent(res, "Rb");
          const pass = !res.error && approx(iBridge, 0);

          return {
            pass,
            circuit: snapshot(c),
            expected: "I(Rb)=0.0000A",
            simulated: res.error ? `ERROR: ${res.error}` : `I(Rb)=${iBridge?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 6. Unbalanced Wheatstone bridge (14V, R1=2, R2=4, R3=4, R4=2, Rb=2 → 1A)
      // ----------------------------------------------------------------------
      {
        name: "6. Unbalanced Wheatstone Bridge (14V → I(Rb)=1A)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 14, "V1");
          c.add("wire", "0,1", "0,2");
          c.add("wire", "0,0", "1,0");
          c.add("wire", "1,0", "2,0");
          c.add("wire", "2,0", "3,0");
          c.add("resistor", "1,0", "1,1", 2, "R1");
          c.add("resistor", "1,1", "1,2", 4, "R2");
          c.add("resistor", "3,0", "3,1", 4, "R3");
          c.add("resistor", "3,1", "3,2", 2, "R4");
          c.add("resistor", "1,1", "2,1", 2, "Rb");
          c.add("wire", "2,1", "3,1");
          c.add("wire", "0,2", "1,2");
          c.add("wire", "1,2", "2,2");
          c.add("wire", "2,2", "3,2");
          c.grounds.add("0,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vA = getNodeVoltage(res, "1,1");
          const vB = getNodeVoltage(res, "3,1");
          const iBridge = getBranchCurrent(res, "Rb");
          const pass = !res.error && approx(vA, 8) && approx(vB, 6) && approx(iBridge, 1);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(A)=8.0000V, V(B)=6.0000V, I(Rb)=1.0000A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(A)=${vA?.toFixed(4)}V, V(B)=${vB?.toFixed(4)}V, I(Rb)=${iBridge?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 7. Two voltage sources in the same circuit (superposition case)
      // ----------------------------------------------------------------------
      {
        name: "7. Two Voltage Sources (Superposition: 12V & 6V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 12, "V1");
          c.add("resistor", "0,0", "1,0", 4, "R1");
          c.add("resistor", "1,0", "1,1", 4, "R2");
          c.add("resistor", "1,0", "2,0", 2, "R3");
          c.add("source", "2,0", "2,1", 6, "V2");
          c.add("wire", "0,1", "1,1");
          c.add("wire", "1,1", "2,1");
          c.grounds.add("1,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vA = getNodeVoltage(res, "1,0");
          const iR1 = getBranchCurrent(res, "R1");
          const iR2 = getBranchCurrent(res, "R2");
          const iR3 = getBranchCurrent(res, "R3");
          const pass =
            !res.error &&
            approx(vA, 6) &&
            approx(iR1, 1.5) &&
            approx(iR2, 1.5) &&
            approx(iR3, 0);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(A)=6.0000V, I(R1)=1.5000A, I(R2)=1.5000A, I(R3)=0.0000A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(A)=${vA?.toFixed(4)}V, I(R1)=${iR1?.toFixed(4)}A, I(R2)=${iR2?.toFixed(4)}A, I(R3)=${iR3?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 8. Circuit with an open switch (0 A) vs closed switch (0.1 A)
      // ----------------------------------------------------------------------
      {
        name: "8. Open Switch (0 A) vs Closed Switch (0.1 A)",
        run() {
          const openC = makeCircuit();
          openC.add("source", "0,0", "0,1", 10, "V1");
          openC.add("resistor", "0,0", "1,0", 100, "R1");
          openC.add("switch", "1,0", "1,1", 0, "SW1", { closed: false });
          openC.add("wire", "1,1", "0,1");
          openC.grounds.add("0,1");

          const closedC = makeCircuit();
          closedC.add("source", "0,0", "0,1", 10, "V1");
          closedC.add("resistor", "0,0", "1,0", 100, "R1");
          closedC.add("switch", "1,0", "1,1", 0, "SW1", { closed: true });
          closedC.add("wire", "1,1", "0,1");
          closedC.grounds.add("0,1");

          const resOpen = global.CircuitSolver.solveCircuit(openC.edges, openC.grounds);
          const resClosed = global.CircuitSolver.solveCircuit(closedC.edges, closedC.grounds);
          const iOpen = getBranchCurrent(resOpen, "R1");
          const iClosed = getBranchCurrent(resClosed, "R1");

          const pass =
            !resOpen.error &&
            !resClosed.error &&
            approx(iOpen, 0, 1e-6) &&
            approx(iClosed, 0.1);

          return {
            pass,
            circuit: snapshot(closedC),
            expected: "I(open)=0.0000A, I(closed)=0.1000A",
            simulated:
              resOpen.error || resClosed.error
                ? `ERROR: ${resOpen.error || resClosed.error}`
                : `I(open)=${iOpen?.toFixed(6)}A, I(closed)=${iClosed?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 9. Error test: missing ground
      // ----------------------------------------------------------------------
      {
        name: "9. Error Test: Missing Ground",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 10, "V1");
          c.add("resistor", "0,0", "1,0", 100, "R1");
          c.add("wire", "1,0", "1,1");
          c.add("wire", "1,1", "0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const pass = Boolean(res.error && /ground/i.test(res.error));

          return {
            pass,
            circuit: snapshot(c),
            expected: "Error mentioning Missing Ground",
            simulated: res.error ? `ERROR: ${res.error}` : "Solved unexpectedly (no error)",
          };
        },
      },

      // ----------------------------------------------------------------------
      // 10. Error test: shorted voltage source
      // ----------------------------------------------------------------------
      {
        name: "10. Error Test: Shorted Voltage Source",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 10, "V1");
          c.add("wire", "0,0", "1,0");
          c.add("wire", "1,0", "1,1");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const pass = Boolean(res.error && /shorted/i.test(res.error));

          return {
            pass,
            circuit: snapshot(c),
            expected: "Error mentioning Shorted voltage source",
            simulated: res.error ? `ERROR: ${res.error}` : "Solved unexpectedly (no error)",
          };
        },
      },

      // ----------------------------------------------------------------------
      // 11. AC Voltage Divider (10 V ∠ 0°, 50 Hz, 2 kΩ + 3 kΩ → 6 V ∠ 0°)
      // ----------------------------------------------------------------------
      {
        name: "11. AC Voltage Divider (10V∠0°, 2kΩ + 3kΩ → 6V∠0°)",
        run() {
          const c = makeCircuit();
          c.add("ac_source", "0,0", "0,1", 10, "ACV1", { freq: 50, phase: 0 });
          c.add("resistor", "0,0", "1,0", 2000, "R1");
          c.add("resistor", "1,0", "1,1", 3000, "R2");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "1,0");
          const iR1 = getBranchCurrent(res, "R1");
          const pass = !res.error && res.isAC && approx(vOut, 6) && approx(iR1, 0.002);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(out)=6.0000V∠0°, I(R1)=0.0020A∠0°",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(out)=${vOut?.toFixed(4)}V, I(R1)=${iR1?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 12. AC Current Source with Parallel Resistors (2 A ∠ 0°, 3 Ω || 6 Ω)
      // ----------------------------------------------------------------------
      {
        name: "12. AC Current Source Parallel (2A∠0°, 3Ω || 6Ω → 1.333A, 0.667A)",
        run() {
          const c = makeCircuit();
          // '-' tail at GND (0,1), '+' head at top rail (0,0)
          c.add("ac_current_source", "0,1", "0,0", 2, "ACI1", { freq: 50, phase: 0 });
          c.add("wire", "0,0", "1,0");
          c.add("wire", "1,0", "2,0");
          c.add("resistor", "1,0", "1,1", 3, "R1");
          c.add("resistor", "2,0", "2,1", 6, "R2");
          c.add("wire", "2,1", "1,1");
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vTop = getNodeVoltage(res, "1,0");
          const iR1 = getBranchCurrent(res, "R1");
          const iR2 = getBranchCurrent(res, "R2");
          const pass =
            !res.error &&
            res.isAC &&
            approx(vTop, 4) &&
            approx(iR1, 4 / 3) &&
            approx(iR2, 2 / 3);

          return {
            pass,
            circuit: snapshot(c),
            expected: "V(top)=4.0000V, I(R1)=1.3333A, I(R2)=0.6667A",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(top)=${vTop?.toFixed(4)}V, I(R1)=${iR1?.toFixed(4)}A, I(R2)=${iR2?.toFixed(4)}A`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 13. Two Out-of-Phase AC Voltage Sources (10V∠0° & 10V∠90°, 10Ω + 10Ω)
      // ----------------------------------------------------------------------
      {
        name: "13. Out-of-Phase AC Sources (10V∠0° & 10V∠90° → 7.0711V∠45°)",
        run() {
          const c = makeCircuit();
          c.add("ac_source", "0,0", "0,1", 10, "ACV1", { freq: 50, phase: 0 });
          c.add("resistor", "0,0", "1,0", 10, "R1");
          c.add("resistor", "1,0", "2,0", 10, "R2");
          c.add("ac_source", "2,0", "2,1", 10, "ACV2", { freq: 50, phase: 90 });
          c.add("wire", "0,1", "1,1");
          c.add("wire", "1,1", "2,1");
          c.grounds.add("1,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const midName = res.nodeMap?.get("1,0");
          const midNode = res.nodeVoltages?.find((n) => n.name === midName);
          const expectedMag = 5 * Math.SQRT2; // 7.0710678 V
          const pass =
            !res.error &&
            res.isAC &&
            midNode &&
            approx(midNode.mag, expectedMag) &&
            approx(midNode.phaseDeg, 45);

          return {
            pass,
            circuit: snapshot(c),
            expected: `V(mid)=${expectedMag.toFixed(4)}V ∠ 45.00°`,
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `V(mid)=${midNode?.mag.toFixed(4)}V ∠ ${midNode?.phaseDeg.toFixed(2)}°`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 14. Error Test: Mixing DC and AC Sources
      // ----------------------------------------------------------------------
      {
        name: "14. Error Test: Mixing DC and AC Sources",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 10, "V1");
          c.add("resistor", "0,0", "1,0", 10, "R1");
          c.add("ac_source", "1,0", "1,1", 10, "ACV1", { freq: 50, phase: 0 });
          c.add("wire", "1,1", "0,1");
          c.grounds.add("0,1");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const pass = Boolean(res.error && /mix/i.test(res.error));

          return {
            pass,
            circuit: snapshot(c),
            expected: "Error preventing mixed DC & AC sources",
            simulated: res.error ? `ERROR: ${res.error}` : "Solved unexpectedly (no error)",
          };
        },
      },

      // ----------------------------------------------------------------------
      // 15. Op-Amp Inverting Amplifier (Vin=2V, Rin=1kΩ, Rf=5kΩ -> Vout=-10V)
      // ----------------------------------------------------------------------
      {
        name: "15. Op-Amp Inverting Amplifier (Vout = -10.00V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,1", "0,2", 2, "V1");
          c.add("resistor", "0,1", "1,1", 1000, "Rin");
          c.addOpAmp("1,2", "1,1", "2,1", "U1");
          c.add("wire", "0,2", "1,2");
          c.add("wire", "1,1", "1,0");
          c.add("resistor", "1,0", "2,0", 5000, "Rf");
          c.add("wire", "2,0", "2,1");
          c.grounds.add("0,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "2,1");
          const vMinus = getNodeVoltage(res, "1,1");
          const pass = !res.error && approx(vOut, -10.0, 1e-4) && approx(vMinus, 0.0, 1e-4);

          return {
            pass,
            circuit: snapshot(c),
            expected: "Vout = -10.0000V, V(-) = 0.0000V",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `Vout = ${vOut?.toFixed(4)}V, V(-) = ${vMinus?.toFixed(4)}V`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 16. Op-Amp Non-Inverting Amplifier (Vin=2V, R1=1kΩ, Rf=2kΩ -> Vout=+6V)
      // ----------------------------------------------------------------------
      {
        name: "16. Op-Amp Non-Inverting Amplifier (Vout = +6.00V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,1", "0,2", 2, "V1");
          c.add("wire", "0,1", "1,1");
          c.addOpAmp("1,1", "1,2", "2,1", "U1");
          c.add("resistor", "1,2", "1,3", 1000, "R1");
          c.add("wire", "0,2", "0,3");
          c.add("wire", "0,3", "1,3");
          c.add("wire", "2,1", "3,1");
          c.add("wire", "3,1", "3,2");
          c.add("resistor", "3,2", "2,2", 2000, "Rf");
          c.add("wire", "2,2", "1,2");
          c.grounds.add("0,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "2,1");
          const vMinus = getNodeVoltage(res, "1,2");
          const pass = !res.error && approx(vOut, 6.0, 1e-4) && approx(vMinus, 2.0, 1e-4);

          return {
            pass,
            circuit: snapshot(c),
            expected: "Vout = +6.0000V, V(-) = 2.0000V",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `Vout = ${vOut?.toFixed(4)}V, V(-) = ${vMinus?.toFixed(4)}V`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 17. Op-Amp Voltage Follower / Buffer (Vin=5V -> Vout=+5V)
      // ----------------------------------------------------------------------
      {
        name: "17. Op-Amp Voltage Follower / Buffer (Vout = +5.00V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,1", "0,2", 5, "V1");
          c.add("wire", "0,1", "1,1");
          c.addOpAmp("1,1", "1,2", "2,1", "U1");
          c.add("wire", "2,1", "2,2");
          c.add("wire", "2,2", "1,2");
          c.grounds.add("0,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "2,1");
          const pass = !res.error && approx(vOut, 5.0, 1e-4);

          return {
            pass,
            circuit: snapshot(c),
            expected: "Vout = +5.0000V",
            simulated: res.error ? `ERROR: ${res.error}` : `Vout = ${vOut?.toFixed(4)}V`,
          };
        },
      },

      // ----------------------------------------------------------------------
      // 18. Op-Amp Inverting Summing Amplifier (V1=1V, V2=2V -> Vout=-6V)
      // ----------------------------------------------------------------------
      {
        name: "18. Op-Amp Inverting Summing Amplifier (Vout = -6.00V)",
        run() {
          const c = makeCircuit();
          c.add("source", "0,0", "0,1", 1, "V1");
          c.add("source", "0,2", "0,1", 2, "V2");
          c.add("resistor", "0,0", "1,0", 1000, "R1");
          c.add("wire", "1,0", "1,1");
          c.add("resistor", "0,2", "1,2", 1000, "R2");
          c.add("wire", "1,2", "1,1");
          c.add("wire", "1,1", "2,1");
          c.addOpAmp("2,2", "2,1", "3,1", "U1");
          c.add("wire", "2,1", "2,0");
          c.add("resistor", "2,0", "3,0", 2000, "Rf");
          c.add("wire", "3,0", "3,1");
          c.grounds.add("0,1");
          c.grounds.add("2,2");

          const res = global.CircuitSolver.solveCircuit(c.edges, c.grounds);
          const vOut = getNodeVoltage(res, "3,1");
          const vSum = getNodeVoltage(res, "1,1");
          const pass = !res.error && approx(vOut, -6.0, 1e-4) && approx(vSum, 0.0, 1e-4);

          return {
            pass,
            circuit: snapshot(c),
            expected: "Vout = -6.0000V, Vsum = 0.0000V",
            simulated: res.error
              ? `ERROR: ${res.error}`
              : `Vout = ${vOut?.toFixed(4)}V, Vsum = ${vSum?.toFixed(4)}V`,
          };
        },
      },
    ];
  }

  function runAll() {
    const tests = buildTests();
    const results = tests.map((t) => {
      const outcome = t.run();
      return { name: t.name, ...outcome };
    });

    const passed = results.filter((r) => r.pass).length;
    console.group(`DC Circuit Solver Self-Tests: ${passed}/${results.length} PASSED`);
    for (const r of results) {
      const status = r.pass ? "PASS" : "FAIL";
      console.log(`[${status}] ${r.name}\n  Expected:  ${r.expected}\n  Simulated: ${r.simulated}`);
    }
    console.groupEnd();

    return { passed, total: results.length, results };
  }

  global.CircuitTests = { runAll };
})(typeof window !== "undefined" ? window : globalThis);

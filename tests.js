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

    const add = (type, n1, n2, value = 0, label = null) => {
      const key = n1 < n2 ? `${n1}|${n2}` : `${n2}|${n1}`;
      const prefix = type === "resistor" ? "R" : type === "source" ? "V" : "W";
      edges.set(key, {
        id: key,
        type,
        n1,
        n2,
        value,
        label: label || `${prefix}${edges.size + 1}`,
      });
    };

    return { edges, grounds, add };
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
          // Open switch modeled as 1e10 Ω air-gap contact
          const openC = makeCircuit();
          openC.add("source", "0,0", "0,1", 10, "V1");
          openC.add("resistor", "0,0", "1,0", 100, "R1");
          openC.add("resistor", "1,0", "1,1", 1e10, "SW_open");
          openC.add("wire", "1,1", "0,1");
          openC.grounds.add("0,1");

          // Closed switch modeled as an ideal wire (0 Ω)
          const closedC = makeCircuit();
          closedC.add("source", "0,0", "0,1", 10, "V1");
          closedC.add("resistor", "0,0", "1,0", 100, "R1");
          closedC.add("wire", "1,0", "1,1");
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
            expected: "Error mentioning Shorted voltage source",
            simulated: res.error ? `ERROR: ${res.error}` : "Solved unexpectedly (no error)",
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

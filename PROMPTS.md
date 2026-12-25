# Prompt Log — CircuitLab Studio

A plain, beginner-friendly log of all project prompts, written in everyday words without technical or programming terms.

---

## Prompt Index

| Phase | Title | Files Changed |
| :--- | :--- | :--- |
| Phase 1 | 1.1 First Simple Circuit Grid Webpage | `index.html`, `style.css`, `app.js` |
| Phase 1 | 1.2 Organize Files & Full Circuit Calculator | `index.html`, `style.css`, `solver.js`, `app.js` |
| Phase 1 | 1.3 Catch Circuit Mistakes & Show Red Warnings | `solver.js`, `app.js`, `style.css` |
| Phase 1 | 1.4 Add AC Power Calculations | `solver.js` |
| Phase 2 | 2.1 Proper Circuit Symbols, Dark Blueprint Look & Undo/Save | `editor.js`, `renderer.js`, `solver.js`, `app.js`, `index.html`, `style.css` |
| Phase 2 | 2.2 Zoom In, Zoom Out & Move the Board Around | `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js` |
| Phase 2 | 2.3 Add Current Source, Ammeter & Voltmeter | `solver.js`, `renderer.js`, `editor.js`, `index.html`, `app.js` |
| Phase 2 | 2.4 Moving Electricity Dots & Live Switch Clicking | `renderer.js`, `editor.js`, `app.js` |
| Phase 2 | 2.5 AC Buttons, Wave Symbols & AC Value Boxes | `index.html`, `renderer.js`, `editor.js`, `app.js` |
| Phase 2 | 2.6 Back-and-Forth Moving Dots for AC | `renderer.js` |
| Phase 2 | 2.7 Current Splitting Pulses & Step-by-Step Math | `index.html`, `style.css`, `renderer.js`, `editor.js`, `app.js` |
| Phase 2 | 2.8 Unlimited Drawing Space | `editor.js`, `renderer.js` |
| Phase 2 | 2.9 Keep Split Current Pulses in Sync | `renderer.js` |
| Phase 2 | 2.10 Voltage Color Map & Glowing Hot Resistors | `index.html`, `editor.js`, `renderer.js`, `app.js` |
| Phase 2 | 2.11 Live Value Sliders | `editor.js`, `style.css`, `app.js` |
| Phase 3 | 3.1 Learning Lab (Examples, Answer Checker & Math View) | `index.html`, `style.css`, `editor.js`, `app.js` |
| Phase 3 | 3.2 Power Table & Mouse Hover Readings | `renderer.js`, `editor.js`, `index.html`, `style.css`, `app.js` |
| Phase 3 | 3.3 Clickable Built-In Test Circuits | `tests.js`, `index.html`, `style.css`, `editor.js`, `app.js` |
| Phase 3 | 3.4 Ready-Made AC Example Circuits | `editor.js`, `app.js` |
| Phase 3 | 3.5 Voltage–Current & Wave Graph Tab | `index.html`, `style.css`, `app.js` |
| Phase 3 | 3.6 Full-Screen Graph View | `index.html`, `style.css`, `app.js` |
| Phase 3 | 3.7 Thevenin / Norton & Max Power Finder | `solver.js`, `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.1 Smooth Screen Fit & Help Window | `index.html`, `style.css`, `renderer.js`, `editor.js`, `app.js` |
| Phase 4 | 4.2 Presentation & Viva Explanation | `solver.js`, `index.html`, `style.css`, `renderer.js`, `editor.js`, `tests.js`, `app.js` |
| Phase 4 | 4.3 Cleaner Buttons & Component Icons | `index.html`, `style.css` |
| Phase 4 | 4.4 Better Grid Lines, Board Zoom Box & Bottom Info Bar | `index.html`, `style.css`, `renderer.js`, `editor.js`, `app.js` |
| Phase 4 | 4.5 Summary Boxes & Quick Pop-Up Messages | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.6 Two-Column Left Panel & Focus Mode | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.7 Combined Right Panel with Tabs | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.8 One-Row Top Bar with Dropdown Menus | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.9 Separate One-Click Top Buttons | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.10 Light Mode & Dark Mode Switch | `index.html`, `style.css`, `renderer.js`, `app.js` |
| Phase 4 | 4.11 Fix Overlapping Names & Voltage Tags | `renderer.js`, `editor.js` |
| Phase 4 | 4.12 Bigger, Clearer Left Buttons | `index.html`, `style.css` |
| Phase 4 | 4.13 Add Op-Amp Component & Op-Amp Test Circuits | `index.html`, `style.css`, `editor.js`, `renderer.js`, `solver.js`, `tests.js`, `app.js` |
| Phase 4 | 4.14 Maximize Center Drawing Board & Stack Right Panel Vertically | `style.css` |
| Phase 4 | 4.15 Interactive Zoom, Hover & Full-Wave Graph Controls | `index.html`, `style.css`, `app.js` |
| Phase 4 | 4.16 Clearer Light Mode Dots & Slower Graph Pointer | `renderer.js`, `app.js` |
| Phase 4 | 4.17 Clearer Color Difference Between Resistors in Heatmap | `renderer.js` |
| Phase 4 | 4.18 Slightly Slower Current Division Pulses | `renderer.js` |
| Phase 4 | 4.19 Closer Grid Dots in Sync | `editor.js`, `renderer.js` |
| Phase 4 | 4.20 Auto Millivolts & Milliamps + 12 V / 1 kΩ Example | `app.js`, `renderer.js`, `editor.js` |
| Phase 4 | 4.21 Slower Dots for Small Currents, Faster Dots for Big Currents | `renderer.js` |

---

## Phase 1: Basic Circuit Board & Calculator

### 1.1 First Simple Circuit Grid Webpage
- **Prompt:**
  > Make a simple webpage with a grid where I can place a DC battery, resistors, a ground symbol, and wires, connect them together, and type in their numbers. Add a Run button that calculates the circuit and shows the voltage at each corner and the current in each part. Start simple with one battery and two resistors in a line, and explain how the page is organized.
- **Outcome:** Built the first working grid webpage with a side editor, a Run button, and a **Load Series Example** button.

### 1.2 Organize Files & Full Circuit Calculator
- **Prompt:**
  > Split the project into clean separate files for the page layout, styling, calculator, and controls. Make sure the calculator joins connected wires together, treats Ground as 0 V, and calculates every corner voltage and part current accurately. Also keep the math steps visible and add clear notes so I can understand how every part works.
- **Outcome:** Separated the math calculator into `solver.js` with clear comments and full voltage, current, and equation outputs.

### 1.3 Catch Circuit Mistakes & Show Red Warnings
- **Prompt:**
  > Make the calculator check for common circuit mistakes before running and show clear, friendly error messages while highlighting the problem parts in red:
  > - Forgetting to put a Ground on the board.
  > - Leaving a wire or part loose with no closed loop back to Ground.
  > - Shorting a battery directly across itself or connecting two different batteries directly side by side.
  > - Typing 0 or a negative number for a resistor. Never freeze or show weird broken numbers.
- **Outcome:** Added safety checks that catch broken circuits and highlight problem wires, corners, and parts in red.

### 1.4 Add AC Power Calculations
- **Prompt:**
  > I also want to add AC power sources, so please update the calculator so it can solve AC circuits accurately for both AC voltage sources and AC current sources.
- **Outcome:** Upgraded `solver.js` to calculate AC circuits (including voltage magnitude and angle) while keeping DC circuits working as before.

---

## Phase 2: Drawing Board, Parts & Flow Animation

### 2.1 Proper Circuit Symbols, Dark Blueprint Look & Undo/Save
- **Prompt:**
  > Upgrade the drawing area into a nice dark-colored engineering board with proper circuit symbols:
  > - Parts: DC Battery (with + and − shown), Resistor (zig-zag line), Wire, Ground, and Switch (open or closed).
  > - Let me click to place parts, drag to draw neat right-angle wires, press R to turn a part, press Delete to remove a part, and click any part to change its number or flip a switch.
  > - Add Undo/Redo buttons, Save and Load buttons for my circuit, and a button to save an image of my drawing.
- **Outcome:** Created the drawing board (`renderer.js`) and interactive controls (`editor.js`) with symbols, Undo/Redo, Save/Load, and PNG image download.

### 2.2 Zoom In, Zoom Out & Move the Board Around
- **Prompt:**
  > Add smooth zoom and move controls to the drawing board:
  > - Let me use the mouse wheel to zoom in and out where my pointer is.
  > - Add +, −, and Reset View buttons along with a zoom percentage number.
  > - Let me drag the board around with the middle mouse button, by holding Space + dragging, or with a Pan button.
  > - Make sure clicking, placing parts, and snapping to grid dots still work accurately at every zoom level, and keep lines and text sharp when zoomed in.
- **Outcome:** Added smooth mouse-wheel zooming, dragging to pan around, and crisp drawing at every zoom level.

### 2.3 Add Current Source, Ammeter & Voltmeter
- **Prompt:**
  > Add three new parts I can place on the board:
  > - **Current Source:** Draw a circle with an arrow showing current direction and let me edit its Amps or mA value. If it is left open with no return path, show a clear warning message.
  > - **Ammeter:** Draw a circle with an A and +/− marks. Put it in a path to measure current without changing the circuit, and show its current reading right next to it.
  > - **Voltmeter:** Draw a circle with a V and +/− marks. Put it across two points to measure voltage without drawing current, and show the voltage reading right next to it (or "---" if one side isn't connected).
- **Outcome:** Added Current Source, Ammeter, and Voltmeter with live readings directly on the board.

### 2.4 Moving Electricity Dots & Live Switch Clicking
- **Prompt:**
  > When I run a circuit, show glowing dots moving along the wires and parts to show which way current is flowing. Make the dots faster and bigger for larger currents and slower for tiny currents. Show live voltage tags on corners and current numbers on each branch, and let me click any Switch while the circuit is running to turn it on or off right away.
- **Outcome:** Added moving current dots, live corner voltage tags, branch current labels, and instant switch toggling while running.

### 2.5 AC Buttons, Wave Symbols & AC Value Boxes
- **Prompt:**
  > Add AC Voltage Source and AC Current Source buttons to the left panel. Draw standard circle wave symbols for them, let me edit their voltage/current, frequency (Hz), and phase angle (°) in the side box, and show the AC angle results in the tables when running an AC circuit.
- **Outcome:** Added AC Voltage and AC Current buttons, wave symbols, frequency/angle inputs, and AC results in the tables.

### 2.6 Back-and-Forth Moving Dots for AC
- **Prompt:**
  > When running an AC circuit, make the glowing electricity dots wiggle back and forth like alternating current instead of flowing one way, and add a few AC test circuits plus an error warning if someone mixes DC and AC sources together.
- **Outcome:** Added back-and-forth oscillating dots for AC circuits and a clear warning if DC and AC sources are mixed.

### 2.7 Current Splitting Pulses & Step-by-Step Math
- **Prompt:**
  > Add a Current Division demo mode that sends colored pulses with current number tags along the wires so students can watch current split at junctions and join back together. Make it work for any DC circuit drawn on the board without erasing the user's circuit, and show step-by-step calculation notes alongside it.
- **Outcome:** Added **Pulse Flow** and **Current Division** modes with moving current number tags and step-by-step calculation notes.

### 2.8 Unlimited Drawing Space
- **Prompt:**
  > Remove the fixed grid size limit so I can pan around and place parts anywhere on an open grid without running out of space.
- **Outcome:** Removed the grid boundary limit so users can pan and build anywhere on the board.

### 2.9 Keep Split Current Pulses in Sync
- **Prompt:**
  > When current splits into two parallel paths and one path is longer than the other, adjust the pulse timing so both pulses still split apart and meet back at the next corner at the exact same time.
- **Outcome:** Synchronized pulse timing so parallel branches split and rejoin at the exact same moment regardless of wire length.

### 2.10 Voltage Color Map & Glowing Hot Resistors
- **Prompt:**
  > Add a Heatmap button that colors wires and corners from cool blue (0 V) to hot red (highest voltage), and makes resistors glow brighter when they use more power.
- **Outcome:** Added the **Heatmap** button with voltage-colored wires, glowing resistors, and a color legend.

### 2.11 Live Value Sliders
- **Prompt:**
  > Add sliders in the side Inspector box so I can drag a resistor or power source value up and down and watch all the voltages, currents, and animations update immediately as I drag.
- **Outcome:** Added smooth sliders in the Inspector that update the entire circuit live while dragging.

---

## Phase 3: Learning Tools, Power & Built-In Tests

### 3.1 Learning Lab (Examples, Answer Checker & Math View)
- **Prompt:**
  > Add a Learning Lab panel on the side with three helpful study tools:
  > - A dropdown list of ready-made class circuits (Series, Parallel, Voltage Divider, Bridge, Multi-Source) that load straight onto the board.
  > - A "Check My Answer" box where a student can type their hand-calculated voltage or current and see if it is within 1% of the right answer.
  > - A "Solver Math" tab that shows the full math equations and step-by-step node voltages for the current circuit.
- **Outcome:** Built the Learning Lab with ready-made sample circuits, a 1% answer checker, and step-by-step math equations.

### 3.2 Power Table & Mouse Hover Readings
- **Prompt:**
  > Add a Power Table showing each part's voltage drop, current, and power, plus a total at the bottom comparing power supplied vs. power used. Also show a small floating box with the exact voltage and current whenever I hover my mouse over a wire or corner.
- **Outcome:** Added the Power Analysis table and floating mouse-hover multimeter readout.

### 3.3 Clickable Built-In Test Circuits
- **Prompt:**
  > Create a built-in list of DC and AC self-test circuits to verify the calculator works properly, and let me click any row in the test results table to load that exact circuit onto the board and run it.
- **Outcome:** Added the clickable **Self-Tests** suite in `tests.js`.

### 3.4 Ready-Made AC Example Circuits
- **Prompt:**
  > Add three ready-made AC example circuits to the Learning Lab list (an AC voltage divider, an AC current divider, and two out-of-phase AC sources) and make them run automatically as soon as I pick one.
- **Outcome:** Added 3 AC example circuits to the Learning Lab dropdown that solve automatically on load.

### 3.5 Voltage–Current & Wave Graph Tab
- **Prompt:**
  > Add a Graph tab inside the Learning Lab so I can pick any part and see its Voltage vs. Current line for DC circuits, or its wave curve over time for AC circuits.
- **Outcome:** Added the **V–I Graph** tab supporting DC lines, AC time waves, and AC loop curves.

### 3.6 Full-Screen Graph View
- **Prompt:**
  > Add a V–I Graph button in the top bar that opens the graph across the whole screen when clicked, and closes it when clicked again.
- **Outcome:** Added the top-bar **V–I Graph** toggle for full-screen graph viewing.

### 3.7 Thevenin / Norton & Max Power Finder
- **Prompt:**
  > Add a Thevenin / Norton tab where I choose which resistor is my load resistor first, and then it calculates the simplified equivalent circuit, max power transfer, and draws the power curve showing where my resistor sits.
- **Outcome:** Added the **Thevenin** tab and **Use as R_L → Thevenin** button with the max power curve.

---

## Phase 4: Polish, Layout & New Components

### 4.1 Smooth Screen Fit & Help Window
- **Prompt:**
  > Check the whole page for small bugs and layout issues: make sure the drawing board resizes cleanly with the window, add a "?" Help window listing all keyboard shortcuts (like R, Delete, Undo, Space), and make sure clearing or loading circuits never leaves old pop-ups stuck on screen.
- **Outcome:** Added automatic window resizing, the **? Help** shortcuts window, and clean state resets.

### 4.2 Presentation & Viva Explanation
- **Prompt:**
  > Read through my calculator and webpage files and prepare a clear, simple explanation of how the math and every button on the website work so I can explain the whole project to my teacher in a 10-minute presentation.
- **Outcome:** Documented plain-English viva and feature explanations in `PROJECT_GUIDE.md`.

### 4.3 Cleaner Buttons & Component Icons
- **Prompt:**
  > Restyle the top bar and left panel into a clean modern studio look: group related top buttons together, add small clear pictures (icons) next to every component name, and make the numbers line up neatly in tables.
- **Outcome:** Grouped toolbar buttons, added icons to all palette components, and aligned table numbers.

### 4.4 Better Grid Lines, Board Zoom Box & Bottom Info Bar
- **Prompt:**
  > Make the drawing grid easier to read with slightly stronger lines every 5 squares and a subtle `(0,0)` center mark. Move the zoom buttons into a small floating box at the bottom-right of the board, and add a thin bar at the very bottom showing my mouse grid position, selected tool, angle, and status.
- **Outcome:** Added major/minor gridlines, `(0,0)` center mark, floating zoom box, and bottom status bar.

### 4.5 Summary Boxes & Quick Pop-Up Messages
- **Prompt:**
  > Add three summary boxes at the top of Results showing total Nodes, Total Power, and DC/AC Mode, add small quick pop-up messages when I save or run a circuit, and make sure everything still fits nicely on smaller laptop screens.
- **Outcome:** Added KPI summary boxes, auto-fading toast notifications, and laptop screen sizing.

### 4.6 Two-Column Left Panel & Focus Mode
- **Prompt:**
  > Organize the left component buttons into neat sections with two columns so I don't have to scroll to find parts, and add a Focus button (key F) in the top bar that hides the side panels so the drawing board gets more room.
- **Outcome:** Grouped the left panel into 2-column sections and added **Focus (`F`)** mode.

### 4.7 Combined Right Panel with Tabs
- **Prompt:**
  > Keep the part editor box pinned at the top of the right side, and combine the Results and Learning Lab into one tabbed box right below it so I can switch between Results, Library & Quiz, Math, Graphs, and Thevenin without scrolling.
- **Outcome:** Combined Results and Learning Lab into a single 5-tab card below the pinned Inspector.

### 4.8 One-Row Top Bar with Dropdown Menus
- **Prompt:**
  > Make all the top bar buttons fit neatly on one single row on a laptop screen by keeping the main simulation buttons visible and putting File actions and extra Tools into small dropdown menus.
- **Outcome:** Grouped secondary actions into `File ▾` and `Tools ▾` dropdowns.

### 4.9 Separate One-Click Top Buttons
- **Prompt:**
  > Remove the File and Tools dropdown menus from the top bar and turn every action into its own separate button so everything works in one direct click.
- **Outcome:** Replaced dropdown menus with separate 1-click buttons across the top bar.

### 4.10 Light Mode & Dark Mode Switch
- **Prompt:**
  > Add a Light / Dark theme button in the top bar that switches the whole website, drawing board, and graphs between a bright light mode and dark mode, and remembers my choice when I reload the page.
- **Outcome:** Added the **☀ Light / 🌙 Dark** button that switches all panels, the schematic board, and graphs and saves the choice.

### 4.11 Fix Overlapping Names & Voltage Tags
- **Prompt:**
  > On the drawing board, component names, values, and corner voltage tags sometimes overlap each other and become hard to read. Make the labels more compact on two lines with a small background box, only show each corner voltage tag once instead of repeating it on wire corners, place tags in empty spots, and give the grid squares a bit more room.
- **Outcome:** Made labels compact on 2 lines with background pills, removed duplicate corner badges, placed tags in open spots, and enlarged grid spacing.

### 4.12 Bigger, Clearer Left Buttons
- **Prompt:**
  > Make the left component panel wider and give every button bigger text, bigger icons, and clearer borders so none of the component names get cut off with "..." in either Dark Mode or Light Mode.
- **Outcome:** Enlarged and brightened the left buttons so all names fit cleanly with zero cut-offs.

### 4.13 Add Op-Amp Component & Op-Amp Test Circuits
- **Prompt:**
  > Add an Ideal Op-Amp part to the left component panel so I can place it on the grid, rotate/flip its + and − inputs, and see its triangle symbol on the board. Update the circuit calculator so it solves ideal Op-Amp circuits (both DC and AC) and warns if an input is left unconnected. Also add classic Op-Amp circuits (Inverting, Non-Inverting, Voltage Follower, and Summing Amplifier) to the Self-Tests so I can click and test them right away.
- **Outcome:** Added the 3-terminal **Op-Amp** button, triangle drawing, DC/AC Op-Amp solver support, and 4 Op-Amp test circuits (`18 / 18` tests passing).

### 4.14 Maximize Center Drawing Board & Stack Right Panel Vertically
- **Prompt:**
  > Make the left and right side panels narrower so the center circuit drawing board gets as much room as possible, keep the left component buttons neatly in two readable columns with no cut-off words, stack all boxes and tables in the right panel vertically instead of side-by-side, and make everything fit cleanly on the screen.
- **Outcome:** Maximized the center drawing board, stacked the right sidebar vertically, and kept all 14 left buttons in 2 clean columns fitting within the screen.

### 4.15 Interactive Zoom, Hover & Full-Wave Graph Controls
- **Prompt:**
  > In the V–I & Wave Graph, let me move my mouse anywhere on the curve to see the exact voltage, current, and time values at that spot, zoom in with the mouse wheel, drag to move around, and pick how many AC cycles (1, 2, 4, or 8) to show so the whole wave and time numbers always fit cleanly without getting cut off.
- **Outcome:** Added hover crosshairs with live values, mouse-wheel zoom, drag-to-pan, Reset View, AC cycle selector (`1`, `2`, `4`, `8`), and unclipped axis labels.

### 4.16 Clearer Light Mode Dots & Slower Graph Pointer
- **Prompt:**
  > In Light Mode, make the moving electricity dots darker and easier to see against the bright background. Also make the mouse pointer less jumpy on the V–I graph so moving my mouse a little doesn't jump far away, and let me click on the graph to pin a point so I can read its numbers easily.
- **Outcome:** Added darker high-contrast current dots for Light Mode, gentler graph pointer movement (`Shift` for extra-slow fine control), and click-to-pin/unpin points on the graph.

### 4.17 Clearer Color Difference Between Resistors in Heatmap
- **Prompt:**
  > In Heatmap Mode, resistors with different power levels look too similar. Make the coolest resistor blue and the hottest resistor bright red with smooth colors in between so every resistor clearly stands out from the others, and show each resistor's power number next to it.
- **Outcome:** Updated Heatmap Mode to compare resistors from coolest (`0.0`, blue) to hottest (`1.0`, red) with smooth colors, thicker glow on hotter resistors, and power numbers (`mW` / `W`) on resistor labels.

### 4.18 Slightly Slower Current Division Pulses
- **Prompt:**
  > Keep the regular current flow dots at their normal speed, and slow down only the Current Division pulses a little bit so they are easier to watch while still splitting and meeting back in sync.
- **Outcome:** Kept normal DC/AC dot speeds unchanged and tuned the Pulse Flow / Current Division speed to `0.12` cycles/sec while keeping parallel branch timing synchronized.

### 4.19 Closer Grid Dots in Sync
- **Prompt:**
  > Bring the grid dots closer together so circuits look tighter and neater, while keeping part placement, snapping, and labels lined up cleanly.
- **Outcome:** Reduced grid dot spacing in `editor.js` (`84px` cells, `48px` edge padding) and synced `renderer.js` symbols and non-overlapping labels.

### 4.20 Auto Millivolts & Milliamps + 12 V / 1 kΩ Example
- **Prompt:**
  > When currents or voltages are very small (like `0.0006 A` or `0.008 V`), automatically show them in milliamps (`0.60 mA`) and millivolts (`8.00 mV`) everywhere results are displayed. Also change the built-in Example circuit to `12 V` with two `1 kΩ` resistors.
- **Outcome:** Added automatic `mV`/`µV` and `mA`/`µA` scaling across all result tables, corner tags, hover readings, graphs, and calculation steps, and updated the **Example** button to `12 V` + two `1 kΩ` resistors (`6.00 V` midpoint, `6.00 mA` current).

### 4.21 Slower Dots for Small Currents, Faster Dots for Big Currents
- **Prompt:**
  > Change the current animation so wires with smaller currents move visibly slower and wires with larger currents move visibly faster, making it easy to see which path carries more electricity.
- **Outcome:** Updated `renderer.js` to compare each branch's current against the largest current in the circuit so low-current paths drift slowly and high-current paths flow briskly (and AC waves swing wider).

---

## Project Checklist

| Feature | Status | Where It Lives |
| :--- | :---: | :--- |
| Clean webpage with separate files (no extra installs needed) | ✅ | `index.html`, `style.css`, `solver.js`, `renderer.js`, `editor.js`, `tests.js`, `app.js` |
| Accurate DC & AC circuit calculator with step-by-step math | ✅ | `solver.js` |
| Automatic error checks (missing ground, loose wires, shorted batteries, bad numbers) | ✅ | `solver.js`, `renderer.js` |
| Unlimited drawing board with Zoom, Pan, Dark Mode & Light Mode | ✅ | `renderer.js`, `editor.js`, `style.css`, `app.js` |
| 11 placeable parts (Wire, Ground, Resistor, DC/AC Sources, Switch, Ammeter, Voltmeter, Op-Amp) | ✅ | `index.html`, `editor.js`, `renderer.js`, `solver.js` |
| Undo/Redo, Save/Load, PNG picture export, Rotate (`R`), Delete & Help window | ✅ | `editor.js`, `renderer.js`, `index.html`, `app.js` |
| Moving current dots, AC wave dots, Current Division pulses & Resistor Heatmap | ✅ | `renderer.js`, `app.js` |
| Live value sliders, Power Table & Mouse Hover multimeter readings | ✅ | `editor.js`, `app.js`, `renderer.js` |
| Learning Lab (12 sample circuits, 1% Answer Checker, Math view, Thevenin & Interactive Graphs) | ✅ | `index.html`, `style.css`, `solver.js`, `app.js` |
| 18 built-in clickable Self-Test circuits (DC, AC & Op-Amp) | ✅ | `tests.js`, `editor.js`, `app.js` |

# Simple Prompt Log — CircuitLab Studio

A plain, everyday-language copy of the project prompts, written without technical or programming terms.

---

## Prompt Index

| Phase | Title |
| :--- | :--- |
| Phase 1 | 1.1 First Simple Circuit Grid Webpage |
| Phase 1 | 1.2 Organize Files & Full Circuit Calculator |
| Phase 1 | 1.3 Catch Circuit Mistakes & Show Red Warnings |
| Phase 1 | 1.4 Add AC Power Calculations |
| Phase 2 | 2.1 Proper Circuit Symbols, Dark Blueprint Look & Undo/Save |
| Phase 2 | 2.2 Zoom In, Zoom Out & Move the Board Around |
| Phase 2 | 2.3 Add Current Source, Ammeter & Voltmeter |
| Phase 2 | 2.4 Moving Electricity Dots & Live Switch Clicking |
| Phase 2 | 2.5 AC Buttons, Wave Symbols & AC Value Boxes |
| Phase 2 | 2.6 Back-and-Forth Moving Dots for AC |
| Phase 2 | 2.7 Current Splitting Pulses & Step-by-Step Math |
| Phase 2 | 2.8 Unlimited Drawing Space |
| Phase 2 | 2.9 Keep Split Current Pulses in Sync |
| Phase 2 | 2.10 Voltage Color Map & Glowing Hot Resistors |
| Phase 2 | 2.11 Live Value Sliders |
| Phase 3 | 3.1 Learning Lab (Examples, Answer Checker & Math View) |
| Phase 3 | 3.2 Power Table & Mouse Hover Readings |
| Phase 3 | 3.3 Clickable Built-In Test Circuits |
| Phase 3 | 3.4 Ready-Made AC Example Circuits |
| Phase 3 | 3.5 Voltage–Current & Wave Graph Tab |
| Phase 3 | 3.6 Full-Screen Graph View |
| Phase 3 | 3.7 Thevenin / Norton & Max Power Finder |
| Phase 4 | 4.1 Smooth Screen Fit & Help Window |
| Phase 4 | 4.2 Presentation & Viva Explanation |
| Phase 4 | 4.3 Cleaner Buttons & Component Icons |
| Phase 4 | 4.4 Better Grid Lines, Board Zoom Box & Bottom Info Bar |
| Phase 4 | 4.5 Summary Boxes & Quick Pop-Up Messages |
| Phase 4 | 4.6 Two-Column Left Panel & Focus Mode |
| Phase 4 | 4.7 Combined Right Panel with Tabs |
| Phase 4 | 4.8 One-Row Top Bar with Dropdown Menus |
| Phase 4 | 4.9 Separate One-Click Top Buttons |
| Phase 4 | 4.10 Light Mode & Dark Mode Switch |
| Phase 4 | 4.11 Fix Overlapping Names & Voltage Tags |
| Phase 4 | 4.12 Bigger, Clearer Left Buttons |
| Phase 4 | 4.13 Add Op-Amp Component & Op-Amp Test Circuits |

---

## Phase 1: Basic Circuit Board & Calculator

### 1.1 First Simple Circuit Grid Webpage
- **Prompt:**
  > Make a simple webpage with a grid where I can place a DC battery, resistors, a ground symbol, and wires, connect them together, and type in their numbers. Add a Run button that calculates the circuit and shows the voltage at each corner and the current in each part. Start simple with one battery and two resistors in a line, and explain how the page is organized.

### 1.2 Organize Files & Full Circuit Calculator
- **Prompt:**
  > Split the project into clean separate files for the page layout, styling, calculator, and controls. Make sure the calculator joins connected wires together, treats Ground as 0 V, and calculates every corner voltage and part current accurately. Also keep the math steps visible and add clear notes so I can understand how every part works.

### 1.3 Catch Circuit Mistakes & Show Red Warnings
- **Prompt:**
  > Make the calculator check for common circuit mistakes before running and show clear, friendly error messages while highlighting the problem parts in red:
  > - Forgetting to put a Ground on the board.
  > - Leaving a wire or part loose with no closed loop back to Ground.
  > - Shorting a battery directly across itself or connecting two different batteries directly side by side.
  > - Typing 0 or a negative number for a resistor. Never freeze or show weird broken numbers.

### 1.4 Add AC Power Calculations
- **Prompt:**
  > I also want to add AC power sources, so please update the calculator so it can solve AC circuits accurately for both AC voltage sources and AC current sources.

---

## Phase 2: Drawing Board, Parts & Flow Animation

### 2.1 Proper Circuit Symbols, Dark Blueprint Look & Undo/Save
- **Prompt:**
  > Upgrade the drawing area into a nice dark-colored engineering board with proper circuit symbols:
  > - Parts: DC Battery (with + and − shown), Resistor (zig-zag line), Wire, Ground, and Switch (open or closed).
  > - Let me click to place parts, drag to draw neat right-angle wires, press R to turn a part, press Delete to remove a part, and click any part to change its number or flip a switch.
  > - Add Undo/Redo buttons, Save and Load buttons for my circuit, and a button to save an image of my drawing.

### 2.2 Zoom In, Zoom Out & Move the Board Around
- **Prompt:**
  > Add smooth zoom and move controls to the drawing board:
  > - Let me use the mouse wheel to zoom in and out where my pointer is.
  > - Add +, −, and Reset View buttons along with a zoom percentage number.
  > - Let me drag the board around with the middle mouse button, by holding Space + dragging, or with a Pan button.
  > - Make sure clicking, placing parts, and snapping to grid dots still work accurately at every zoom level, and keep lines and text sharp when zoomed in.

### 2.3 Add Current Source, Ammeter & Voltmeter
- **Prompt:**
  > Add three new parts I can place on the board:
  > - **Current Source:** Draw a circle with an arrow showing current direction and let me edit its Amps or mA value. If it is left open with no return path, show a clear warning message.
  > - **Ammeter:** Draw a circle with an A and +/− marks. Put it in a path to measure current without changing the circuit, and show its current reading right next to it.
  > - **Voltmeter:** Draw a circle with a V and +/− marks. Put it across two points to measure voltage without drawing current, and show the voltage reading right next to it (or "---" if one side isn't connected).

### 2.4 Moving Electricity Dots & Live Switch Clicking
- **Prompt:**
  > When I run a circuit, show glowing dots moving along the wires and parts to show which way current is flowing. Make the dots faster and bigger for larger currents and slower for tiny currents. Show live voltage tags on corners and current numbers on each branch, and let me click any Switch while the circuit is running to turn it on or off right away.

### 2.5 AC Buttons, Wave Symbols & AC Value Boxes
- **Prompt:**
  > Add AC Voltage Source and AC Current Source buttons to the left panel. Draw standard circle wave symbols for them, let me edit their voltage/current, frequency (Hz), and phase angle (°) in the side box, and show the AC angle results in the tables when running an AC circuit.

### 2.6 Back-and-Forth Moving Dots for AC
- **Prompt:**
  > When running an AC circuit, make the glowing electricity dots wiggle back and forth like alternating current instead of flowing one way, and add a few AC test circuits plus an error warning if someone mixes DC and AC sources together.

### 2.7 Current Splitting Pulses & Step-by-Step Math
- **Prompt:**
  > Add a Current Division demo mode that sends colored pulses with current number tags along the wires so students can watch current split at junctions and join back together. Make it work for any DC circuit drawn on the board without erasing the user's circuit, and show step-by-step calculation notes alongside it.

### 2.8 Unlimited Drawing Space
- **Prompt:**
  > Remove the fixed grid size limit so I can pan around and place parts anywhere on an open grid without running out of space.

### 2.9 Keep Split Current Pulses in Sync
- **Prompt:**
  > When current splits into two parallel paths and one path is longer than the other, adjust the pulse timing so both pulses still split apart and meet back at the next corner at the exact same time.

### 2.10 Voltage Color Map & Glowing Hot Resistors
- **Prompt:**
  > Add a Heatmap button that colors wires and corners from cool blue (0 V) to hot red (highest voltage), and makes resistors glow brighter when they use more power.

### 2.11 Live Value Sliders
- **Prompt:**
  > Add sliders in the side Inspector box so I can drag a resistor or power source value up and down and watch all the voltages, currents, and animations update immediately as I drag.

---

## Phase 3: Learning Tools, Power & Built-In Tests

### 3.1 Learning Lab (Examples, Answer Checker & Math View)
- **Prompt:**
  > Add a Learning Lab panel on the side with three helpful study tools:
  > - A dropdown list of ready-made class circuits (Series, Parallel, Voltage Divider, Bridge, Multi-Source) that load straight onto the board.
  > - A "Check My Answer" box where a student can type their hand-calculated voltage or current and see if it is within 1% of the right answer.
  > - A "Solver Math" tab that shows the full math equations and step-by-step node voltages for the current circuit.

### 3.2 Power Table & Mouse Hover Readings
- **Prompt:**
  > Add a Power Table showing each part's voltage drop, current, and power, plus a total at the bottom comparing power supplied vs. power used. Also show a small floating box with the exact voltage and current whenever I hover my mouse over a wire or corner.

### 3.3 Clickable Built-In Test Circuits
- **Prompt:**
  > Create a built-in list of DC and AC self-test circuits to verify the calculator works properly, and let me click any row in the test results table to load that exact circuit onto the board and run it.

### 3.4 Ready-Made AC Example Circuits
- **Prompt:**
  > Add three ready-made AC example circuits to the Learning Lab list (an AC voltage divider, an AC current divider, and two out-of-phase AC sources) and make them run automatically as soon as I pick one.

### 3.5 Voltage–Current & Wave Graph Tab
- **Prompt:**
  > Add a Graph tab inside the Learning Lab so I can pick any part and see its Voltage vs. Current line for DC circuits, or its wave curve over time for AC circuits.

### 3.6 Full-Screen Graph View
- **Prompt:**
  > Add a V–I Graph button in the top bar that opens the graph across the whole screen when clicked, and closes it when clicked again.

### 3.7 Thevenin / Norton & Max Power Finder
- **Prompt:**
  > Add a Thevenin / Norton tab where I choose which resistor is my load resistor first, and then it calculates the simplified equivalent circuit, max power transfer, and draws the power curve showing where my resistor sits.

---

## Phase 4: Polish, Layout & New Components

### 4.1 Smooth Screen Fit & Help Window
- **Prompt:**
  > Check the whole page for small bugs and layout issues: make sure the drawing board resizes cleanly with the window, add a "?" Help window listing all keyboard shortcuts (like R, Delete, Undo, Space), and make sure clearing or loading circuits never leaves old pop-ups stuck on screen.

### 4.2 Presentation & Viva Explanation
- **Prompt:**
  > Read through my calculator and webpage files and prepare a clear, simple explanation of how the math and every button on the website work so I can explain the whole project to my teacher in a 10-minute presentation.

### 4.3 Cleaner Buttons & Component Icons
- **Prompt:**
  > Restyle the top bar and left panel into a clean modern studio look: group related top buttons together, add small clear pictures (icons) next to every component name, and make the numbers line up neatly in tables.

### 4.4 Better Grid Lines, Board Zoom Box & Bottom Info Bar
- **Prompt:**
  > Make the drawing grid easier to read with slightly stronger lines every 5 squares and a subtle `(0,0)` center mark. Move the zoom buttons into a small floating box at the bottom-right of the board, and add a thin bar at the very bottom showing my mouse grid position, selected tool, angle, and status.

### 4.5 Summary Boxes & Quick Pop-Up Messages
- **Prompt:**
  > Add three summary boxes at the top of Results showing total Nodes, Total Power, and DC/AC Mode, add small quick pop-up messages when I save or run a circuit, and make sure everything still fits nicely on smaller laptop screens.

### 4.6 Two-Column Left Panel & Focus Mode
- **Prompt:**
  > Organize the left component buttons into neat sections with two columns so I don't have to scroll to find parts, and add a Focus button (key F) in the top bar that hides the side panels so the drawing board gets more room.

### 4.7 Combined Right Panel with Tabs
- **Prompt:**
  > Keep the part editor box pinned at the top of the right side, and combine the Results and Learning Lab into one tabbed box right below it so I can switch between Results, Library & Quiz, Math, Graphs, and Thevenin without scrolling.

### 4.8 One-Row Top Bar with Dropdown Menus
- **Prompt:**
  > Make all the top bar buttons fit neatly on one single row on a laptop screen by keeping the main simulation buttons visible and putting File actions and extra Tools into small dropdown menus.

### 4.9 Separate One-Click Top Buttons
- **Prompt:**
  > Remove the File and Tools dropdown menus from the top bar and turn every action into its own separate button so everything works in one direct click.

### 4.10 Light Mode & Dark Mode Switch
- **Prompt:**
  > Add a Light / Dark theme button in the top bar that switches the whole website, drawing board, and graphs between a bright light mode and dark mode, and remembers my choice when I reload the page.

### 4.11 Fix Overlapping Names & Voltage Tags
- **Prompt:**
  > On the drawing board, component names, values, and corner voltage tags sometimes overlap each other and become hard to read. Make the labels more compact on two lines with a small background box, only show each corner voltage tag once instead of repeating it on wire corners, place tags in empty spots, and give the grid squares a bit more room.

### 4.12 Bigger, Clearer Left Buttons
- **Prompt:**
  > Make the left component panel wider and give every button bigger text, bigger icons, and clearer borders so none of the component names get cut off with "..." in either Dark Mode or Light Mode.

### 4.13 Add Op-Amp Component & Op-Amp Test Circuits
- **Prompt:**
  > Add an Ideal Op-Amp part to the left component panel so I can place it on the grid, rotate/flip its + and − inputs, and see its triangle symbol on the board. Update the circuit calculator so it solves ideal Op-Amp circuits (both DC and AC) and warns if an input is left unconnected. Also add classic Op-Amp circuits (Inverting, Non-Inverting, Voltage Follower, and Summing Amplifier) to the Self-Tests so I can click and test them right away.

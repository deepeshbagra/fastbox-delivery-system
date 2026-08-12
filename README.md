# FastBox Delivery System

A Python & Modern Web Logistics Delivery Simulator that assigns packages to the nearest delivery agents, simulates animated deliveries on an interactive 2D grid map, tracks agent efficiency, and generates performance reports.

---

## Features

- **Interactive 2D Grid Logistics Map**: Visual representation of Warehouses (🏭), Delivery Agents (🚚), and Package Destinations (📦) with real-time route animation.
- **Dynamic Package Assignment**: Assigns packages to the nearest delivery agents using Euclidean distance calculations.
- **Scenario Selector & Loader**: Embedded loader for all test cases (`base_case.json`, `test_case_1.json` through `test_case_10.json`), custom JSON upload support, and built-in JSON scenario editor.
- **Manual Scenario Builder**: Define your own fleet from the browser — set the number of warehouses, agents and packages, then place each one by typing grid coordinates or clicking the spot on the map. Validates IDs, coordinates and pickup warehouses before running.
- **Analytics & Leaderboard**: Real-time metrics tracking Total Packages, Total Travel Distance, Average Efficiency, Top Performer (Best Agent), and delay tracking.
- **Report Exporter**: Client-side single-click downloads for `report.json` and `top_performer.csv`.
- **CLI & Web Interface**: Command Line interface via Python script or Interactive Web Interface via `server.py` or directly opening `public/index.html`.

---

## Technologies Used

- **Backend**: Python 3 (JSON, CSV, Math, HTTP Server)
- **Frontend**: HTML5 Canvas 2D Engine, Vanilla CSS3 (Dark Mode & Glassmorphic UI), JavaScript (ES6+)

---

## Project Structure

```text
fastbox-delivery-system/
│
├── server.py                 # Web Server & API Bridge
├── public/                   # Web Dashboard Frontend
│   ├── index.html            # Core UI Layout
│   ├── css/
│   │   └── styles.css        # Dark theme & glassmorphic styling
│   └── js/
│       ├── app.js            # UI controller & events
│       ├── mapRenderer.js    # Canvas 2D map & animation engine
│       ├── simulation.js     # Simulation logic in JavaScript
│       ├── scenarios.js      # Embedded test cases loader
│       ├── builder.js        # Manual scenario builder (counts, coordinates & map picking)
│       └── export.js         # Report exporter (JSON & CSV)
├── data/                     # Scenario JSON Datasets
├── output/                   # Generated reports (CLI mode)
└── src/                      # Python Core Modules
    ├── main.py
    ├── utils.py
    ├── distance.py
    ├── assignment.py
    ├── simulation.py
    └── report_generator.py
```

---

## How to Run

### 1. Web Dashboard (Recommended)

Start the local server:

```bash
python server.py
```

Then open your browser and navigate to:
👉 **`http://localhost:8000`**

*(Alternatively, you can open `public/index.html` directly in any web browser without running a server!)*

---

### 2. Command Line Interface (CLI)

Run standard base case:

```bash
python src/main.py data/base_case.json
```

Run specific test cases:

```bash
python src/main.py data/test_case_1.json
```

---

## Output Files

The program generates:

- `report.json`
- `top_performer.csv`

---

## Distance Formula

Euclidean distance is used for nearest-agent calculations:

$$d = \sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}$$

---

## Author

Sanjay Varma
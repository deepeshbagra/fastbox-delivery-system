# FastBox Delivery System

A Python-based logistics delivery simulator that assigns packages to the nearest delivery agents, simulates deliveries, and generates performance reports.

---

## Features

- JSON data parsing
- Dynamic package assignment
- Euclidean distance calculation
- Delivery simulation
- Agent performance tracking
- Efficiency calculation
- CSV export for top performer
- Supports multiple test cases

---

## Technologies Used

- Python 3
- JSON
- CSV

---

## Project Structure

```text
fastbox-delivery-system/
│
├── data/
├── output/
├── src/
│   ├── main.py
│   ├── utils.py
│   ├── distance.py
│   ├── assignment.py
│   ├── simulation.py
│   └── report_generator.py
```

---

## How to Run

Activate virtual environment:

```bash
venv\Scripts\activate
```

Run project:

```bash
python src/main.py data/base_case.json
```

Run other test cases:

```bash
python src/main.py data/test_case_1.json
```

---

## Output

The program generates:

- `report.json`
- `top_performer.csv`

inside the `output/` folder.

---

## Distance Formula

Euclidean distance is used for nearest-agent calculations:

d = √((x₂ - x₁)² + (y₂ - y₁)²)

---

## Bonus Features Implemented

- Random delivery delays
- CSV export for best agent

---

## Author

Sanjay Varma
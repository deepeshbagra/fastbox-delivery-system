import sys

from utils import load_json, normalize_data
from assignment import assign_packages
from simulation import simulate_deliveries
from report_generator import (
    generate_report,
    save_report,
    export_best_agent_csv
)


def main():

    # Check command-line argument
    if len(sys.argv) < 2:

        print(
            "Usage: python src/main.py data/base_case.json"
        )

        return

    file_path = sys.argv[1]

    # Load and normalize data
    data = load_json(file_path)

    normalized_data = normalize_data(data)

    # Assign packages
    assignments = assign_packages(normalized_data)

    # Simulate deliveries
    agent_report = simulate_deliveries(
        normalized_data,
        assignments
    )

    # Generate final report
    final_report = generate_report(agent_report)

    # Save JSON report
    save_report(final_report)

    # Export CSV
    export_best_agent_csv(final_report)

    # Print final report
    print("\n========== FINAL REPORT ==========\n")

    for agent, details in final_report.items():

        if agent == "best_agent":
            continue

        print(f"Agent: {agent}")

        print(
            f"Packages Delivered: "
            f"{details['packages_delivered']}"
        )

        print(
            f"Total Distance: "
            f"{details['total_distance']}"
        )

        print(
            f"Efficiency: "
            f"{details['efficiency']}"
        )

        print(
            f"Total Delay: "
            f"{details['total_delay']}"
        )

        print()

    print(
        f"Best Agent: "
        f"{final_report['best_agent']}"
    )

    print("\nReport saved successfully.")
    print("CSV exported successfully.")


if __name__ == "__main__":
    main()
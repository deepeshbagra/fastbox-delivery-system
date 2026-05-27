import csv

from utils import save_json


def generate_report(agent_report):
    """
    Generate final report with efficiency
    and best agent.
    """

    final_report = {}

    best_agent = None
    best_efficiency = float("inf")

    for agent_id, details in agent_report.items():

        packages_delivered = details["packages_delivered"]
        total_distance = round(details["total_distance"], 2)

        efficiency = round(
            total_distance / packages_delivered,
            2
        )

        final_report[agent_id] = {
            "packages_delivered": packages_delivered,
            "total_distance": total_distance,
            "efficiency": efficiency,
            "total_delay": details["total_delay"]
        }

        # Find best agent
        if efficiency < best_efficiency:
            best_efficiency = efficiency
            best_agent = agent_id

    final_report["best_agent"] = best_agent

    return final_report


def save_report(report):
    """
    Save final report to JSON file.
    """

    save_json(report, "output/report.json")


def export_best_agent_csv(report):
    """
    Export best agent details to CSV.
    """

    best_agent = report["best_agent"]

    with open(
        "output/top_performer.csv",
        "w",
        newline=""
    ) as file:

        writer = csv.writer(file)

        writer.writerow([
            "Agent ID",
            "Packages Delivered",
            "Total Distance",
            "Efficiency",
            "Total Delay"
        ])

        writer.writerow([
            best_agent,
            report[best_agent]["packages_delivered"],
            report[best_agent]["total_distance"],
            report[best_agent]["efficiency"],
            report[best_agent]["total_delay"]
        ])
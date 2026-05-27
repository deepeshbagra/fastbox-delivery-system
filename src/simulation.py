import random

from distance import calculate_distance


def simulate_deliveries(data, assignments):
    """
    Simulate package deliveries and calculate
    total distance traveled by each agent.
    """

    warehouses = data["warehouses"]

    agent_report = {}

    for assignment in assignments:

        agent_id = assignment["agent_id"]
        warehouse_id = assignment["warehouse"]
        destination = assignment["destination"]

        warehouse_location = warehouses[warehouse_id]

        # Distance from warehouse to destination
        delivery_distance = calculate_distance(
            warehouse_location,
            destination
        )

        # Total travel distance
        total_distance = (
            assignment["distance_to_warehouse"]
            + delivery_distance
        )

        # Optional random delay
        delay = random.randint(1, 5)

        # Initialize agent report
        if agent_id not in agent_report:

            agent_report[agent_id] = {
                "packages_delivered": 0,
                "total_distance": 0,
                "total_delay": 0
            }

        # Update report
        agent_report[agent_id]["packages_delivered"] += 1
        agent_report[agent_id]["total_distance"] += total_distance
        agent_report[agent_id]["total_delay"] += delay

    return agent_report
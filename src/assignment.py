from distance import calculate_distance


def assign_packages(data):
    """
    Assign each package to the nearest agent.
    """

    assignments = []

    warehouses = data["warehouses"]
    agents = data["agents"]
    packages = data["packages"]

    for package in packages:

        warehouse_id = package["warehouse"]
        warehouse_location = warehouses[warehouse_id]

        nearest_agent = None
        minimum_distance = float("inf")

        # Find nearest agent
        for agent_id, agent_location in agents.items():

            distance = calculate_distance(agent_location, warehouse_location)

            if distance < minimum_distance:
                minimum_distance = distance
                nearest_agent = agent_id

        # Store assignment
        assignments.append({
            "package_id": package["id"],
            "agent_id": nearest_agent,
            "warehouse": warehouse_id,
            "destination": package["destination"],
            "distance_to_warehouse": minimum_distance
        })

    return assignments
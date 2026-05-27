import json


def load_json(file_path):
    """
    Load JSON data from a file.
    """

    with open(file_path, "r") as file:
        data = json.load(file)

    return data


def normalize_data(data):
    """
    Normalize different JSON structures
    into one standard format.
    """

    normalized = {
        "warehouses": {},
        "agents": {},
        "packages": []
    }

    # Handle warehouses
    if isinstance(data["warehouses"], list):

        for warehouse in data["warehouses"]:
            normalized["warehouses"][warehouse["id"]] = warehouse["location"]

    else:
        normalized["warehouses"] = data["warehouses"]

    # Handle agents
    if isinstance(data["agents"], list):

        for agent in data["agents"]:
            normalized["agents"][agent["id"]] = agent["location"]

    else:
        normalized["agents"] = data["agents"]

    # Handle packages
    for package in data["packages"]:

        normalized_package = {
            "id": package["id"],
            "warehouse": package.get("warehouse") or package.get("warehouse_id"),
            "destination": package["destination"]
        }

        normalized["packages"].append(normalized_package)

    return normalized


def save_json(data, output_path):
    """
    Save report data into JSON file.
    """

    with open(output_path, "w") as file:
        json.dump(data, file, indent=4)
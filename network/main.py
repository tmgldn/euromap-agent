import csv

from dijkstra_search import dijkstra_search
from travel_graph import EdgeData, TravelGraph


def create_travel_graph() -> TravelGraph:
    travel_graph = TravelGraph()
    with open("edges.csv", "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            travel_graph.add_edge(row)
    return travel_graph


ALPHA = 0.5

# this is to balance alpha=0.5 to be a reasonable balance between minutes and euros
EQUILIBRIUM_COEFFICIENT = 2.5


def get_weight(minutes: int, euros: float):
    return ALPHA * minutes + ((1 - ALPHA) * EQUILIBRIUM_COEFFICIENT) * euros


def use_mean_price(edge_data: EdgeData) -> float:
    return get_weight(
        edge_data.x_mins, (edge_data.x_euros_low + edge_data.x_euros_high) / 2.0
    )


def use_max_price(edge_data: EdgeData) -> float:
    return get_weight(edge_data.x_mins, edge_data.x_euros_high)


def use_min_price(edge_data: EdgeData) -> float:
    return get_weight(edge_data.x_mins, edge_data.x_euros_low)


def check_mean():
    path, cost = dijkstra_search(
        create_travel_graph(), "london", "munich", calc_cost=use_mean_price
    )
    print("-- mean --")
    print(f"Path: {path}, Total cost: {cost}")


def check_max():
    path, cost = dijkstra_search(
        create_travel_graph(), "london", "munich", calc_cost=use_max_price
    )
    print("-- max --")
    print(f"Path: {path}, Total cost: {cost}")


def check_min():
    path, cost = dijkstra_search(
        create_travel_graph(), "london", "munich", calc_cost=use_min_price
    )
    print("-- min --")
    print(f"Path: {path}, Total cost: {cost}")


check_min()
check_mean()
check_max()

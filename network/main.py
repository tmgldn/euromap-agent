import json
import random
from graph import load_travel_graph, EdgeData, NodeData
from agent import (
    BeelineAgent,
    DistanceFirstAgent,
    MajorHubsAgent,
    OnTheMoveAgent,
    OptimalCostAgent,
    OptimalTimeAgent,
    SpeedFirstAgent,
)


class CustomJSONEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, EdgeData):
            return o.toJSON()
        if isinstance(o, NodeData):
            return o.toJSON()
        return super().default(o)


def main():
    random.seed(123)
    graph = load_travel_graph("edges.csv", "nodes.csv")
    start_id = "madrid"
    destination_id = "amsterdam"
    start = graph.get_node(start_id)
    destination = graph.get_node(destination_id)
    print(f"{start_id}->{destination_id}\n")
    BUDGET = 10000.0
    print("BeelineAgent", BeelineAgent().race(graph, start, destination, BUDGET))
    print("MajorHubsAgent", MajorHubsAgent().race(graph, start, destination, BUDGET))
    print(
        "DistanceFirstAgent",
        DistanceFirstAgent().race(graph, start, destination, BUDGET),
    )
    print("OnTheMoveAgent", OnTheMoveAgent().race(graph, start, destination, BUDGET))
    print("SpeedFirstAgent", SpeedFirstAgent().race(graph, start, destination, BUDGET))
    print(
        "OptimalTimeAgent", OptimalTimeAgent().race(graph, start, destination, BUDGET)
    )
    print(
        "OptimalCostAgent", OptimalCostAgent().race(graph, start, destination, BUDGET)
    )


def format_duration(minutes: int) -> str:
    hours = minutes // 60
    mins = minutes % 60
    return f"{hours}h{mins:02d}m"


if __name__ == "__main__":
    exit(main())

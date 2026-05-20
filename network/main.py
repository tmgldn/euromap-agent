import json
import random
from graph import load_travel_graph, EdgeData, NodeData
from agent import (
    BeelineAgent,
    DistanceFirstAgent,
    HybridAgent,
    MajorHubsAgent,
    OnTheMoveAgent,
    SpeedFirstAgent,
    OptimalTimeAgent,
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
    for agent_str, Agent in [
        ("BeelineAgent", BeelineAgent),
        ("MajorHubsAgent", MajorHubsAgent),
        ("DistanceFirstAgent", DistanceFirstAgent),
        ("OnTheMoveAgent", OnTheMoveAgent),
        ("SpeedFirstAgent", SpeedFirstAgent),
        ("HybridAgent", HybridAgent),
        ("OptimalTimeAgent", OptimalTimeAgent),
    ]:
        print(agent_str, str(Agent().race(graph, start, destination, BUDGET)))


def format_duration(minutes: int) -> str:
    hours = minutes // 60
    mins = minutes % 60
    return f"{hours}h{mins:02d}m"


if __name__ == "__main__":
    exit(main())

import json
import random
from graph import load_travel_graph, EdgeData, NodeData
from agent import (
    BeelineAgent,
    DistanceFirstAgent,
    HybridAgent,
    MajorHubsAgent,
    OnTheMoveAgent,
    RaceSummary,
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
    outcomes = []
    for seed, start, end in get_route_tests():
        random.seed(seed)
        graph = load_travel_graph("edges.csv", "nodes.csv")
        start_id = start
        destination_id = end
        start = graph.get_node(start_id)
        destination = graph.get_node(destination_id)
        print(f"\n{start_id}->{destination_id}")
        BUDGET = 100000 # minimum needed for optimal time to always arrive
        results = {
            "BeelineAgent": "unknown",
            "MajorHubsAgent": "unknown",
            "DistanceFirstAgent": "unknown",
            "OnTheMoveAgent": "unknown",
            "SpeedFirstAgent": "unknown",
            "HybridAgent": "unknown",
            "OptimalTimeAgent": "unknown",
        }
        for agent_str, Agent in [
            ("BeelineAgent", BeelineAgent),
            ("MajorHubsAgent", MajorHubsAgent),
            ("DistanceFirstAgent", DistanceFirstAgent),
            ("OnTheMoveAgent", OnTheMoveAgent),
            ("SpeedFirstAgent", SpeedFirstAgent),
            ("HybridAgent", HybridAgent),
            ("OptimalTimeAgent", OptimalTimeAgent),
        ]:
            summary: RaceSummary = Agent().race(graph, start, destination, BUDGET)
            print(f'- ({agent_str}) - ' + str(summary).strip())
            outcome = (agent_str, summary.result, summary.duration if summary.result == 'success' else -999999999999999, summary.euros if summary.result == 'success' else -999999999999999)
            results[agent_str] = outcome
            outcomes.append(outcome)

def format_duration(minutes: int) -> str:
    hours = minutes // 60
    mins = minutes % 60
    return f"{hours}h{mins:02d}m"


def get_route_tests():
    return [
        (1, "rijeka", "palma"),
        (2, "coimbra", "koblenz"),
        (3, "prague", "mykonos"),
        (4, "geneva", "timisoara"),
        (5, "kars", "constanta"),
        (6, "strasbourg", "belgrade"),
        (7, "nynashamn", "liege"),
        (8, "bialystok", "lancaster"),
        (9, "porto", "timisoara"),
    ]

if __name__ == "__main__":
    exit(main())

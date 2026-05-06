from typing import Any, Callable, Iterator
import networkx as nx


class EdgeData:
    x_from: str
    x_to: str
    x_type: str
    x_mins: int
    x_euros_low: float
    x_euros_high: float

    def __init__(self, edge_attrs: dict[str, Any]) -> None:
        self.x_from = edge_attrs["x_from"]
        self.x_to = edge_attrs["x_to"]
        self.x_type = edge_attrs["x_type"]
        self.x_mins = edge_attrs["x_mins"]
        self.x_euros_low = edge_attrs["x_euros_low"]
        self.x_euros_high = edge_attrs["x_euros_high"]


class TravelGraph:
    def __init__(self) -> None:
        self.graph: nx.MultiDiGraph = nx.MultiDiGraph()

    def add_edge(self, row: dict[str, Any]) -> None:
        self.graph.add_edge(
            row["from"],
            row["to"],
            x_from=row["from"],
            x_to=row["to"],
            x_type=row["type"],
            x_mins=int(row["mins"]),
            x_euros_low=float(row["euros_low"]),
            x_euros_high=float(row["euros_high"]),
        )

    def get_edges(self, u: str, v: str) -> Iterator[EdgeData]:
        for attrs in self.graph[u][v].values():
            yield EdgeData(attrs)

    def get_min_edge_weight(
        self, u: str, v: str, calc_cost: Callable[[EdgeData], float]
    ) -> float:
        min_weight = float("inf")
        for edge in self.get_edges(u, v):
            weight = calc_cost(edge)
            if weight < min_weight:
                min_weight = weight
        return min_weight

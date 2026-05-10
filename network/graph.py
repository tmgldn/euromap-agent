import csv
import random
from typing import Any

from haversine import haversine
import networkx as nx


class NodeData:
    id: str
    name: str
    country: str
    coords: tuple[float, float]
    population: int

    def __init__(
        self,
        node_id: str,
        name: str,
        country: str,
        lat: float,
        lon: float,
        population: int,
    ) -> None:
        self.id = node_id
        self.name = name
        self.country = country
        self.coords = (lat, lon)
        self.population = population

    def toJSON(self):
        return self.id


def get_random_times_between(
    num_times: int, start_mins_incl: int, end_mins_excl: int
) -> list[int]:
    window_mins = (end_mins_excl - 0.1) - start_mins_incl
    times: list[int] = []
    prev_value = 0
    for i in range(num_times):
        if i + 1 >= num_times:
            times.append(
                start_mins_incl + int(random.uniform(prev_value + 10, window_mins))
            )
        else:
            next = int(
                random.uniform(
                    prev_value + 10, (window_mins - prev_value) * 1.5 / (num_times - i)
                )
            )
            times.append(start_mins_incl + next)
            prev_value = next
    return times


class EdgeData:
    from_node: NodeData
    to_node: NodeData
    id: str
    type: str
    duration: int
    euros: float
    departure_times: list[int]

    def __init__(self, u: NodeData, v: NodeData, data: dict[str, Any]) -> None:
        self.from_node = u
        self.to_node = v
        self.id = data["x_id"]
        self.type = data["x_type"]
        self.duration = int(data["x_mins"])
        self.euros = random.uniform(
            float(data["x_euros_low"]), float(data["x_euros_high"])
        )
        self.departure_times = self.generate_week_timetables()

    def toJSON(self):
        return self.id

    def __str__(self) -> str:
        return self.id

    def generate_week_timetables(self) -> list[int]:
        week_timetable: list[int] = []
        next_week_timetable: list[int] = []

        for i in range(7):
            for day_time in self.generate_day_timetables(i):
                week_time = i * 1440 + day_time
                if week_time >= 10080:
                    next_week_timetable.append(week_time - 10080)
                else:
                    week_timetable.append(week_time)

        return week_timetable + next_week_timetable

    def generate_day_timetables(self, weekday: int = 0) -> list[int]:
        if self.type == "nightbus":
            return get_random_times_between(1, 21 * 60, 27 * 60)
        elif self.type == "bus" or self.type == "ferry" or self.type == "train":
            should_round_up = bool((int(self.euros) + weekday) % 2)
            is_intl = self.from_node.country != self.to_node.country

            count: int
            range_start_mins: int = 6 * 60 + 30
            range_end_mins = (25 * 60) - self.duration
            if self.type == "bus":
                if is_intl:
                    count = 3 if should_round_up else 2
                else:
                    count = 4
            elif self.type == "ferry":
                if is_intl:
                    count = 2 if should_round_up else 1
                else:
                    count = 3
            else:
                count: int = round(
                    max(
                        2,
                        min(
                            40,
                            (
                                (
                                    min(
                                        self.from_node.population,
                                        self.to_node.population,
                                    )
                                    + (
                                        0.2
                                        * max(
                                            self.from_node.population,
                                            self.to_node.population,
                                        )
                                        - min(
                                            self.from_node.population,
                                            self.to_node.population,
                                        )
                                    )
                                )
                                ** 0.7
                            )
                            * (1 if is_intl else 5)
                            * (
                                haversine(self.from_node.coords, self.to_node.coords)
                                ** 0.4
                            )
                            * 0.000032,
                        ),
                    )
                )
                range_start_mins -= 30
                range_end_mins -= 30

            return get_random_times_between(count, range_start_mins, range_end_mins)
        else:
            rng = random.uniform(0, 1)
            count: int = 0
            if self.type == "nighttrain":
                if rng <= 0.2:
                    return []
                elif rng <= 0.9:
                    count = 1
                else:
                    count = 2
            else:
                if rng <= 0.3:
                    return []
                else:
                    count = 1

            range_start_mins = max(
                10 * 60,
                29 * 60 + 30 - self.duration,
            )
            range_end_mins = 26 * 60

            return get_random_times_between(count, range_start_mins, range_end_mins)


class TravelGraph:
    graph: nx.MultiDiGraph

    def __init__(self) -> None:
        self.graph: nx.MultiDiGraph = nx.MultiDiGraph()
        self._nodes_data: dict[str, NodeData] = {}
        self._edges_data: dict[str, EdgeData] = {}

    def add_node(self, node_id: str, node_data: NodeData) -> None:
        self._nodes_data[node_id] = node_data

    def get_node(self, node_id: str) -> NodeData:
        return self._nodes_data[node_id]

    def get_edge(self, edge_id: str) -> EdgeData:
        return self._edges_data[edge_id]

    def add_edge(self, row: dict[str, Any]) -> None:
        edge_data = EdgeData(
            u=self.get_node(row["from"]),
            v=self.get_node(row["to"]),
            data={
                "x_id": row["id"],
                "x_type": row["type"],
                "x_mins": int(row["mins"]),
                "x_euros_low": float(row["euros_low"]),
                "x_euros_high": float(row["euros_high"]),
            },
        )
        self._edges_data[row["id"]] = edge_data
        self.graph.add_edge(row["from"], row["to"], data=edge_data)

    def get_edges(self, node: NodeData) -> list[EdgeData]:
        edges: list[EdgeData] = []
        for _, edges_dict in self.graph[node.id].items():
            for attrs in edges_dict.values():
                edges.append(attrs["data"])
        return edges


def load_travel_graph(edges_csv: str, nodes_csv: str) -> TravelGraph:
    tg = TravelGraph()
    with open(nodes_csv, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            tg.add_node(
                row["id"],
                NodeData(
                    row["id"],
                    row["name"],
                    row["country"],
                    float(row["lat"]),
                    float(row["lon"]),
                    int(row["population"]),
                ),
            )
    with open(edges_csv, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            tg.add_edge(row)
    return tg

from abc import ABC
from typing import Any, Literal
import networkx as nx

from graph import NodeData, TravelGraph, EdgeData

from haversine import haversine
from geographiclib.geodesic import Geodesic
import math

from simulation import (
    bearing_difference,
    calculate_hotel_nights_for_edge,
    get_wait_until_next_departure,
)


def bearing(from_coords: tuple[float, float], to_coords: tuple[float, float]) -> float:
    result = Geodesic.WGS84.Inverse(
        from_coords[0], from_coords[1], to_coords[0], to_coords[1]
    )
    bearing = result["azi1"] % 360
    return bearing


HOTEL_EUROS_PER_NIGHT = 35.0


class MinimalAgentStateEdge:
    edge_id: str
    edge_type: str
    next_departure: int
    target_id: str
    target_coords: tuple[float, float]
    target_population: float

    travel_duration: int
    total_duration: int
    travel_cost: float
    hotel_nights: int
    total_cost: float

    def __init__(self, edge: EdgeData, time: int):
        next_departure = get_wait_until_next_departure(time, edge)

        self.edge_id = edge.id
        self.edge_type = edge.type
        self.next_departure = next_departure
        self.target_id = edge.to_node.id
        self.target_coords = edge.to_node.coords
        self.target_population = edge.to_node.population

        self.travel_duration = edge.duration
        self.total_duration = next_departure + edge.duration
        self.travel_cost = edge.euros

        wait_until_next_departure = get_wait_until_next_departure(time, edge)
        self.hotel_nights = calculate_hotel_nights_for_edge(
            start_time=time,
            end_time=(time + wait_until_next_departure),
        ) + calculate_hotel_nights_for_edge(
            start_time=(time + wait_until_next_departure),
            end_time=(time + wait_until_next_departure + edge.duration),
            edge_type=edge.type,
        )
        self.total_cost = edge.euros + (self.hotel_nights * HOTEL_EUROS_PER_NIGHT)


class MinimalAgentState:
    current_node_id: str
    current_node_coords: tuple[float, float]
    destination_id: str
    destination_coords: tuple[float, float]
    money_left: float
    time: int
    visited_edge_ids: set[str]
    available_edges: list[MinimalAgentStateEdge]

    def __init__(
        self,
        current_node: NodeData,
        destination: NodeData,
        available_edges: list[EdgeData],
        money_left: float,
        time: int,
        visited_edge_ids: set[str],
    ):
        self.current_node_id = current_node.id
        self.current_node_coords = current_node.coords
        self.destination_id = destination.id
        self.destination_coords = destination.coords
        self.money_left = money_left
        self.time = time
        self.visited_edge_ids = visited_edge_ids
        self.available_edges = []
        for edge in available_edges:
            self.available_edges.append(MinimalAgentStateEdge(edge, time))

    def current_distance(self) -> float:
        return haversine(self.current_node_coords, self.destination_coords)

    def current_bearing(self) -> float:
        return bearing(self.current_node_coords, self.destination_coords)

    def next_distance(self, edge: MinimalAgentStateEdge) -> float:
        return haversine(self.current_node_coords, edge.target_coords)

    def next_bearing(self, edge: MinimalAgentStateEdge) -> float:
        return bearing(self.current_node_coords, edge.target_coords)


class RaceSummaryNode:
    type: Literal["node"] = "node"
    node_id: str
    nights: int
    arrive_time: int
    duration: int
    euros: float

    def __init__(
        self, node_id: str, nights: int, arrive_time: int, duration: int, euros: float
    ) -> None:
        self.node_id = node_id
        self.nights = nights
        self.arrive_time = arrive_time
        self.duration = duration
        self.euros = euros

    def __str__(self) -> str:
        return f"{self.node_id}{f'({round(self.duration / 60)}h{self.nights * '🛏️'})' if round(self.duration / 60) else ''}"


class RaceSummaryEdge:
    type: Literal["edge"] = "edge"
    edge_id: str
    edge_type: str
    depart_time: int
    duration: int
    euros: float

    def __init__(
        self,
        edge_id: str,
        edge_type: str,
        depart_time: int,
        duration: int,
        euros: float,
    ) -> None:
        self.edge_id = edge_id
        self.edge_type = edge_type
        self.depart_time = depart_time
        self.duration = duration
        self.euros = euros

    def __str__(self) -> str:
        emoji = ""
        edge_type = self.edge_type
        if (
            edge_type == "nighttrain"
            or edge_type == "nightferry"
            or edge_type == "nightbus"
        ):
            emoji += "🌙"
            edge_type = edge_type[5:]
        if edge_type == "train":
            emoji += "🚆"
        elif edge_type == "ferry":
            emoji += "🚢"
        elif edge_type == "bus":
            emoji += "🚌"
        else:
            emoji += "?"

        return f"{round(self.duration / 60)}h{emoji}€{self.euros:.0f}"


# taken from series 1, episode 1, 7:17
START_TIME: int = 14 * 60


class RaceSummary:
    result: Literal["success"] | Literal["no_money"] | Literal["no_path"]
    duration: int
    euros: float
    route: list[RaceSummaryNode | RaceSummaryEdge]

    def __init__(self):
        self.duration = 0
        self.euros = 0.0
        self.route = []

    def finish(
        self,
        result: Literal["success"] | Literal["no_money"] | Literal["no_path"],
        time: int,
        euros: float,
    ):
        self.result = result
        self.duration = time - START_TIME
        self.euros = euros

    def __str__(self) -> str:
        path_str = ""
        for p in self.route:
            if p.type == "node":
                path_str += str(p)
            else:
                path_str += "\x1b[2m" + str(p) + "\x1b[0m"

        return f"\n{self.duration // 1440}d{(self.duration % 1440) // 60}h{
            self.duration % 60
        }m €{self.euros:.0f}\n  {path_str}"


class TravelAgent(ABC):
    def race(
        self,
        graph: TravelGraph,
        start: NodeData,
        destination: NodeData,
        budget: float = float("inf"),
    ) -> RaceSummary:
        nodes_visited: set[str] = set([start.id])

        time: int = START_TIME
        spent: float = 0.0
        summary = RaceSummary()
        path: list[EdgeData] = []

        while True:
            current = path[-1].to_node if len(path) else start

            # completed
            if current == destination:
                summary.route.append(
                    RaceSummaryNode(
                        node_id=current.id,
                        nights=0,
                        arrive_time=time,
                        duration=0,
                        euros=0,
                    )
                )
                summary.finish("success", time, spent)
                return summary

            def pick_edge_from(
                candidates: list[EdgeData],
            ) -> MinimalAgentStateEdge | None:
                return (
                    self._select_edge(
                        MinimalAgentState(
                            current,
                            destination,
                            candidates,
                            budget - spent,
                            time,
                            nodes_visited,
                        ),
                        graph,
                    )
                    if candidates
                    else None
                )

            if self.should_prioritise_progressive():
                progressive = []
                regressive = []

                current_distance_to_destination = haversine(
                    current.coords, destination.coords
                )
                for graph_edge in graph.get_edges(current):
                    if graph_edge.to_node.id not in nodes_visited:
                        if (
                            haversine(graph_edge.to_node.coords, destination.coords)
                            < current_distance_to_destination
                        ):
                            progressive.append(graph_edge)
                        else:
                            regressive.append(graph_edge)

                edge = pick_edge_from(progressive)
                if not edge:
                    edge = pick_edge_from(regressive)
                if not edge:
                    backtrack: list[EdgeData] = []
                    for prev_graph_edge in path:
                        if prev_graph_edge.to_node == current:
                            for graph_edge in graph.get_edges(current):
                                if graph_edge.to_node == prev_graph_edge.from_node:
                                    backtrack.append(graph_edge)
                            if len(backtrack):
                                edge = pick_edge_from(regressive)
                                break
            else:
                edge = pick_edge_from(graph.get_edges(current))

            if not edge:
                summary.finish("no_path", time, spent)
                return summary

            node_arrive_time = time
            node_duration = edge.total_duration - edge.travel_duration

            summary.route.append(
                RaceSummaryNode(
                    node_id=current.id,
                    nights=edge.hotel_nights,
                    arrive_time=node_arrive_time,
                    duration=node_duration,
                    euros=edge.total_cost - edge.travel_cost,
                )
            )

            if edge.total_cost > (budget - spent):
                summary.finish("no_money", time, spent)
                return summary

            spent += edge.total_cost

            nodes_visited.add(edge.target_id)
            summary.route.append(
                RaceSummaryEdge(
                    edge_id=edge.edge_id,
                    edge_type=edge.edge_type,
                    depart_time=node_arrive_time + node_duration,
                    duration=edge.travel_duration,
                    euros=edge.travel_cost,
                )
            )
            time += edge.total_duration
            path.append(graph.get_edge(edge.edge_id))

    def should_prioritise_progressive(self) -> bool:
        return True

    def _select_edge(
        self,
        state: MinimalAgentState,
        _graph: TravelGraph,
    ) -> MinimalAgentStateEdge:
        raise NotImplementedError("Subclasses must implement edge selection")


class BeelineAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        target_bearing = state.current_bearing()
        return min(
            state.available_edges,
            key=lambda edge: bearing_difference(
                state.next_bearing(edge), target_bearing
            ),
        )


class MajorHubsAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return max(
            state.available_edges,
            key=lambda edge: edge.target_population,
        )


class DistanceFirstAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return min(
            state.available_edges,
            key=lambda edge: haversine(edge.target_coords, state.destination_coords),
        )


class SpeedFirstAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        current_distance = state.current_distance()
        return max(
            state.available_edges,
            key=lambda edge: (
                (
                    current_distance
                    - haversine(edge.target_coords, state.destination_coords)
                )
                / edge.total_duration
            ),
        )


class OnTheMoveAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return min(
            state.available_edges,
            key=lambda edge: edge.next_departure,
        )


class HybridAgent(TravelAgent):
    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        current_distance = state.current_distance()

        fastest_edge = max(
            state.available_edges,
            key=lambda edge: (
                (
                    current_distance
                    - haversine(edge.target_coords, state.destination_coords)
                )
                / edge.total_duration
            ),
        )
        max_speed = max(
            0,
            (
                current_distance
                - haversine(fastest_edge.target_coords, state.destination_coords)
            )
            / fastest_edge.total_duration,
        )
        major_hubs = max(state.available_edges, key=lambda edge: edge.target_population)
        max_population_factor = max(math.log(major_hubs.target_population), 1)
        target_bearing = state.current_bearing()

        max_score_edge: MinimalAgentStateEdge = state.available_edges[0]
        max_score: float = 0.0

        for edge in state.available_edges:
            # all 0-1
            speed_score = (
                (
                    max(
                        0,
                        (
                            current_distance
                            - haversine(edge.target_coords, state.destination_coords)
                        )
                        / edge.total_duration,
                    )
                    / (max_speed)
                )
                if max_speed > 0
                else 0.0
            )
            population_score = (
                max(math.log(edge.target_population), 1) / max_population_factor
            )
            bearing_score = max(
                0,
                (75 - bearing_difference(state.next_bearing(edge), target_bearing))
                / 75,
            )
            total_score = (
                speed_score * 0.3286120911303299
                + population_score * 0.44036547493453654
                + bearing_score * 0.23102243393513386
            )

            if total_score > max_score:
                max_score_edge = edge
                max_score = total_score

        return max_score_edge


class DijkstraTravelAgent(TravelAgent):
    def __init__(self):
        super().__init__()
        self._plan = []
        self._plan_index = 0
        self._current_plan_node = None

    def should_prioritise_progressive(self) -> bool:
        return False

    def _select_edge(
        self, state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        self._build_plan(state, _graph)
        self._plan_index = 0
        self._current_plan_node = state.current_node_id

        if self._plan_index < len(self._plan):
            next_node_id = self._plan[self._plan_index]

            for edge in state.available_edges:
                if edge.target_id == next_node_id:
                    self._plan_index += 1
                    return edge

        return min(state.available_edges, key=lambda edge: edge.travel_duration)

    def _get_min_edge_weight_for_dijkstra(
        self, state: MinimalAgentState, edge_attrs_dicts: dict[Any, Any]
    ):
        min_weight = float("inf")
        for k in range(len(edge_attrs_dicts)):
            edge_data: EdgeData = edge_attrs_dicts[k].get("data")
            for edge in state.available_edges:
                if edge_data.id == edge.edge_id:
                    weight = self._get_edge_weight(state, edge)
                    if weight < min_weight:
                        min_weight = weight
        return min_weight

    def _build_plan(self, state: MinimalAgentState, _graph: TravelGraph):
        start_node_id = state.current_node_id
        destination_node_id = state.destination_id

        try:
            path = nx.dijkstra_path(
                _graph.graph,
                source=start_node_id,
                target=destination_node_id,
                weight=lambda u, v, edge_attrs_dicts: (
                    self._get_min_edge_weight_for_dijkstra(state, edge_attrs_dicts)
                ),
            )

            self._plan = path[1:] if len(path) > 1 else []

        except (nx.NetworkXNoPath, nx.NodeNotFound):
            self._plan = []

    def _get_edge_weight(
        self, state: MinimalAgentState, edge: MinimalAgentStateEdge
    ) -> float:
        raise NotImplementedError("Subclasses must implement _get_edge_weight()")


class OptimalTimeAgent(DijkstraTravelAgent):
    def _get_edge_weight(
        self, state: MinimalAgentState, edge: MinimalAgentStateEdge
    ) -> float:
        return edge.total_duration

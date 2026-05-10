from abc import ABC
from typing import Any
import networkx as nx

from graph import NodeData, TravelGraph, EdgeData

from haversine import haversine
from geographiclib.geodesic import Geodesic

from simulation import calculate_hotel_costs_for_edge, get_wait_until_next_departure


def bearing(from_coords: tuple[float, float], to_coords: tuple[float, float]) -> float:
    result = Geodesic.WGS84.Inverse(
        from_coords[0], from_coords[1], to_coords[0], to_coords[1]
    )
    bearing = result["azi1"] % 360
    return bearing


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
    total_cost: float

    def __init__(self, edge: EdgeData, time: int):
        next_departure = get_wait_until_next_departure(time, edge)
        arrival_time = next_departure + edge.duration

        self.edge_id = edge.id
        self.edge_type = edge.type
        self.next_departure = next_departure
        self.target_id = edge.to_node.id
        self.target_coords = edge.to_node.coords
        self.target_population = edge.to_node.population

        self.travel_duration = edge.duration
        self.total_duration = arrival_time
        self.travel_cost = edge.euros
        self.total_cost = edge.euros + calculate_hotel_costs_for_edge(
            start_time=time,
            end_time=(time + get_wait_until_next_departure(time, edge) + edge.duration),
            edge_type=edge.type,
        )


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


class TravelAgent(ABC):
    def race(
        self,
        graph: TravelGraph,
        start: NodeData,
        destination: NodeData,
        budget: float = float("inf"),
    ) -> Any:
        nodes_visited: set[str] = set([start.id])
        start_time: int = 12 * 60

        time: int = start_time
        spent: float = 0.0
        path: list[EdgeData] = []

        while True:
            current = path[-1].to_node if len(path) else start

            if spent > budget:
                return "ran out of budget"

            # completed
            if current == destination:
                id_str = ""
                for p in path:
                    id_str += (
                        ("(" + p.type + ")" + p.to_node.id)
                        if id_str
                        else (p.from_node.id + "(" + p.type + ")" + p.to_node.id)
                    )

                return f"\n{(time - start_time) // 1440}d{
                    ((time - start_time) % 1440) // 60
                }h{(time - start_time) % 60}m {spent:.2f}EUR\n  {id_str}"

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
                return "could not find edge"

            time += edge.total_duration
            spent += edge.total_cost
            nodes_visited.add(edge.target_id)
            path.append(graph.get_edge(edge.edge_id))

    def should_prioritise_progressive(self) -> bool:
        return True

    def _select_edge(
        self,
        minimal_state: MinimalAgentState,
        _graph: TravelGraph,
    ) -> MinimalAgentStateEdge:
        raise NotImplementedError("Subclasses must implement edge selection")


class BeelineAgent(TravelAgent):
    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        target_bearing = minimal_state.current_bearing()
        return min(
            minimal_state.available_edges,
            key=lambda edge: abs(minimal_state.next_bearing(edge) - target_bearing),
        )


class MajorHubsAgent(TravelAgent):
    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return max(
            minimal_state.available_edges,
            key=lambda edge: edge.target_population,
        )


class DistanceFirstAgent(TravelAgent):
    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return min(
            minimal_state.available_edges,
            key=lambda edge: haversine(
                edge.target_coords, minimal_state.destination_coords
            ),
        )


class SpeedFirstAgent(TravelAgent):
    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        current_distance = minimal_state.current_distance()
        return max(
            minimal_state.available_edges,
            key=lambda edge: (
                (
                    current_distance
                    - haversine(edge.target_coords, minimal_state.destination_coords)
                )
                / edge.total_duration
            ),
        )


class OnTheMoveAgent(TravelAgent):
    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        return min(
            minimal_state.available_edges,
            key=lambda edge: edge.next_departure,
        )


class DijkstraTravelAgent(TravelAgent):
    def __init__(self):
        super().__init__()
        self._plan = []
        self._plan_index = 0
        self._current_plan_node = None

    def should_prioritise_progressive(self) -> bool:
        return False

    def _select_edge(
        self, minimal_state: MinimalAgentState, _graph: TravelGraph
    ) -> MinimalAgentStateEdge:
        self._build_plan(minimal_state, _graph)
        self._plan_index = 0
        self._current_plan_node = minimal_state.current_node_id

        if self._plan_index < len(self._plan):
            next_node_id = self._plan[self._plan_index]

            for edge in minimal_state.available_edges:
                if edge.target_id == next_node_id:
                    self._plan_index += 1
                    return edge

        return min(minimal_state.available_edges, key=lambda edge: edge.travel_duration)

    def _get_min_edge_weight_for_dijkstra(
        self, minimal_state: MinimalAgentState, edge_attrs_dicts: dict[Any, Any]
    ):
        min_weight = float("inf")
        for k in range(len(edge_attrs_dicts)):
            edge_data: EdgeData = edge_attrs_dicts[k].get("data")
            for edge in minimal_state.available_edges:
                if edge_data.id == edge.edge_id:
                    weight = self._get_edge_weight(minimal_state, edge)
                    if weight < min_weight:
                        min_weight = weight
        return min_weight

    def _build_plan(self, minimal_state: MinimalAgentState, _graph: TravelGraph):
        start_node_id = minimal_state.current_node_id
        destination_node_id = minimal_state.destination_id

        try:
            path = nx.dijkstra_path(
                _graph.graph,
                source=start_node_id,
                target=destination_node_id,
                weight=lambda u, v, edge_attrs_dicts: (
                    self._get_min_edge_weight_for_dijkstra(
                        minimal_state, edge_attrs_dicts
                    )
                ),
            )

            self._plan = path[1:] if len(path) > 1 else []

        except (nx.NetworkXNoPath, nx.NodeNotFound):
            self._plan = []

    def _get_edge_weight(
        self, minimal_state: MinimalAgentState, edge: MinimalAgentStateEdge
    ) -> float:
        raise NotImplementedError("Subclasses must implement _get_edge_weight()")


class OptimalTimeAgent(DijkstraTravelAgent):
    def _get_edge_weight(
        self, minimal_state: MinimalAgentState, edge: MinimalAgentStateEdge
    ) -> float:
        return edge.total_duration


class OptimalCostAgent(DijkstraTravelAgent):
    def _get_edge_weight(
        self, minimal_state: MinimalAgentState, edge: MinimalAgentStateEdge
    ) -> float:
        return edge.total_cost

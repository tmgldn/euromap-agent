from typing import Callable
import heapq
from travel_graph import EdgeData, TravelGraph


def dijkstra_search(
    graph: TravelGraph,
    start: str,
    goal: str,
    calc_cost: Callable[[EdgeData], float],
) -> tuple[list[str], float]:
    if start not in graph.graph or goal not in graph.graph:
        return [], float("inf")
    if start == goal:
        return [start], 0.0

    open_set: list[tuple[float, str]] = []
    heapq.heappush(open_set, (0.0, start))

    came_from: dict[str, str | None] = {start: None}
    g_score: dict[str, float] = {node: float("inf") for node in graph.graph.nodes}
    g_score[start] = 0.0
    open_set_hash = {start}

    while open_set:
        _, current = heapq.heappop(open_set)
        open_set_hash.remove(current)

        if current == goal:
            path: list[str] = []
            while current is not None:
                path.append(current)
                current = came_from[current]
            path.reverse()
            return path, g_score[goal]

        for neighbour in graph.graph.neighbors(current):
            edge_weight = graph.get_min_edge_weight(current, neighbour, calc_cost)
            if edge_weight == float("inf"):
                continue
            tentative_g_score = g_score[current] + edge_weight
            if tentative_g_score < g_score[neighbour]:
                came_from[neighbour] = current
                g_score[neighbour] = tentative_g_score
                if neighbour not in open_set_hash:
                    heapq.heappush(open_set, (tentative_g_score, neighbour))
                    open_set_hash.add(neighbour)

    return [], float("inf")

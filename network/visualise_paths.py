import folium
import random
from typing import Any
from graph import load_travel_graph
from agent import (
    BeelineAgent,
    DistanceFirstAgent,
    HybridAgent,
    MajorHubsAgent,
    OnTheMoveAgent,
    SpeedFirstAgent,
    OptimalTimeAgent,
)


def get_agent_paths(graph, start_id: str, destination_id: str, budget: float):
    start = graph.get_node(start_id)
    destination = graph.get_node(destination_id)

    agents = [
        ("OptimalTimeAgent", OptimalTimeAgent()),
        ("BeelineAgent", BeelineAgent()),
        ("MajorHubsAgent", MajorHubsAgent()),
        ("DistanceFirstAgent", DistanceFirstAgent()),
        ("OnTheMoveAgent", OnTheMoveAgent()),
        ("HybridAgent", HybridAgent()),
        ("SpeedFirstAgent", SpeedFirstAgent()),
    ]

    paths = {}
    for agent_name, agent in agents:
        result = agent.race(graph, start, destination, budget)
        node_sequence = []
        for item in result.route:
            if item.type == "node":
                node_sequence.append(item.node_id)
        paths[agent_name] = node_sequence

    return paths


def create_map(graph, paths: dict, start_id: str, destination_id: str):
    start_node = graph.get_node(start_id)
    dest_node = graph.get_node(destination_id)

    m = folium.Map(location=start_node.coords, zoom_start=4, tiles="OpenStreetMap")

    colours = [
        "black",
        "red",
        "blue",
        "green",
        "purple",
        "orange",
        "darkred",
    ]

    count_map: dict[str, Any] = dict()

    # add nodes and paths to map
    for i, (agent_name, node_sequence) in enumerate(paths.items()):
        colour = colours[i]

        coordinates = []
        for j, node_id in enumerate(node_sequence):
            node = graph.get_node(node_id)
            count_map_key = f"{node.coords[0]:.3f},{node.coords[1]:.3f}"
            num = (count_map[count_map_key] + 1) if count_map_key in count_map else 0
            count_map[count_map_key] = num
            if j == 0 or j >= len(node_sequence) - 1:
                num = 0

            # add offset so that similar paths don't overlap each other
            coordinates.append(
                [node.coords[0] + (0.05 * num), node.coords[1] + (0.05 * num)]
            )

        folium.PolyLine(
            coordinates,
            color=colour,
            weight=3,
            opacity=0.8,
            popup=f"{agent_name}: {len(node_sequence) - 1} stops",
            tooltip=agent_name,
        ).add_to(m)

        # Add markers for start and end, only once
        if i == 0:
            folium.Marker(
                location=start_node.coords,
                icon=folium.Icon(color="green", icon="flag", prefix="fa"),
                popup=f"Start: {start_node.name}",
                tooltip="Start",
            ).add_to(m)

            folium.Marker(
                location=dest_node.coords,
                icon=folium.Icon(color="red", icon="flag", prefix="fa"),
                popup=f"Destination: {dest_node.name}",
                tooltip="Destination",
            ).add_to(m)

    legend_html = """
    <div style="position:fixed;bottom:48px;left:48px;width:160px;border:2px solid grey;z-index:9999;font-size:14px;background:white;padding:8px">
    <strong>Agent Paths:</strong><br>
    """
    for i, agent_name in enumerate(paths.keys()):
        colour = colours[i % len(colours)]
        legend_html += f'<em style="color:{colour}">■</em> {agent_name}<br>'
    legend_html += "</div>"

    m.get_root().html.add_child(folium.Element(legend_html))  # type: ignore

    return m


def main():
    random.seed(123)

    print("Loading travel graph...")
    graph = load_travel_graph("edges.csv", "nodes.csv")

    print("Running agents...")
    start_id = "paris"
    destination_id = "warsaw"
    budget = 600.0
    paths = get_agent_paths(graph, start_id, destination_id, budget)
    m = create_map(graph, paths, start_id, destination_id)
    output_file = "agent_paths_map.html"
    m.save(output_file)
    print(f"Map saved to {output_file}")


if __name__ == "__main__":
    main()

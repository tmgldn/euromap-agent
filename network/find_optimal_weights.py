import random
import json
import math
from haversine import haversine
from graph import load_travel_graph
from agent import HybridAgent, MinimalAgentStateEdge
from simulation import bearing_difference


# custom HybridAgent with different param weights
class CustomHybridAgent(HybridAgent):
    def __init__(self, speed_weight, population_weight, bearing_weight):
        self.speed_weight = speed_weight
        self.population_weight = population_weight
        self.bearing_weight = bearing_weight

    def _select_edge(self, state, _graph):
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
                speed_score * self.speed_weight
                + population_score * self.population_weight
                + bearing_score * self.bearing_weight
            )

            if total_score > max_score:
                max_score_edge = edge
                max_score = total_score

        return max_score_edge


def run_hybrid_agent_with_weights(
    graph,
    start_node_id,
    destination_node_id,
    speed_score,
    population_score,
    bearing_score,
):
    start_node = graph.get_node(start_node_id)
    destination_node = graph.get_node(destination_node_id)

    agent = CustomHybridAgent(speed_score, population_score, bearing_score)
    summary = agent.race(graph, start_node, destination_node)

    return summary.duration


# each combo of 0.1 intervals that sum to 1
def generate_weight_combinations():
    combinations = []
    for speed in range(0, 11):
        for population in range(0, 11 - speed):
            bearing = 10 - speed - population
            combinations.append((speed / 10, population / 10, bearing / 10))
    return combinations


ITERATIONS = 1000


def main():
    weight_combinations = generate_weight_combinations()

    # Run the agent for each seed and weight combination and take
    # best result
    all_optimal_combinations = []
    for seed in range(ITERATIONS):
        random.seed(seed)
        graph = load_travel_graph("edges.csv", "nodes.csv")

        nodes_with_edges = []
        for node_id in graph._nodes_data:
            node = graph.get_node(node_id)
            try:
                if len(graph.get_edges(node)) > 0:
                    nodes_with_edges.append(node_id)
            except:
                pass

        start_node_id = None
        destination_node_id = None
        distance = -1

        while True:
            start_node_id = random.choice(nodes_with_edges)
            destination_node_id = random.choice(nodes_with_edges)

            if start_node_id == destination_node_id:
                continue

            start_node = graph.get_node(start_node_id)
            destination_node = graph.get_node(destination_node_id)

            distance = haversine(start_node.coords, destination_node.coords)
            if distance >= 1000:
                break

        if start_node_id is None or destination_node_id is None:
            continue

        # Nodes are at least 1000km apart, run the test

        print(
            f"Running seed {seed + 1}/{ITERATIONS}... ({start_node_id} -> {destination_node_id})"
        )
        seed_results = []

        for i, (speed_score, population_score, bearing_score) in enumerate(
            weight_combinations
        ):
            random.seed(seed * 1000 + i)
            duration = run_hybrid_agent_with_weights(
                graph,
                start_node_id,
                destination_node_id,
                speed_score,
                population_score,
                bearing_score,
            )
            seed_results.append(
                {
                    "speed_score": speed_score,
                    "population_score": population_score,
                    "bearing_score": bearing_score,
                    "duration": duration,
                }
            )

        # Find the minimum duration for this seed
        min_duration = min(result["duration"] for result in seed_results)
        # Select all combinations that resulted in the minimum duration
        best_combinations = [
            result for result in seed_results if result["duration"] == min_duration
        ]

        for combo in best_combinations:
            combo["seed"] = seed
            combo["start"] = start_node_id
            combo["destination"] = destination_node_id
            combo["distance_km"] = round(distance, 2)
            combo["min_duration"] = min_duration
            all_optimal_combinations.append(combo)

        print(
            f"Seed {seed + 1}: {start_node_id} -> {destination_node_id} ({round(distance, 2)}km)"
        )
        print(f"  Minimum duration = {min_duration} minutes")
        print(f"  Best combinations: {len(best_combinations)}")

        if (seed + 1) % 100 == 0:
            print(f"Progress: {seed + 1}/1000 seeds completed")
            print(
                f"Total optimal combinations found so far: {len(all_optimal_combinations)}"
            )

    with open("optimal_weight_combos.json", "w") as f:
        json.dump(all_optimal_combinations, f, indent=2)

    print("optimal_weight_combos.json")


if __name__ == "__main__":
    main()

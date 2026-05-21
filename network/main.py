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
    for seed, start, end in get_q3_test_routes():
        random.seed(seed)
        graph = load_travel_graph("edges.csv", "nodes.csv")
        start_id = start
        destination_id = end
        start = graph.get_node(start_id)
        destination = graph.get_node(destination_id)
        print(f"{start_id}->{destination_id}\n")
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
            outcome = (agent_str, summary.result, summary.duration if summary.result == 'success' else -999999999999999, summary.euros if summary.result == 'success' else -999999999999999)
            results[agent_str] = outcome
            outcomes.append(outcome)
        # print(results)

    with open("q3.json", "w") as f:
        json.dump(outcomes, f, indent=2)

    print('written q3 results to q3.json')


def format_duration(minutes: int) -> str:
    hours = minutes // 60
    mins = minutes % 60
    return f"{hours}h{mins:02d}m"


def get_q3_test_routes():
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
        (10, "odense", "sligo"),
        (11, "montpellier", "trondheim"),
        (12, "a-coruna", "durres"),
        (13, "civitavecchia", "kassel"),
        (14, "naples", "barcelona"),
        (15, "bursa", "rotterdam"),
        (16, "aarhus", "perpignan"),
        (17, "nice", "athens"),
        (18, "vigo", "erzurum"),
        (19, "toulouse", "ploiesti"),
        (20, "heraklion", "inverness"),
        (21, "bologna", "swansea"),
        (22, "mao", "villach"),
        (23, "ostrava", "dover"),
        (24, "flensburg", "fira"),
        (25, "metz", "vlore"),
        (26, "hull", "belgrade"),
        (27, "bod", "istanbul"),
        (28, "chisinau", "kuopio"),
        (29, "vaasa", "cork"),
        (30, "brussels", "bod"),
        (31, "copenhagen", "donostia"),
        (32, "narvik", "dresden"),
        (33, "amsterdam", "turku"),
        (34, "svolvaer", "villach"),
        (35, "vienna", "karaman"),
        (36, "zurich", "erzincan"),
        (37, "rostock", "lisbon"),
        (38, "alicante", "bucharest"),
        (39, "york", "constanta"),
        (40, "zadar", "rovaniemi"),
        (41, "palermo", "kars"),
        (42, "bern", "athens"),
        (43, "dubrovnik", "brest"),
        (44, "banja-luka", "nantes"),
        (45, "antalya", "eindhoven"),
        (46, "bordeaux", "vaasa"),
        (47, "liege", "novi-sad"),
        (48, "maribor", "plymouth"),
        (49, "vaduz", "brasov"),
        (50, "tasucu", "stockholm"),
        (51, "galway", "ourense"),
        (52, "arendal", "podgorica"),
        (53, "ancona", "caen"),
        (54, "malaga", "venice"),
        (55, "konya", "limoges"),
        (56, "cosenza", "sundsvall"),
        (57, "marseille", "craiova"),
        (58, "gloucester", "berlin"),
        (59, "a-coruna", "cologne"),
        (60, "koper", "athens"),
        (61, "bod", "saarbrucken"),
        (62, "athens", "rouen"),
        (63, "tasucu", "plzen"),
        (64, "nis", "koblenz"),
        (65, "luxembourg", "riga"),
        (66, "tampere", "manchester"),
        (67, "catania", "svolvaer"),
        (68, "konya", "siofok"),
        (69, "fira", "flensburg"),
        (70, "eindhoven", "dubrovnik"),
        (71, "szczecin", "caldas-da-rainha"),
        (72, "kolding", "tampere"),
        (73, "gloucester", "rijeka"),
        (74, "catania", "eskisehir"),
        (75, "poznan", "kuopio"),
        (76, "bruges", "ourense"),
        (77, "gibraltar", "igoumenitsa"),
        (78, "murcia", "flensburg"),
        (79, "batumi", "nis"),
        (80, "sofia", "a-coruna"),
        (81, "rijeka", "aberdeen"),
        (82, "manchester", "malaga"),
        (83, "narvik", "verona"),
        (84, "dover", "gibraltar"),
        (85, "bern", "cluj-napoca"),
        (86, "athens", "ventspils"),
        (87, "edinburgh", "dubrovnik"),
        (88, "groningen", "bitola"),
        (89, "caldas-da-rainha", "limassol"),
        (90, "hannover", "gijon"),
        (91, "bologna", "turku"),
        (92, "gothenburg", "rennes"),
        (93, "galati", "cork"),
        (94, "siauliai", "nantes"),
        (95, "cluj-napoca", "lugano"),
        (96, "ostrava", "holyhead"),
        (97, "bristol", "genoa"),
        (98, "saint-malo", "drobeta-turnu-severin"),
        (99, "dresden", "salamanca"),
        (100, "erzurum", "kaunas"),
    ]

if __name__ == "__main__":
    exit(main())

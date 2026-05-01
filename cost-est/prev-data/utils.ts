import haversine from "haversine-distance";
import rawCountriesJson from "./inputs/countries.json";
import { NODE_DATA, EDGE_DATA } from "./inputs/network.ts";
import { POI_DATA } from "./inputs/pois.ts";
import {
  Country,
  Node,
  Edge,
  RawCountriesJson,
  EdgeType,
  Step,
  NodeName,
  PointOfInterest,
  Route,
  PoiType,
} from "./types";

type Coordinates = Parameters<typeof haversine>[0];

export const NO_GO_SET = new Set(
  `UA,RU,LY,SY,IQ,IR,IL,LB,PS,NE,ML,EH,MR,TD,SD,AF,PK,MM,BY`.split(",")
);
export const DODGY_SET = new Set(`TN,EG,AZ,AM,CN,IN,BD,ID,PH`.split(","));
export const EDGE_TYPE_TO_NAME: Record<EdgeType, string> = {
  f: "ferry",
  r: "train",
  s: "sleeper train",
  n: "night ferry",
  c: "coach",
};

export const DIRECTION_DISTANCE_M = 10000;
export const DELTA_LAT_COEFF = (0.22 / 25000) * DIRECTION_DISTANCE_M;
export const DELTA_LON_COEFF = (0.37 / 25000) * DIRECTION_DISTANCE_M;

export const FIXED_HOUR_MAP: Record<EdgeType, number> = {
  f: 1.5,
  n: 1.5,
  r: 0.25,
  s: 1.5,
  c: 0.33,
};
export const HOUR_PER_KM_MAP: Record<EdgeType, number> = {
  f: 1 / 46.5,
  r: 1 / 120,
  s: 0,
  c: 1 / 75,
  n: 0,
};

export const kmBetween = <T extends Coordinates, U extends Coordinates>(
  a: T,
  b: U
): number => {
  return haversine(a, b) / 1000;
};

export const getRawHours = (edge: Edge, knownHours?: number) => {
  let travelTime: number;
  if (knownHours) {
    travelTime = knownHours;
  } else {
    const km = kmBetween(edge.from, edge.to);
    if (edge.type === "s") {
      throw new Error("Sleeper train travel time should be known");
    } else if (edge.type === "n") {
      throw new Error("Night ferry travel time should be known");
    } else {
      travelTime = HOUR_PER_KM_MAP[edge.type] * km;
    }
  }
  return travelTime;
};

export const getAwakeHoursInTransit = (edge: Edge, knownHours?: number) => {
  const rawHours = getRawHours(edge, knownHours);
  const awakeTravelTime =
    edge.type === "n" || edge.type === "s"
      ? Math.max(0, rawHours - 8)
      : rawHours;
  return awakeTravelTime + FIXED_HOUR_MAP[edge.type];
};

const CODE_TO_FEATURES_MAP = new Map();
for (const feature of (rawCountriesJson as RawCountriesJson).features) {
  CODE_TO_FEATURES_MAP.set(feature.properties.ISO_A2_EH, [
    ...(CODE_TO_FEATURES_MAP.get(feature.properties.ISO_A2_EH) ?? []),
    feature,
  ]);
}
export const COUNTRIES: Readonly<Country>[] = (
  rawCountriesJson as RawCountriesJson
).features.map((country) => {
  const code = country.properties.ISO_A2_EH;

  let level: 0 | 1 | 2 = 0;
  if (DODGY_SET.has(code)) {
    level = 1;
  } else if (NO_GO_SET.has(code)) {
    level = 2;
  }

  return {
    level,
    code,
    name: country.properties.NAME_EN,
    geojson: {
      type: "FeatureCollection",
      features: CODE_TO_FEATURES_MAP.get(code) ?? [],
    },
  };
});
export const COUNTRIES_MAP = new Map(
  COUNTRIES.map((country) => [country.code, country])
);

export const NODES: Readonly<Node>[] = NODE_DATA.map(
  ([name, country, lat, lon]) => ({
    name,
    country,
    lat,
    lon,
    nearby: [],
  })
);
export const NODES_MAP = new Map<NodeName, Readonly<Node>>(
  NODES.map((node) => [node.name, node])
);

export const EDGES: Readonly<Edge>[] = EDGE_DATA.flatMap(
  ([type_, from_, to_, duration_]) => {
    const from = NODES_MAP.get(from_) as Node;
    const to = NODES_MAP.get(to_) as Node;
    let isBidirectional = true;
    let type: EdgeType;
    if (type_ === "F") {
      type = "f";
    } else if (type_ === "R") {
      type = "r";
    } else if (type_ === "S") {
      type = "s";
    } else if (type_ === "C") {
      type = "c";
    } else if (type_ === "N") {
      type = "n";
    } else {
      isBidirectional = false;
      type = type_;
    }

    const distance = kmBetween(from, to);
    const fakeEdge = {
      type,
      from,
      to,
      hours: -1,
      kmPerH: -1,
      nearby: [],
      rawHours: -1,
    };
    const knownHours = duration_ ? durationToHours(duration_) : undefined;
    const rawHours = getRawHours(fakeEdge, knownHours);
    const hours = getAwakeHoursInTransit(fakeEdge, knownHours);
    const kmPerH = distance / hours;

    return isBidirectional
      ? [
          { type, from, to, hours, kmPerH, rawHours, nearby: [] },
          { type, from: to, to: from, hours, kmPerH, rawHours, nearby: [] },
        ]
      : [{ type, from, to, hours, kmPerH, rawHours, nearby: [] }];
  }
);

export const EDGES_MAP = new Map<Node, Map<Node, Edge>>();
for (const edge of EDGES) {
  const edgeMap = EDGES_MAP.get(edge.from) ?? new Map<Node, Edge>();
  const prevEdge = edgeMap.get(edge.to);
  if (prevEdge === undefined || prevEdge.hours > edge.hours) {
    edgeMap.set(edge.to, edge);
  }
  EDGES_MAP.set(edge.from, edgeMap);
}
const INVERSE_EDGES_MAP = new Map<Node, Map<Node, Edge>>();
for (const edge of EDGES) {
  const edgeMap = INVERSE_EDGES_MAP.get(edge.to) ?? new Map<Node, Edge>();
  const prevEdge = edgeMap.get(edge.from);
  if (prevEdge === undefined || prevEdge.hours > edge.hours) {
    edgeMap.set(edge.from, edge);
  }
  INVERSE_EDGES_MAP.set(edge.to, edgeMap);
}

const poisWithoutNode: PointOfInterest[] = [];
export const POINTS_OF_INTEREST: PointOfInterest[] = POI_DATA.map(
  ([type, name, lat, lon]) => ({
    type,
    name,
    lat,
    lon,
  })
).map((poi_) => {
  let closestNode: Node = NODES[0];
  let closestNodeDistance = kmBetween(closestNode, poi_);
  for (let i = 1; i < NODES.length; i++) {
    const node = NODES[i];
    const distance = kmBetween(node, poi_);
    if (distance < closestNodeDistance) {
      closestNode = node;
      closestNodeDistance = distance;
    }
  }
  const poi = { ...poi_, closestNodeDistance };
  if (closestNodeDistance <= 30) {
    closestNode.nearby.push({ poi, km: closestNodeDistance });
  } else {
    poisWithoutNode.push(poi);
  }
  return poi;
});
for (const node of NODES) {
  node.nearby.sort((a, b) => a.km - b.km);
}
for (const poi of poisWithoutNode) {
  const shortlist = EDGES.filter(
    (edge) => edge.type === "r" || edge.type === "c"
  )
    .filter((edge) => kmBetween(edge.from, poi) < 500)
    .filter((edge) => kmBetween(edge.to, poi) < 500);

  let closestEdge: Edge | undefined;
  let closestDistance = Infinity;
  for (const edge of shortlist) {
    const closestPoint = getClosestPointOnEdge(edge, poi);
    const distance = kmBetween(closestPoint, poi);

    if (distance < closestDistance) {
      closestEdge = edge;
      closestDistance = distance;
    }
  }
  if (closestDistance < 50) {
    const inverseEdge = EDGES_MAP.get(closestEdge!.to)?.get(closestEdge!.from)!;
    closestEdge!.nearby.push({ poi, km: closestDistance });
    inverseEdge.nearby.push({ poi, km: closestDistance });
  }
}
const poiGroup = { c: 1, n: 2, e: 3, a: 4 } as const;
for (const edge of EDGES) {
  edge.nearby.sort((a, b) => {
    const aGroup = poiGroup[a.poi.type];
    const bGroup = poiGroup[b.poi.type];
    if (aGroup === bGroup) {
      return a.km - b.km;
    } else {
      return aGroup - bGroup;
    }
  });
}
for (const node of NODES) {
  node.nearby.sort((a, b) => {
    const aGroup = poiGroup[a.poi.type];
    const bGroup = poiGroup[b.poi.type];
    if (aGroup === bGroup) {
      return a.km - b.km;
    } else {
      return aGroup - bGroup;
    }
  });
}

const poisByType = new Map<PoiType, PointOfInterest[]>();
for (const poi of POINTS_OF_INTEREST) {
  let pois = poisByType.get(poi.type);
  if (!pois) {
    pois = [];
    poisByType.set(poi.type, pois);
  }
  pois.push(poi);
}
export const POIS_GROUPED: {
  type: PoiType;
  label: string;
  pois: PointOfInterest[];
}[] = (
  [
    ["c", "Monuments & Buildings"],
    ["n", "Natural Wonders"],
    ["e", "Exhibitions"],
    ["a", "Amusement Parks"],
  ] as const
).map(([type, label]) => ({
  type,
  label,
  pois: (poisByType.get(type) ?? []).sort((a, b) =>
    a.name.localeCompare(b.name)
  ),
}));

export const formatHours = (hours: number): string => {
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  return `${wholeHours}h${minutes.toString().padStart(2, "0")}`;
};

function durationToHours(duration: string): number {
  const [hours, minutes] = duration.split(":").map(Number);
  return hours + minutes / 60;
}

function getClosestPointOnEdge(
  edge: Edge,
  poi: PointOfInterest
): { lat: number; lon: number } {
  const x1 = edge.from.lat;
  const y1 = edge.from.lon;
  const x2 = edge.to.lat;
  const y2 = edge.to.lon;
  const x3 = poi.lat;
  const y3 = poi.lon;

  const dx = x2 - x1;
  const dy = y2 - y1;

  const t = ((x3 - x1) * dx + (y3 - y1) * dy) / (dx * dx + dy * dy);

  const clampedT = Math.max(0, Math.min(1, t));

  return {
    lat: x1 + clampedT * dx,
    lon: y1 + clampedT * dy,
  };
}

function dijkstra(
  source: Node,
  target: Node,
  edgesMap: Map<Node, Map<Node, Edge>>,
  getHours: (edge: Edge) => number
): Route | undefined {
  const distances = new Map<Node, number>();
  const previousNodes = new Map<Node, Step | null>();
  const unvisitedNodes = new Set<Node>(NODES);

  for (const node of NODES) {
    distances.set(node, Infinity);
  }
  distances.set(source, 0);

  while (unvisitedNodes.size > 0) {
    const currentNode = Array.from(unvisitedNodes).reduce((minNode, node) =>
      distances.get(node)! < distances.get(minNode)! ? node : minNode
    );

    if (distances.get(currentNode) === Infinity) break;
    unvisitedNodes.delete(currentNode);

    const neighbours = edgesMap.get(currentNode);
    if (!neighbours) continue;

    for (const [neighbour, edge] of neighbours) {
      const alternativePath = distances.get(currentNode)! + getHours(edge);
      if (alternativePath < distances.get(neighbour)!) {
        distances.set(neighbour, alternativePath);
        previousNodes.set(neighbour, {
          node: currentNode,
          prevEdge: edge,
          hours: alternativePath,
        });
      }
    }

    if (currentNode === target) break;
  }

  // Build the path from the target to the source
  const steps: Step[] = [];
  let currentNode: Node | null = target;

  while (currentNode && previousNodes.has(currentNode)) {
    const prevStep = previousNodes.get(currentNode);
    steps.unshift({
      node: currentNode,
      prevEdge: prevStep?.prevEdge,
      hours: distances.get(currentNode)!,
    });
    currentNode = prevStep?.node || null;
  }

  // Include the source node in the path explicitly
  if (currentNode === source) {
    steps.unshift({ node: source, hours: 0 });
  }

  return steps.length > 1
    ? { steps, hours: distances.get(target)! }
    : undefined;
}

function initMutableEdgesMap(
  shouldAddRewards: boolean,
  poisToIgnore: Set<string>
): Map<Node, Map<Node, Edge>> {
  const clonedMap = new Map<Node, Map<Node, Edge>>();
  for (const [node, neighbours] of EDGES_MAP) {
    const newNeighbours = new Map<Node, Edge>();
    for (const [neighbour, edge] of neighbours) {
      const nodeReward = shouldAddRewards
        ? -Math.sqrt(
            neighbour.nearby.filter((poi) => !poisToIgnore.has(poi.poi.name))
              .length
          )
        : 0;
      const edgeReward = shouldAddRewards
        ? -Math.sqrt(
            edge.nearby.filter((poi) => !poisToIgnore.has(poi.poi.name)).length
          )
        : 0;
      newNeighbours.set(neighbour, {
        ...edge,
        hours: Math.max(edge.hours * 0.1, edge.hours + nodeReward + edgeReward),
      });
    }
    clonedMap.set(node, newNeighbours);
  }
  return clonedMap;
}

function fixRoute(route: Route): Route {
  const actualSteps: Step[] = [];
  let actualHours = 0;
  for (const step of route.steps) {
    const prevEdge = step.prevEdge
      ? EDGES_MAP.get(NODES_MAP.get(step.prevEdge.from.name)!)!.get(
          NODES_MAP.get(step.prevEdge.to.name)!
        )!
      : undefined;
    actualHours += prevEdge ? prevEdge.hours : 0;
    actualSteps.push({
      node: NODES_MAP.get(step.node.name)!,
      prevEdge,
      hours: actualHours,
    });
  }
  return {
    steps: actualSteps,
    hours: actualHours,
  };
}

function isUniqueRoute(route: Route, prevRoutes: Route[]): boolean {
  for (const prevRoute of prevRoutes) {
    if (route.steps.length !== prevRoute.steps.length) continue;
    let isSame = true;
    for (let i = 0; i < route.steps.length; i++) {
      if (route.steps[i].node.name !== prevRoute.steps[i].node.name) {
        isSame = false;
        break;
      }
    }
    if (isSame) return false;
  }
  return true;
}

const PREV_EDGE_FIXED_PENALTY = 0.5;
const PREV_NODE_FIXED_PENALTY = 0.5;
const PREV_NODE_ADJACENT_FIXED_PENALTY = 0.25;

export function findRoutes(
  from: Node,
  to: Node,
  poisToIgnore: Set<string> = new Set(),
  k: number = 20
): Route[] {
  const diverseRoutes: Route[] = [];
  let edgesMap = initMutableEdgesMap(false, poisToIgnore);
  let shortestRouteHours = Infinity;
  let runCount = 0;

  const edgeDeltas = new Map<Edge, number>();
  const nodeDeltas = new Map<Node, number>();

  const getHours = (edge: Edge) => {
    const edgeDelta = edgeDeltas.get(edge) ?? 0;
    const nodeDelta = nodeDeltas.get(edge.to) ?? 0;
    return edge.hours + edgeDelta + nodeDelta;
  };

  const penalise = (
    edgesMap: Map<Node, Map<Node, Edge>>,
    path: Route,
    shouldPenaliseAdjacentNodes: boolean
  ): void => {
    for (const [i, step] of path.steps.entries()) {
      if (step.prevEdge) {
        const edge = edgesMap.get(step.prevEdge.from)?.get(step.prevEdge.to);
        if (edge) {
          edgeDeltas.set(
            edge,
            (edgeDeltas.get(edge) ?? 0) + PREV_EDGE_FIXED_PENALTY
          );
        }

        if (i !== 0 && i !== path.steps.length - 1) {
          nodeDeltas.set(
            step.prevEdge.to,
            (nodeDeltas.get(step.prevEdge.to) ?? 0) + PREV_NODE_FIXED_PENALTY
          );

          if (shouldPenaliseAdjacentNodes) {
            for (const node of edgesMap.get(step.prevEdge.to)!.keys()) {
              if (node !== from && node !== to) {
                nodeDeltas.set(
                  node,
                  (nodeDeltas.get(node) ?? 0) + PREV_NODE_ADJACENT_FIXED_PENALTY
                );
              }
            }
          }
        }
      }
    }
  };

  while (diverseRoutes.length < k) {
    const route_ = dijkstra(from, to, edgesMap, getHours);
    runCount += 1;
    if (route_) {
      const route = fixRoute(route_);

      if (isUniqueRoute(route, diverseRoutes)) {
        if (route.hours > shortestRouteHours * 2 + 2) {
          break;
        }

        if (route.hours < shortestRouteHours) {
          shortestRouteHours = route.hours;
        }

        diverseRoutes.push(fixRoute(route));
        if (diverseRoutes.length === 1) {
          edgesMap = initMutableEdgesMap(true, poisToIgnore);
        }
      }
      if (runCount > 2) {
        penalise(edgesMap, route, runCount > 3);
      }
    } else {
      break;
    }
  }

  return diverseRoutes.sort((a, b) => a.hours - b.hours);
}

export function tween(
  value: number,
  min: number,
  max: number,
  minDeg: number,
  maxDeg: number
): number {
  if (value <= min) {
    return minDeg;
  } else if (value >= max) {
    return maxDeg;
  } else {
    return minDeg + ((maxDeg - minDeg) * (value - min)) / (max - min);
  }
}

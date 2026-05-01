import { NODES_MAP, EDGES_MAP, kmBetween } from "./utils.ts";
import { Edge, EdgeType, Node } from "./types.ts";

// EdgeType: s = sleeper, r = rail, c = coach, f = ferry, n = nightferry

const RAIL = 20;

// Base coefficients for each country and edge type (train or night train) in Euros per hour
const baseCoefficients: Record<string, Record<EdgeType, number>> = {
  FR: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  DE: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  IT: { r: RAIL * 0.8, s: RAIL * 0.8 * 1.25, c: 4, f: 6, n: 10 },
  GB: { r: RAIL * 1.5, s: RAIL * 1.5 * 1.25, c: 4, f: 6, n: 10 },
  ES: { r: RAIL * 0.7, s: RAIL * 0.7 * 1.25, c: 4, f: 6, n: 10 },
  PT: { r: RAIL * 0.6, s: RAIL * 0.6 * 1.25, c: 4, f: 6, n: 10 },
  NL: { r: RAIL * 1.1, s: RAIL * 1.1 * 1.25, c: 4, f: 6, n: 10 },
  BE: { r: RAIL * 1.0, s: RAIL * 1.0 * 1.25, c: 4, f: 6, n: 10 },
  LU: { r: RAIL * 0.2, s: RAIL * 0.2 * 1.25, c: 4, f: 6, n: 10 },
  CH: { r: RAIL * 2.0, s: RAIL * 2.0 * 1.25, c: 4, f: 6, n: 10 },
  AT: { r: RAIL * 1.0, s: RAIL * 1.0 * 1.25, c: 4, f: 6, n: 10 },
  DK: { r: RAIL * 1.4, s: RAIL * 1.4 * 1.25, c: 4, f: 6, n: 10 },
  SE: { r: RAIL * 1.2, s: RAIL * 1.2 * 1.25, c: 4, f: 6, n: 10 },
  NO: { r: RAIL * 1.8, s: RAIL * 1.8 * 1.25, c: 4, f: 6, n: 10 },
  FI: { r: RAIL * 1.2, s: RAIL * 1.2 * 1.25, c: 4, f: 6, n: 10 },
  IE: { r: RAIL * 1.5, s: RAIL * 1.5 * 1.25, c: 4, f: 6, n: 10 },
  PL: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  CZ: { r: RAIL * 0.5, s: RAIL * 0.5 * 1.25, c: 4, f: 6, n: 10 },
  SK: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  HU: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  RO: { r: RAIL * 0.3, s: RAIL * 0.3 * 1.25, c: 4, f: 6, n: 10 },
  BG: { r: RAIL * 0.3, s: RAIL * 0.3 * 1.25, c: 4, f: 6, n: 10 },
  HR: { r: RAIL * 0.6, s: RAIL * 0.6 * 1.25, c: 4, f: 6, n: 10 },
  SI: { r: RAIL * 0.6, s: RAIL * 0.6 * 1.25, c: 4, f: 6, n: 10 },
  GR: { r: RAIL * 0.5, s: RAIL * 0.5 * 1.25, c: 4, f: 6, n: 10 },
  CY: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  MT: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  EE: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  LV: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  LT: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  IS: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  LI: { r: RAIL * 2.0, s: RAIL * 2.0 * 1.25, c: 4, f: 6, n: 10 },
  MC: { r: RAIL * 1.0, s: RAIL * 1.0 * 1.25, c: 4, f: 6, n: 10 },
  SM: { r: RAIL * 0.8, s: RAIL * 0.8 * 1.25, c: 4, f: 6, n: 10 },
  VA: { r: RAIL * 1, s: RAIL * 1 * 1.25, c: 4, f: 6, n: 10 },
  RU: { r: RAIL * 0.6, s: RAIL * 0.6 * 1.25, c: 4, f: 6, n: 10 },
  UA: { r: RAIL * 0.3, s: RAIL * 0.3 * 1.25, c: 4, f: 6, n: 10 },
  BY: { r: RAIL * 0.3, s: RAIL * 0.3 * 1.25, c: 4, f: 6, n: 10 },
  MD: { r: RAIL * 0.3, s: RAIL * 0.3 * 1.25, c: 4, f: 6, n: 10 },
  AL: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  RS: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  MK: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  ME: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  BA: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  XK: { r: RAIL * 0.4, s: RAIL * 0.4 * 1.25, c: 4, f: 6, n: 10 },
  AM: { r: RAIL * 0.5, s: RAIL * 0.5 * 1.25, c: 4, f: 6, n: 10 },
  GE: { r: RAIL * 0.5, s: RAIL * 0.5 * 1.25, c: 4, f: 6, n: 10 },
  AZ: { r: RAIL * 0.5, s: RAIL * 0.5 * 1.25, c: 4, f: 6, n: 10 },
  TR: { r: RAIL * 0.6, s: RAIL * 0.6 * 1.25, c: 4, f: 6, n: 10 },
  AD: { r: RAIL * 1.0, s: RAIL * 1.0 * 1.25, c: 4, f: 6, n: 10 },
};

const COST_TO_HOURS = (eur: number) => eur / 50;

// Function to calculate typical ticket cost
const estimateTicketCost = (
  countryCode: string,
  durationHours: number,
  edgeType: EdgeType
): number => {
  // If the country code or edge type is not mapped, fall back to default rates
  const countryCoefficients = baseCoefficients[countryCode];

  if (!countryCoefficients) {
    throw new Error(`Country code ${countryCode}`);
  }
  if (!countryCoefficients[edgeType]) {
    throw new Error(
      `Edge type ${edgeType} is not supported in country ${countryCode}`
    );
  }

  // Calculate the base cost using the country- and edge-type-specific coefficient
  const baseCost = durationHours * countryCoefficients[edgeType];

  // Return the final calculated cost, rounded to the nearest Euro
  return Math.round(baseCost);
};

type QueueItem = {
  node: Node;
  timeCost: number;
  edges: Edge[];
};

type NodeResult = { totalKm: number; timeCost: number; edges: Edge[] };

const dijkstraSearch = (startNode: Node): Map<Node, NodeResult> => {
  const result = new Map<Node, NodeResult>();

  // Priority queue for Dijkstra's algorithm, initially with the start node
  const queue: Array<QueueItem> = [];
  queue.push({ node: startNode, timeCost: 0, edges: [] });

  // Map to track the shortest time to reach each node
  const shortestTimes = new Map<Node, number>();
  shortestTimes.set(startNode, 0);

  // Set to keep track of visited nodes
  const visited = new Set<Node>();

  while (queue.length > 0) {
    // Sort the queue by total hours (ascending) and pick the node with the smallest timeCost
    queue.sort((a, b) => a.timeCost - b.timeCost);
    const { node, timeCost, edges } = queue.shift()!;

    // If this node is already visited, skip it
    if (visited.has(node)) continue;

    // Mark the node as visited
    visited.add(node);

    // Store the total distance in the result map
    result.set(node, {
      totalKm: kmBetween(startNode, node),
      timeCost,
      edges: [...edges],
    });

    // Get all edges from the current node
    const edgesFromNode = EDGES_MAP.get(node);
    if (edgesFromNode) {
      for (const [nextNode, edge] of edgesFromNode) {
        if (!visited.has(nextNode)) {
          const newEdges = [...edges, edge];
          const newTimeCost =
            timeCost +
            edge.hours +
            COST_TO_HOURS(
              estimateTicketCost(edge.from.country, edge.rawHours, edge.type)
            );

          // If the new time is shorter, update the shortestTimes map and add to queue
          if (
            !shortestTimes.has(nextNode) ||
            newTimeCost < shortestTimes.get(nextNode)!
          ) {
            shortestTimes.set(nextNode, newTimeCost);

            queue.push({
              node: nextNode,
              timeCost: newTimeCost,
              edges: newEdges,
            });
          }
        }
      }
    }
  }

  return result;
};

const map = dijkstraSearch(NODES_MAP.get("London")!);

const sortedNodesByDistance = [...map].sort(
  (a, b) => a[1].totalKm - b[1].totalKm
);

const paths: Array<NodeResult & { node: Node }> = [];

let prevLeastHours = Infinity;
for (let i = sortedNodesByDistance.length - 1; i >= 0; i--) {
  const [node, { timeCost, edges }] = sortedNodesByDistance[i];
  if (timeCost < prevLeastHours) {
    paths.push({ node, timeCost, totalKm: map.get(node)!.totalKm, edges });
    prevLeastHours = timeCost;
  }
}

const quickDests = paths
  .toReversed()
  .slice(1)
  .reduce(
    (map, data) => {
      map.set(data.timeCost, data);
      return map;
    },
    new Map<
      number,
      {
        node: Node;
        timeCost: number;
        totalKm: number;
        edges: Edge[];
      }
    >()
  );

const edgeTypeMap: Record<EdgeType, string> = {
  n: "🚢",
  c: "🚌",
  s: "🚃",
  r: "🚝",
  f: "⛴️",
};

const countryMap: Record<string, string> = {
  GB: "🇬🇧",
  FR: "🇫🇷",
  DE: "🇩🇪",
  NL: "🇳🇱",
  BE: "🇧🇪",
  LU: "🇱🇺",
  CH: "🇨🇭",
  IT: "🇮🇹",
  ES: "🇪🇸",
  PT: "🇵🇹",
  IE: "🇮🇪",
  DK: "🇩🇰",
  SE: "🇸🇪",
  NO: "🇳🇴",
  FI: "🇫🇮",
  EE: "🇪🇪",
  LV: "🇱🇻",
  LT: "🇱🇹",
  PL: "🇵🇱",
  CZ: "🇨🇿",
  SK: "🇸🇰",
  SI: "🇸🇮",
  HR: "🇭🇷",
  RS: "🇷🇸",
  BA: "🇧🇦",
  ME: "🇲🇪",
  AL: "🇦🇱",
  AT: "🇦🇹",
  HU: "🇭🇺",
  RO: "🇷🇴",
  BG: "🇧🇬",
  TR: "🇹🇷",
  GR: "🇬🇷",
  CY: "🇨🇾",
  GE: "🇬🇪",
  AM: "🇦🇲",
  AZ: "🇦🇿",
};

console.log(
  [...quickDests.values()]
    .map(({ node, timeCost, totalKm, edges }) => {
      let cost = 0;
      for (const edge of edges) {
        cost += estimateTicketCost(edge.from.country, edge.rawHours, edge.type);
      }
      cost *= 0.85;

      return `${node.name.padEnd(15, " ")} ${totalKm
        .toFixed(0)
        .padStart(6, " ")}km ${timeCost
        .toFixed(0)
        .padStart(3, " ")}h ${Math.round(totalKm / timeCost)
        .toString()
        .padStart(4, " ")}km/h ${`£${cost.toFixed(0)}`.padStart(
        6,
        " "
      )}  ${edges
        .map((edge) => {
          return `${countryMap[edge.from.country]}${edgeTypeMap[edge.type]}`;
        })
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(" ")}`;
    })
    .join("\n")
);

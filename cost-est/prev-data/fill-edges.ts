import neatCsv from "neat-csv";
import fs from "fs";

const csv = fs.readFileSync("edges.csv", "utf8");

// const routeMap = new Map<
//   string,
//   {
//     mins: string;
//     euros_low: string;
//     euros_high: string;
//     notes: string;
//   }
// >();

import { nodes } from "./nodes.js";

const nodeMap = new Map<string, (typeof nodes)[0]>();
for (const node of nodes) {
  nodeMap.set(node.id, node);
}

import haversine from "haversine-distance";

type Coordinates = Parameters<typeof haversine>[0];

// const EDGE_TYPE_TO_NAME = {
//   f: "ferry",
//   r: "train",
//   s: "sleeper train",
//   n: "night ferry",
//   c: "coach",
// };
const HOUR_PER_KM_MAP = {
  nighttrain: 1 / 80,
  train: 1 / 120,
  bus: 1 / 75,
  nightbus: 1 / 65,
  ferry: 1 / 46.5,
  nightferry: 1 / 46.5,
};

const kmBetween = <T extends Coordinates, U extends Coordinates>(
  a: T,
  b: U,
): number => {
  return haversine(a, b) / 1000;
};

const lines = ["type,from,to,mins,euros_low,euros_high,notes"];

for (const data of await neatCsv(csv)) {
  console.log(data);

  const from = nodeMap.get(data.from)!;
  const to = nodeMap.get(data.to)!;
  const km = kmBetween(from, to);

  const mins = Math.round(
    km *
      60 *
      HOUR_PER_KM_MAP[
        data.type as
          | "nighttrain"
          | "train"
          | "bus"
          | "nightbus"
          | "ferry"
          | "nightferry"
      ],
  );

  const hhmm =
    Math.floor(mins / 60).toString() +
    ":" +
    (mins % 60).toString().padStart(2, "0") +
    "*";

  lines.push(
    [
      data.type,
      data.from,
      data.to,
      data.mins || hhmm,
      data.euros_low,
      data.euros_high,
      data.notes,
    ].join(","),
  );
}

fs.writeFileSync("edges2.csv", lines.join("\n") + "\n");

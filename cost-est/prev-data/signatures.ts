import {
  // NODE_DATA,
  EDGE_DATA,
} from "./inputs/network.js";
// import { createInterface } from "node:readline/promises";
// import { stdin as input, stdout as output } from "process";
import { N, nodes } from "./nodes.js";
import fs from "node:fs/promises";
import { E } from "./edges.js";

// const slugify = (str: string): string =>
//   str
//     .normalize("NFD")
//     .replaceAll(/[\u0300-\u036f]/g, "")
//     .toLowerCase()
//     .replace(/[^a-z0-9]+/g, "-")
//     .replace(/^-|-$/g, "");

// const ignoreList = new Set(["Roscoff", "Taşucu", "Gibraltar"]);

// const ask = async (question: string): Promise<string> => {
//   let answer = "";
//   while (answer === "") {
//     const rl = createInterface({ input, output });
//     answer = (await rl.question(question)).trim();
//     rl.close();
//   }
//   return answer;
// };

export const edges: E[] = [];

const LOOKUP = {
  s: "nighttrain",
  r: "train",
  c: "bus",
  f: "ferry",
  n: "nightferry",
} as const;

const NODES = new Map<string, N>();
for (const node of nodes) {
  NODES.set(node.name, node);
}

let str = "type,from,to,mins,euros_low,euros_high\n";

for (let i = 0; i < EDGE_DATA.length; i++) {
  const [type_, from_, to_, duration_] = EDGE_DATA[i];

  const typeLower = type_.toLowerCase() as Lowercase<typeof type_>;
  if (type_ !== typeLower) {
    EDGE_DATA.push([
      type_.toLowerCase() as Lowercase<typeof type_>,
      to_,
      from_,
      duration_,
    ]);
  }
  const t: E["t"] = LOOKUP[typeLower];

  const to = NODES.get(to_)!;
  const from = NODES.get(from_)!;
  if (!to || !from) {
    console.log("Cannot find matching nodes for edge", from_, to_);
    console.log({
      from: NODES.has(from_),
      to: NODES.has(to_),
    });
    process.exit(1);
  }

  let minutes = -1;
  if (duration_) {
    const [h, m] = duration_.split(":");
    minutes = Math.round(Number.parseInt(h) * 60 + Number.parseInt(m));
  }

  str += `${LOOKUP[typeLower]},${from.id},${to.id},${
    duration_ ?? ""
  },${-1},${-1}\n`;

  edges.push({
    t,
    from: from.id,
    to: to.id,
    euros: {
      low: -1,
      high: -1,
    },
    duration: minutes,
  });
}

await fs.writeFile("edges.csv", str);

// await fs.writeFile("edges.json", JSON.stringify(edges, null, 2));

// console.log(nodes);

// ---

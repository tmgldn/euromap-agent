import neatCsv from "neat-csv";
import fs from "node:fs";
import { nodes } from "../prev-data/nodes";

const edgesCsv = fs.readFileSync("./cost-est/prev-data/edges.csv", "utf8");

const countryToFlixCostPerMin: Record<string, number> = {};
{
  const flixCsv = await neatCsv(
    fs.readFileSync("./cost-est/new-data/flix.csv", "utf8"),
  );
  for (const row of flixCsv) {
    const durationPair = row.duration.split(":").map((x) => Number.parseInt(x));
    const durationInt = durationPair[0] * 60 + durationPair[1];
    countryToFlixCostPerMin[row.country] =
      Number.parseFloat(row.euros) / durationInt;
  }
}

const countryToNightTrainPrices: Record<string, [min: number, max: number]> =
  {};
{
  const nighttrainJson = JSON.parse(
    fs
      .readFileSync("./cost-est/new-data/nighttrain.jsonc", "utf8")
      .replaceAll(/\/\/.*|\,(?=\s*\})/g, ""),
  );
  for (const k in nighttrainJson) {
    const arr = nighttrainJson[k]
      .split(",")
      .map((x: string) => Number.parseInt(x))
      .filter((y: number) => !Number.isNaN(y))
      .sort((a: number, b: number) => a - b);
    countryToNightTrainPrices[k] = [arr.at(0)!, arr.at(-1)!];
  }
}

const countryToTrainPricePerKm: Record<string, [min: number, max: number]> = {};
{
  const adv = JSON.parse(
    fs.readFileSync("./cost-est/new-data/train-advance.json", "utf8"),
  );
  const day = JSON.parse(
    fs.readFileSync("./cost-est/new-data/train-on_day.json", "utf8"),
  );
  for (const k in adv) {
    countryToTrainPricePerKm[k] = [adv[k], day[k]];
  }
}

const nodeMap = new Map<string, (typeof nodes)[0]>();
for (const node of nodes) {
  nodeMap.set(node.id, node);
}

import haversine from "haversine-distance";

type Coordinates = Parameters<typeof haversine>[0];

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

const lines = ["type,from,to,mins,euros_low,euros_high"];

for (const data of await neatCsv(edgesCsv)) {
  const edgeType = data.type as
    | "nighttrain"
    | "train"
    | "bus"
    | "nightbus"
    | "ferry"
    | "nightferry";

  const from = nodeMap.get(data.from)!;
  const to = nodeMap.get(data.to)!;
  const km = kmBetween(from, to);

  let mins: number;
  if (data.mins) {
    const minsPair = data.mins.split(":").map((x) => Number.parseInt(x));
    const minsInt = minsPair[0] * 60 + minsPair[1];
    mins = minsInt;
  } else {
    let guessMins = Math.round(km * 60 * HOUR_PER_KM_MAP[edgeType]);
    mins = guessMins;
  }

  let minEuros: number;
  let maxEuros: number;
  {
    if (edgeType === "nightbus") {
      if (data.from === "toulouse") {
        minEuros = 36;
      } else if (data.from === "brasov") {
        minEuros = 30;
      } else {
        // alesund
        minEuros = 76;
      }
      maxEuros = Math.floor(minEuros * 1.25);
    } else if (edgeType === "ferry") {
      // assumes 0 at <=2hrs, 1 at >=4hrs, lin interp between
      const coeff = Math.max(Math.min((mins - 120) / 120, 1), 1);
      minEuros = Math.round(30 + coeff * 20);
      maxEuros = minEuros + minEuros;
    } else if (edgeType === "bus") {
      const meanFlixCostPerMin =
        (countryToFlixCostPerMin[from.country] +
          countryToFlixCostPerMin[to.country]) /
        2;

      minEuros = Math.round(meanFlixCostPerMin * mins);
      maxEuros = minEuros + minEuros;
    } else if (edgeType === "nightferry") {
      // overnight ferry prices are pretty consistent
      // 70 for seat
      // 125 for bed
      minEuros = 70;
      maxEuros = 125;
    } else if (edgeType === "nighttrain") {
      minEuros = Math.round(
        (countryToNightTrainPrices[from.country][0] +
          countryToNightTrainPrices[to.country][0]) /
          2,
      );
      maxEuros = Math.round(
        (countryToNightTrainPrices[from.country][1] +
          countryToNightTrainPrices[to.country][1]) /
          2,
      );
    } else {
      // train
      const meanAdvCostPerKm =
        (countryToTrainPricePerKm[from.country][0] +
          countryToTrainPricePerKm[to.country][0]) /
        2;
      const meanDayCostPerKm =
        (countryToTrainPricePerKm[from.country][1] +
          countryToTrainPricePerKm[to.country][1]) /
        2;

      // maxes out at about +50eur for FR<->GB
      const extraEurosForCrossBorder =
        from.country === to.country ? 0 : 400 * meanDayCostPerKm ** 1.5;

      minEuros = Math.round(meanAdvCostPerKm * km + extraEurosForCrossBorder);
      maxEuros = Math.round(meanDayCostPerKm * km + extraEurosForCrossBorder);
    }
  }

  lines.push(
    [
      data.type,
      data.from,
      data.to,
      mins + 5,
      minEuros,
      maxEuros,
      data.caveats,
    ].join(","),
  );
}

fs.writeFileSync("edges.csv", lines.join("\n") + "\n");

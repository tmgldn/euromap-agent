const S = require("simple-statistics");
const data = require("../../q3.json");

const FAILURES = {};
const SUCCESS_MINS = {};
const SUCCESS_COSTS = {};

for (const [agentName, result, mins, euros] of data) {
  if (result === "success") {
    const arr = SUCCESS_MINS[agentName] ?? [];
    arr.push(mins);
    SUCCESS_MINS[agentName] = arr;
    const arr2 = SUCCESS_COSTS[agentName] ?? [];
    arr2.push(euros);
    SUCCESS_COSTS[agentName] = arr2;
  } else {
    FAILURES[agentName] = (FAILURES[agentName] || 0) + 1;
  }
}

console.log(SUCCESS_MINS);

for (const [label, obj] of [
  ["mins", SUCCESS_MINS],
  ["euro", SUCCESS_COSTS],
]) {
  for (const agentName of [
    "BeelineAgent",
    "MajorHubsAgent",
    "DistanceFirstAgent",
    "SpeedFirstAgent",
    "OnTheMoveAgent",
    "HybridAgent",
    "OptimalTimeAgent",
  ]) {
    const list = obj[agentName];

    let mean = S.mean(list);
    let stddev = S.sampleStandardDeviation(list);
    list.sort();
    let median = Math.round((list[49] + list[50]) / 2);

    if (label === "euro") {
      console.log(
        "|" +
          agentName.slice(0, -5) +
          "|€" +
          mean.toFixed(2) +
          " (±" +
          stddev.toFixed(2) +
          ") |" +
          "€" +
          median.toFixed(2) +
          "|",
      );
    } else {
      mean = Math.round(mean);
      stddev = Math.round(stddev);
      median = Math.round(median);

      mean_d = Math.floor(mean / 1440);
      mean_h = Math.floor((mean % 1440) / 60);
      mean_m = Math.floor(mean % 60);

      stddev_d = Math.floor(stddev / 1440);
      stddev_h = Math.floor((stddev % 1440) / 60);
      stddev_m = Math.floor(stddev % 60);

      median_d = Math.floor(median / 1440);
      median_h = Math.floor((median % 1440) / 60);
      median_m = Math.floor(median % 60);

      console.log(
        "|" +
          agentName.slice(0, -5) +
          "|" +
          mean.toFixed(0) +
          "m / " +
          mean_d +
          "d" +
          mean_h +
          "h" +
          mean_m +
          "m (±" +
          stddev.toFixed(0) +
          "m / ±" +
          stddev_d +
          "d" +
          stddev_h +
          "h" +
          stddev_m +
          "m" +
          ") |" +
          "" +
          median.toFixed(0) +
          "m / " +
          median_d +
          "d" +
          median_h +
          "h" +
          median_m +
          "m|",
      );
    }
  }
}

console.log(FAILURES);

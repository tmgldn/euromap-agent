const S = require("simple-statistics");
const combos = require("../../optimal_weight_combos.json");

const byPair = {};

for (const combo of combos) {
  const key = combo.start + ":" + combo.destination;
  byPair[key] = [
    ...(byPair[key] || []),
    [combo.speed_score, combo.population_score, combo.bearing_score],
  ];
}

const grouped = [];

for (const [k, v] of Object.entries(byPair)) {
  grouped.push([
    v.reduce((a, b) => a + b[0], 0) / v.length,
    v.reduce((a, b) => a + b[1], 0) / v.length,
    v.reduce((a, b) => a + b[2], 0) / v.length,
  ]);
}

const speed = new Array(grouped.length);
const population = new Array(grouped.length);
const bearing = new Array(grouped.length);

for (const [i, [s, p, b]] of grouped.entries()) {
  speed[i] = s;
  population[i] = p;
  bearing[i] = b;
}

for (const [label, list] of Object.entries({
  speed,
  population,
  bearing,
})) {
  const mean = S.mean(list);
  const stddev = S.sampleStandardDeviation(list);
  const median = S.median(list);
  const p25 = S.quantile(list, 0.25);
  const p75 = S.quantile(list, 0.75);
  console.log(label, {
    mean,
    stddev,
    median,
    p25,
    p75,
  });
}

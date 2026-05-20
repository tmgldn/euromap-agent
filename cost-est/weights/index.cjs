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

console.log({
  speed: grouped.reduce((a, b) => a + b[0], 0) / grouped.length,
  population: grouped.reduce((a, b) => a + b[1], 0) / grouped.length,
  bearing: grouped.reduce((a, b) => a + b[2], 0) / grouped.length,
});

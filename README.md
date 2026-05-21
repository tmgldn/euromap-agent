This repo contains the data for the network graph, compiled from:

`cost-est/{prev-data,new-data,combine}`

into

`{edges,nodes}.csv`

All modelling and analysis is done in `network/*.py`

A visualisation map was generated and saved as `agent_paths_map.html`.

---

The code uses a mix of Python and Node.js.

In both cases, the code often uses types and follows the modern development approach of prioritising clear variable names over aggressive commenting, using comments to point out primarily things that cannot be easily gleaned from the code.

---

Install dependencies via pip / npm (`pip install -r requirements.txt`, `npm install`)

Key scripts:

- `python network/main.py` - a quick demo run
- `python find_optimal_weights.py` - runs over 1000 routes to find optimal weights (long runtime)

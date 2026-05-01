import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  NODES,
  COUNTRIES,
  EDGES,
  POINTS_OF_INTEREST,
  findRoutes,
  formatHours,
  EDGE_TYPE_TO_NAME,
  DELTA_LON_COEFF,
  DELTA_LAT_COEFF,
  COUNTRIES_MAP,
  tween,
  POIS_GROUPED,
} from "./utils.ts";
import { Node } from "./types.ts";
import { Fragment } from "preact/jsx-runtime";
import { Minus, Plus, X } from "lucide-preact";

const isTouchDevice = !window.matchMedia("(any-pointer: fine)").matches;

export function Map() {
  const [fromNode, setFromNode] = useState<Node>();
  const [toNode, setToNode] = useState<Node>();
  const [isRouteOpen, setIsRouteOpen] = useState(true);
  const [routeIndex, setRouteIndex] = useState(0);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [poisToIgnore, setPoisToIgnore] = useState(
    new Set<string>(JSON.parse(localStorage.getItem("poisToHide") ?? "[]"))
  );

  const mapWrapperElRef = useRef<HTMLDivElement>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map>();

  const routes = useMemo(() => {
    if (fromNode && toNode) {
      return findRoutes(fromNode, toNode, poisToIgnore);
    } else {
      return undefined;
    }
  }, [fromNode, toNode]);

  const route = routes?.[routeIndex];

  useEffect(() => {
    setRouteIndex(0);
  }, [toNode, fromNode]);

  useEffect(() => {
    if (!mapRef.current) {
      const mapEl = mapElRef.current;
      const wrapperEl = mapWrapperElRef.current;
      if (mapEl && wrapperEl) {
        const map = L.map("map", {
          zoomSnap: 0.5,
          attributionControl: false,
        }).setView([53, 15.5], 4.5);
        map.createPane("activeOverlayPane");
        map.getPane("activeOverlayPane")!.style.zIndex = "430";
        map.createPane("nodePane");
        map.getPane("nodePane")!.style.zIndex = "460";
        map.createPane("poiPane");
        map.getPane("poiPane")!.style.zIndex = "470";
        map.createPane("activeNodePane");
        map.getPane("activeNodePane")!.style.zIndex = "480";
        map.on("zoom", () => {
          if (map.getZoom() >= 5) {
            wrapperEl.setAttribute("data-zoom", `${Math.floor(map.getZoom())}`);
          } else {
            wrapperEl.removeAttribute("data-zoom");
          }
        });

        for (const { geojson } of COUNTRIES) {
          let border = "#000";
          let fill = "#bbecd8";
          L.geoJSON(geojson, {
            style: {
              weight: 1,
              fillOpacity: 1,
              opacity: 1,
              fillColor: fill,
              color: border,
            },
          }).addTo(map);
        }

        mapRef.current = map;
      }
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = undefined;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers: Array<{
      layer: L.Layer;
      clickListener?: L.LeafletMouseEventHandlerFn;
      tooltipOpenListener?: L.LeafletEventHandlerFn;
    }> = [];
    let onZoom: L.LeafletEventHandlerFn | undefined;

    if (map) {
      for (const edge of EDGES) {
        const { from, to, type, kmPerH } = edge;
        const latlngs: L.LatLngExpression[] = [
          [from.lat, from.lon],
          [to.lat, to.lon],
        ];
        const o: L.PolylineOptions = { opacity: 0.35, weight: 2 };
        if (type === "r") {
          o.color = `hsl(${tween(kmPerH, 80, 200, 40, 0)}deg, 100%, 50%)`;
        } else if (type === "c") {
          o.color = "#090";
        } else if (type === "f") {
          o.color = "#00c";
        } else if (type === "n") {
          o.color = "#006";
        } else if (type === "s") {
          o.color = "#c6c";
          o.opacity = 0.08;
        }
        let isOnOptimalPath = false;
        if (route) {
          for (const step of route.steps) {
            if (step.prevEdge === edge) {
              isOnOptimalPath = true;
              break;
            }
          }
          if (isOnOptimalPath) {
            o.weight = 4;
            o.opacity = 1;
            o.pane = "activeOverlayPane";
          }
        }
        {
          // Create a midpoint to prevent each direction from overlapping
          const sign = to.name > from.name ? 1 : -1;

          const deltaLatDistance = (to.lat - from.lat) * 111.2;
          const deltaLonDistance = (to.lon - from.lon) * 66.92;
          const gradient = Math.abs(deltaLatDistance / deltaLonDistance);
          const isVerticalish = gradient > 1;
          const deltaLat = isVerticalish ? 0 : sign * DELTA_LAT_COEFF;
          const deltaLon = isVerticalish ? sign * DELTA_LON_COEFF : 0;
          const midpoint: [number, number] = [
            (from.lat + to.lat) / 2 + deltaLat,
            (from.lon + to.lon) / 2 + deltaLon,
          ];
          latlngs.splice(1, 0, midpoint);
        }
        const polyline = L.polyline(latlngs, o).addTo(map);
        let tooltipOpenListener: L.LeafletEventHandlerFn | undefined;
        if (!isTouchDevice) {
          polyline.bindTooltip(
            `<span style="display:inline-block;line-height:1.2"><small><strong>${EDGE_TYPE_TO_NAME[type]}</strong></small><br /><small>from</small> ${from.name}<br/><small>to</small> ${to.name}</span>`
          );
          tooltipOpenListener = () => {
            for (const { layer } of layers) {
              if (layer !== polyline) {
                layer.closeTooltip();
              }
            }
          };
          polyline.on("tooltipopen", tooltipOpenListener);
        }
        layers.push({ layer: polyline, tooltipOpenListener });
      }

      for (const node of NODES) {
        const { name, country, lat, lon } = node;
        let isOnOptimalPath = false;
        if (route) {
          for (const step of route.steps) {
            if (step.node === node) {
              isOnOptimalPath = true;
              break;
            }
          }
        }
        let isStopOnOptimalPath =
          isOnOptimalPath && node !== fromNode && node !== toNode;

        const o: Partial<L.CircleMarkerOptions> & { radius: number } = {
          fillColor: "#fff",
          radius: 6,
        };
        if (isStopOnOptimalPath) {
          o.fillColor = "#666";
        } else if (node === fromNode) {
          o.fillColor = "#0c0";
          o.radius = 8;
        } else if (node === toNode) {
          o.fillColor = "#c00";
          o.radius = 8;
        }
        if (isTouchDevice) {
          o.radius = 10;
        }
        const circle = L.circleMarker([lat, lon], {
          color: "black",
          fillOpacity: 1,
          weight: 1,
          pane: isOnOptimalPath ? "activeNodePane" : "nodePane",
          ...o,
        }).addTo(map);
        const text = L.marker([lat, lon], {
          icon: L.divIcon({
            className: "text-label node",
            html: `<span><strong>${name}</strong></span>`,
          }),
          zIndexOffset: 1,
          pane: isOnOptimalPath ? "activeNodePane" : "nodePane",
        }).addTo(map);
        circle.bindTooltip(`<strong>${name}</strong> (${country})`);
        const clickListener: L.LeafletMouseEventHandlerFn = (event) => {
          event.originalEvent.stopPropagation();
          if (fromNode === node) {
            if (toNode === undefined) {
              setFromNode(undefined);
            } else {
              setToNode(undefined);
            }
          } else if (fromNode === undefined) {
            setFromNode(node);
          } else if (toNode === undefined) {
            setToNode(node);
          } else {
            setFromNode(node);
            setToNode(undefined);
          }
        };
        circle.on("click", clickListener);
        layers.push({ layer: circle, clickListener }, { layer: text });
      }

      for (const {
        type,
        name,
        lat,
        lon,
        closestNodeDistance,
      } of POINTS_OF_INTEREST) {
        if (!poisToIgnore.has(name)) {
          const o: Partial<L.CircleMarkerOptions> = {
            fillOpacity: 1,
            weight: 1,
            pane: "poiPane",
            className: `poi-marker ${
              closestNodeDistance <= 40 ? "is-near-node" : "is-not-near-node"
            }`,
          };
          if (type === "a") {
            o.fillColor = "#f9f";
            o.color = "#c6c";
          } else if (type === "c") {
            o.fillColor = "#fc0";
            o.color = "#c90";
          } else if (type === "n") {
            o.fillColor = "#0e3";
            o.color = "#0b2";
          } else if (type === "e") {
            o.fillColor = "#ccc";
            o.color = "#999";
          }

          const circle = L.circleMarker([lat, lon], { radius: 2, ...o }).addTo(
            map
          );
          const text = L.marker([lat, lon], {
            icon: L.divIcon({
              className: `text-label poi ${
                closestNodeDistance <= 40 ? "is-near-node" : "is-not-near-node"
              }`,
              html: `<span><strong>${name}</strong></span>`,
            }),
            zIndexOffset: 1,
            pane: "nodePane",
          }).addTo(map);
          circle.bindTooltip(`<strong>${name}</strong>`);
          layers.push({ layer: circle }, { layer: text });
        }
      }

      onZoom = () => {
        const layersWithOpenTooltip = layers.filter(
          (layer) =>
            layer.layer instanceof L.CircleMarker && layer.layer.isTooltipOpen()
        );
        // if still open after zoom, close it
        setTimeout(() => {
          for (const layer of layersWithOpenTooltip) {
            if (layer.layer instanceof L.CircleMarker) {
              if (layer.layer.isTooltipOpen()) {
                layer.layer.closeTooltip();
              }
            }
          }
        }, 250);
      };
      map.on("zoom", onZoom);

      return () => {
        for (const { layer, clickListener, tooltipOpenListener } of layers) {
          if (clickListener) {
            layer.off("click", clickListener);
          }
          if (tooltipOpenListener) {
            layer.off("tooltipopen", tooltipOpenListener);
          }
          map.removeLayer(layer);
        }
        if (onZoom) {
          map.off("zoom", onZoom);
        }
      };
    }
  }, [fromNode, toNode, route, poisToIgnore]);

  return (
    <div
      id="map-wrapper"
      onScroll={(event) => {
        event.preventDefault();
      }}
      ref={mapWrapperElRef}
    >
      <div id="map" ref={mapElRef} />
      {route ? (
        isRouteOpen ? (
          <div id="overlay">
            <div id="overlay-inner">
              <div id="overlay-inner-inner">
                <div style="display: flex; justify-content: space-between">
                  <div id="overlay-active-route">
                    Route{" "}
                    <button
                      id="overlay-route-prev"
                      disabled={routeIndex === 0}
                      onClick={() => {
                        if (routeIndex > 0) {
                          setRouteIndex(routeIndex - 1);
                        }
                      }}
                    >
                      <Minus />
                    </button>
                    <span id="overlay-route-number">{routeIndex + 1}</span>
                    <button
                      id="overlay-route-next"
                      disabled={routeIndex === routes.length - 1}
                      onClick={() => {
                        if (routeIndex < routes.length - 1) {
                          setRouteIndex(routeIndex + 1);
                        }
                      }}
                    >
                      <Plus />
                    </button>{" "}
                    of {routes.length}
                  </div>
                  <button
                    id="overlay-close"
                    onClick={() => {
                      setIsRouteOpen(false);
                    }}
                  >
                    <X />
                  </button>
                </div>
                <table className="x-table">
                  <tbody>
                    {route.steps.map(({ node, prevEdge, hours }, i) => {
                      const countryName = COUNTRIES_MAP.get(node.country)?.name;
                      const nextEdge = route.steps[i + 1]?.prevEdge;
                      return (
                        <Fragment key={i}>
                          {prevEdge ? (
                            <tr className="x-edge">
                              <td>
                                <span
                                  className={`x-edge-line x-i-${prevEdge.type}`}
                                />
                              </td>
                              <td colSpan={2}>
                                <span className="x-edge-type">
                                  {EDGE_TYPE_TO_NAME[prevEdge.type]}
                                </span>
                                {prevEdge.nearby.length > 0 ? (
                                  <>
                                    <span className="x-edge-pois-label">
                                      on the way:
                                    </span>
                                    <ul className="x-edge-pois">
                                      {prevEdge.nearby.map(({ poi }) =>
                                        poisToIgnore.has(poi.name) ? (
                                          <></>
                                        ) : (
                                          <li
                                            key={poi.name}
                                            className={`x-edge-poi x-poi-${poi.type}`}
                                          >
                                            {poi.name}
                                          </li>
                                        )
                                      )}
                                    </ul>
                                  </>
                                ) : null}
                              </td>
                            </tr>
                          ) : null}
                          <tr className="x-node">
                            <td>
                              <span
                                className={`x-node-circle x-i-${
                                  node === fromNode
                                    ? "start"
                                    : node === toNode
                                    ? "end"
                                    : "stop"
                                }`}
                              />
                              {nextEdge ? (
                                <span
                                  className={`x-edge-line x-i-${nextEdge.type}`}
                                />
                              ) : null}
                            </td>
                            <td>
                              <span className="x-node-name">{node.name}</span>
                              {countryName ? (
                                <span className="x-node-country">
                                  {countryName}
                                </span>
                              ) : null}
                              {node.nearby.length > 0 ? (
                                <ul className="x-node-pois">
                                  {node.nearby.map(({ poi, km }) =>
                                    poisToIgnore.has(poi.name) ? (
                                      <></>
                                    ) : (
                                      <li key={poi.name}>
                                        <span
                                          className={`x-node-poi x-poi-${poi.type}`}
                                        >
                                          {poi.name}
                                          {km >= 9.95 ? (
                                            <span className="x-node-poi-km">
                                              {km.toFixed(0)}km
                                            </span>
                                          ) : null}
                                        </span>
                                      </li>
                                    )
                                  )}
                                </ul>
                              ) : null}
                            </td>
                            <td>{formatHours(hours)}</td>
                          </tr>
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
                <div style="margin: .5em 0 0; color: #888; text-align: right; font-size: smaller; line-height: 1.2; max-width: 66ch;">
                  estimated awake time
                  <br />
                  spent in transit
                </div>
              </div>
            </div>
          </div>
        ) : (
          <button
            id="show-details"
            onClick={() => {
              setIsRouteOpen(true);
            }}
          >
            show route details
          </button>
        )
      ) : null}
      {isHelpOpen ? (
        <div id="help">
          <div id="help-inner">
            <div id="help-inner-inner">
              <div style="display: flex; justify-content: space-between">
                <div>
                  <h2 style="margin:0 0 .5rem">What is this?</h2>
                  <p style="margin-top:.5rem">
                    This is a map that allows you to plan a trip across Europe
                    without using flights.
                  </p>
                  <p>
                    <strong>
                      Click a location, then click another to see the optimal
                      route between them.
                    </strong>{" "}
                    You can then cycle through multiple interesting routes with
                    the <code>&minus;</code> and <code>+</code> buttons.
                  </p>

                  <h2 style="margin:0 0 .5rem">
                    How does it calculate optimal?
                  </h2>
                  <p style="margin-top:.5rem">
                    Instead of optimising for the shortest duration from
                    point-to-point, as traditional route planners do, it
                    optimises for the{" "}
                    <strong>
                      shortest time that you'd actually be awake and in-transit
                    </strong>
                    .
                  </p>
                  <p>
                    This means that sleeper trains and night boats are factored
                    in correctly. Of course, back to back sleeper trains will
                    mean that you'll have a whole day of waiting between trains
                    &ndash; but that's the whole point &ndash; you can see that
                    place on the way and enjoy the journey.
                  </p>
                  <p>
                    It includes a few seasonal services, but excludes services
                    that don't run at least once a week. The vast majority run
                    every day year-round. All sleeper trains include at minimum
                    a couchette service, and most offer cabins. All sleeper
                    routes leave and arrive at a reasonable hour and give over 7
                    hours sleep.
                  </p>
                  <p style="margin-bottom:0">
                    Lastly, some key points of interest are on the map, which
                    may help you plan your trip. The algorithm for route finding
                    does use these to find routes that allow you to visit places
                    of interest on the way. Hiding a place in the Filter Places
                    menu will not include it in the algorithm.
                  </p>
                </div>
                <button
                  id="help-close"
                  onClick={() => {
                    setIsHelpOpen(false);
                  }}
                >
                  <X />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <button
          id="show-help"
          onClick={() => {
            setIsHelpOpen((isHelpOpen) => !isHelpOpen);
            setIsRouteOpen(false);
          }}
        >
          help
        </button>
      )}
      {isFiltersOpen ? (
        <div id="filters">
          <div id="filters-inner">
            <div id="filters-inner-inner">
              <div style="display: flex; justify-content: space-between">
                <div id="filters-header">Filter Places</div>
                <button
                  id="filters-close"
                  onClick={() => {
                    setIsFiltersOpen(false);
                  }}
                >
                  <X />
                </button>
              </div>
              <table id="filters-table">
                {POIS_GROUPED.map(({ type, label, pois }) => (
                  <Fragment key={type}>
                    <tr>
                      <th colSpan={2}>{label}</th>
                    </tr>
                    {pois.map(({ name }) => (
                      <tr>
                        <td>
                          <label>{name}</label>
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={!poisToIgnore.has(name)}
                            onChange={() => {
                              setPoisToIgnore((poisToHideSet) => {
                                const newPoisToHideSet = new Set(poisToHideSet);
                                if (newPoisToHideSet.has(name)) {
                                  newPoisToHideSet.delete(name);
                                } else {
                                  newPoisToHideSet.add(name);
                                }
                                localStorage.setItem(
                                  "poisToHide",
                                  JSON.stringify([...newPoisToHideSet])
                                );
                                return newPoisToHideSet;
                              });
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </table>
            </div>
          </div>
        </div>
      ) : (
        <button
          id="show-filters"
          onClick={() => {
            setIsFiltersOpen((isFiltersOpen) => !isFiltersOpen);
          }}
        >
          filter places
        </button>
      )}
    </div>
  );
}

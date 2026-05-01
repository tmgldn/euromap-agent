import { FeatureCollection } from "geojson";

export type RawNodesJson = [
  name: NodeName,
  country: IsoCountryCode2,
  lat: number,
  lon: number
][];
export type RawEdgesJson = [
  type: EdgeType | Uppercase<EdgeType>,
  from: NodeName,
  to: NodeName,
  duration?: string
][];
export type RawCountriesJson = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { ISO_A2_EH: IsoCountryCode2; NAME_EN: string };
  }[];
};
export type RawPoisJson = [
  type: PoiType,
  name: string,
  lat: number,
  lon: number
][];

// natural, construction, exhibit, amusement
export type PoiType = "n" | "c" | "e" | "a";
// sleeper, rail, coach, ferry, nightferry
export type EdgeType = "s" | "r" | "c" | "f" | "n";
export type NodeName = string;
export type IsoCountryCode2 = string;

export type Country = Readonly<{
  level: 0 | 1 | 2;
  name: string;
  code: IsoCountryCode2;
  geojson: FeatureCollection;
}>;
export type Nearby = Readonly<{ poi: PointOfInterest; km: number }>;
export type Node = Readonly<{
  name: NodeName;
  country: IsoCountryCode2;
  lat: number;
  lon: number;
  nearby: Nearby[];
}>;
export type Edge = Readonly<{
  type: EdgeType;
  from: Node;
  to: Node;
  hours: number;
  kmPerH: number;
  nearby: Nearby[];
  rawHours: number; // doesn't include waiting time, includes sleeping time
}>;
export type Step = Readonly<{ node: Node; prevEdge?: Edge; hours: number }>;
export type Route = Readonly<{ steps: Step[]; hours: number }>;

export type PointOfInterest = Readonly<{
  type: PoiType;
  name: string;
  lat: number;
  lon: number;
  closestNodeDistance: number;
}>;

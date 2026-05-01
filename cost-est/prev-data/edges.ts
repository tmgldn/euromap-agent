export type E = {
  t: "nighttrain" | "train" | "bus" | "nightbus" | "ferry" | "nightferry";
  from: string;
  to: string;
  duration: number;
  euros: {
    // exclude temp discounts to avoid dynamic pricing
    low: number; // 3rd lowest price from 2 weeks - 8 weeks
    high: number; // 3rd highest price from 2 weeks - 8 weeks
  };
  // exclude temp discounts, minimum 2 weeks ahead to avoid dynamic pricing

  // distance: number // Calculate route distances, CO2 estimates
  // operators: string // Transport company filtering (e.g. "Flixbus")
};

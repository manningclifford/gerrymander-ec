/**
 * County-level geographic split model.
 *
 * Algorithm:
 *  1. Load county boundaries from us-atlas (lat/lng centroids)
 *  2. Load district centroids + 2024 vote data from districtData.ts
 *  3. Sort districts geographically (N→S or W→E) and group into N equal bands
 *  4. Assign each county to its nearest district → inherits that district's piece
 *  5. Aggregate demPct per piece via population-weighted average of district demPcts
 */

import { feature } from "topojson-client";
import { getStateDistricts } from "./districtData";
import { STATE_DATA } from "./stateData";

const COUNTY_URL = "/counties-10m.json";

let cachedFeatures: GeoJSON.Feature[] | null = null;

export async function getCountyFeatures(): Promise<GeoJSON.Feature[]> {
  if (cachedFeatures) return cachedFeatures;
  const topo = await fetch(COUNTY_URL).then(r => r.json());
  const coll = feature(topo, (topo as any).objects.counties) as unknown as GeoJSON.FeatureCollection;
  cachedFeatures = coll.features;
  return cachedFeatures;
}

// ── Geometry helpers ──────────────────────────────────────────────────────────

function flatCoords(geometry: GeoJSON.Geometry): [number, number][] {
  const out: [number, number][] = [];
  function walk(x: unknown) {
    if (!Array.isArray(x)) return;
    if (typeof x[0] === "number") { out.push(x as [number, number]); return; }
    x.forEach(walk);
  }
  if ("coordinates" in geometry) walk(geometry.coordinates);
  return out;
}

function centroid(geometry: GeoJSON.Geometry): [number, number] {
  const coords = flatCoords(geometry);
  if (coords.length === 0) return [0, 0];
  return [
    coords.reduce((s, c) => s + c[0], 0) / coords.length, // lng
    coords.reduce((s, c) => s + c[1], 0) / coords.length, // lat
  ];
}

function approxArea(geometry: GeoJSON.Geometry): number {
  let area = 0;
  function shoelace(ring: [number, number][]) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    }
    return Math.abs(a) / 2;
  }
  if (geometry.type === "Polygon") area = shoelace(geometry.coordinates[0] as [number, number][]);
  else if (geometry.type === "MultiPolygon")
    for (const p of geometry.coordinates as [number, number][][][]) area += shoelace(p[0]);
  return Math.max(area, 1e-6);
}

function dist2(lat1: number, lng1: number, lat2: number, lng2: number) {
  return (lat1 - lat2) ** 2 + (lng1 - lng2) ** 2;
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type SplitAxis = "NS" | "EW";

export type CountyInfo = {
  fips: string;         // 5-digit county FIPS
  name: string;
  lat: number;
  lng: number;
  estPop: number;
  demPct: number;
  pieceIndex: number;
};

export type PieceStats = {
  pop: number;
  demPct: number;
  countyFips: string[];
};

// ── Main split computation ────────────────────────────────────────────────────

export async function computeCountySplit(
  stateFips: string,
  numPieces: number,
  axis: SplitAxis,
): Promise<{ counties: CountyInfo[]; pieceStats: PieceStats[] } | null> {
  const stateInfo = STATE_DATA[stateFips];
  if (!stateInfo) return null;

  const allFeatures = await getCountyFeatures();

  // Filter county features to this state
  const stateFeatures = allFeatures.filter(f => {
    const id = String(f.id ?? "").padStart(5, "0");
    return id.startsWith(stateFips) && f.geometry != null;
  });

  // ── Step 1: District-based geographic grouping ───────────────────────────
  const districts = getStateDistricts(stateFips);

  // Sort districts along chosen axis
  const sortedDistricts = [...districts].sort((a, b) =>
    axis === "NS" ? b.lat - a.lat : a.lng - b.lng  // NS: north first; EW: west first
  );

  // Divide districts into numPieces equal groups (by count — each district ~equal pop)
  const perPiece = Math.ceil(sortedDistricts.length / numPieces);
  const districtPiece = new Map<number, number>(); // district index → piece
  sortedDistricts.forEach((d, i) => {
    districtPiece.set(i, Math.min(Math.floor(i / perPiece), numPieces - 1));
  });

  // ── Step 2: Compute county centroids + assign to nearest district ─────────
  const countyData = stateFeatures.map(f => {
    const fips = String(f.id ?? "").padStart(5, "0");
    const [lng, lat] = centroid(f.geometry!);
    const area = approxArea(f.geometry!);

    // Find nearest district centroid
    let nearestPiece = 0;
    let bestDist = Infinity;
    sortedDistricts.forEach((d, i) => {
      const d2 = dist2(lat, lng, d.lat, d.lng);
      if (d2 < bestDist) {
        bestDist = d2;
        nearestPiece = districtPiece.get(i) ?? 0;
      }
    });

    return { fips, name: (f.properties as any)?.name ?? "", lat, lng, area, nearestPiece };
  });

  // ── Step 3: Population estimate per county ────────────────────────────────
  // Inverse-sqrt-area weighting: urban (small area) counties → more population
  const weights = countyData.map(d => 1 / Math.sqrt(d.area));
  const wTotal = weights.reduce((s, w) => s + w, 0);
  const statePop = stateInfo.population;
  const pops = weights.map(w => Math.round((w / wTotal) * statePop));
  const avgPop = statePop / countyData.length;

  // ── Step 4: DemPct per county via nearest district ────────────────────────
  // Blend district's vote share with urbanization bias
  const demPcts = countyData.map((d, i) => {
    let nearestDistDem = stateInfo.demPct;
    let bestDist = Infinity;
    sortedDistricts.forEach(sd => {
      const d2 = dist2(d.lat, d.lng, sd.lat, sd.lng);
      if (d2 < bestDist) { bestDist = d2; nearestDistDem = sd.demPct; }
    });
    // Urban adjustment: large counties lean a bit more D, small ones more R
    const urbanBias = Math.log10(Math.max(pops[i] / avgPop, 0.05)) * 5;
    return Math.max(5, Math.min(95, nearestDistDem + urbanBias));
  });

  // ── Step 5: Build CountyInfo + aggregate PieceStats ───────────────────────
  const counties: CountyInfo[] = countyData.map((d, i) => ({
    fips: d.fips,
    name: d.name,
    lat: d.lat,
    lng: d.lng,
    estPop: pops[i],
    demPct: Math.round(demPcts[i]),
    pieceIndex: d.nearestPiece,
  }));

  const pieceStats: PieceStats[] = Array.from({ length: numPieces }, (_, pi) => {
    const pc = counties.filter(c => c.pieceIndex === pi);
    const pop = pc.reduce((s, c) => s + c.estPop, 0);
    const wtDem = pc.reduce((s, c) => s + c.demPct * c.estPop, 0);
    return {
      pop,
      demPct: Math.round(wtDem / Math.max(pop, 1)),
      countyFips: pc.map(c => c.fips),
    };
  });

  return { counties, pieceStats };
}

// ── District-group helpers (for interactive district drawing) ─────────────

export type DistrictGroup = {
  districtId: string;   // "${stateFips}-${districtNum}"
  lat: number;
  lng: number;
  demPct: number;
  countyFips: string[];
  estPop: number;
};

export async function loadStateDistrictGroups(stateFips: string): Promise<{
  groups: DistrictGroup[];
  countyToDistrict: Map<string, string>;
} | null> {
  const stateInfo = STATE_DATA[stateFips];
  if (!stateInfo) return null;

  const allFeatures = await getCountyFeatures();
  const stateFeatures = allFeatures.filter(f => {
    const id = String(f.id ?? "").padStart(5, "0");
    return id.startsWith(stateFips) && f.geometry != null;
  });

  const districts = getStateDistricts(stateFips);
  if (districts.length === 0) return null;

  const countyData = stateFeatures.map(f => {
    const fips = String(f.id ?? "").padStart(5, "0");
    const [lng, lat] = centroid(f.geometry!);
    const area = approxArea(f.geometry!);
    let nearestIdx = 0, bestDist = Infinity;
    districts.forEach((d, i) => {
      const d2 = dist2(lat, lng, d.lat, d.lng);
      if (d2 < bestDist) { bestDist = d2; nearestIdx = i; }
    });
    return { fips, area, nearestIdx };
  });

  const weights = countyData.map(d => 1 / Math.sqrt(d.area));
  const wTotal = weights.reduce((s, w) => s + w, 0);
  const pops = weights.map(w => Math.round((w / wTotal) * stateInfo.population));

  const byDistrict = new Map<number, Array<{ fips: string; pop: number }>>();
  countyData.forEach((c, i) => {
    if (!byDistrict.has(c.nearestIdx)) byDistrict.set(c.nearestIdx, []);
    byDistrict.get(c.nearestIdx)!.push({ fips: c.fips, pop: pops[i] });
  });

  const countyToDistrict = new Map<string, string>();
  const groups: DistrictGroup[] = districts.map((d, i) => {
    const districtId = `${stateFips}-${d.district}`;
    const counties = byDistrict.get(i) ?? [];
    const estPop = counties.reduce((s, c) => s + c.pop, 0);
    for (const c of counties) countyToDistrict.set(c.fips, districtId);
    return { districtId, lat: d.lat, lng: d.lng, demPct: d.demPct, countyFips: counties.map(c => c.fips), estPop };
  });

  return { groups, countyToDistrict };
}

export function buildInitialDistrictPieces(
  groups: DistrictGroup[],
  numPieces: number,
  axis: SplitAxis = "NS",
): Map<string, number> {
  const sorted = [...groups].sort((a, b) =>
    axis === "NS" ? b.lat - a.lat : a.lng - b.lng
  );
  const perPiece = Math.ceil(sorted.length / numPieces);
  const map = new Map<string, number>();
  sorted.forEach((g, i) => {
    map.set(g.districtId, Math.min(Math.floor(i / perPiece), numPieces - 1));
  });
  return map;
}

// Sort counties by district centroid and divide evenly — guarantees no empty pieces
export function buildInitialCountyPieces(
  groups: DistrictGroup[],
  numPieces: number,
  axis: SplitAxis = "NS",
): Map<string, number> {
  const sorted = [...groups].sort((a, b) =>
    axis === "NS" ? b.lat - a.lat : a.lng - b.lng
  );
  // Flatten counties in district axis-order
  const allCounties: string[] = sorted.flatMap(g => g.countyFips);
  const total = allCounties.length;
  const map = new Map<string, number>();
  allCounties.forEach((fips, i) => {
    map.set(fips, Math.min(Math.floor((i * numPieces) / Math.max(total, 1)), numPieces - 1));
  });
  return map;
}

export function defaultPieceNames(stateName: string, count: number, axis: SplitAxis): string[] {
  if (axis === "NS") {
    const labels = ["North", "Upper", "Central", "Lower", "South", "Far South"];
    if (count === 2) return [`North ${stateName}`, `South ${stateName}`];
    if (count === 3) return [`North ${stateName}`, `Central ${stateName}`, `South ${stateName}`];
    return Array.from({ length: count }, (_, i) => `${labels[i] ?? `Part ${i + 1}`} ${stateName}`);
  } else {
    const labels = ["West", "West-Central", "Central", "East-Central", "East", "Far East"];
    if (count === 2) return [`West ${stateName}`, `East ${stateName}`];
    if (count === 3) return [`West ${stateName}`, `Central ${stateName}`, `East ${stateName}`];
    return Array.from({ length: count }, (_, i) => `${labels[i] ?? `Part ${i + 1}`} ${stateName}`);
  }
}

// ── Visual helpers ─────────────────────────────────────────────────────────

// County fill color on a continuous blue→red gradient based on demPct
export function countyLeanColor(demPct: number): string {
  if (demPct >= 65) return "#0d47a1";
  if (demPct >= 58) return "#1565c0";
  if (demPct >= 52) return "#1e88e5";
  if (demPct >= 50) return "#64b5f6";
  if (demPct >= 48) return "#ef9a9a";
  if (demPct >= 42) return "#e53935";
  if (demPct >= 35) return "#c62828";
  return "#7f0000";
}

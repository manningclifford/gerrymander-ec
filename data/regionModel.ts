import { STATE_DATA, ELECTORAL_VOTES } from "./stateData";

export type Party = "D" | "R";

export type Region = {
  id: string;
  name: string;
  party: Party;
  electoralVotes: number;
  population: number;
  demPct: number;
  senD: number;  // Democrat senate seats for this region
  senR: number;  // Republican senate seats for this region
  constituentFips: string[];  // original state FIPS codes in this region
  isSplitPiece: boolean;
  splitGroupId?: string;
  originalFips?: string;
  splitIndex?: number;
  countyFips?: string[];      // which counties (5-digit FIPS) belong to this split piece
};

export function buildInitialRegions(): Region[] {
  return Object.entries(STATE_DATA).map(([fips, data]) => ({
    id: fips,
    name: data.name,
    party: data.demPct > 50 ? "D" : "R",
    electoralVotes: ELECTORAL_VOTES[fips],
    population: data.population,
    demPct: data.demPct,
    senD: data.senD,
    senR: data.senR,
    constituentFips: [fips],
    isSplitPiece: false,
  }));
}

// ── EV math ───────────────────────────────────────────────────────────────────

export function computeSplitEVs(baseEV: number, fractions: number[]): number[] {
  const houseSeats = baseEV - 2;
  return fractions.map(f => Math.max(1, Math.round(houseSeats * f)) + 2);
}

// ── Operations ────────────────────────────────────────────────────────────────

export function flipParty(regions: Region[], regionId: string): Region[] {
  return regions.map(r => {
    if (r.id !== regionId) return r;
    const newParty: Party = r.party === "D" ? "R" : "D";
    const totalSen = r.senD + r.senR;
    return { ...r, party: newParty, senD: newParty === "D" ? totalSen : 0, senR: newParty === "R" ? totalSen : 0 };
  });
}

export function renameRegion(regions: Region[], regionId: string, name: string): Region[] {
  return regions.map(r => (r.id === regionId ? { ...r, name } : r));
}

export type SplitPiece = {
  name: string;
  party: Party;
  fraction: number;
  demPct?: number;       // override from county/district data
  countyFips?: string[]; // county FIPS assigned to this piece
};

export function splitRegion(
  regions: Region[],
  regionId: string,
  pieces: SplitPiece[],
): Region[] {
  const target = regions.find(r => r.id === regionId);
  if (!target) return regions;
  if (target.constituentFips.length !== 1) return regions;
  if (target.isSplitPiece) return regions;
  if (pieces.length < 2) return regions;

  const fips = target.constituentFips[0];
  const total = pieces.reduce((s, p) => s + p.fraction, 0) || 1;
  const fracs = pieces.map(p => p.fraction / total);
  const evs = computeSplitEVs(target.electoralVotes, fracs);
  const groupId = `split-${fips}-${Date.now()}`;

  const newPieces: Region[] = pieces.map((piece, i) => ({
    id: `${fips}-${i}`,
    name: piece.name,
    party: piece.party,
    electoralVotes: evs[i],
    population: Math.round(target.population * fracs[i]),
    demPct: piece.demPct ?? target.demPct,
    // Each new state gets 2 senators based on its party
    senD: piece.party === "D" ? 2 : 0,
    senR: piece.party === "R" ? 2 : 0,
    constituentFips: [fips],
    isSplitPiece: true,
    splitGroupId: groupId,
    originalFips: fips,
    splitIndex: i,
    countyFips: piece.countyFips,
  }));

  return [...regions.filter(r => r.id !== regionId), ...newPieces];
}

export function unsplitRegion(regions: Region[], splitGroupId: string): Region[] {
  const pieces = regions.filter(r => r.splitGroupId === splitGroupId);
  if (pieces.length < 2) return regions;
  const fips = pieces[0].originalFips!;
  const data = STATE_DATA[fips];
  const restored: Region = {
    id: fips,
    name: data.name,
    party: data.demPct > 50 ? "D" : "R",
    electoralVotes: ELECTORAL_VOTES[fips],
    population: data.population,
    demPct: data.demPct,
    senD: data.senD,
    senR: data.senR,
    constituentFips: [fips],
    isSplitPiece: false,
  };
  return [...regions.filter(r => r.splitGroupId !== splitGroupId), restored];
}

export function mergeRegions(regions: Region[], idA: string, idB: string): Region[] {
  const a = regions.find(r => r.id === idA);
  const b = regions.find(r => r.id === idB);
  if (!a || !b || a.isSplitPiece || b.isSplitPiece || idA === idB) return regions;
  const mergedEV = Math.max(3, a.electoralVotes + b.electoralVotes - 2);
  const mergedPop = a.population + b.population;
  const mergedDemPct = Math.round(
    (a.demPct * a.population + b.demPct * b.population) / mergedPop
  );
  const party: Party = a.electoralVotes >= b.electoralVotes ? a.party : b.party;
  const merged: Region = {
    id: `merged-${idA}-${idB}`,
    name: `${a.name}–${b.name}`,
    party,
    electoralVotes: mergedEV,
    population: mergedPop,
    demPct: mergedDemPct,
    // Merged state gets 2 senators based on majority party
    senD: party === "D" ? 2 : 0,
    senR: party === "R" ? 2 : 0,
    constituentFips: [...a.constituentFips, ...b.constituentFips],
    isSplitPiece: false,
  };
  return [...regions.filter(r => r.id !== idA && r.id !== idB), merged];
}

export function unmergeRegion(regions: Region[], regionId: string): Region[] {
  const target = regions.find(r => r.id === regionId);
  if (!target || target.constituentFips.length <= 1) return regions;
  const restored: Region[] = target.constituentFips.map(fips => {
    const data = STATE_DATA[fips];
    return {
      id: fips,
      name: data.name,
      party: data.demPct > 50 ? ("D" as Party) : ("R" as Party),
      electoralVotes: ELECTORAL_VOTES[fips],
      population: data.population,
      demPct: data.demPct,
      senD: data.senD,
      senR: data.senR,
      constituentFips: [fips],
      isSplitPiece: false,
    };
  });
  return [...regions.filter(r => r.id !== regionId), ...restored];
}

// ── Derived helpers ────────────────────────────────────────────────────────────

export function buildFipsMap(regions: Region[]): Map<string, Region[]> {
  const map = new Map<string, Region[]>();
  for (const r of regions) {
    for (const fips of r.constituentFips) {
      if (!map.has(fips)) map.set(fips, []);
      map.get(fips)!.push(r);
    }
  }
  return map;
}

// Build a map from county FIPS → party color for split states that have county assignments
export function buildCountyColorMap(regions: Region[]): Map<string, string> {
  const PARTY_COLORS = { D: "#1a4db5", R: "#c8102e" };
  const map = new Map<string, string>();
  for (const r of regions) {
    if (r.isSplitPiece && r.countyFips && r.countyFips.length > 0) {
      const color = PARTY_COLORS[r.party];
      for (const cfips of r.countyFips) map.set(cfips, color);
    }
  }
  return map;
}

export function totalEVs(regions: Region[]): { D: number; R: number; total: number } {
  let D = 0, R = 0;
  for (const r of regions) {
    if (r.party === "D") D += r.electoralVotes;
    else R += r.electoralVotes;
  }
  return { D, R, total: D + R };
}

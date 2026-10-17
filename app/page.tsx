"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Region,
  SplitPiece,
  Party,
  buildInitialRegions,
  buildFipsMap,
  buildCountyColorMap,
  totalEVs,
  computeSplitEVs,
  flipParty,
  renameRegion,
  splitRegion,
  unsplitRegion,
  mergeRegions,
  unmergeRegion,
} from "@/data/regionModel";
import {
  DistrictGroup,
  loadStateDistrictGroups,
  buildInitialDistrictPieces,
  buildInitialCountyPieces,
  defaultPieceNames,
  computeCountySplit,
} from "@/data/countyModel";
import { STATE_DATA } from "@/data/stateData";
import EVScoreboard from "@/components/EVScoreboard";
import RegionTable from "@/components/RegionTable";
import ActionPopup from "@/components/ActionPopup";
import InteractiveEditPanel, { PIECE_COLORS } from "@/components/InteractiveEditPanel";

const USMap = dynamic(() => import("@/components/USMap"), { ssr: false });

type Popup = { fips: string; regions: Region[]; x: number; y: number };

type InteractiveEdit = {
  regionId: string;
  stateFips: string;
  stateName: string;
  numPieces: number;
  groups: DistrictGroup[];
  countyToDistrict: Map<string, string>;
  countyPiece: Map<string, number>;  // countyFips → pieceIndex
  loading: boolean;
};

function districtPieceToCountyPiece(groups: DistrictGroup[], districtPiece: Map<string, number>): Map<string, number> {
  const map = new Map<string, number>();
  for (const g of groups) {
    const piece = districtPiece.get(g.districtId) ?? 0;
    for (const fips of g.countyFips) map.set(fips, piece);
  }
  return map;
}

// ── Preset helpers ─────────────────────────────────────────────────────────

function applyMergeGroup(regions: Region[], fipsList: string[]): Region[] {
  if (fipsList.length < 2) return regions;
  let result = regions;
  let currentFips = fipsList[0];
  for (let i = 1; i < fipsList.length; i++) {
    const a = result.find(r => r.constituentFips.includes(currentFips) && !r.isSplitPiece);
    const b = result.find(r => r.constituentFips.includes(fipsList[i]) && !r.isSplitPiece);
    if (!a || !b || a.id === b.id) continue;
    result = mergeRegions(result, a.id, b.id);
    currentFips = fipsList[0]; // anchor stays
  }
  return result;
}

const MEGAMERGER_GROUPS: string[][] = [
  ["23", "50", "33", "25", "44", "09"], // New England: ME VT NH MA RI CT
  ["53", "41"],                           // Cascadia: WA OR
  ["37", "45"],                           // Carolinas: NC SC
  ["38", "46"],                           // Dakotas: ND SD
  ["31", "20"],                           // Plains: NE KS
  ["30", "16", "56"],                     // Mountain: MT ID WY
  ["28", "01", "22"],                     // Gulf South: MS AL LA
];

const FRAGMENTED_SPLITS: Array<{ fips: string; pieces: number; axis: "NS" | "EW" }> = [
  { fips: "06", pieces: 6, axis: "NS" }, // California → 6
  { fips: "48", pieces: 5, axis: "NS" }, // Texas → 5
  { fips: "12", pieces: 3, axis: "EW" }, // Florida → 3
  { fips: "36", pieces: 3, axis: "NS" }, // New York → 3
  { fips: "17", pieces: 2, axis: "NS" }, // Illinois → 2
];

// ──────────────────────────────────────────────────────────────────────────

export default function Home() {
  const [regions, setRegions] = useState<Region[]>(() => buildInitialRegions());
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);
  const [interactiveEdit, setInteractiveEdit] = useState<InteractiveEdit | null>(null);
  const [presetLoading, setPresetLoading] = useState(false);
  const [showPresets, setShowPresets] = useState(false);

  const fipsMap = useMemo(() => buildFipsMap(regions), [regions]);

  // County color map from committed splits + active interactive edit
  const interactiveCountyColors = useMemo((): Map<string, string> => {
    if (!interactiveEdit || interactiveEdit.loading) return new Map();
    const map = new Map<string, string>();
    for (const [countyFips, piece] of interactiveEdit.countyPiece) {
      map.set(countyFips, PIECE_COLORS[Math.min(piece, PIECE_COLORS.length - 1)]);
    }
    return map;
  }, [interactiveEdit]);

  const countyColorMap = useMemo(() => {
    const map = buildCountyColorMap(regions);
    for (const [k, v] of interactiveCountyColors) map.set(k, v);
    return map;
  }, [regions, interactiveCountyColors]);

  // District info for interactive hover tooltips
  const interactiveCountyDistrict = useMemo(() =>
    interactiveEdit?.countyToDistrict ?? new Map<string, string>(),
    [interactiveEdit]
  );
  const interactiveDistrictDem = useMemo((): Map<string, number> => {
    if (!interactiveEdit) return new Map();
    return new Map(interactiveEdit.groups.map(g => [g.districtId, g.demPct]));
  }, [interactiveEdit]);

  const ev = useMemo(() => totalEVs(regions), [regions]);
  const dSen = useMemo(() => regions.reduce((s, r) => s + r.senD, 0), [regions]);
  const rSen = useMemo(() => regions.reduce((s, r) => s + r.senR, 0), [regions]);
  const totalSen = dSen + rSen;

  // Load from URL hash
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    try {
      const parsed = JSON.parse(atob(hash));
      if (Array.isArray(parsed)) setRegions(parsed);
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMergeSourceId(null);
        setPopup(null);
        setInteractiveEdit(null);
        setShowPresets(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleStateClick = useCallback(
    (fips: string, rs: Region[], x: number, y: number) => {
      if (interactiveEdit) return; // don't open popup while drawing
      setPopup({ fips, regions: rs, x, y });
    },
    [interactiveEdit]
  );

  const handleMergeTarget = useCallback(
    (targetFips: string) => {
      if (!mergeSourceId) return;
      const targetRegions = fipsMap.get(targetFips);
      if (!targetRegions || targetRegions.length !== 1) { setMergeSourceId(null); return; }
      const targetId = targetRegions[0].id;
      if (targetId === mergeSourceId) { setMergeSourceId(null); return; }
      setRegions(r => mergeRegions(r, mergeSourceId, targetId));
      setMergeSourceId(null);
    },
    [mergeSourceId, fipsMap]
  );

  const handleFlip = useCallback((id: string) => setRegions(r => flipParty(r, id)), []);
  const handleRename = useCallback((id: string, name: string) => setRegions(r => renameRegion(r, id, name)), []);
  const handleUnsplit = useCallback((gid: string) => setRegions(r => unsplitRegion(r, gid)), []);
  const handleStartMerge = useCallback((id: string) => { setMergeSourceId(id); setPopup(null); }, []);
  const handleUnmerge = useCallback((id: string) => setRegions(r => unmergeRegion(r, id)), []);

  const handleShare = useCallback(() => {
    const payload = btoa(JSON.stringify(regions));
    navigator.clipboard.writeText(`${window.location.origin}/#${payload}`).catch(() => {});
  }, [regions]);

  const handleReset = useCallback(() => {
    setRegions(buildInitialRegions());
    setMergeSourceId(null);
    setPopup(null);
    setInteractiveEdit(null);
  }, []);

  // ── Interactive district drawing ─────────────────────────────────────────

  const handleDrawDistricts = useCallback(async (regionId: string) => {
    const region = regions.find(r => r.id === regionId);
    if (!region || region.constituentFips.length !== 1 || region.isSplitPiece) return;
    const stateFips = region.constituentFips[0];

    setInteractiveEdit({
      regionId, stateFips, stateName: region.name,
      numPieces: 2, groups: [], countyToDistrict: new Map(),
      countyPiece: new Map(), loading: true,
    });
    setPopup(null);

    const result = await loadStateDistrictGroups(stateFips);
    if (!result) { setInteractiveEdit(null); return; }

    const districtPiece = buildInitialDistrictPieces(result.groups, 2, "NS");
    const countyPiece = districtPieceToCountyPiece(result.groups, districtPiece);
    setInteractiveEdit(prev => prev ? {
      ...prev, groups: result.groups,
      countyToDistrict: result.countyToDistrict,
      countyPiece, loading: false,
    } : null);
  }, [regions]);

  const handleDistrictClick = useCallback((countyFips: string) => {
    setInteractiveEdit(prev => {
      if (!prev || prev.loading) return prev;
      const current = prev.countyPiece.get(countyFips) ?? 0;
      const next = (current + 1) % prev.numPieces;
      const newMap = new Map(prev.countyPiece);
      newMap.set(countyFips, next);
      return { ...prev, countyPiece: newMap };
    });
  }, []);

  const handleInteractiveNumPieces = useCallback((n: number) => {
    setInteractiveEdit(prev => {
      if (!prev || prev.loading) return prev;
      const districtPiece = buildInitialDistrictPieces(prev.groups, n, "NS");
      const countyPiece = districtPieceToCountyPiece(prev.groups, districtPiece);
      return { ...prev, numPieces: n, countyPiece };
    });
  }, []);

  const handleInteractiveConfirm = useCallback(() => {
    if (!interactiveEdit || interactiveEdit.loading) return;
    const { regionId, stateName, numPieces, groups, countyPiece } = interactiveEdit;

    // Group counties by piece index
    const pieceFips: string[][] = Array.from({ length: numPieces }, () => []);
    for (const [countyFips, piece] of countyPiece) {
      pieceFips[Math.min(piece, numPieces - 1)].push(countyFips);
    }

    // Build county-level stats from district groups (distribute each district's pop/dem evenly across its counties)
    const countyStats = new Map<string, { estPop: number; demPct: number }>();
    for (const g of groups) {
      const popPerCounty = g.estPop / Math.max(g.countyFips.length, 1);
      for (const fips of g.countyFips) countyStats.set(fips, { estPop: popPerCounty, demPct: g.demPct });
    }

    const totalPop = groups.reduce((s, g) => s + g.estPop, 0) || 1;
    const names = defaultPieceNames(stateName, numPieces, "NS");

    const pieces: SplitPiece[] = pieceFips.map((cfips, i) => {
      let pop = 0, wtDem = 0;
      for (const fips of cfips) {
        const cs = countyStats.get(fips);
        if (cs) { pop += cs.estPop; wtDem += cs.demPct * cs.estPop; }
      }
      const demPct = pop > 0 ? Math.round(wtDem / pop) : 50;
      return {
        name: names[i] ?? `Part ${i + 1} ${stateName}`,
        party: (demPct > 50 ? "D" : "R") as Party,
        fraction: pop / totalPop,
        demPct,
        countyFips: cfips,
      };
    });

    setRegions(r => splitRegion(r, regionId, pieces));
    setInteractiveEdit(null);
  }, [interactiveEdit]);

  const handleInteractiveCancel = useCallback(() => setInteractiveEdit(null), []);

  // ── Presets ──────────────────────────────────────────────────────────────

  const handleMegamerger = useCallback(() => {
    setShowPresets(false);
    let r = buildInitialRegions();
    for (const group of MEGAMERGER_GROUPS) r = applyMergeGroup(r, group);
    setRegions(r);
    setInteractiveEdit(null);
    setPopup(null);
    setMergeSourceId(null);
  }, []);

  const handleFragmented = useCallback(async () => {
    setShowPresets(false);
    setPresetLoading(true);
    let r = buildInitialRegions();
    for (const { fips, pieces, axis } of FRAGMENTED_SPLITS) {
      const result = await computeCountySplit(fips, pieces, axis);
      if (!result) continue;
      const totalPop = result.pieceStats.reduce((s, p) => s + p.pop, 0) || 1;
      const stateName = STATE_DATA[fips]?.name ?? fips;
      const names = defaultPieceNames(stateName, pieces, axis);
      const splitPieces: SplitPiece[] = result.pieceStats.map((ps, i) => ({
        name: names[i] ?? `Part ${i + 1} ${stateName}`,
        party: (ps.demPct > 50 ? "D" : "R") as Party,
        fraction: ps.pop / totalPop,
        demPct: ps.demPct,
        countyFips: ps.countyFips,
      }));
      r = splitRegion(r, fips, splitPieces);
    }
    setRegions(r);
    setPresetLoading(false);
    setInteractiveEdit(null);
    setPopup(null);
    setMergeSourceId(null);
  }, []);

  const tableRef = useRef<HTMLDivElement>(null);
  const [tableH, setTableH] = useState(220);
  useEffect(() => {
    const el = tableRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setTableH(entry.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const HEADER_H = 48;
  const SCORE_H = 100;
  const mapH = `calc(100vh - ${HEADER_H + SCORE_H + tableH}px)`;

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: "#f0f4f8" }}>
      {/* ── Header ── */}
      <header
        className="flex-shrink-0 flex items-center gap-3 px-5 text-white"
        style={{ height: HEADER_H, background: "#002868" }}
      >
        <span className="text-yellow-300 text-lg select-none" style={{ letterSpacing: "0.3em" }}>★ ★ ★</span>
        <div>
          <h1 className="text-sm font-black tracking-tight">Gerrymander the Electoral College</h1>
          <p className="text-blue-300 text-xs">Split &amp; merge states — see who wins</p>
        </div>
        <span className="text-yellow-300 text-lg select-none" style={{ letterSpacing: "0.3em" }}>★ ★ ★</span>

        {mergeSourceId && (
          <div className="flex items-center gap-2 ml-3 rounded-lg px-3 py-1.5 border"
            style={{ background: "#fef3c7", borderColor: "#fcd34d" }}>
            <span className="text-amber-800 text-xs font-bold animate-pulse">
              Click another state to merge with it
            </span>
            <button onClick={() => setMergeSourceId(null)} className="text-amber-600 text-xs">(cancel)</button>
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {/* Presets */}
          <div className="relative">
            <button
              onClick={() => setShowPresets(p => !p)}
              className="text-xs px-3 py-1.5 rounded-lg border border-blue-400/50 text-blue-200 hover:bg-blue-800/40 transition-colors"
            >
              Presets ▾
            </button>
            {showPresets && (
              <div
                className="absolute right-0 top-full mt-1 w-52 rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50"
                style={{ background: "#fff" }}
              >
                <div className="px-3 py-2 text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                  Load a scenario
                </div>
                <button
                  onClick={handleFragmented}
                  className="w-full text-left px-4 py-3 hover:bg-indigo-50 transition-colors border-b border-gray-100"
                >
                  <div className="text-sm font-semibold text-gray-800">Fragmented America</div>
                  <div className="text-xs text-gray-500 mt-0.5">CA, TX, FL, NY, IL all split up</div>
                </button>
                <button
                  onClick={handleMegamerger}
                  className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors"
                >
                  <div className="text-sm font-semibold text-gray-800">Megamerger</div>
                  <div className="text-xs text-gray-500 mt-0.5">New England, Cascadia, Carolinas &amp; more</div>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={handleShare}
            className="text-xs px-3 py-1.5 rounded-lg border border-blue-400/50 text-blue-200 hover:bg-blue-800/40 transition-colors"
          >
            Share link
          </button>
          <button
            onClick={handleReset}
            className="text-xs px-3 py-1.5 rounded-lg border border-blue-400/50 text-blue-200 hover:bg-blue-800/40 transition-colors"
          >
            Reset to 2024
          </button>
        </div>
      </header>

      {/* ── Scoreboard ── */}
      <EVScoreboard
        dEV={ev.D} rEV={ev.R} totalEV={ev.total}
        dSen={dSen} rSen={rSen} totalSen={totalSen}
      />

      {/* ── Map ── */}
      <div style={{ height: mapH, minHeight: 200, position: "relative", overflow: "hidden" }}>
        <div className="absolute inset-0 flex items-center justify-center p-4" style={{ background: "#e8edf5" }}>
          <div style={{ width: "min(100%, 860px)" }}>
            <USMap
              fipsMap={fipsMap}
              countyColorMap={countyColorMap}
              countyDemMap={new Map()}
              mergeSourceId={mergeSourceId}
              interactiveStateFips={interactiveEdit?.stateFips ?? null}
              interactiveCountyDistrict={interactiveCountyDistrict}
              interactiveDistrictDem={interactiveDistrictDem}
              onStateClick={handleStateClick}
              onMergeTarget={handleMergeTarget}
              onInteractiveCountyClick={handleDistrictClick}
            />
          </div>
        </div>

        {/* Legend */}
        <div
          className="absolute bottom-3 right-4 flex items-center gap-4 rounded-lg px-4 py-2 text-xs border"
          style={{ background: "rgba(255,255,255,0.93)", borderColor: "#d1d5db" }}
        >
          <span className="flex items-center gap-1.5 font-semibold text-gray-700">
            <span className="w-3.5 h-3.5 rounded" style={{ background: "#1a4db5", display: "inline-block" }} />
            Democrat
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-gray-700">
            <span className="w-3.5 h-3.5 rounded" style={{ background: "#c8102e", display: "inline-block" }} />
            Republican
          </span>
          <span className="text-gray-400">
            {interactiveEdit ? "· Click districts to reassign" : "· Click any state"}
          </span>
        </div>

        {/* Preset loading overlay */}
        {presetLoading && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: "rgba(0,20,60,0.55)" }}
          >
            <div className="bg-white rounded-2xl px-8 py-6 shadow-2xl text-center">
              <div className="text-2xl mb-2 animate-spin">⚙</div>
              <div className="font-bold text-gray-800">Loading preset…</div>
              <div className="text-gray-500 text-sm mt-1">Computing county splits</div>
            </div>
          </div>
        )}
      </div>

      {/* ── Region table ── */}
      <div ref={tableRef} style={{ maxHeight: 240, overflowY: "auto", flexShrink: 0 }}>
        <RegionTable
          regions={regions}
          mergeSourceId={mergeSourceId}
          onFlip={handleFlip}
          onRename={handleRename}
          onDrawDistricts={handleDrawDistricts}
          onUnsplit={handleUnsplit}
          onStartMerge={handleStartMerge}
          onUnmerge={handleUnmerge}
        />
      </div>

      {/* ── Popups ── */}
      {popup && (
        <ActionPopup
          fips={popup.fips}
          regions={popup.regions}
          x={popup.x}
          y={popup.y}
          onClose={() => setPopup(null)}
          onFlip={handleFlip}
          onDrawDistricts={handleDrawDistricts}
          onUnsplit={handleUnsplit}
          onStartMerge={handleStartMerge}
          onUnmerge={handleUnmerge}
        />
      )}

      {/* ── Interactive edit panel ── */}
      {interactiveEdit && (
        <InteractiveEditPanel
          stateName={interactiveEdit.stateName}
          stateFips={interactiveEdit.stateFips}
          numPieces={interactiveEdit.numPieces}
          groups={interactiveEdit.groups}
          countyPiece={interactiveEdit.countyPiece}
          loading={interactiveEdit.loading}
          onNumPiecesChange={handleInteractiveNumPieces}
          onConfirm={handleInteractiveConfirm}
          onCancel={handleInteractiveCancel}
        />
      )}

      {/* Close presets dropdown on outside click */}
      {showPresets && (
        <div className="fixed inset-0 z-40" onClick={() => setShowPresets(false)} />
      )}
    </div>
  );
}

"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Region,
  SplitPiece,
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
import EVScoreboard from "@/components/EVScoreboard";
import RegionTable from "@/components/RegionTable";
import SplitModal from "@/components/SplitModal";
import ActionPopup from "@/components/ActionPopup";

const USMap = dynamic(() => import("@/components/USMap"), { ssr: false });

type Popup = { fips: string; regions: Region[]; x: number; y: number };

export default function Home() {
  const [regions, setRegions] = useState<Region[]>(() => buildInitialRegions());
  const [splitTargetId, setSplitTargetId] = useState<string | null>(null);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);

  // County preview state (live while split modal is open)
  const [previewCountyDemMap, setPreviewCountyDemMap] = useState<Map<string, number>>(new Map());
  const [previewStateFips, setPreviewStateFips] = useState<string | null>(null);

  const fipsMap = useMemo(() => buildFipsMap(regions), [regions]);

  // Which state FIPS have county-level visualization (confirmed splits OR preview)
  const splitStateFips = useMemo(() => {
    const s = new Set<string>();
    // Committed split states (have county FIPS stored in pieces)
    for (const r of regions) {
      if (r.isSplitPiece && r.countyFips && r.countyFips.length > 0) {
        s.add(r.constituentFips[0]);
      }
    }
    // Preview state (split modal is open)
    if (previewStateFips) s.add(previewStateFips);
    return s;
  }, [regions, previewStateFips]);

  // County color map: committed counties → piece party color
  const countyColorMap = useMemo(() => buildCountyColorMap(regions), [regions]);

  // Combined county dem map: committed (from region demPct proxy) + preview
  const countyDemMap = useMemo(() => {
    const map = new Map<string, number>(previewCountyDemMap);
    // For confirmed splits, use the committed county colors (handled via countyColorMap)
    return map;
  }, [previewCountyDemMap]);

  const ev = useMemo(() => totalEVs(regions), [regions]);
  const dSen = useMemo(() => regions.filter(r => r.party === "D").length * 2, [regions]);
  const rSen = useMemo(() => regions.filter(r => r.party === "R").length * 2, [regions]);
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
      if (e.key === "Escape") { setMergeSourceId(null); setPopup(null); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleStateClick = useCallback(
    (fips: string, rs: Region[], x: number, y: number) => setPopup({ fips, regions: rs, x, y }),
    []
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

  const handleSplit = useCallback((id: string) => {
    setSplitTargetId(id);
    setPopup(null);
  }, []);

  const handleSplitConfirm = useCallback(
    (pieces: SplitPiece[]) => {
      if (!splitTargetId) return;
      setRegions(r => splitRegion(r, splitTargetId, pieces));
      setSplitTargetId(null);
      setPreviewCountyDemMap(new Map());
      setPreviewStateFips(null);
    },
    [splitTargetId]
  );

  const handleSplitCancel = useCallback(() => {
    setSplitTargetId(null);
    setPreviewCountyDemMap(new Map());
    setPreviewStateFips(null);
  }, []);

  const handlePreviewChange = useCallback((demMap: Map<string, number>, sFips: string) => {
    setPreviewCountyDemMap(demMap);
    setPreviewStateFips(sFips);
  }, []);

  const handlePreviewClear = useCallback(() => {
    setPreviewCountyDemMap(new Map());
    setPreviewStateFips(null);
  }, []);

  const handleUnsplit = useCallback((gid: string) => setRegions(r => unsplitRegion(r, gid)), []);
  const handleStartMerge = useCallback((id: string) => { setMergeSourceId(id); setPopup(null); }, []);
  const handleUnmerge = useCallback((id: string) => setRegions(r => unmergeRegion(r, id)), []);
  const handleReset = useCallback(() => {
    setRegions(buildInitialRegions());
    setMergeSourceId(null);
    setPopup(null);
    setSplitTargetId(null);
    setPreviewCountyDemMap(new Map());
    setPreviewStateFips(null);
  }, []);

  const handleShare = useCallback(() => {
    const payload = btoa(JSON.stringify(regions));
    navigator.clipboard.writeText(`${window.location.origin}/#${payload}`).catch(() => {});
  }, [regions]);

  const splitTarget = splitTargetId ? regions.find(r => r.id === splitTargetId) ?? null : null;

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
              countyDemMap={countyDemMap}
              splitStateFips={splitStateFips}
              mergeSourceId={mergeSourceId}
              onStateClick={handleStateClick}
              onMergeTarget={handleMergeTarget}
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
          <span className="flex items-center gap-1.5 font-semibold text-gray-700">
            <span className="w-3.5 h-3.5 rounded" style={{
              background: "linear-gradient(90deg,#1a4db5 40%,#c8102e 60%)",
              display: "inline-block",
            }} />
            Split (counties shown)
          </span>
          <span className="text-gray-400">· Click any state</span>
        </div>

        {splitTargetId && (
          <div
            className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full text-xs font-bold border shadow-sm"
            style={{ background: "#ede9fe", color: "#5b21b6", borderColor: "#c4b5fd" }}
          >
            Map shows county-level split preview using district voting data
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
          onSplit={handleSplit}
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
          onSplit={handleSplit}
          onUnsplit={handleUnsplit}
          onStartMerge={handleStartMerge}
          onUnmerge={handleUnmerge}
        />
      )}

      {splitTarget && (
        <SplitModal
          region={splitTarget}
          onConfirm={handleSplitConfirm}
          onCancel={handleSplitCancel}
          onPreviewChange={handlePreviewChange}
          onPreviewClear={handlePreviewClear}
        />
      )}
    </div>
  );
}

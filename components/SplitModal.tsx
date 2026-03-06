"use client";

import { useState, useEffect, useCallback } from "react";
import { Region, Party, SplitPiece, computeSplitEVs } from "@/data/regionModel";
import { computeCountySplit, SplitAxis, CountyInfo, PieceStats } from "@/data/countyModel";

type Props = {
  region: Region;
  onConfirm: (pieces: SplitPiece[]) => void;
  onCancel: () => void;
  // Called whenever the geographic preview changes
  onPreviewChange?: (countyDemMap: Map<string, number>, splitStateFips: string) => void;
  onPreviewClear?: () => void;
};

const DIRECTIONS: { id: SplitAxis; label: string; desc: string }[] = [
  { id: "NS", label: "North → South", desc: "Split along latitude" },
  { id: "EW", label: "West → East", desc: "Split along longitude" },
];

const PIECE_ACCENT = ["#1a4db5", "#c8102e", "#7c3aed", "#b45309", "#0369a1"];
const fmtPop = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : Math.round(n / 1e3) + "K");

function defaultNames(stateName: string, count: number, axis: SplitAxis): string[] {
  if (axis === "NS") {
    if (count === 2) return [`North ${stateName}`, `South ${stateName}`];
    if (count === 3) return [`North ${stateName}`, `Central ${stateName}`, `South ${stateName}`];
    if (count === 4) return [`Northern ${stateName}`, `North-Central ${stateName}`, `South-Central ${stateName}`, `Southern ${stateName}`];
    return Array.from({ length: count }, (_, i) => `${stateName} ${i + 1}`);
  } else {
    if (count === 2) return [`West ${stateName}`, `East ${stateName}`];
    if (count === 3) return [`West ${stateName}`, `Central ${stateName}`, `East ${stateName}`];
    if (count === 4) return [`Western ${stateName}`, `West-Central ${stateName}`, `East-Central ${stateName}`, `Eastern ${stateName}`];
    return Array.from({ length: count }, (_, i) => `${stateName} ${i + 1}`);
  }
}

type PieceUI = { name: string; party: Party };

export default function SplitModal({ region, onConfirm, onCancel, onPreviewChange, onPreviewClear }: Props) {
  const [numPieces, setNumPieces] = useState(2);
  const [axis, setAxis] = useState<SplitAxis>("NS");
  const [pieces, setPieces] = useState<PieceUI[]>(() => [
    { name: `North ${region.name}`, party: region.party },
    { name: `South ${region.name}`, party: region.party },
  ]);
  const [countyData, setCountyData] = useState<CountyInfo[] | null>(null);
  const [pieceStats, setPieceStats] = useState<PieceStats[] | null>(null);
  const [loading, setLoading] = useState(false);

  const stateFips = region.constituentFips[0];

  // Refresh names when axis/numPieces changes
  const refreshNames = useCallback((n: number, ax: SplitAxis) => {
    const names = defaultNames(region.name, n, ax);
    setPieces(ps => names.map((name, i) => ({ name, party: ps[i]?.party ?? region.party })));
  }, [region.name, region.party]);

  // Load county + district data whenever axis or numPieces changes
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    computeCountySplit(stateFips, numPieces, axis).then(result => {
      if (cancelled || !result) return;
      setCountyData(result.counties);
      setPieceStats(result.pieceStats);
      setLoading(false);

      // Push preview to parent (county demPct map + stateFips)
      if (onPreviewChange) {
        const demMap = new Map<string, number>();
        for (const c of result.counties) demMap.set(c.fips, c.demPct);
        onPreviewChange(demMap, stateFips);
      }

      // Auto-set party based on computed demPct
      setPieces(ps =>
        ps.map((p, i) => ({
          ...p,
          party: (result.pieceStats[i]?.demPct ?? 50) > 50 ? "D" : "R",
        }))
      );
    });
    return () => { cancelled = true; };
  }, [stateFips, numPieces, axis, onPreviewChange]);

  // Clear preview on unmount
  useEffect(() => () => onPreviewClear?.(), [onPreviewClear]);

  const handleNumChange = (n: number) => {
    setNumPieces(n);
    refreshNames(n, axis);
  };

  const handleAxisChange = (ax: SplitAxis) => {
    setAxis(ax);
    refreshNames(numPieces, ax);
  };

  // Fractions: equal shares from district data (each piece covers its districts)
  const fractions = pieceStats
    ? pieceStats.map(p => p.pop / Math.max(pieceStats.reduce((s, x) => s + x.pop, 0), 1))
    : Array(numPieces).fill(1 / numPieces);

  const evs = computeSplitEVs(region.electoralVotes, fractions);
  const totalEV = evs.reduce((s, e) => s + e, 0);

  const handleConfirm = () => {
    const result: SplitPiece[] = pieces.map((p, i) => ({
      name: p.name || `Piece ${i + 1}`,
      party: p.party,
      fraction: fractions[i],
      demPct: pieceStats?.[i]?.demPct,
      countyFips: pieceStats?.[i]?.countyFips,
    }));
    onConfirm(result);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,20,60,0.65)" }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden border border-gray-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between text-white flex-shrink-0" style={{ background: "#002868" }}>
          <div>
            <h2 className="font-bold text-lg">Split {region.name}</h2>
            <p className="text-blue-200 text-sm mt-0.5">
              {region.electoralVotes} current EV · split adds{" "}
              <span className="text-yellow-300 font-bold">+{totalEV - region.electoralVotes} EV</span>{" "}
              (new states gain senators) · using district voting data
            </p>
          </div>
          <button onClick={onCancel} className="text-blue-300 hover:text-white text-xl px-2">✕</button>
        </div>

        <div className="overflow-y-auto flex-1">
          {/* Controls */}
          <div className="px-6 pt-4 flex flex-wrap gap-4 items-center">
            <div className="flex items-center gap-2">
              <span className="text-gray-600 text-sm font-medium">Pieces:</span>
              {[2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  onClick={() => handleNumChange(n)}
                  className="px-3 py-1 rounded-lg text-sm font-semibold transition-colors border"
                  style={
                    numPieces === n
                      ? { background: "#002868", color: "#fff", borderColor: "#002868" }
                      : { background: "#f3f4f6", color: "#374151", borderColor: "#d1d5db" }
                  }
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-600 text-sm font-medium">Direction:</span>
              {DIRECTIONS.map(d => (
                <button
                  key={d.id}
                  onClick={() => handleAxisChange(d.id)}
                  title={d.desc}
                  className="px-3 py-1 rounded-lg text-sm font-medium transition-colors border"
                  style={
                    axis === d.id
                      ? { background: "#c8102e", color: "#fff", borderColor: "#c8102e" }
                      : { background: "#f3f4f6", color: "#374151", borderColor: "#d1d5db" }
                  }
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="px-6 py-4 text-gray-400 text-sm text-center animate-pulse">
              Loading district & county data…
            </div>
          )}

          {/* Pieces */}
          <div className="px-6 py-4 space-y-3">
            {pieces.map((piece, i) => {
              const stats = pieceStats?.[i];
              const ev = evs[i];
              const pop = stats?.pop ?? 0;
              const dem = stats?.demPct ?? region.demPct;
              const counties = countyData?.filter(c => c.pieceIndex === i) ?? [];

              return (
                <div
                  key={i}
                  className="bg-gray-50 rounded-xl p-4 border"
                  style={{ borderLeftWidth: 4, borderLeftColor: PIECE_ACCENT[i], borderColor: "#e5e7eb" }}
                >
                  <div className="flex gap-3 items-center flex-wrap">
                    {/* Name */}
                    <input
                      className="flex-1 min-w-32 border border-gray-300 rounded-lg px-3 py-1.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:border-blue-500"
                      value={piece.name}
                      onChange={e =>
                        setPieces(ps => ps.map((p, j) => j === i ? { ...p, name: e.target.value } : p))
                      }
                    />

                    {/* Stats */}
                    {stats && (
                      <div className="flex items-center gap-3 text-xs text-gray-500 flex-shrink-0">
                        <span>{fmtPop(pop)} people</span>
                        <span>{counties.length} counties</span>
                        <div style={{ display: "flex", height: 10, borderRadius: 99, overflow: "hidden", width: 60 }}>
                          <div style={{ width: `${dem}%`, background: "#1a4db5" }} />
                          <div style={{ flex: 1, background: "#c8102e" }} />
                        </div>
                        <span style={{ color: dem > 50 ? "#1a4db5" : "#c8102e", fontWeight: 700 }}>
                          {dem > 50 ? `D+${dem - 50}` : `R+${50 - dem}`}
                        </span>
                      </div>
                    )}

                    {/* EV badge */}
                    <div
                      className="text-sm font-bold tabular-nums rounded-lg px-2.5 py-1 text-white flex-shrink-0"
                      style={{ background: piece.party === "D" ? "#1a4db5" : "#c8102e", minWidth: 56, textAlign: "center" }}
                    >
                      {ev} EV
                    </div>

                    {/* Party toggle */}
                    <div className="flex rounded-lg overflow-hidden border border-gray-300 flex-shrink-0">
                      {(["D", "R"] as Party[]).map(party => (
                        <button
                          key={party}
                          onClick={() => setPieces(ps => ps.map((p, j) => j === i ? { ...p, party } : p))}
                          className="px-3 py-1.5 text-xs font-bold transition-colors"
                          style={
                            piece.party === party
                              ? { background: party === "D" ? "#1a4db5" : "#c8102e", color: "#fff" }
                              : { background: "#f9fafb", color: "#6b7280" }
                          }
                        >
                          {party}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* County list (collapsed to a few) */}
                  {counties.length > 0 && (
                    <div className="mt-2 text-xs text-gray-400 leading-relaxed">
                      {counties
                        .slice(0, 8)
                        .map(c => c.name)
                        .join(", ")}
                      {counties.length > 8 && ` …and ${counties.length - 8} more counties`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="px-6 pb-2 text-xs text-gray-400 text-center">
            Political lean estimated from 2024 congressional district results · counties grouped by nearest district centroid
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between bg-gray-50 flex-shrink-0">
          <p className="text-gray-500 text-xs">
            Total after split:{" "}
            <span className="font-bold text-amber-600">{totalEV} EVs</span> across {numPieces} new states
          </p>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-sm text-gray-500 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={loading}
              className="px-5 py-2 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-50"
              style={{ background: "#002868" }}
            >
              Confirm Split
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

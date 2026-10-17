"use client";

import { useMemo } from "react";
import { DistrictGroup } from "@/data/countyModel";
import { computeSplitEVs } from "@/data/regionModel";
import { ELECTORAL_VOTES } from "@/data/stateData";

export const PIECE_COLORS = ["#1a4db5", "#c8102e", "#7c3aed", "#b45309", "#0369a1"];

type Props = {
  stateName: string;
  stateFips: string;
  numPieces: number;
  groups: DistrictGroup[];
  countyPiece: Map<string, number>;
  loading: boolean;
  onNumPiecesChange: (n: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function InteractiveEditPanel({
  stateName,
  stateFips,
  numPieces,
  groups,
  countyPiece,
  loading,
  onNumPiecesChange,
  onConfirm,
  onCancel,
}: Props) {
  const totalEV = ELECTORAL_VOTES[stateFips] ?? 3;

  const pieceData = useMemo(() => {
    // Build per-county stats from district groups
    const countyStats = new Map<string, { estPop: number; demPct: number }>();
    for (const g of groups) {
      const popPerCounty = g.estPop / Math.max(g.countyFips.length, 1);
      for (const fips of g.countyFips) countyStats.set(fips, { estPop: popPerCounty, demPct: g.demPct });
    }

    const pieces = Array.from({ length: numPieces }, () => ({ pop: 0, demWeighted: 0, countyCount: 0 }));
    for (const [countyFips, piece] of countyPiece) {
      const idx = Math.min(piece, numPieces - 1);
      const cs = countyStats.get(countyFips);
      if (cs) {
        pieces[idx].pop += cs.estPop;
        pieces[idx].demWeighted += cs.demPct * cs.estPop;
        pieces[idx].countyCount += 1;
      }
    }
    const totalPop = pieces.reduce((s, p) => s + p.pop, 0) || 1;
    const fracs = pieces.map(p => p.pop / totalPop);
    const evs = computeSplitEVs(totalEV, fracs);
    return pieces.map((p, i) => ({
      ev: evs[i],
      countyCount: p.countyCount,
      demPct: p.pop > 0 ? Math.round(p.demWeighted / p.pop) : 50,
    }));
  }, [numPieces, groups, countyPiece, totalEV]);

  return (
    <div
      className="fixed left-4 top-16 z-40 w-68 bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden"
      style={{ width: 268 }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between text-white"
        style={{ background: "#002868" }}
      >
        <div>
          <div className="font-bold text-sm">Splitting {stateName}</div>
          <div className="text-blue-200 text-xs mt-0.5">Click counties on the map to reassign</div>
        </div>
        <button onClick={onCancel} className="text-blue-300 hover:text-white text-lg leading-none px-1">
          ✕
        </button>
      </div>

      {loading ? (
        <div className="px-4 py-8 text-center text-gray-400 text-sm animate-pulse">
          Loading district data…
        </div>
      ) : (
        <>
          {/* Piece count */}
          <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
            <span className="text-xs text-gray-500 font-medium">Pieces:</span>
            {[2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => onNumPiecesChange(n)}
                className="px-2.5 py-0.5 rounded text-xs font-semibold border transition-colors"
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

          {/* Pieces */}
          <div className="p-3 space-y-2">
            {pieceData.map((piece, i) => (
              <div
                key={i}
                className="rounded-lg p-2.5 border"
                style={{ borderLeftWidth: 3, borderLeftColor: PIECE_COLORS[i], borderColor: "#e5e7eb" }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-gray-700">Piece {i + 1}</span>
                  <span
                    className="text-xs font-black tabular-nums px-1.5 py-0.5 rounded text-white"
                    style={{ background: PIECE_COLORS[i] }}
                  >
                    {piece.ev} EV
                  </span>
                </div>
                <div className="text-[10px] text-gray-400 mb-1.5">
                  {piece.countyCount} county{piece.countyCount !== 1 ? "ies" : ""}
                </div>
                <div className="flex h-1.5 rounded-full overflow-hidden">
                  <div style={{ width: `${piece.demPct}%`, background: "#1a4db5" }} />
                  <div style={{ flex: 1, background: "#c8102e" }} />
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-[9px] text-blue-700 font-bold">D {piece.demPct}%</span>
                  <span className="text-[9px] text-red-700 font-bold">R {100 - piece.demPct}%</span>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-3 py-3 border-t border-gray-100 flex gap-2">
            <button
              onClick={onCancel}
              className="flex-1 py-1.5 rounded-lg text-xs text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
              style={{ background: "#002868" }}
            >
              Confirm Split
            </button>
          </div>
        </>
      )}
    </div>
  );
}

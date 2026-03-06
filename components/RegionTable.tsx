"use client";

import { useState } from "react";
import { Region } from "@/data/regionModel";

const fmtPop = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : Math.round(n / 1e3) + "K");

type SortKey = "ev" | "pop" | "name" | "party";

type Props = {
  regions: Region[];
  mergeSourceId: string | null;
  onFlip: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDrawDistricts: (id: string) => void;
  onUnsplit: (splitGroupId: string) => void;
  onStartMerge: (id: string) => void;
  onUnmerge: (id: string) => void;
};

export default function RegionTable({
  regions,
  mergeSourceId,
  onFlip,
  onRename,
  onDrawDistricts,
  onUnsplit,
  onStartMerge,
  onUnmerge,
}: Props) {
  const [sortBy, setSortBy] = useState<SortKey>("ev");

  const sorted = [...regions].sort((a, b) => {
    if (sortBy === "ev") return b.electoralVotes - a.electoralVotes;
    if (sortBy === "pop") return b.population - a.population;
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "party") return a.party.localeCompare(b.party);
    return 0;
  });

  const Th = ({ col, label }: { col: SortKey; label: string }) => (
    <th
      className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap"
      style={{ color: sortBy === col ? "#002868" : "#9ca3af" }}
      onClick={() => setSortBy(col)}
    >
      {label} {sortBy === col ? "↓" : ""}
    </th>
  );

  return (
    <div
      className="flex-shrink-0 border-t overflow-x-auto"
      style={{ background: "#fff", borderColor: "#e5e7eb" }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
        <thead>
          <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e5e7eb" }}>
            <Th col="name" label="Region" />
            <Th col="party" label="Party" />
            <Th col="ev" label="Electoral Votes" />
            <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap text-gray-400">
              Senate
            </th>
            <Th col="pop" label="Population" />
            <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-gray-400 whitespace-nowrap">
              Political Lean
            </th>
            <th className="px-3 py-2 text-right text-xs font-bold uppercase tracking-wider text-gray-400 whitespace-nowrap">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(r => {
            const isMergeSource = r.id === mergeSourceId;
            const isMerged = r.constituentFips.length > 1;
            const isSplit = r.isSplitPiece;

            return (
              <tr
                key={r.id}
                className="hover:bg-blue-50/40 transition-colors"
                style={{
                  borderTop: "1px solid #f3f4f6",
                  height: 38,
                  background: isMergeSource ? "#fffbeb" : undefined,
                }}
              >
                {/* Name */}
                <td className="px-3 py-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ background: r.party === "D" ? "#1a4db5" : "#c8102e" }}
                    />
                    <input
                      className="bg-transparent text-sm text-gray-800 focus:outline-none focus:underline min-w-0"
                      value={r.name}
                      onChange={e => onRename(r.id, e.target.value)}
                      style={{ width: `${Math.max(r.name.length, 8)}ch` }}
                    />
                    {isMerged && (
                      <span className="text-gray-400 text-[10px] bg-gray-100 px-1 rounded border border-gray-200">
                        merged
                      </span>
                    )}
                    {isSplit && (
                      <span className="text-gray-400 text-[10px] bg-gray-100 px-1 rounded border border-gray-200">
                        split
                      </span>
                    )}
                  </div>
                </td>

                {/* Party */}
                <td className="px-3 py-1">
                  <button
                    onClick={() => onFlip(r.id)}
                    className="text-xs font-bold px-2 py-0.5 rounded transition-colors"
                    style={
                      r.party === "D"
                        ? { background: "#dbeafe", color: "#1e40af" }
                        : { background: "#fee2e2", color: "#991b1b" }
                    }
                  >
                    {r.party === "D" ? "Democrat" : "Republican"}
                  </button>
                </td>

                {/* EV */}
                <td className="px-3 py-1">
                  <span
                    className="text-sm font-black tabular-nums"
                    style={{ color: r.party === "D" ? "#1a4db5" : "#c8102e" }}
                  >
                    {r.electoralVotes}
                  </span>
                </td>

                {/* Senate */}
                <td className="px-3 py-1 text-sm text-gray-400 tabular-nums">2</td>

                {/* Population */}
                <td className="px-3 py-1 text-xs text-gray-500 tabular-nums">{fmtPop(r.population)}</td>

                {/* Lean bar */}
                <td className="px-3 py-1" style={{ minWidth: 110 }}>
                  <div
                    style={{
                      display: "flex",
                      height: 8,
                      borderRadius: 99,
                      overflow: "hidden",
                      background: "#f3f4f6",
                    }}
                  >
                    <div style={{ width: `${r.demPct}%`, background: "#1a4db5" }} />
                    <div style={{ flex: 1, background: "#c8102e" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 1 }}>
                    <span style={{ fontSize: 8, color: "#1a4db5", fontWeight: 700 }}>D {r.demPct}%</span>
                    <span style={{ fontSize: 8, color: "#c8102e", fontWeight: 700 }}>
                      R {100 - r.demPct}%
                    </span>
                  </div>
                </td>

                {/* Actions */}
                <td className="px-3 py-1 text-right">
                  <div className="flex items-center gap-1 justify-end">
                    {!isSplit && !isMerged && (
                      <button
                        onClick={() => onDrawDistricts(r.id)}
                        className="text-xs px-2 py-0.5 rounded transition-colors whitespace-nowrap font-medium"
                        style={{ background: "#ede9fe", color: "#5b21b6" }}
                      >
                        Draw
                      </button>
                    )}
                    {isSplit && r.splitGroupId && (
                      <button
                        onClick={() => onUnsplit(r.splitGroupId!)}
                        className="text-xs px-2 py-0.5 rounded transition-colors whitespace-nowrap"
                        style={{ background: "#f3f4f6", color: "#6b7280" }}
                      >
                        Unsplit
                      </button>
                    )}
                    {!isSplit && (
                      <button
                        onClick={() => onStartMerge(r.id)}
                        className="text-xs px-2 py-0.5 rounded transition-colors whitespace-nowrap"
                        style={
                          isMergeSource
                            ? { background: "#fef3c7", color: "#92400e", fontWeight: 700 }
                            : { background: "#f3f4f6", color: "#6b7280" }
                        }
                      >
                        {isMergeSource ? "Merging…" : "Merge"}
                      </button>
                    )}
                    {isMerged && (
                      <button
                        onClick={() => onUnmerge(r.id)}
                        className="text-xs px-2 py-0.5 rounded transition-colors whitespace-nowrap"
                        style={{ background: "#f3f4f6", color: "#6b7280" }}
                      >
                        Unmerge
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

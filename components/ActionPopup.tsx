"use client";

import { useEffect, useRef } from "react";
import { Region } from "@/data/regionModel";
import { STATE_DATA } from "@/data/stateData";

type Props = {
  fips: string;
  regions: Region[];
  x: number;
  y: number;
  onClose: () => void;
  onFlip: (id: string) => void;
  onDrawDistricts: (id: string) => void;
  onUnsplit: (splitGroupId: string) => void;
  onStartMerge: (id: string) => void;
  onUnmerge: (id: string) => void;
};

const Btn = ({
  onClick,
  children,
  style,
  className = "",
}: {
  onClick: () => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) => (
  <button
    onClick={onClick}
    className={`w-full text-left text-xs py-1.5 px-3 rounded-lg transition-colors ${className}`}
    style={style}
  >
    {children}
  </button>
);

export default function ActionPopup({
  fips,
  regions,
  x,
  y,
  onClose,
  onFlip,
  onDrawDistricts,
  onUnsplit,
  onStartMerge,
  onUnmerge,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const vw = typeof window !== "undefined" ? window.innerWidth : 800;
  const vh = typeof window !== "undefined" ? window.innerHeight : 600;
  const left = Math.min(x + 10, vw - 250);
  const top = Math.min(y - 10, vh - 340);

  const stateName = STATE_DATA[fips]?.name ?? fips;
  const isSplit = regions.length > 1;

  return (
    <div
      ref={ref}
      className="fixed z-40 rounded-xl shadow-2xl overflow-hidden"
      style={{ left, top, width: 240, background: "#fff", border: "1px solid #d1d5db" }}
    >
      {/* Header bar */}
      <div className="px-4 py-2.5 flex items-center justify-between text-white" style={{ background: "#002868" }}>
        <span className="font-semibold text-sm">{stateName}</span>
        <button onClick={onClose} className="text-blue-300 hover:text-white text-sm px-1">✕</button>
      </div>

      {isSplit ? (
        <div className="p-3 space-y-2">
          <p className="text-gray-500 text-xs">Split into {regions.length} pieces:</p>
          {regions.map(r => (
            <div
              key={r.id}
              className="rounded-lg p-2.5 border"
              style={{
                background: r.party === "D" ? "#eff6ff" : "#fff5f5",
                borderColor: r.party === "D" ? "#bfdbfe" : "#fecaca",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-gray-800 text-xs font-semibold truncate">{r.name}</div>
                  <div className="text-gray-500 text-xs">
                    {r.party === "D" ? "Dem" : "Rep"} · {r.electoralVotes} EV
                  </div>
                </div>
                <button
                  onClick={() => { onFlip(r.id); onClose(); }}
                  className="text-xs px-2 py-1 rounded font-semibold text-white shrink-0 transition-colors"
                  style={{ background: r.party === "D" ? "#c8102e" : "#1a4db5" }}
                >
                  → {r.party === "D" ? "R" : "D"}
                </button>
              </div>
            </div>
          ))}
          <Btn
            onClick={() => { onUnsplit(regions[0].splitGroupId!); onClose(); }}
            className="bg-gray-100 text-gray-600 hover:bg-gray-200 mt-1 text-center"
          >
            Recombine into {stateName}
          </Btn>
        </div>
      ) : (
        <div className="p-3 space-y-1.5">
          {regions.map(r => {
            const isMerged = r.constituentFips.length > 1;
            return (
              <div key={r.id}>
                {/* Info card */}
                <div
                  className="rounded-lg px-3 py-2 mb-2 border"
                  style={{
                    background: r.party === "D" ? "#eff6ff" : "#fff5f5",
                    borderColor: r.party === "D" ? "#bfdbfe" : "#fecaca",
                  }}
                >
                  <div className="text-gray-800 text-xs font-bold">{r.name}</div>
                  <div className="text-gray-500 text-xs">
                    {r.party === "D" ? "Democrat" : "Republican"} ·{" "}
                    <span className="font-bold text-gray-700">{r.electoralVotes} EV</span> · 2 senators
                    {isMerged && ` · ${r.constituentFips.length} states`}
                  </div>
                </div>

                <Btn
                  onClick={() => { onFlip(r.id); onClose(); }}
                  style={{
                    background: r.party === "D" ? "#fff0f0" : "#eff6ff",
                    color: r.party === "D" ? "#c8102e" : "#1a4db5",
                    fontWeight: 600,
                  }}
                >
                  Flip to {r.party === "D" ? "Republican" : "Democrat"}
                </Btn>

                {!isMerged && (
                  <Btn
                    onClick={() => { onDrawDistricts(r.id); onClose(); }}
                    className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 mt-1"
                    style={{ fontWeight: 600 }}
                  >
                    Draw districts…
                  </Btn>
                )}

                <Btn
                  onClick={() => { onStartMerge(r.id); onClose(); }}
                  className="bg-gray-50 text-gray-600 hover:bg-gray-100 mt-1"
                >
                  Merge with another state…
                </Btn>

                {isMerged && (
                  <Btn
                    onClick={() => { onUnmerge(r.id); onClose(); }}
                    className="bg-gray-50 text-gray-600 hover:bg-gray-100 mt-1"
                  >
                    Unmerge ({r.constituentFips.length} states)
                  </Btn>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

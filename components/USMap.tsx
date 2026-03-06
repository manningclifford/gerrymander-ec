"use client";

import { useState, useCallback } from "react";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { Region } from "@/data/regionModel";
import { STATE_DATA } from "@/data/stateData";
import { countyLeanColor } from "@/data/countyModel";

const STATE_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";
const COUNTY_URL = "/counties-10m.json";

export const PARTY_COLORS = {
  D: "#1a4db5",
  R: "#c8102e",
} as const;

type Props = {
  fipsMap: Map<string, Region[]>;        // state FIPS → regions
  countyColorMap: Map<string, string>;   // county FIPS → hex color (for split/interactive states)
  countyDemMap: Map<string, number>;     // county FIPS → demPct (for preview coloring)
  splitStateFips: Set<string>;           // states whose counties are shown instead of outlines
  mergeSourceId: string | null;
  interactiveStateFips: string | null;
  interactiveCountyDistrict: Map<string, string>;
  interactiveDistrictDem: Map<string, number>;
  onStateClick: (fips: string, regions: Region[], x: number, y: number) => void;
  onMergeTarget: (fips: string) => void;
  onInteractiveCountyClick: (countyFips: string) => void;
};

export default function USMap({
  fipsMap,
  countyColorMap,
  countyDemMap,
  splitStateFips,
  mergeSourceId,
  interactiveStateFips,
  interactiveCountyDistrict,
  interactiveDistrictDem,
  onStateClick,
  onMergeTarget,
  onInteractiveCountyClick,
}: Props) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);

  const handleStateClick = useCallback(
    (geo: { id: string }, evt: React.MouseEvent) => {
      const fips = geo.id;
      const rs = fipsMap.get(fips);
      if (!rs) return;
      if (mergeSourceId !== null) onMergeTarget(fips);
      else onStateClick(fips, rs, evt.clientX, evt.clientY);
    },
    [fipsMap, mergeSourceId, onStateClick, onMergeTarget]
  );

  const handleStateHover = useCallback(
    (geo: { id: string }, evt: React.MouseEvent) => {
      const rs = fipsMap.get(geo.id);
      if (!rs) return;
      const stateName = STATE_DATA[geo.id]?.name ?? geo.id;
      const names = rs.map(r => `${r.name} (${r.party}, ${r.electoralVotes} EV)`).join(" / ");
      setTooltip({ x: evt.clientX, y: evt.clientY, text: `${stateName}: ${names}` });
    },
    [fipsMap]
  );

  const handleCountyClick = useCallback(
    (geo: { id: string }, evt: React.MouseEvent) => {
      const countyFips = String(geo.id).padStart(5, "0");
      const stateFips = countyFips.slice(0, 2);
      // In interactive district edit mode, cycle the clicked district
      if (interactiveStateFips === stateFips) {
        onInteractiveCountyClick(countyFips);
        return;
      }
      const rs = fipsMap.get(stateFips);
      if (!rs) return;
      if (mergeSourceId !== null) onMergeTarget(stateFips);
      else onStateClick(stateFips, rs, evt.clientX, evt.clientY);
    },
    [fipsMap, mergeSourceId, interactiveStateFips, onStateClick, onMergeTarget, onInteractiveCountyClick]
  );

  const handleCountyHover = useCallback(
    (geo: { id: string }, evt: React.MouseEvent) => {
      const countyFips = String(geo.id).padStart(5, "0");
      const stateFips = countyFips.slice(0, 2);
      const countyName = (geo as any).properties?.name ?? countyFips;

      // In interactive mode: show district D/R
      if (interactiveStateFips === stateFips) {
        const districtId = interactiveCountyDistrict.get(countyFips);
        const demPct = districtId != null ? interactiveDistrictDem.get(districtId) : undefined;
        const distNum = districtId?.split("-")[1];
        const lean = demPct != null ? `D ${demPct}% / R ${100 - demPct}%` : "";
        const label = distNum ? `District ${distNum}` : "District";
        setTooltip({ x: evt.clientX, y: evt.clientY, text: `${countyName} → ${label} · ${lean}` });
        return;
      }

      const rs = fipsMap.get(stateFips);
      const regionName = rs?.find(r => r.countyFips?.includes(countyFips))?.name ?? "Split state";
      const demPct = countyDemMap.get(countyFips);
      const lean = demPct != null ? ` · D ${demPct}% / R ${100 - demPct}%` : "";
      setTooltip({ x: evt.clientX, y: evt.clientY, text: `${countyName} County → ${regionName}${lean}` });
    },
    [fipsMap, countyDemMap, interactiveStateFips, interactiveCountyDistrict, interactiveDistrictDem]
  );

  // Build SVG split patterns for states that still use the stripe approach (no county data yet)
  const splitPatterns: { fips: string; parties: string[] }[] = [];
  for (const [fips, rs] of fipsMap.entries()) {
    if (rs.length > 1 && !splitStateFips.has(fips)) {
      splitPatterns.push({ fips, parties: rs.map(r => PARTY_COLORS[r.party]) });
    }
  }

  return (
    <div className="relative w-full">
      <ComposableMap
        projection="geoAlbersUsa"
        className="w-full h-auto"
        style={{ background: "transparent" }}
      >
        <defs>
          {splitPatterns.map(({ fips, parties }) => (
            <pattern
              key={fips}
              id={`split-${fips}`}
              x="0" y="0"
              width={parties.length * 8}
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45 0 0)"
            >
              {parties.map((color, i) => (
                <rect key={i} x={i * 8} y="0" width="8" height="8" fill={color} />
              ))}
            </pattern>
          ))}
        </defs>

        {/* ── County layer for split states ───────────────────────────────── */}
        {splitStateFips.size > 0 && (
          <Geographies geography={COUNTY_URL}>
            {({ geographies }) =>
              geographies
                .filter(geo => {
                  const cFips = String(geo.id).padStart(5, "0");
                  return splitStateFips.has(cFips.slice(0, 2));
                })
                .map(geo => {
                  const cFips = String(geo.id).padStart(5, "0");
                  const committed = countyColorMap.get(cFips);
                  const previewDem = countyDemMap.get(cFips);
                  const fill = committed ?? (previewDem != null ? countyLeanColor(previewDem) : "#aaa");
                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth={0.3}
                      style={{
                        default: { outline: "none", cursor: "pointer" },
                        hover: { outline: "none", filter: "brightness(1.15)", cursor: "pointer" },
                        pressed: { outline: "none" },
                      }}
                      onMouseMove={(evt: React.MouseEvent) => handleCountyHover(geo, evt)}
                      onMouseLeave={() => setTooltip(null)}
                      onClick={(evt: React.MouseEvent) => handleCountyClick(geo, evt)}
                    />
                  );
                })
            }
          </Geographies>
        )}

        {/* ── State layer (skip states shown at county level) ─────────────── */}
        <Geographies geography={STATE_URL}>
          {({ geographies }) =>
            geographies.map(geo => {
              const fips = geo.id;
              // If this state is shown at county level, only render its outline (no fill)
              if (splitStateFips.has(fips)) {
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill="transparent"
                    stroke="#ffffff"
                    strokeWidth={1.2}
                    style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
                  />
                );
              }

              const rs = fipsMap.get(fips);
              if (!rs) return null;

              const isSource = rs.some(r => r.id === mergeSourceId);
              const region = rs[0];
              const isMergedConstituent = region.constituentFips.length > 1;
              const fill =
                rs.length > 1
                  ? `url(#split-${fips})`
                  : PARTY_COLORS[region.party];

              // Suppress internal borders within merged regions by matching stroke to fill
              const stroke = isSource ? "#f59e0b" : isMergedConstituent ? PARTY_COLORS[region.party] : "#ffffff";
              const strokeWidth = isSource ? 3 : isMergedConstituent ? 0.3 : 0.8;

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  style={{
                    default: { outline: "none", cursor: mergeSourceId ? "crosshair" : "pointer" },
                    hover: { outline: "none", filter: "brightness(1.18)", cursor: mergeSourceId ? "crosshair" : "pointer" },
                    pressed: { outline: "none", filter: "brightness(0.82)" },
                  }}
                  onMouseMove={(evt: React.MouseEvent) => handleStateHover(geo, evt)}
                  onMouseLeave={() => setTooltip(null)}
                  onClick={(evt: React.MouseEvent) => handleStateClick(geo, evt)}
                />
              );
            })
          }
        </Geographies>
      </ComposableMap>

      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs shadow-xl max-w-xs"
          style={{ left: tooltip.x + 14, top: tooltip.y - 44 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}

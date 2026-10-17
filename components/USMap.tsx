"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { merge as topoMerge } from "topojson-client";
import { Region } from "@/data/regionModel";
import { countyLeanColor } from "@/data/countyModel";

const STATE_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";
const COUNTY_URL = "/counties-10m.json";

export const PARTY_COLORS = {
  D: "#1a4db5",
  R: "#c8102e",
} as const;

type Props = {
  fipsMap: Map<string, Region[]>;
  countyColorMap: Map<string, string>;
  countyDemMap: Map<string, number>;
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
  mergeSourceId,
  interactiveStateFips,
  interactiveCountyDistrict,
  interactiveDistrictDem,
  onStateClick,
  onMergeTarget,
  onInteractiveCountyClick,
}: Props) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [stateTopo, setStateTopo] = useState<any>(null);
  const [countyTopo, setCountyTopo] = useState<any>(null);

  // Load raw TopoJSON for state and county boundary merging
  useEffect(() => {
    fetch(STATE_URL).then(r => r.json()).then(setStateTopo);
    fetch(COUNTY_URL).then(r => r.json()).then(setCountyTopo);
  }, []);

  // Compute one merged GeoJSON feature per non-split-piece region
  const regionFeatureCollection = useMemo(() => {
    if (!stateTopo) return null;

    const geomByFips = new Map<string, any>();
    for (const g of stateTopo.objects.states.geometries) {
      geomByFips.set(String(g.id).padStart(2, "0"), g);
    }

    // Collect unique non-split-piece regions
    const seen = new Set<string>();
    const uniqueRegions: Region[] = [];
    for (const rs of fipsMap.values()) {
      for (const r of rs) {
        if (!r.isSplitPiece && !seen.has(r.id)) {
          seen.add(r.id);
          uniqueRegions.push(r);
        }
      }
    }

    const features = uniqueRegions.flatMap(region => {
      // The interactively-edited state gets a transparent "ghost" for click delegation to county layer
      const atCountyLevel = interactiveStateFips != null &&
        region.constituentFips.includes(interactiveStateFips);
      const geoms = region.constituentFips.map(f => geomByFips.get(f)).filter(Boolean);
      if (geoms.length === 0) return [];
      const mergedGeom = topoMerge(stateTopo, geoms);
      return [{
        type: "Feature" as const,
        id: region.id,
        geometry: mergedGeom,
        properties: {
          regionId: region.id,
          firstFips: region.constituentFips[0],
          atCountyLevel,
        },
      }];
    });

    return { type: "FeatureCollection" as const, features };
  }, [stateTopo, fipsMap, interactiveStateFips]);

  // Region lookup by id for event handlers
  const regionById = useMemo(() => {
    const map = new Map<string, Region>();
    for (const rs of fipsMap.values()) {
      for (const r of rs) if (!map.has(r.id)) map.set(r.id, r);
    }
    return map;
  }, [fipsMap]);

  // Merged GeoJSON features for committed split pieces (solid colored blocks, no county borders)
  const splitPieceFeatureCollection = useMemo(() => {
    if (!countyTopo) return null;

    const geomByFips = new Map<string, any>();
    for (const g of countyTopo.objects.counties.geometries) {
      geomByFips.set(String(g.id).padStart(5, "0"), g);
    }

    const features: any[] = [];
    const seen = new Set<string>();
    for (const rs of fipsMap.values()) {
      for (const r of rs) {
        if (!r.isSplitPiece || !r.countyFips || r.countyFips.length === 0) continue;
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        const geoms = r.countyFips.map(f => geomByFips.get(f)).filter(Boolean);
        if (geoms.length === 0) continue;
        const merged = topoMerge(countyTopo, geoms);
        features.push({
          type: "Feature" as const,
          id: r.id,
          geometry: merged,
          properties: { regionId: r.id, originalFips: r.originalFips ?? r.constituentFips[0] },
        });
      }
    }

    return features.length > 0 ? { type: "FeatureCollection" as const, features } : null;
  }, [countyTopo, fipsMap]);

  const handleRegionClick = useCallback(
    (geo: any, evt: React.MouseEvent) => {
      const { regionId, firstFips, atCountyLevel } = geo.properties;
      if (atCountyLevel) return; // handled by county layer
      const region = regionById.get(regionId);
      if (!region) return;
      if (mergeSourceId !== null) {
        onMergeTarget(firstFips);
      } else {
        onStateClick(firstFips, [region], evt.clientX, evt.clientY);
      }
    },
    [regionById, mergeSourceId, onStateClick, onMergeTarget]
  );

  const handleRegionHover = useCallback(
    (geo: any, evt: React.MouseEvent) => {
      const { regionId, atCountyLevel } = geo.properties;
      if (atCountyLevel) return;
      const region = regionById.get(regionId);
      if (!region) return;
      const label = `${region.name} · ${region.party === "D" ? "Dem" : "Rep"} · ${region.electoralVotes} EV`;
      setTooltip({ x: evt.clientX, y: evt.clientY, text: label });
    },
    [regionById]
  );

  const handleCountyClick = useCallback(
    (geo: { id: string }, evt: React.MouseEvent) => {
      const countyFips = String(geo.id).padStart(5, "0");
      const stateFips = countyFips.slice(0, 2);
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

      if (interactiveStateFips === stateFips) {
        const districtId = interactiveCountyDistrict.get(countyFips);
        const demPct = districtId != null ? interactiveDistrictDem.get(districtId) : undefined;
        const distNum = districtId?.split("-")[1];
        const lean = demPct != null ? `D ${demPct}% / R ${100 - demPct}%` : "";
        setTooltip({ x: evt.clientX, y: evt.clientY, text: `${countyName} → District ${distNum ?? "?"} · ${lean}` });
        return;
      }

      const rs = fipsMap.get(stateFips);
      const regionName = rs?.find(r => r.countyFips?.includes(countyFips))?.name ?? "Split state";
      const demPct = countyDemMap.get(countyFips);
      const lean = demPct != null ? ` · D ${demPct}% / R ${100 - demPct}%` : "";
      setTooltip({ x: evt.clientX, y: evt.clientY, text: `${countyName} → ${regionName}${lean}` });
    },
    [fipsMap, countyDemMap, interactiveStateFips, interactiveCountyDistrict, interactiveDistrictDem]
  );

  return (
    <div className="relative w-full">
      <ComposableMap
        projection="geoAlbersUsa"
        className="w-full h-auto"
        style={{ background: "transparent" }}
      >
        {/* ── Committed split piece blocks (merged, no county borders) ────── */}
        {splitPieceFeatureCollection && (
          <Geographies geography={splitPieceFeatureCollection}>
            {({ geographies }) =>
              geographies.map(geo => {
                const { regionId } = geo.properties;
                const region = regionById.get(regionId);
                if (!region) return null;
                const isSource = region.id === mergeSourceId;
                const fill = PARTY_COLORS[region.party];
                const stroke = isSource ? "#f59e0b" : "#ffffff";
                const strokeWidth = isSource ? 3 : 1;
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    style={{
                      default: { outline: "none", cursor: "pointer" },
                      hover: { outline: "none", filter: "brightness(1.15)", cursor: "pointer" },
                      pressed: { outline: "none" },
                    }}
                    onMouseMove={(evt: React.MouseEvent) => {
                      const label = `${region.name} · ${region.party === "D" ? "Dem" : "Rep"} · ${region.electoralVotes} EV`;
                      setTooltip({ x: evt.clientX, y: evt.clientY, text: label });
                    }}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={(evt: React.MouseEvent) => {
                      const { originalFips } = geo.properties;
                      if (mergeSourceId !== null) onMergeTarget(originalFips);
                      else onStateClick(originalFips, [region], evt.clientX, evt.clientY);
                    }}
                  />
                );
              })
            }
          </Geographies>
        )}

        {/* ── County layer (only during interactive drawing) ───────────────── */}
        {interactiveStateFips && (
          <Geographies geography={COUNTY_URL}>
            {({ geographies }) =>
              geographies
                .filter(geo => String(geo.id).padStart(5, "0").slice(0, 2) === interactiveStateFips)
                .map(geo => {
                  const cFips = String(geo.id).padStart(5, "0");
                  const committed = countyColorMap.get(cFips);
                  const previewDem = countyDemMap.get(cFips);
                  const fill = committed ?? (previewDem != null ? countyLeanColor(previewDem) : "#bbb");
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

        {/* ── Merged region layer ──────────────────────────────────────────── */}
        {regionFeatureCollection && (
          <Geographies geography={regionFeatureCollection}>
            {({ geographies }) =>
              geographies.map(geo => {
                const { regionId, firstFips, atCountyLevel } = geo.properties;
                const region = regionById.get(regionId);
                if (!region) return null;

                const isSource = region.id === mergeSourceId;
                const fill = atCountyLevel ? "transparent" : PARTY_COLORS[region.party];
                const stroke = isSource ? "#f59e0b" : atCountyLevel ? "#ffffff" : "#ffffff";
                const strokeWidth = isSource ? 3 : atCountyLevel ? 1.2 : 1;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    style={{
                      default: { outline: "none", cursor: atCountyLevel ? "default" : mergeSourceId ? "crosshair" : "pointer" },
                      hover: { outline: "none", filter: atCountyLevel ? "none" : "brightness(1.15)", cursor: atCountyLevel ? "default" : mergeSourceId ? "crosshair" : "pointer" },
                      pressed: { outline: "none" },
                    }}
                    onMouseMove={atCountyLevel ? undefined : (evt: React.MouseEvent) => handleRegionHover(geo, evt)}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={atCountyLevel ? undefined : (evt: React.MouseEvent) => handleRegionClick(geo, evt)}
                  />
                );
              })
            }
          </Geographies>
        )}

        {/* Fallback: plain state outlines while topology loads */}
        {!regionFeatureCollection && (
          <Geographies geography={STATE_URL}>
            {({ geographies }) =>
              geographies.map(geo => {
                const fips = String(geo.id).padStart(2, "0");
                const rs = fipsMap.get(fips);
                const fill = rs ? PARTY_COLORS[rs[0].party] : "#ccc";
                return (
                  <Geography key={geo.rsmKey} geography={geo} fill={fill} stroke="#fff" strokeWidth={0.8}
                    style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
                  />
                );
              })
            }
          </Geographies>
        )}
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

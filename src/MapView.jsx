import React, { useEffect, useMemo, useRef, useState } from "react";

// Flat views of the sphere, drawn as SVG.
//
//  "map":    the whole sphere in one oval (Mollweide equal-area projection),
//            turned so Red's and Blue's starting areas sit on the equator at
//            the left and right. A tile's opposite tile is half the map's
//            width across, flipped top to bottom.
//  "halves": two discs (Lambert azimuthal equal-area), one centred on each
//            side's starting area. A tile's opposite tile sits at the
//            left-right mirror position in the other disc.

const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const neg = (a) => [-a[0], -a[1], -a[2]];

// Orthonormal frame with `c` as the "forward" axis
const frameAround = (c) => {
  const up = Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
  const e1 = norm(cross(up, c));
  const e2 = cross(c, e1);
  return { e1, e2, c };
};

// ---- Mollweide ----
const mollweideTheta = (lat) => {
  if (Math.abs(lat) > Math.PI / 2 - 1e-9) return Math.sign(lat) * (Math.PI / 2);
  let t = lat;
  for (let i = 0; i < 12; i++) {
    const f = 2 * t + Math.sin(2 * t) - Math.PI * Math.sin(lat);
    t -= f / (2 + 2 * Math.cos(2 * t));
  }
  return t;
};
const MW_R = 100;
const mollweide = (lon, lat) => {
  const t = mollweideTheta(lat);
  return [
    ((2 * Math.SQRT2) / Math.PI) * MW_R * lon * Math.cos(t),
    -Math.SQRT2 * MW_R * Math.sin(t),
  ];
};

// Split each tile edge into short steps so curved edges look right
const densify = (pts, steps) => {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push(
        norm([
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        ]),
      );
    }
  }
  return out;
};

const toPath = (pts) =>
  "M" + pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L") + "Z";

// Build the SVG paths for every tile in the "map" view
const buildMap = (polyData, homeRed) => {
  // Map frame: Red's home at longitude -90°, Blue's (opposite) at +90°
  const f = frameAround(norm([homeRed[0] + 0.013, homeRed[1], homeRed[2] + 0.021]));
  const ax = f.e1; // longitude 0, latitude 0 (centre of the map)
  const ay = neg(f.c); // longitude +90°  (Blue's side, right)
  const az = cross(ax, ay); // north pole
  const lonlat = (p) => [Math.atan2(dot(p, ay), dot(p, ax)), Math.asin(Math.max(-1, Math.min(1, dot(p, az))))];

  return polyData.faces.map((face) => {
    const ring = densify(face.map((vi) => norm(polyData.vertices[vi])), 4);
    const ll = ring.map(lonlat);
    // unwrap longitudes so the tile is drawn in one piece
    const lons = [ll[0][0]];
    for (let i = 1; i < ll.length; i++) {
      let d = ll[i][0] - ll[i - 1][0];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      lons.push(lons[i - 1] + d);
    }
    let pts = ll.map(([, lat], i) => [lons[i], lat]);
    // a tile around a pole wraps all the way round: close it via the pole
    let wrap = lons[lons.length - 1] - lons[0];
    {
      let d = ll[0][0] - ll[ll.length - 1][0];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      wrap += d;
    }
    if (Math.abs(wrap) > Math.PI) {
      const pole = pts.reduce((s, p) => s + p[1], 0) > 0 ? Math.PI / 2 : -Math.PI / 2;
      // follow the meridians down to the pole and back so copies meet cleanly
      const first = pts[0];
      const last = pts[pts.length - 1];
      const down = [];
      const up = [];
      for (let k = 1; k <= 12; k++) {
        down.push([last[0], last[1] + ((pole - last[1]) * k) / 12]);
        up.push([first[0], pole + ((first[1] - pole) * k) / 12]);
      }
      pts = [...pts, ...down, ...up];
    }
    // shift into range, then draw copies either side so seams wrap
    const mid = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const shift = Math.round(mid / (2 * Math.PI)) * 2 * Math.PI;
    const copies = [];
    for (const k of [-1, 0, 1]) {
      const proj = pts.map(([lon, lat]) => mollweide(lon - shift + k * 2 * Math.PI, lat));
      const minX = Math.min(...proj.map((p) => p[0]));
      const maxX = Math.max(...proj.map((p) => p[0]));
      if (maxX < -2 * Math.SQRT2 * MW_R - 1 || minX > 2 * Math.SQRT2 * MW_R + 1) continue;
      copies.push({ d: toPath(proj), clip: "map-clip" });
    }
    return copies;
  });
};

// Build the paths for the "halves" view: two discs side by side
const HALF_R = 100;
const GAP = 36;
// Centre of each disc: side by side, or stacked on tall screens
const halfCentres = (stacked) =>
  stacked
    ? { red: [0, -(HALF_R + GAP / 2)], blue: [0, HALF_R + GAP / 2] }
    : { red: [-(HALF_R + GAP / 2), 0], blue: [HALF_R + GAP / 2, 0] };

const buildHalves = (polyData, homeRed, stacked) => {
  const cs = halfCentres(stacked);
  const fRed = frameAround(homeRed);
  // Blue's disc, seen from outside the sphere: opposite tiles appear at
  // the left-right mirror position of the matching tile in Red's disc
  const fBlue = { e1: fRed.e1, e2: neg(fRed.e2), c: neg(fRed.c) };
  const proj = (p, f) => {
    const z = dot(p, f.c);
    const k = Math.sqrt(2 / Math.max(1e-6, 1 + z));
    // equal-area: whole hemisphere (z = 0) maps to radius √2 → scale to HALF_R
    const s = (HALF_R / Math.SQRT2) * k;
    return [dot(p, f.e1) * s, -dot(p, f.e2) * s];
  };
  return polyData.faces.map((face) => {
    const ring = densify(face.map((vi) => norm(polyData.vertices[vi])), 3);
    const out = [];
    for (const [f, [dx, dy], clip] of [
      [fRed, cs.red, "half-red"],
      [fBlue, cs.blue, "half-blue"],
    ]) {
      if (!ring.some((p) => dot(p, f.c) > 0.001)) continue;
      out.push({
        d: toPath(ring.map((p) => {
          const [x, y] = proj(p, f);
          return [x + dx, y + dy];
        })),
        clip,
      });
    }
    return out;
  });
};

const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;

export default function MapView({
  view,
  polyData,
  tileStates,
  colorFor,
  homeRed,
  onHover,
  onTileClick,
  preview,
}) {
  const lastPointer = useRef("mouse");
  const wrapRef = useRef(null);
  const [stacked, setStacked] = useState(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setStacked(el.clientHeight > el.clientWidth * 1.2),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const paths = useMemo(() => {
    if (!polyData || !homeRed) return [];
    return view === "halves"
      ? buildHalves(polyData, homeRed, stacked)
      : buildMap(polyData, homeRed);
  }, [polyData, homeRed, view, stacked]);

  const isMap = view !== "halves";
  const cs = halfCentres(stacked);
  const W = isMap ? 4 * Math.SQRT2 * MW_R : stacked ? 2 * HALF_R : 4 * HALF_R + GAP;
  const H = isMap ? 2 * Math.SQRT2 * MW_R : stacked ? 4 * HALF_R + GAP : 2 * HALF_R;
  const pad = 14;
  const outline = isMap ? (
    <ellipse cx={0} cy={0} rx={2 * Math.SQRT2 * MW_R} ry={Math.SQRT2 * MW_R} />
  ) : (
    <>
      <circle cx={cs.red[0]} cy={cs.red[1]} r={HALF_R} />
      <circle cx={cs.blue[0]} cy={cs.blue[1]} r={HALF_R} />
    </>
  );
  const top = isMap ? 0 : 14;

  return (
    <div ref={wrapRef} className="absolute inset-0 flex flex-col items-center justify-center p-2 sm:p-6 map-view">
      {polyData && paths.length > 0 && (
      <svg
        viewBox={`${-W / 2 - pad} ${-H / 2 - pad - top} ${W + 2 * pad} ${H + 2 * pad + top}`}
        className="w-full h-full max-h-full"
        onPointerLeave={() => onHover(null)}
      >
        <defs>
          <clipPath id="map-clip">
            <ellipse cx={0} cy={0} rx={2 * Math.SQRT2 * MW_R} ry={Math.SQRT2 * MW_R} />
          </clipPath>
          <clipPath id="half-red">
            <circle cx={cs.red[0]} cy={cs.red[1]} r={HALF_R} />
          </clipPath>
          <clipPath id="half-blue">
            <circle cx={cs.blue[0]} cy={cs.blue[1]} r={HALF_R} />
          </clipPath>
        </defs>
        <g className="map-outline">{outline}</g>
        <g>
          {paths.map((copies, i) =>
            copies.map(({ d, clip }, k) => {
              const state = tileStates[i];
              const isTarget = preview && preview.target === i;
              return (
                <path
                  key={`${i}-${k}`}
                  d={d}
                  clipPath={`url(#${clip})`}
                  fill={hex(colorFor(i))}
                  className={`map-tile ${state === "eliminated" ? "map-hole" : ""} ${isTarget ? "map-target" : ""}`}
                  onPointerDown={(e) => (lastPointer.current = e.pointerType)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && onHover(i)}
                  onClick={() => onTileClick(i, lastPointer.current === "touch")}
                />
              );
            }),
          )}
        </g>
        {!isMap && (
          <g className="map-caption">
            <text x={cs.red[0]} y={cs.red[1] - HALF_R - 6} textAnchor="middle">
              Red's starting side
            </text>
            <text x={cs.blue[0]} y={cs.blue[1] - HALF_R - 6} textAnchor="middle">
              Blue's starting side
            </text>
          </g>
        )}
      </svg>
      )}
      <div className="text-[11px] text-gray-400 text-center mt-1 px-2">
        {isMap
          ? "The whole sphere, unrolled. To find a tile's opposite, go halfway across the map and flip top to bottom."
          : "Each half of the sphere seen from outside. A tile's opposite tile sits at the mirror position in the other half."}
      </div>
    </div>
  );
}

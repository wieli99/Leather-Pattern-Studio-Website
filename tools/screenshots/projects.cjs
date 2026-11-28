// Example projects used for the website screenshots.
// Coordinates are millimetres; y grows downwards.

const stitch = (overrides = {}) => ({
  style: "french",
  spacing: 3.85,
  inset: 3,
  alignment: "center",
  startClearance: 0,
  endClearance: 0,
  ...overrides,
});

// --- Outline helpers -------------------------------------------------------

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, k) => P(a.x * k, a.y * k);
const len = (a) => Math.hypot(a.x, a.y);
const unit = (a) => mul(a, 1 / len(a));
const lerp = (a, b, t) => add(a, mul(sub(b, a), t));

const lineCubic = (a, b) => [a, lerp(a, b, 1 / 3), lerp(a, b, 2 / 3), b];

/** Cubic approximation of a circular arc from a to b around centre c. */
function arcCubics(c, a, b, clockwise) {
  const r = len(sub(a, c));
  let start = Math.atan2(a.y - c.y, a.x - c.x);
  let end = Math.atan2(b.y - c.y, b.x - c.x);
  let sweep = end - start;
  if (clockwise && sweep < 0) sweep += 2 * Math.PI;
  if (!clockwise && sweep > 0) sweep -= 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
  const step = sweep / parts;
  const k = (4 / 3) * Math.tan(step / 4);
  const result = [];
  for (let i = 0; i < parts; i++) {
    const a0 = start + step * i, a1 = a0 + step;
    const p0 = P(c.x + r * Math.cos(a0), c.y + r * Math.sin(a0));
    const p3 = P(c.x + r * Math.cos(a1), c.y + r * Math.sin(a1));
    const p1 = add(p0, mul(P(-Math.sin(a0), Math.cos(a0)), k * r));
    const p2 = sub(p3, mul(P(-Math.sin(a1), Math.cos(a1)), k * r));
    result.push([p0, p1, p2, p3]);
  }
  return result;
}

/**
 * Closed outline through polygon vertices, each with an optional fillet radius.
 * Vertices are [x, y, radius?]. Returns one contour of cubics.
 */
function roundedPolygon(vertices) {
  const pts = vertices.map(([x, y, r = 0]) => ({ p: P(x, y), r }));
  const n = pts.length;
  const corners = pts.map(({ p, r }, i) => {
    const prev = pts[(i + n - 1) % n].p, next = pts[(i + 1) % n].p;
    if (!r) return { start: p, end: p };
    const u = unit(sub(prev, p)), v = unit(sub(next, p));
    const angle = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y)));
    const d = r / Math.tan(angle / 2);
    const start = add(p, mul(u, d)), end = add(p, mul(v, d));
    const bisector = unit(add(u, v));
    const centre = add(p, mul(bisector, r / Math.sin(angle / 2)));
    const cross = (p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x);
    return { start, end, arc: arcCubics(centre, start, end, cross > 0) };
  });
  const cubics = [];
  corners.forEach((c, i) => {
    if (c.arc) cubics.push(...c.arc);
    const next = corners[(i + 1) % n];
    if (len(sub(next.start, c.end)) > 1e-9) cubics.push(lineCubic(c.end, next.start));
  });
  return cubics;
}

function bbox(contours) {
  const all = contours.flat(2);
  return [
    P(Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))),
    P(Math.max(...all.map((p) => p.x)), Math.max(...all.map((p) => p.y))),
  ];
}

const compound = (id, name, contours, extra = {}) => ({
  id, name, kind: "compound", points: bbox(contours), contours, radius: 0, rotation: 0, ...extra,
});
const rect = (id, name, x0, y0, x1, y1, extra = {}) => ({
  id, name, kind: "rectangle", points: [P(x0, y0), P(x1, y1)], radius: 0, rotation: 0, ...extra,
});
const circle = (id, name, cx, cy, r, extra = {}) => ({
  id, name, kind: "circle", points: [P(cx, cy), P(cx + r, cy)], radius: 0, rotation: 0, ...extra,
});
const line = (id, name, a, b, extra = {}) => ({
  id, name, kind: "line", points: [a, b], radius: 0, rotation: 0, ...extra,
});
/** Text box centred horizontally on x, with its top at y. */
const text = (id, value, x, y, extra = {}) => {
  const fontSize = extra.fontSize ?? 4, lines = value.split("\n");
  const width = Math.max(...lines.map((l) => l.length)) * fontSize * 0.62;
  return {
    id, name: lines[0], kind: "text", text: value, textAlign: "center",
    points: [P(x - width / 2, y), P(x + width / 2, y + lines.length * fontSize * 1.3)],
    fontSize, radius: 0, rotation: 0, ...extra,
  };
};
const measure = (id, a, b, offset, extra = {}) => ({
  id, name: "Dimension", kind: "measurement", points: [a, b], measurementOffset: offset,
  radius: 0, rotation: 0, ...extra,
});
const crosshair = (id, name, cx, cy, r = 4) => ({
  id, name, kind: "crosshair", points: [P(cx, cy), P(cx + r, cy)], radius: 0, rotation: 0,
});
const edges = (shape, indexes) => {
  const count = shape.kind === "compound" ? shape.contours.flat().length : shape.points.length;
  return indexes.map((i) => (typeof i === "string" ? `${shape.kind}:${count}:${i}` : `${shape.kind}:${count}:edge:${i}`));
};
const group = (id, name, ids) => ({ kind: "group", id, name, children: ids.map((i) => ({ kind: "object", id: i })) });

/** Indexes of contour cubics whose midpoint satisfies the predicate. */
function edgesWhere(shape, contour, predicate) {
  const offset = shape.contours.slice(0, contour).flat().length;
  return shape.contours[contour]
    .map((c, i) => ({ i: i + offset, mid: P((c[0].x + c[3].x) / 2, (c[0].y + c[3].y) / 2) }))
    .filter(({ mid }) => predicate(mid))
    .map(({ i }) => i);
}

// --- 1. Card holder --------------------------------------------------------

function cardHolder() {
  const W = 100, H = 78, r = 6;
  const linkWidth = [{ property: "width", expression: "{card_w} + 2*{margin}", unit: "mm" }];
  const back = rect("back", "Back panel", 0, 0, W, H, { cornerRadii: [r, r, r, r], bindings: [
    ...linkWidth, { property: "height", expression: "{card_h} + 3*{step} - 18", unit: "mm" }] });
  const upper = rect("upper", "Middle pocket", 120, 22, 120 + W, H, { cornerRadii: [0, 0, r, r], bindings: linkWidth });
  // Front pocket with a thumb notch in its top edge.
  const fx = 240, fy = 36, notch = 13;
  const frontContour = [
    lineCubic(P(fx, fy), P(fx + W / 2 - notch, fy)),
    ...arcCubics(P(fx + W / 2, fy), P(fx + W / 2 - notch, fy), P(fx + W / 2 + notch, fy), false),
    lineCubic(P(fx + W / 2 + notch, fy), P(fx + W, fy)),
    lineCubic(P(fx + W, fy), P(fx + W, H - r)),
    ...arcCubics(P(fx + W - r, H - r), P(fx + W, H - r), P(fx + W - r, H), true),
    lineCubic(P(fx + W - r, H), P(fx + r, H)),
    ...arcCubics(P(fx + r, H - r), P(fx + r, H), P(fx, H - r), true),
    lineCubic(P(fx, H - r), P(fx, fy)),
  ];
  const front = compound("front", "Front pocket", [frontContour]);
  const frontEdges = edgesWhere(front, 0, (m) => m.y > fy + 0.5 && Math.hypot(m.x - fx - W / 2, m.y - fy) > notch + 0.5);
  const shapes = [
    back, upper, front,
    rect("skive-upper", "Skive pocket edge", 120, 22, 120 + W, 28, { fillMode: "skiving" }),
    measure("m-width", P(0, H), P(W, H), 10),
    measure("m-height", P(0, 0), P(0, H), 10),
    measure("m-pocket", P(120 + W, 22), P(120 + W, H), -10),
    text("t-back", "BACK PANEL ×1\n1.4 mm veg-tan", 50, H + 24),
    text("t-upper", "MIDDLE POCKET ×1\n1.0 mm, skive top edge", 170, H + 24),
    text("t-front", "FRONT POCKET ×1\n1.0 mm, thumb notch", 290, H + 24),
  ];
  const stitchGroups = [
    { id: "s-back", shapeId: "back", edges: edges(back, ["edge:2", "corner:2", "edge:3", "corner:3", "edge:0"]), side: 1, closed: false, settings: stitch() },
    { id: "s-upper", shapeId: "upper", edges: edges(upper, ["edge:2", "corner:2", "edge:3", "corner:3", "edge:0"]), side: 1, closed: false, settings: stitch() },
    { id: "s-front", shapeId: "front", edges: edges(front, frontEdges), side: 1, closed: false, settings: stitch() },
  ];
  return {
    name: "Card holder",
    doc: {
      version: 25,
      variables: [
        { id: "v1", name: "card_w", kind: "number", value: "86" },
        { id: "v2", name: "card_h", kind: "number", value: "54" },
        { id: "v3", name: "margin", kind: "number", value: "7" },
        { id: "v4", name: "step", kind: "number", value: "14" },
      ],
      shapes, stitchGroups, stitchLinks: [], guides: [], printLayouts: [],
      objectTree: [
        group("g-pieces", "Pieces", ["back", "upper", "front"]),
        group("g-marks", "Markings", ["skive-upper", "m-width", "m-height", "m-pocket"]),
        group("g-labels", "Labels", ["t-back", "t-upper", "t-front"]),
      ],
    },
  };
}

// --- 2. Snap pouch with gusset ---------------------------------------------

function snapPouch() {
  const W = 110, H = 80, R = 25, G = 22;
  const front = rect("front", "Front panel", 0, 0, W, H, { cornerRadii: [0, 0, R, R] });
  // Back panel continues into the flap; split the sides at the fold so stitching stops there.
  const bx = 135, flap = 62;
  const backContour = roundedPolygon([
    [bx, -flap, 28], [bx + W, -flap, 28], [bx + W, -G], [bx + W, 0], [bx + W, H, R], [bx, H, R], [bx, 0], [bx, -G],
  ]);
  const back = compound("back", "Back panel and flap", [backContour]);
  const uLength = 2 * (H - R) + Math.PI * R + (W - 2 * R);
  const gy = 120;
  const gusset = rect("gusset", "Gusset", 0, gy, uLength, gy + G, { cornerRadii: [0, 0, 0, 0] });
  const backU = edgesWhere(back, 0, (m) => m.y > 0.5);
  const holes = 68;
  const shapes = [
    front, back, gusset,
    line("fold-1", "Fold", P(bx, 0), P(bx + W, 0), { strokeStyle: "dashed" }),
    line("fold-2", "Fold", P(bx, -G), P(bx + W, -G), { strokeStyle: "dashed" }),
    crosshair("snap-front", "Snap stud", W / 2, 18),
    crosshair("snap-flap", "Snap cap", bx + W / 2, -flap + 18),
    rect("glue", "Glue gusset ends", uLength - 12, gy, uLength, gy + G, { fillMode: "glueing" }),
    text("t-front", "FRONT ×1", W / 2, H + 10),
    text("t-back", "BACK + FLAP ×1", bx + W / 2, H + 10),
    text("t-gusset", "GUSSET ×1  (overlap and glue ends)", uLength * 0.25, gy + G / 2 - 2.6),
  ];
  const s = stitch({ style: "japanese", spacing: 3.38, holeCount: holes });
  const stitchGroups = [
    { id: "s-front", shapeId: "front", edges: edges(front, ["edge:2", "corner:2", "edge:3", "corner:3", "edge:0"]), side: 1, closed: false, settings: s },
    { id: "s-back", shapeId: "back", edges: edges(back, backU), side: 1, closed: false, settings: s },
    { id: "s-gusset-a", shapeId: "gusset", edges: edges(gusset, [1]), side: 1, closed: false, settings: s },
    { id: "s-gusset-b", shapeId: "gusset", edges: edges(gusset, [3]), side: 1, closed: false, settings: s },
  ];
  return {
    name: "Snap pouch",
    doc: {
      version: 25, shapes, stitchGroups, guides: [], printLayouts: [],
      stitchLinks: [{ id: 1, members: ["s-front", "s-gusset-a"] }, { id: 2, members: ["s-back", "s-gusset-b"] }],
      objectTree: [
        group("g-pieces", "Pieces", ["front", "back", "gusset"]),
        group("g-marks", "Markings", ["fold-1", "fold-2", "snap-front", "snap-flap", "glue"]),
        group("g-labels", "Labels", ["t-front", "t-back", "t-gusset"]),
      ],
    },
  };
}

// --- 3. Knife sheath traced over a scan ------------------------------------

const sheathOutline = [
  [0, 0, 6], [58, 0, 6], [58, 52, 4], [66, 58, 10], [66, 160, 40], [34, 236, 6], [18, 226, 30], [10, 175, 50], [10, 58, 10], [0, 52, 4],
];

function sheath(scan) {
  const ox = 20, oy = 10;
  const outline = roundedPolygon(sheathOutline.map(([x, y, r]) => [x + ox, y + oy, r]));
  const traced = { strokeColor: "#e8590c", strokeWidth: 0.6 };
  const body = compound("sheath", "Sheath body", [outline], traced);
  const welt = compound("welt", "Welt", [roundedPolygon([
    [ox + 52, oy + 64, 6], [ox + 60, oy + 64, 4], [ox + 60, oy + 160, 34], [ox + 34, oy + 226, 4], [ox + 28, oy + 220, 30], [ox + 52, oy + 150, 30],
  ].map(([x, y, r]) => [x, y, r]))], { ...traced, strokeStyle: "dashed" });
  const weltEdges = edgesWhere(body, 0, (m) => m.y > oy + 72 && m.x > ox + 30);
  const shapes = [
    { id: "scan", name: "Scan of old pattern", kind: "image", points: [P(0, 0), P(scan.width, scan.height)], image: scan.url, radius: 0, rotation: 0, locked: true },
    body,
    welt,
    rect("loop-slot-1", "Belt slot", ox + 14, oy + 18, ox + 44, oy + 22, { cornerRadii: [2, 2, 2, 2], fillMode: "cutout", ...traced }),
    rect("loop-slot-2", "Belt slot", ox + 14, oy + 36, ox + 44, oy + 40, { cornerRadii: [2, 2, 2, 2], fillMode: "cutout", ...traced }),
  ];
  const stitchGroups = [
    { id: "s-welt", shapeId: "sheath", edges: edges(body, weltEdges), side: 1, closed: false, settings: stitch({ inset: 4, spacing: 4 }) },
  ];
  return {
    name: "Knife sheath",
    doc: {
      version: 25, shapes, stitchGroups, stitchLinks: [], guides: [], printLayouts: [],
      objectTree: [
        group("g-trace", "Traced pattern", ["sheath", "welt", "loop-slot-1", "loop-slot-2"]),
        { kind: "object", id: "scan" },
      ],
    },
  };
}

// --- 4. Watch strap ---------------------------------------------------------

function watchStrap() {
  const lug = 20, end = 16;
  const taper = (y0, length, tip) => {
    const inset = (lug - end) / 2;
    return roundedPolygon([
      [0, y0], [lug, y0], [lug - inset, y0 + length - tip, 0], [lug / 2 + 0.01, y0 + length, end / 2 - 0.5], [inset, y0 + length - tip, 0],
    ]);
  };
  const longStrap = compound("long", "Long strap", [taper(0, 125, 9)]);
  const shortStrap = compound("short", "Buckle strap", [roundedPolygon([[0, 0], [lug, 0], [18, 80, 2], [2, 80, 2]])]);
  shortStrap.contours[0] = shortStrap.contours[0].map((c) => c.map((p) => P(p.x + 30, p.y)));
  shortStrap.points = bbox(shortStrap.contours);
  // The buckle strap tapers from 20 mm at y = 0 to 16 mm at y = 80, starting at x = 30.
  const buckleLeft = (y) => 30 + (2 * y) / 80;
  const buckleRight = (y) => 50 - (2 * y) / 80;
  const holes = [0, 1, 2, 3, 4, 5, 6].map((i) => circle(`hole-${i}`, "Adjustment hole", 10, 68 + i * 7, 1, { fillMode: "cutout" }));
  const shapes = [
    longStrap, shortStrap, ...holes,
    rect("slot", "Tongue slot", 30 + 8.75, 58, 30 + 11.25, 68, { cornerRadii: [1.25, 1.25, 1.25, 1.25], fillMode: "cutout" }),
    line("fold", "Buckle fold", P(buckleLeft(63), 63), P(buckleRight(63), 63), { strokeStyle: "dashed" }),
    rect("keeper-1", "Fixed keeper", 60, 0, 66, 46, { cornerRadii: [1, 1, 1, 1] }),
    rect("keeper-2", "Floating keeper", 72, 0, 78, 46, { cornerRadii: [1, 1, 1, 1] }),
    compound("skive", "Skive under buckle", [roundedPolygon([
      [buckleLeft(50), 50], [buckleRight(50), 50], [buckleRight(76), 76], [buckleLeft(76), 76],
    ])], { fillMode: "skiving" }),
    { id: "size", name: "Size guide", kind: "size-square", points: [P(92, 0), P(112, 20)], radius: 0, rotation: 0 },
    text("t-long", "LONG STRAP\n20/16 mm", 10, 140, { fontSize: 3 }),
    text("t-short", "BUCKLE STRAP\n20/16 mm", 40, 88, { fontSize: 3 }),
    text("t-keepers", "KEEPERS ×2\n6 × 46 mm", 69, 52, { fontSize: 3 }),
    text("t-title", "WATCH STRAP 20 mm  ·  1.2 mm veg-tan, lined", 56, -14, { fontSize: 4 }),
  ];
  const lineSettings = stitch({ style: "round", spacing: 3, inset: 2.5, roundDiameter: 1.2 });
  const longEdges = edgesWhere(longStrap, 0, (m) => m.y > 3);
  const shortEdges = edgesWhere(shortStrap, 0, (m) => m.y < 47 && m.y > 1);
  const stitchGroups = [
    { id: "s-long", shapeId: "long", edges: edges(longStrap, longEdges), side: 1, closed: false, settings: lineSettings },
    { id: "s-short-a", shapeId: "short", edges: edges(shortStrap, shortEdges.filter((i) => shortStrap.contours[0][i][0].x > 40)), side: 1, closed: false, settings: lineSettings },
    { id: "s-short-b", shapeId: "short", edges: edges(shortStrap, shortEdges.filter((i) => shortStrap.contours[0][i][0].x < 40)), side: 1, closed: false, settings: lineSettings },
  ];
  return {
    name: "Watch strap",
    doc: {
      version: 25, shapes, stitchGroups, stitchLinks: [], guides: [], printLayouts: [],
      objectTree: [
        { ...group("g-strap", "20 mm strap", ["long", "short", "keeper-1", "keeper-2", "t-long", "t-short", "t-keepers", "t-title", "size"]),
          children: [
            ...["long", "short", "keeper-1", "keeper-2"].map((id) => ({ kind: "object", id })),
            group("g-marks", "Markings", [...holes.map((h) => h.id), "slot", "fold", "skive"]),
            ...["t-long", "t-short", "t-keepers", "t-title", "size"].map((id) => ({ kind: "object", id })),
          ] },
      ],
    },
  };
}

module.exports = { cardHolder, snapPouch, sheath, sheathOutline, watchStrap };

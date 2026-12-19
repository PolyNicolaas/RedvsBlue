import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import * as THREE from "three";

// ============ UTILITY FUNCTIONS ============
const normalize = (v) => {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  return len > 0 ? [v[0] / len, v[1] / len, v[2] / len] : [0, 0, 1];
};

const faceCenter = (face, vertices) => {
  const center = [0, 0, 0];
  face.forEach((vi) => {
    center[0] += vertices[vi][0];
    center[1] += vertices[vi][1];
    center[2] += vertices[vi][2];
  });
  return normalize([
    center[0] / face.length,
    center[1] / face.length,
    center[2] / face.length,
  ]);
};

const subdivideMesh = (vertices, faces, subdivisions) => {
  let verts = [...vertices];
  let tris = [...faces];

  for (let s = 0; s < subdivisions; s++) {
    const midpointCache = {};
    const getMidpoint = (i1, i2) => {
      const key = i1 < i2 ? `${i1}-${i2}` : `${i2}-${i1}`;
      if (midpointCache[key] !== undefined) return midpointCache[key];
      const v1 = verts[i1];
      const v2 = verts[i2];
      const mid = normalize([
        (v1[0] + v2[0]) / 2,
        (v1[1] + v2[1]) / 2,
        (v1[2] + v2[2]) / 2,
      ]);
      verts.push(mid);
      midpointCache[key] = verts.length - 1;
      return midpointCache[key];
    };

    const newTris = [];
    for (const tri of tris) {
      const a = getMidpoint(tri[0], tri[1]);
      const b = getMidpoint(tri[1], tri[2]);
      const c = getMidpoint(tri[2], tri[0]);
      newTris.push([tri[0], a, c], [tri[1], b, a], [tri[2], c, b], [a, b, c]);
    }
    tris = newTris;
  }

  return { vertices: verts, faces: tris };
};

const toDual = (vertices, faces) => {
  const vertexFaces = {};
  faces.forEach((face, faceIdx) => {
    face.forEach((vertIdx) => {
      if (!vertexFaces[vertIdx]) vertexFaces[vertIdx] = [];
      vertexFaces[vertIdx].push(faceIdx);
    });
  });

  const newVertices = faces.map((face) => faceCenter(face, vertices));
  const newFaces = [];
  const facePositions = [];

  for (let vi = 0; vi < vertices.length; vi++) {
    const adjacentFaces = vertexFaces[vi];
    if (!adjacentFaces || adjacentFaces.length < 3) continue;

    const sortedFaces = [adjacentFaces[0]];
    const remaining = adjacentFaces.slice(1);

    while (remaining.length > 0) {
      const lastFace = faces[sortedFaces[sortedFaces.length - 1]];
      let found = false;
      for (let i = 0; i < remaining.length; i++) {
        const candidateFace = faces[remaining[i]];
        const shared = lastFace.filter((v) => candidateFace.includes(v));
        if (shared.length === 2 && shared.includes(vi)) {
          sortedFaces.push(remaining[i]);
          remaining.splice(i, 1);
          found = true;
          break;
        }
      }
      if (!found) break;
    }

    if (sortedFaces.length >= 3) {
      newFaces.push(sortedFaces);
      facePositions.push(vertices[vi]);
    }
  }

  return { vertices: newVertices, faces: newFaces, facePositions };
};

// ============ SPHERE GENERATORS ============
const generateGoldberg = (detail) => {
  const t = (1 + Math.sqrt(5)) / 2;
  const vertices = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(normalize);

  const faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];

  const subdivided = subdivideMesh(vertices, faces, detail);
  return toDual(subdivided.vertices, subdivided.faces);
};

const generateTriangular = (detail) => {
  const t = (1 + Math.sqrt(5)) / 2;
  const vertices = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(normalize);

  const faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];

  const { vertices: verts, faces: tris } = subdivideMesh(
    vertices,
    faces,
    detail,
  );
  const facePositions = tris.map((face) => faceCenter(face, verts));
  return { vertices: verts, faces: tris, facePositions };
};

const generateQuadSphere = (detail) => {
  const vertices = [
    [-1, -1, -1],
    [1, -1, -1],
    [1, 1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ].map(normalize);

  const faces = [
    [0, 1, 2],
    [0, 2, 3],
    [5, 4, 7],
    [5, 7, 6],
    [4, 0, 3],
    [4, 3, 7],
    [1, 5, 6],
    [1, 6, 2],
    [3, 2, 6],
    [3, 6, 7],
    [4, 5, 1],
    [4, 1, 0],
  ];

  const subdivided = subdivideMesh(vertices, faces, detail + 1);
  return toDual(subdivided.vertices, subdivided.faces);
};

const generateDodecahedron = () => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const a = 1 / phi;
  const b = phi;

  const vertices = [
    [1, 1, 1],
    [1, 1, -1],
    [1, -1, 1],
    [1, -1, -1],
    [-1, 1, 1],
    [-1, 1, -1],
    [-1, -1, 1],
    [-1, -1, -1],
    [0, a, b],
    [0, a, -b],
    [0, -a, b],
    [0, -a, -b],
    [a, b, 0],
    [a, -b, 0],
    [-a, b, 0],
    [-a, -b, 0],
    [b, 0, a],
    [b, 0, -a],
    [-b, 0, a],
    [-b, 0, -a],
  ].map(normalize);

  const faces = [
    [0, 8, 10, 2, 16],
    [0, 16, 17, 1, 12],
    [0, 12, 14, 4, 8],
    [1, 17, 3, 11, 9],
    [1, 9, 5, 14, 12],
    [2, 10, 6, 15, 13],
    [2, 13, 3, 17, 16],
    [3, 13, 15, 7, 11],
    [4, 14, 5, 19, 18],
    [4, 18, 6, 10, 8],
    [5, 9, 11, 7, 19],
    [6, 18, 19, 7, 15],
  ];

  const facePositions = faces.map((face) => faceCenter(face, vertices));
  return { vertices, faces, facePositions };
};

const generateOctahedron = (detail) => {
  const vertices = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

  const faces = [
    [0, 2, 4],
    [0, 4, 3],
    [0, 3, 5],
    [0, 5, 2],
    [1, 4, 2],
    [1, 3, 4],
    [1, 5, 3],
    [1, 2, 5],
  ];

  if (detail === 0) {
    const facePositions = faces.map((face) => faceCenter(face, vertices));
    return { vertices, faces, facePositions };
  }

  const subdivided = subdivideMesh(vertices, faces, detail);
  const facePositions = subdivided.faces.map((face) =>
    faceCenter(face, subdivided.vertices),
  );
  return {
    vertices: subdivided.vertices,
    faces: subdivided.faces,
    facePositions,
  };
};

const SPHERE_TYPES = {
  goldberg: {
    name: "Goldberg (Hex)",
    hasDetail: true,
    generator: generateGoldberg,
  },
  triangular: {
    name: "Triangular",
    hasDetail: true,
    generator: generateTriangular,
  },
  quad: { name: "Quad Sphere", hasDetail: true, generator: generateQuadSphere },
  dodecahedron: {
    name: "Dodecahedron",
    hasDetail: false,
    generator: generateDodecahedron,
  },
  octahedron: {
    name: "Octahedron",
    hasDetail: true,
    generator: generateOctahedron,
  },
};

const generateSphere = (type, detail) => {
  const sphereType = SPHERE_TYPES[type];
  if (!sphereType) return generateGoldberg(detail);
  return sphereType.hasDetail
    ? sphereType.generator(detail)
    : sphereType.generator();
};

const getNeighbors = (faceIdx, faces) => {
  const face = faces[faceIdx];
  const neighbors = [];

  faces.forEach((otherFace, otherIdx) => {
    if (otherIdx === faceIdx) return;
    const shared = face.filter((v) => otherFace.includes(v));
    if (shared.length >= 2) {
      neighbors.push(otherIdx);
    }
  });

  return neighbors;
};

// ============ AI LOGIC ============
const AI_TYPES = {
  random: { name: "Random", blurb: "Plays any legal move. Good for learning." },
  greedy: { name: "Greedy", blurb: "Grabs as many tiles as it can right now." },
  defensive: {
    name: "Defensive",
    blurb: "Takes tiles while boxing you in.",
  },
  strategic: {
    name: "Strategic",
    blurb: "Weighs territory and freedom to move.",
  },
};

const SIZE_OPTIONS = [
  { label: "Small", detail: 1 },
  { label: "Medium", detail: 2 },
  { label: "Large", detail: 3 },
];

const PREVIEW_COLORS = { red: 0xfca5a5, blue: 0x93c5fd };

const MENU_DEFAULTS = {
  mode: "computer",
  humanColor: "red",
  ai: "strategic",
  sphereType: "goldberg",
  detail: 2,
  startingTiles: 3,
  exactElimination: true,
};

const loadMenuSettings = () => {
  try {
    const raw = localStorage.getItem("redvsblue-menu");
    if (raw) return { ...MENU_DEFAULTS, ...JSON.parse(raw) };
  } catch (e) {}
  return { ...MENU_DEFAULTS };
};

const saveMenuSettings = (cfg) => {
  try {
    localStorage.setItem("redvsblue-menu", JSON.stringify(cfg));
  } catch (e) {}
};

const tileCountFor = (type, detail) => {
  const counts = {
    goldberg: [12, 42, 162, 642],
    triangular: [20, 80, 320, 1280],
    quad: [26, 98, 386, 1538],
    dodecahedron: [12, 12, 12, 12],
    octahedron: [8, 32, 128, 512],
  };
  return counts[type]?.[detail] ?? null;
};

const getValidMoves = (player, states, neighborMap) => {
  const moves = [];
  states.forEach((state, idx) => {
    if (state === player) {
      (neighborMap[idx] || []).forEach((neighborIdx) => {
        if (states[neighborIdx] === "empty") {
          moves.push({ type: "move", from: idx, to: neighborIdx });
        }
      });
    }
  });
  return moves;
};

const getEliminatable = (player, states, polyData, exactElimination) => {
  if (!polyData) return [];

  const playerTiles = states
    .map((state, idx) => ({ state, idx, pos: polyData.facePositions[idx] }))
    .filter((t) => t.state === player);

  const numFaces = polyData.faces.length;
  const avgTileRadius = Math.sqrt((4 * Math.PI) / numFaces) / 2;
  const exactThreshold = avgTileRadius * 1.5;

  const eliminatable = new Set();

  playerTiles.forEach((playerTile) => {
    const antipodal = [
      -playerTile.pos[0],
      -playerTile.pos[1],
      -playerTile.pos[2],
    ];

    let closestIdx = -1;
    let closestDist = Infinity;

    states.forEach((state, idx) => {
      if (state !== "empty") return;
      const pos = polyData.facePositions[idx];
      const dist = Math.sqrt(
        Math.pow(pos[0] - antipodal[0], 2) +
          Math.pow(pos[1] - antipodal[1], 2) +
          Math.pow(pos[2] - antipodal[2], 2),
      );
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    if (closestIdx !== -1) {
      if (exactElimination) {
        if (closestDist < exactThreshold) eliminatable.add(closestIdx);
      } else {
        eliminatable.add(closestIdx);
      }
    }
  });

  return Array.from(eliminatable).map((idx) => ({
    type: "eliminate",
    target: idx,
  }));
};

const simulateMove = (states, from, to, player, neighborMap) => {
  const newStates = [...states];
  const opponent = player === "red" ? "blue" : "red";

  newStates[from] = "empty";
  newStates[to] = player;

  (neighborMap[to] || []).forEach((neighborIdx) => {
    if (newStates[neighborIdx] === opponent) {
      newStates[neighborIdx] = player;
    }
  });

  return newStates;
};

const makeAIMove = (
  aiType,
  player,
  states,
  neighborMap,
  polyData,
  exactElimination,
) => {
  const moves = getValidMoves(player, states, neighborMap);
  const eliminations = getEliminatable(
    player,
    states,
    polyData,
    exactElimination,
  );
  const allActions = [...moves, ...eliminations];

  if (allActions.length === 0) return null;

  if (aiType === "random") {
    return allActions[Math.floor(Math.random() * allActions.length)];
  }

  if (aiType === "greedy") {
    let bestAction = null;
    let bestScore = -Infinity;

    for (const action of allActions) {
      let newStates;
      if (action.type === "move") {
        newStates = simulateMove(
          states,
          action.from,
          action.to,
          player,
          neighborMap,
        );
      } else {
        newStates = [...states];
        newStates[action.target] = "eliminated";
      }
      const score = newStates.filter((s) => s === player).length;
      if (score > bestScore) {
        bestScore = score;
        bestAction = action;
      }
    }
    return bestAction;
  }

  if (aiType === "defensive") {
    const opponent = player === "red" ? "blue" : "red";
    let bestAction = null;
    let bestScore = -Infinity;

    for (const action of allActions) {
      let newStates;
      if (action.type === "move") {
        newStates = simulateMove(
          states,
          action.from,
          action.to,
          player,
          neighborMap,
        );
      } else {
        newStates = [...states];
        newStates[action.target] = "eliminated";
      }
      const myTiles = newStates.filter((s) => s === player).length;
      const theirMoves = getValidMoves(opponent, newStates, neighborMap).length;
      const score = myTiles * 10 - theirMoves;
      if (score > bestScore) {
        bestScore = score;
        bestAction = action;
      }
    }
    return bestAction;
  }

  // Strategic: balanced approach
  const opponent = player === "red" ? "blue" : "red";
  let bestAction = null;
  let bestScore = -Infinity;

  for (const action of allActions) {
    let newStates;
    if (action.type === "move") {
      newStates = simulateMove(
        states,
        action.from,
        action.to,
        player,
        neighborMap,
      );
    } else {
      newStates = [...states];
      newStates[action.target] = "eliminated";
    }

    const myTiles = newStates.filter((s) => s === player).length;
    const theirTiles = newStates.filter((s) => s === opponent).length;
    const myMoves = getValidMoves(player, newStates, neighborMap).length;
    const theirMoves = getValidMoves(opponent, newStates, neighborMap).length;

    const score = (myTiles - theirTiles) * 10 + (myMoves - theirMoves) * 2;
    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }
  return bestAction;
};

// ============ COLOR CONSTANTS ============
const COLORS = {
  red: 0xef4444,
  blue: 0x3b82f6,
  empty: 0xd1d5db,
  eliminated: 0x374151,
  selected: 0xfbbf24,
  validMove: 0x22c55e,
  eliminatable: 0xf97316,
};

// ============ MAIN COMPONENT ============
export default function RedVsBlueSphere({ mode, onReturnToMenu }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const meshesRef = useRef([]);
  const sphereGroupRef = useRef(null);
  const animationIdRef = useRef(null);
  const audioCtxRef = useRef(null);
  const aiTimeoutRef = useRef(null);
  const tileAnimationsRef = useRef([]);
  const prevTileStatesRef = useRef([]);
  const colorAnimationIdRef = useRef(null);
  const particlesRef = useRef([]);

  // Game state
  const [polyData, setPolyData] = useState(null);
  const [neighbors, setNeighbors] = useState([]);
  const [tileStates, setTileStates] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState("red");
  const [selectedTile, setSelectedTile] = useState(null);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [message, setMessage] = useState("Red's turn: Select a tile");
  const [isInitialized, setIsInitialized] = useState(false);

  // Settings
  const [sphereType, setSphereType] = useState("goldberg");
  const [subdivisions, setSubdivisions] = useState(2);
  const [startingTiles, setStartingTiles] = useState(3);
  const [exactElimination, setExactElimination] = useState(true);
  const [redPlayer, setRedPlayer] = useState("human");
  const [bluePlayer, setBluePlayer] = useState("human");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);

  // Stats
  const [turnCount, setTurnCount] = useState(0);

  // Refs for AI
  const aiThinkingRef = useRef(false);
  const [aiThinking, setAiThinking] = useState(false);

  // Screens, help, previews, undo
  const [screen, setScreen] = useState("menu");
  const screenRef = useRef("menu");
  const [menu, setMenu] = useState(loadMenuSettings);
  const [showHelp, setShowHelp] = useState(false);
  const [hoverTile, setHoverTile] = useState(null);
  const [touchPreviewTile, setTouchPreviewTile] = useState(null);
  const [chipPos, setChipPos] = useState(null);
  const [lookingAtStrike, setLookingAtStrike] = useState(false);
  const historyRef = useRef([]);
  const [historyLen, setHistoryLen] = useState(0);
  const previewRef = useRef(null);
  const strikeMarkerRef = useRef(null);

  // Sound effects
  const playSound = useCallback(
    (type) => {
      if (!soundEnabled) return;
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new (
            window.AudioContext || window.webkitAudioContext
          )();
        }
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === "move") {
          osc.frequency.setValueAtTime(440, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(
            880,
            ctx.currentTime + 0.1,
          );
          gain.gain.setValueAtTime(0.1, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.1);
        } else if (type === "capture") {
          osc.frequency.setValueAtTime(523, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(
            784,
            ctx.currentTime + 0.15,
          );
          gain.gain.setValueAtTime(0.15, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.15);
        } else if (type === "eliminate") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(200, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.2);
          gain.gain.setValueAtTime(0.1, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.2);
        } else if (type === "win") {
          [523, 659, 784, 1047].forEach((freq, i) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.connect(g);
            g.connect(ctx.destination);
            o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.15);
            g.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.15);
            g.gain.exponentialRampToValueAtTime(
              0.01,
              ctx.currentTime + i * 0.15 + 0.3,
            );
            o.start(ctx.currentTime + i * 0.15);
            o.stop(ctx.currentTime + i * 0.15 + 0.3);
          });
        } else if (type === "select") {
          osc.frequency.setValueAtTime(600, ctx.currentTime);
          gain.gain.setValueAtTime(0.05, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.05);
        }
      } catch (e) {}
    },
    [soundEnabled],
  );

  // Spawn subtle particles at a position
  const spawnParticles = useCallback((position, color, type = "capture") => {
    if (!sphereGroupRef.current) return;

    const count = type === "capture" ? 6 : 8;
    const speed = type === "capture" ? 0.02 : 0.015;
    const size = type === "capture" ? 0.03 : 0.025;

    for (let i = 0; i < count; i++) {
      const geometry = new THREE.SphereGeometry(size, 4, 4);
      const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.7,
      });
      const particle = new THREE.Mesh(geometry, material);

      // Position at tile center
      particle.position.set(position[0], position[1], position[2]);

      // Random outward velocity
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI - Math.PI / 2;
      const vel = {
        x: Math.cos(theta) * Math.cos(phi) * speed * (0.5 + Math.random()),
        y: Math.sin(phi) * speed * (0.5 + Math.random()),
        z: Math.sin(theta) * Math.cos(phi) * speed * (0.5 + Math.random()),
      };

      // Add slight outward push from sphere center
      const norm = Math.sqrt(
        position[0] ** 2 + position[1] ** 2 + position[2] ** 2,
      );
      if (norm > 0) {
        vel.x += (position[0] / norm) * speed * 0.5;
        vel.y += (position[1] / norm) * speed * 0.5;
        vel.z += (position[2] / norm) * speed * 0.5;
      }

      particle.userData = {
        velocity: vel,
        life: 1.0,
        decay: type === "capture" ? 0.025 : 0.02,
      };

      sphereGroupRef.current.add(particle);
      particlesRef.current.push(particle);
    }
  }, []);

  // Get player centroid for camera rotation
  const getPlayerCentroid = useCallback((player, states, data) => {
    if (!data) return null;
    const tiles = states
      .map((s, i) => ({ s, i }))
      .filter((t) => t.s === player);
    if (tiles.length === 0) return null;

    const c = [0, 0, 0];
    tiles.forEach((t) => {
      const pos = data.facePositions[t.i];
      c[0] += pos[0];
      c[1] += pos[1];
      c[2] += pos[2];
    });
    c[0] /= tiles.length;
    c[1] /= tiles.length;
    c[2] /= tiles.length;
    const len = Math.sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]);
    return len > 0 ? [c[0] / len, c[1] / len, c[2] / len] : [0, 0, 1];
  }, []);

  // Rotate to face point
  const rotateToFace = useCallback((point) => {
    if (!point || !sphereGroupRef.current) return;
    const targetY = -Math.atan2(point[0], point[2]);
    const targetX = Math.asin(Math.max(-1, Math.min(1, point[1])));

    // Animate rotation
    const group = sphereGroupRef.current;
    const startX = group.rotation.x;
    const startY = group.rotation.y;
    let t = 0;

    const animateRotation = () => {
      t += 0.05;
      if (t >= 1) {
        group.rotation.x = targetX;
        group.rotation.y = targetY;
        return;
      }
      group.rotation.x = startX + (targetX - startX) * t;
      group.rotation.y = startY + (targetY - startY) * t;
      requestAnimationFrame(animateRotation);
    };
    animateRotation();
  }, []);

  // Check for encirclement captures
  const checkCaptures = useCallback((states, neighborMap) => {
    let newStates = [...states];
    let changed = true;

    while (changed) {
      changed = false;
      for (const player of ["red", "blue"]) {
        const visited = new Set();

        for (let i = 0; i < newStates.length; i++) {
          if (newStates[i] !== "empty" || visited.has(i)) continue;

          const group = [];
          const queue = [i];
          let touchesOpponent = false;
          let touchesPlayer = false;

          while (queue.length > 0) {
            const current = queue.shift();
            if (visited.has(current)) continue;

            if (newStates[current] === "empty") {
              visited.add(current);
              group.push(current);

              for (const neighbor of neighborMap[current] || []) {
                if (newStates[neighbor] === "empty" && !visited.has(neighbor)) {
                  queue.push(neighbor);
                } else if (newStates[neighbor] === player) {
                  touchesPlayer = true;
                } else if (
                  newStates[neighbor] !== "empty" &&
                  newStates[neighbor] !== "eliminated"
                ) {
                  touchesOpponent = true;
                }
              }
            }
          }

          if (group.length > 0 && touchesPlayer && !touchesOpponent) {
            for (const idx of group) {
              newStates[idx] = player;
              changed = true;
            }
          }
        }
        if (changed) break;
      }
    }
    return newStates;
  }, []);

  // Initialize game state
  const initGame = useCallback((type, subs, startTiles) => {
    const data = generateSphere(type, subs);
    setPolyData(data);

    const neighborMap = data.faces.map((_, idx) =>
      getNeighbors(idx, data.faces),
    );
    setNeighbors(neighborMap);

    const states = new Array(data.faces.length).fill("empty");
    const facesByY = data.facePositions
      .map((pos, idx) => ({ idx, y: pos[1] }))
      .sort((a, b) => b.y - a.y);

    const maxStart = Math.floor(facesByY.length / 3);
    const actualStart = Math.min(startTiles, maxStart);

    for (let i = 0; i < actualStart; i++) {
      states[facesByY[i].idx] = "red";
      states[facesByY[facesByY.length - 1 - i].idx] = "blue";
    }

    setTileStates(states);
    setCurrentPlayer("red");
    setSelectedTile(null);
    setGameOver(false);
    setWinner(null);
    setMessage("Red's turn: Select a tile");
    setTurnCount(0);
    aiThinkingRef.current = false;
    setAiThinking(false);
    prevTileStatesRef.current = [];
    historyRef.current = [];
    setHistoryLen(0);
    setHoverTile(null);
    setTouchPreviewTile(null);
    setLookingAtStrike(false);

    // Reset animation states
    tileAnimationsRef.current = [];

    // Clean up particles
    particlesRef.current.forEach((particle) => {
      if (sphereGroupRef.current) {
        sphereGroupRef.current.remove(particle);
      }
      particle.geometry.dispose();
      particle.material.dispose();
    });
    particlesRef.current = [];

    return { data, states, neighborMap };
  }, []);

  // Three.js setup
  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.z = 2.5;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const sphereGroup = new THREE.Group();
    scene.add(sphereGroup);
    sphereGroupRef.current = sphereGroup;

    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      // Slow idle spin behind the start menu
      if (screenRef.current === "menu") {
        sphereGroup.rotation.y += 0.0025;
      }
      // Pulse the strike-target ring
      const marker = strikeMarkerRef.current;
      if (marker) {
        const t = performance.now() / 1000;
        const k = 1 + 0.12 * Math.sin(t * 5);
        marker.scale.setScalar(k);
        marker.material.opacity = 0.65 + 0.3 * Math.sin(t * 5);
      }
      renderer.render(scene, camera);
    };
    animate();

    const { data, states } = initGame("goldberg", 2, 3);
    setIsInitialized(true);

    // Initial camera position
    setTimeout(() => {
      const centroid = getPlayerCentroid("red", states, data);
      if (centroid) rotateToFace(centroid);
    }, 100);

    // Handle resize with both window resize and container size observer
    const handleResize = () => {
      if (!containerRef.current || !cameraRef.current || !rendererRef.current)
        return;

      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;

      if (width > 0 && height > 0) {
        const aspect = width / height;
        cameraRef.current.aspect = aspect;

        // Adjust FOV based on aspect ratio for optimal sphere fitting
        // Wider screens use smaller FOV, narrower screens use larger FOV
        const baseFOV = 50;
        if (aspect < 1) {
          // Portrait mode - widen the view until the whole sphere fits
          // across the narrow side (with a little margin)
          const halfWidth = Math.tan(((baseFOV / 2) * Math.PI) / 180);
          cameraRef.current.fov =
            (2 * Math.atan((halfWidth * 1.04) / aspect) * 180) / Math.PI;
        } else {
          // Landscape mode - use base or slightly reduced FOV
          cameraRef.current.fov = baseFOV / Math.pow(aspect, 0.15);
        }

        cameraRef.current.updateProjectionMatrix();

        rendererRef.current.setSize(width, height);
      }
    };

    // Use ResizeObserver for container size changes
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    // Also listen to window resize as fallback
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();

      if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
      if (colorAnimationIdRef.current)
        cancelAnimationFrame(colorAnimationIdRef.current);
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);

      // Clean up particles
      particlesRef.current.forEach((particle) => {
        particle.geometry.dispose();
        particle.material.dispose();
      });
      particlesRef.current = [];

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Create meshes when polyData changes
  useEffect(() => {
    if (!polyData || !sphereGroupRef.current || !isInitialized) return;

    const sphereGroup = sphereGroupRef.current;

    const oldCore = meshesRef.current.coreMesh;
    if (oldCore) {
      sphereGroup.remove(oldCore);
      oldCore.geometry.dispose();
      oldCore.material.dispose();
    }
    meshesRef.current.forEach((mesh) => {
      sphereGroup.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    meshesRef.current = [];

    const { vertices, faces, facePositions } = polyData;
    let innerRadius = 1;

    faces.forEach((face, faceIdx) => {
      const faceVertices = face.map((vi) => new THREE.Vector3(...vertices[vi]));
      const center = new THREE.Vector3(...facePositions[faceIdx]);

      const scaledVertices = faceVertices.map((v) => {
        const dir = v.clone().sub(center).normalize();
        return v.clone().sub(dir.multiplyScalar(0.02));
      });

      const geometry = new THREE.BufferGeometry();
      const positions = [center.x * 0.98, center.y * 0.98, center.z * 0.98];

      scaledVertices.forEach((v) => positions.push(v.x, v.y, v.z));
      // Track the lowest point of the tile surface (edge midpoints)
      scaledVertices.forEach((v, i) => {
        const w = scaledVertices[(i + 1) % scaledVertices.length];
        innerRadius = Math.min(innerRadius, v.clone().add(w).multiplyScalar(0.5).length());
      });

      const indices = [];
      for (let i = 0; i < scaledVertices.length; i++) {
        indices.push(0, i + 1, ((i + 1) % scaledVertices.length) + 1);
      }

      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      geometry.setIndex(indices);
      geometry.computeVertexNormals();

      const material = new THREE.MeshPhongMaterial({
        color: COLORS.empty,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 1,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData = { faceIdx };
      sphereGroup.add(mesh);
      meshesRef.current.push(mesh);

      // Initialize animation state for this tile
      tileAnimationsRef.current[faceIdx] = {
        currentColor: new THREE.Color(COLORS.empty),
        targetColor: new THREE.Color(COLORS.empty),
        pulseTime: 0,
        isPulsing: false,
        flashIntensity: 0,
      };
    });

    // Dark core so the far side of the sphere doesn't show through the
    // gaps between tiles
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(innerRadius * 0.97, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x0b1020 }),
    );
    core.userData = { isCore: true };
    sphereGroup.add(core);
    meshesRef.current.coreMesh = core;
  }, [polyData, isInitialized]);

  // Get eliminatable tile for a specific source
  const getEliminatableFromTile = useCallback(
    (sourceIdx, states) => {
      if (!polyData || states[sourceIdx] !== currentPlayer) return null;

      const sourcePos = polyData.facePositions[sourceIdx];
      const antipodal = [-sourcePos[0], -sourcePos[1], -sourcePos[2]];

      const numFaces = polyData.faces.length;
      const avgTileRadius = Math.sqrt((4 * Math.PI) / numFaces) / 2;
      const exactThreshold = avgTileRadius * 1.5;

      let closestIdx = -1;
      let closestDist = Infinity;

      states.forEach((s, idx) => {
        if (s !== "empty") return;
        const pos = polyData.facePositions[idx];
        const dist = Math.sqrt(
          Math.pow(pos[0] - antipodal[0], 2) +
            Math.pow(pos[1] - antipodal[1], 2) +
            Math.pow(pos[2] - antipodal[2], 2),
        );
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });

      if (closestIdx !== -1) {
        if (exactElimination) {
          return closestDist < exactThreshold ? closestIdx : null;
        }
        return closestIdx;
      }
      return null;
    },
    [polyData, currentPlayer, exactElimination],
  );

  // Which empty tile is being previewed (mouse hover, or first tap on touch)
  const previewTarget = touchPreviewTile ?? hoverTile;

  // Work out what the hovered action would do, using the real rules
  const preview = useMemo(() => {
    if (
      selectedTile === null ||
      previewTarget === null ||
      !polyData ||
      tileStates[previewTarget] !== "empty"
    )
      return null;

    const player = currentPlayer;
    const opponent = player === "red" ? "blue" : "red";
    let kind = null;
    let next = [...tileStates];

    if (neighbors[selectedTile]?.includes(previewTarget)) {
      kind = "move";
      next[selectedTile] = "empty";
      next[previewTarget] = player;
      (neighbors[previewTarget] || []).forEach((idx) => {
        if (next[idx] === opponent) next[idx] = player;
      });
    } else if (
      previewTarget === getEliminatableFromTile(selectedTile, tileStates)
    ) {
      kind = "strike";
      next[previewTarget] = "eliminated";
    } else {
      return null;
    }

    next = checkCaptures(next, neighbors);

    const changes = new Map();
    let captured = 0;
    let territory = 0;
    let theirGain = 0;
    next.forEach((s, idx) => {
      if (idx === previewTarget || idx === selectedTile) return;
      if (s === tileStates[idx]) return;
      if (s === player) {
        changes.set(idx, player);
        if (tileStates[idx] === opponent) captured++;
        else territory++;
      } else if (s === opponent) {
        changes.set(idx, opponent);
        theirGain++;
      }
    });

    const oppCanAct =
      getValidMoves(opponent, next, neighbors).length > 0 ||
      getEliminatable(opponent, next, polyData, exactElimination).length > 0;

    return {
      kind,
      target: previewTarget,
      changes,
      captured,
      territory,
      theirGain,
      wins: !oppCanAct,
    };
  }, [
    selectedTile,
    previewTarget,
    polyData,
    tileStates,
    currentPlayer,
    neighbors,
    getEliminatableFromTile,
    checkCaptures,
    exactElimination,
  ]);

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  // The strike target for the selected tile (null if it has none)
  const strikeTarget = useMemo(
    () =>
      selectedTile !== null
        ? getEliminatableFromTile(selectedTile, tileStates)
        : null,
    [selectedTile, tileStates, getEliminatableFromTile],
  );

  // Pulsing ring on the strike target, so it can be found on the far side
  useEffect(() => {
    const group = sphereGroupRef.current;
    if (strikeMarkerRef.current && group) {
      group.remove(strikeMarkerRef.current);
      strikeMarkerRef.current.geometry.dispose();
      strikeMarkerRef.current.material.dispose();
      strikeMarkerRef.current = null;
    }
    if (strikeTarget === null || !polyData || !group) return;

    const r = Math.sqrt((4 * Math.PI) / polyData.faces.length) / 2;
    const geometry = new THREE.RingGeometry(r * 0.5, r * 0.72, 40);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geometry, material);
    const n = new THREE.Vector3(...polyData.facePositions[strikeTarget]);
    n.normalize();
    ring.position.copy(n.clone().multiplyScalar(1.015));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    ring.renderOrder = 2;
    group.add(ring);
    strikeMarkerRef.current = ring;
  }, [strikeTarget, polyData]);

  // Screen position for the floating preview label
  useEffect(() => {
    if (
      !preview ||
      !polyData ||
      !cameraRef.current ||
      !sphereGroupRef.current ||
      !containerRef.current
    ) {
      setChipPos(null);
      return;
    }
    const group = sphereGroupRef.current;
    group.updateMatrixWorld();
    // Anchor the label just above the top edge of the tile on screen
    const r = Math.sqrt((4 * Math.PI) / polyData.faces.length) / 2;
    const v = new THREE.Vector3(...polyData.facePositions[preview.target]);
    v.applyMatrix4(group.matrixWorld);
    v.y += r * 0.9;
    v.project(cameraRef.current);
    const w = containerRef.current.clientWidth;
    const h = containerRef.current.clientHeight;
    setChipPos({ x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h });
  }, [preview, polyData]);

  // Detect state changes and trigger animations
  useEffect(() => {
    if (meshesRef.current.length === 0 || tileStates.length === 0 || !polyData)
      return;

    const prevStates = prevTileStatesRef.current;
    const eliminatableIdx =
      selectedTile !== null
        ? getEliminatableFromTile(selectedTile, tileStates)
        : null;

    tileStates.forEach((state, faceIdx) => {
      const anim = tileAnimationsRef.current[faceIdx];
      if (!anim) return;

      const prevState = prevStates[faceIdx];

      // Detect capture (state changed to red/blue from something else)
      if (prevState !== undefined && prevState !== state) {
        if (state === "red" || state === "blue") {
          // Trigger pulse animation for captures
          anim.isPulsing = true;
          anim.pulseTime = 0;
          anim.flashIntensity = 1.0;

          // Spawn capture particles
          const pos = polyData.facePositions[faceIdx];
          const color = state === "red" ? 0xff6b6b : 0x6b9fff;
          spawnParticles(pos, color, "capture");
        } else if (state === "eliminated" && prevState === "empty") {
          // Spawn elimination particles
          const pos = polyData.facePositions[faceIdx];
          spawnParticles(pos, 0x888888, "eliminate");
        }
      }

      // Calculate target color
      let targetHex = COLORS.empty;
      if (faceIdx === selectedTile) {
        targetHex = COLORS.selected;
      } else if (state === "red") {
        targetHex = COLORS.red;
      } else if (state === "blue") {
        targetHex = COLORS.blue;
      } else if (state === "eliminated") {
        targetHex = COLORS.eliminated;
      } else if (selectedTile !== null && state === "empty") {
        if (neighbors[selectedTile]?.includes(faceIdx)) {
          targetHex = COLORS.validMove;
        } else if (faceIdx === eliminatableIdx) {
          targetHex = COLORS.eliminatable;
        }
      }
      // Preview: tiles that would change hands if the hovered action is played
      if (preview && faceIdx === preview.target) {
        targetHex = preview.kind === "move" ? 0x4ade80 : 0xfdba74;
      } else if (preview && faceIdx !== selectedTile) {
        const gainer = preview.changes.get(faceIdx);
        if (gainer) targetHex = PREVIEW_COLORS[gainer];
      }

      anim.targetColor.setHex(targetHex);
    });

    prevTileStatesRef.current = [...tileStates];
  }, [
    tileStates,
    selectedTile,
    neighbors,
    getEliminatableFromTile,
    polyData,
    spawnParticles,
    preview,
  ]);

  // Animation loop for smooth color transitions and pulse effects
  useEffect(() => {
    if (meshesRef.current.length === 0) return;

    const animateColors = () => {
      let needsUpdate = false;

      meshesRef.current.forEach((mesh) => {
        const faceIdx = mesh.userData.faceIdx;
        const anim = tileAnimationsRef.current[faceIdx];
        const state = tileStates[faceIdx];

        if (!anim) return;

        // Handle eliminated tiles
        if (state === "eliminated") {
          mesh.visible = false;
          return;
        }
        mesh.visible = true;

        // Smooth color lerp
        const lerpSpeed = 0.12;
        anim.currentColor.lerp(anim.targetColor, lerpSpeed);

        // Check if still transitioning
        const colorDist =
          Math.abs(anim.currentColor.r - anim.targetColor.r) +
          Math.abs(anim.currentColor.g - anim.targetColor.g) +
          Math.abs(anim.currentColor.b - anim.targetColor.b);
        if (colorDist > 0.01) {
          needsUpdate = true;
        }

        // Pulse animation for captured tiles
        let scale = 1;
        let emissiveIntensity = 0;

        if (anim.isPulsing) {
          anim.pulseTime += 0.08;

          // Scale pulse: grows then shrinks
          scale = 1 + Math.sin(anim.pulseTime * 2) * 0.15;

          // Emissive glow during pulse
          emissiveIntensity = Math.sin(anim.pulseTime * 2) * 0.4;

          if (anim.pulseTime > Math.PI) {
            anim.isPulsing = false;
            anim.pulseTime = 0;
          }
          needsUpdate = true;
        }

        // Gentle blink on tiles shown in the move preview
        const pv = previewRef.current;
        if (pv && pv.changes.has(faceIdx)) {
          emissiveIntensity = Math.max(
            emissiveIntensity,
            0.12 + 0.12 * Math.sin(performance.now() / 120),
          );
          needsUpdate = true;
        }

        // Flash effect (white flash on capture)
        if (anim.flashIntensity > 0) {
          anim.flashIntensity -= 0.08;
          if (anim.flashIntensity < 0) anim.flashIntensity = 0;
          needsUpdate = true;
        }

        // Apply color with flash
        const flashColor = new THREE.Color(1, 1, 1);
        const displayColor = anim.currentColor
          .clone()
          .lerp(flashColor, anim.flashIntensity * 0.5);

        mesh.material.color.copy(displayColor);
        mesh.material.emissive.setRGB(
          emissiveIntensity,
          emissiveIntensity,
          emissiveIntensity,
        );
        mesh.scale.setScalar(scale);
      });

      // Update particles
      const particlesToRemove = [];
      particlesRef.current.forEach((particle, index) => {
        const data = particle.userData;

        // Move particle
        particle.position.x += data.velocity.x;
        particle.position.y += data.velocity.y;
        particle.position.z += data.velocity.z;

        // Apply slight gravity (toward sphere center creates nice effect)
        data.velocity.y -= 0.0005;

        // Fade out
        data.life -= data.decay;
        particle.material.opacity = data.life * 0.7;

        // Shrink slightly
        const shrink = 0.97;
        particle.scale.multiplyScalar(shrink);

        if (data.life <= 0) {
          particlesToRemove.push(index);
        } else {
          needsUpdate = true;
        }
      });

      // Remove dead particles (reverse order to preserve indices)
      particlesToRemove.reverse().forEach((index) => {
        const particle = particlesRef.current[index];
        if (sphereGroupRef.current) {
          sphereGroupRef.current.remove(particle);
        }
        particle.geometry.dispose();
        particle.material.dispose();
        particlesRef.current.splice(index, 1);
      });

      colorAnimationIdRef.current = requestAnimationFrame(animateColors);
    };

    animateColors();

    return () => {
      if (colorAnimationIdRef.current) {
        cancelAnimationFrame(colorAnimationIdRef.current);
      }
    };
  }, [tileStates]);

  // Check if player can move
  const canMove = useCallback(
    (player, states) => {
      const moves = getValidMoves(player, states, neighbors);
      const elims = getEliminatable(player, states, polyData, exactElimination);
      return moves.length > 0 || elims.length > 0;
    },
    [neighbors, polyData, exactElimination],
  );

  // Execute a move (used by both human and AI)
  const executeMove = useCallback(
    (action, player, currentStates) => {
      historyRef.current.push({ states: [...currentStates], player });
      setHistoryLen(historyRef.current.length);
      setTouchPreviewTile(null);
      setHoverTile(null);
      setLookingAtStrike(false);
      let newStates = [...currentStates];
      const opponent = player === "red" ? "blue" : "red";
      let captured = false;

      if (action.type === "move") {
        newStates[action.from] = "empty";
        newStates[action.to] = player;

        (neighbors[action.to] || []).forEach((idx) => {
          if (newStates[idx] === opponent) {
            newStates[idx] = player;
            captured = true;
          }
        });

        playSound(captured ? "capture" : "move");
      } else if (action.type === "eliminate") {
        newStates[action.target] = "eliminated";
        playSound("eliminate");
      }

      newStates = checkCaptures(newStates, neighbors);
      setTurnCount((t) => t + 1);

      const nextPlayer = player === "red" ? "blue" : "red";

      if (!canMove(nextPlayer, newStates)) {
        setGameOver(true);
        setWinner(player);
        setMessage(`${player === "red" ? "Red" : "Blue"} wins!`);
        playSound("win");
      } else {
        setCurrentPlayer(nextPlayer);
        setMessage(`${nextPlayer === "red" ? "Red" : "Blue"}'s turn`);

        if (autoRotate) {
          const centroid = getPlayerCentroid(nextPlayer, newStates, polyData);
          if (centroid) rotateToFace(centroid);
        }
      }

      setTileStates(newStates);
      setSelectedTile(null);
      aiThinkingRef.current = false;
      setAiThinking(false);
    },
    [
      neighbors,
      checkCaptures,
      canMove,
      playSound,
      autoRotate,
      getPlayerCentroid,
      polyData,
      rotateToFace,
    ],
  );

  // AI turn effect
  useEffect(() => {
    if (
      screen !== "game" ||
      gameOver ||
      aiThinkingRef.current ||
      !polyData ||
      neighbors.length === 0
    )
      return;

    const playerType = currentPlayer === "red" ? redPlayer : bluePlayer;

    if (playerType !== "human") {
      aiThinkingRef.current = true;
      setAiThinking(true);
      setMessage(
        `${currentPlayer === "red" ? "Red" : "Blue"} (${AI_TYPES[playerType]?.name}) thinking...`,
      );

      const statesSnapshot = [...tileStates];
      const playerSnapshot = currentPlayer;

      aiTimeoutRef.current = setTimeout(() => {
        const action = makeAIMove(
          playerType,
          playerSnapshot,
          statesSnapshot,
          neighbors,
          polyData,
          exactElimination,
        );

        if (action) {
          executeMove(action, playerSnapshot, statesSnapshot);
        } else {
          const opponent = playerSnapshot === "red" ? "blue" : "red";
          setGameOver(true);
          setWinner(opponent);
          setMessage(`${opponent === "red" ? "Red" : "Blue"} wins!`);
          aiThinkingRef.current = false;
          setAiThinking(false);
        }
      }, 600);
    }
  }, [
    currentPlayer,
    redPlayer,
    bluePlayer,
    gameOver,
    tileStates,
    neighbors,
    polyData,
    exactElimination,
    executeMove,
    screen,
  ]);

  // Mouse/touch handlers
  const isDragging = useRef(false);
  const dragMoved = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });

  const handleMouseDown = (e) => {
    isDragging.current = true;
    dragMoved.current = false;
    prevMouse.current = { x: e.clientX, y: e.clientY };
  };

  // Tiles plus the dark core, so clicks in the gaps don't hit the far side
  const pickables = () => {
    const core = meshesRef.current.coreMesh;
    return core ? [...meshesRef.current, core] : meshesRef.current;
  };

  const pickTile = (clientX, clientY) => {
    if (!rendererRef.current || !cameraRef.current) return null;
    const rect = rendererRef.current.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, cameraRef.current);
    const hit = raycaster.intersectObjects(pickables())[0];
    return hit?.object.userData.faceIdx ?? null;
  };

  const isHumanTurn = () =>
    (currentPlayer === "red" ? redPlayer : bluePlayer) === "human";

  const handleMouseMove = (e) => {
    if (!isDragging.current) {
      // Hover preview (only useful while one of your tiles is selected)
      if (
        screen === "game" &&
        !gameOver &&
        selectedTile !== null &&
        isHumanTurn()
      ) {
        const idx = pickTile(e.clientX, e.clientY);
        if (idx !== hoverTile) setHoverTile(idx);
      } else if (hoverTile !== null) {
        setHoverTile(null);
      }
      return;
    }
    if (!sphereGroupRef.current) return;
    if (hoverTile !== null) setHoverTile(null);

    const dx = e.clientX - prevMouse.current.x;
    const dy = e.clientY - prevMouse.current.y;

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      dragMoved.current = true;
    }

    sphereGroupRef.current.rotation.y += dx * 0.01;
    sphereGroupRef.current.rotation.x += dy * 0.01;

    prevMouse.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const lastTouchRef = useRef(0);

  const handleClick = (e) => {
    // Phones fire a click right after a tap; the tap was already handled
    if (Date.now() - lastTouchRef.current < 700) return;
    if (dragMoved.current || screen !== "game") return;
    if (
      !rendererRef.current ||
      !cameraRef.current ||
      gameOver ||
      aiThinkingRef.current
    )
      return;

    const playerType = currentPlayer === "red" ? redPlayer : bluePlayer;
    if (playerType !== "human") return;

    const rect = rendererRef.current.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, cameraRef.current);

    const intersects = raycaster.intersectObjects(pickables());
    if (intersects[0]?.object.userData.faceIdx !== undefined) {
      handleTileClick(intersects[0].object.userData.faceIdx);
    }
  };

  const handleTileClick = (faceIdx, isTouch = false) => {
    const state = tileStates[faceIdx];
    setLookingAtStrike(false);

    if (selectedTile === null) {
      if (state === currentPlayer) {
        setSelectedTile(faceIdx);
        setMessage(
          `${currentPlayer === "red" ? "Red" : "Blue"}: Choose move or eliminate`,
        );
        playSound("select");
      }
      return;
    }

    if (faceIdx === selectedTile) {
      setSelectedTile(null);
      setTouchPreviewTile(null);
      setMessage(`${currentPlayer === "red" ? "Red" : "Blue"}'s turn`);
      return;
    }

    if (state === currentPlayer) {
      setSelectedTile(faceIdx);
      setTouchPreviewTile(null);
      playSound("select");
      return;
    }

    const isValidMove =
      neighbors[selectedTile]?.includes(faceIdx) && state === "empty";
    const eliminatableIdx = getEliminatableFromTile(selectedTile, tileStates);

    // On touch screens there is no hover, so the first tap previews
    // and a second tap on the same tile confirms.
    if (
      isTouch &&
      (isValidMove || faceIdx === eliminatableIdx) &&
      touchPreviewTile !== faceIdx
    ) {
      setTouchPreviewTile(faceIdx);
      playSound("select");
      return;
    }

    if (isValidMove) {
      executeMove(
        { type: "move", from: selectedTile, to: faceIdx },
        currentPlayer,
        tileStates,
      );
    } else if (faceIdx === eliminatableIdx) {
      executeMove(
        { type: "eliminate", target: faceIdx },
        currentPlayer,
        tileStates,
      );
    } else {
      setSelectedTile(null);
      setTouchPreviewTile(null);
      setMessage(`${currentPlayer === "red" ? "Red" : "Blue"}'s turn`);
    }
  };

  // Touch handlers
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      isDragging.current = true;
      dragMoved.current = false;
      prevMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e) => {
    if (
      !isDragging.current ||
      !sphereGroupRef.current ||
      e.touches.length !== 1
    )
      return;

    const dx = e.touches[0].clientX - prevMouse.current.x;
    const dy = e.touches[0].clientY - prevMouse.current.y;

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      dragMoved.current = true;
    }

    sphereGroupRef.current.rotation.y += dx * 0.01;
    sphereGroupRef.current.rotation.x += dy * 0.01;

    prevMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    e.preventDefault();
  };

  const handleTouchEnd = (e) => {
    lastTouchRef.current = Date.now();
    if (
      screen === "game" &&
      !dragMoved.current &&
      e.changedTouches.length === 1
    ) {
      const touch = e.changedTouches[0];
      if (
        !rendererRef.current ||
        !cameraRef.current ||
        gameOver ||
        aiThinkingRef.current
      ) {
        isDragging.current = false;
        return;
      }

      const playerType = currentPlayer === "red" ? redPlayer : bluePlayer;
      if (playerType !== "human") {
        isDragging.current = false;
        return;
      }

      const rect = rendererRef.current.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((touch.clientX - rect.left) / rect.width) * 2 - 1,
        -((touch.clientY - rect.top) / rect.height) * 2 + 1,
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, cameraRef.current);

      const intersects = raycaster.intersectObjects(pickables());
      if (intersects[0]?.object.userData.faceIdx !== undefined) {
        handleTileClick(intersects[0].object.userData.faceIdx, true);
      }
    }
    isDragging.current = false;
  };

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!sphereGroupRef.current) return;
      const speed = 0.1;

      switch (e.key) {
        case "ArrowLeft":
        case "a":
          sphereGroupRef.current.rotation.y -= speed;
          break;
        case "ArrowRight":
        case "d":
          sphereGroupRef.current.rotation.y += speed;
          break;
        case "ArrowUp":
        case "w":
          sphereGroupRef.current.rotation.x -= speed;
          break;
        case "ArrowDown":
        case "s":
          sphereGroupRef.current.rotation.x += speed;
          break;
        default:
          return;
      }
      e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  const playerName = (p) => (p === "red" ? "Red" : "Blue");
  const typeOf = (p) => (p === "red" ? redPlayer : bluePlayer);

  // Apply settings / new game (same setup as before)
  const applySettings = () => {
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    if (sphereGroupRef.current) sphereGroupRef.current.rotation.set(0, 0, 0);

    const { data, states } = initGame(sphereType, subdivisions, startingTiles);
    const firstHuman = redPlayer === "human" || bluePlayer !== "human" ? "red" : "blue";

    setTimeout(() => {
      const centroid = getPlayerCentroid(firstHuman, states, data);
      if (centroid) rotateToFace(centroid);
    }, 100);
  };

  // Start a game from the menu
  const startGame = (cfg) => {
    saveMenuSettings(cfg);
    const red =
      cfg.mode === "two" || cfg.humanColor === "red" ? "human" : cfg.ai;
    const blue =
      cfg.mode === "two" || cfg.humanColor === "blue" ? "human" : cfg.ai;

    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    setRedPlayer(red);
    setBluePlayer(blue);
    setSphereType(cfg.sphereType);
    setSubdivisions(cfg.detail);
    setStartingTiles(cfg.startingTiles);
    setExactElimination(cfg.exactElimination);
    if (sphereGroupRef.current) sphereGroupRef.current.rotation.set(0, 0, 0);

    const { data, states } = initGame(
      cfg.sphereType,
      cfg.detail,
      cfg.startingTiles,
    );
    screenRef.current = "game";
    setScreen("game");

    const focus =
      cfg.mode === "computer" && cfg.humanColor === "blue" ? "blue" : "red";
    setTimeout(() => {
      const centroid = getPlayerCentroid(focus, states, data);
      if (centroid) rotateToFace(centroid);
    }, 100);
  };

  const [gameStarted, setGameStarted] = useState(false);
  useEffect(() => {
    if (screen === "game") setGameStarted(true);
  }, [screen]);

  const goToMenu = () => {
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiThinkingRef.current = false;
    setAiThinking(false);
    setSelectedTile(null);
    setTouchPreviewTile(null);
    setHoverTile(null);
    screenRef.current = "menu";
    setScreen("menu");
  };

  const resumeGame = () => {
    screenRef.current = "game";
    setScreen("game");
    const focus = typeOf(currentPlayer) === "human" ? currentPlayer : "red";
    const centroid = getPlayerCentroid(focus, tileStates, polyData);
    if (centroid) rotateToFace(centroid);
  };

  // Undo back to the most recent position where a human was to move
  const undoIndex = (() => {
    const h = historyRef.current;
    for (let i = h.length - 1; i >= 0; i--) {
      if (typeOf(h[i].player) === "human") return i;
    }
    return -1;
  })();
  // historyLen is read so the button updates when history changes
  const canUndo = historyLen > 0 && undoIndex >= 0;

  const undo = () => {
    if (!canUndo) return;
    const snap = historyRef.current[undoIndex];
    historyRef.current.length = undoIndex;
    setHistoryLen(undoIndex);
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiThinkingRef.current = false;
    setAiThinking(false);
    setTileStates(snap.states);
    setCurrentPlayer(snap.player);
    setTurnCount(undoIndex);
    setGameOver(false);
    setWinner(null);
    setSelectedTile(null);
    setTouchPreviewTile(null);
    setHoverTile(null);
    setLookingAtStrike(false);
    setMessage(`${playerName(snap.player)}'s turn · move undone`);
    playSound("select");
    if (autoRotate) {
      const centroid = getPlayerCentroid(snap.player, snap.states, polyData);
      if (centroid) rotateToFace(centroid);
    }
  };

  const cancelSelection = () => {
    setSelectedTile(null);
    setTouchPreviewTile(null);
    setHoverTile(null);
    setLookingAtStrike(false);
    setMessage(`${playerName(currentPlayer)}'s turn`);
  };

  const toggleLookAtStrike = () => {
    if (!polyData) return;
    if (!lookingAtStrike && strikeTarget !== null) {
      rotateToFace(polyData.facePositions[strikeTarget]);
      setLookingAtStrike(true);
    } else if (selectedTile !== null) {
      rotateToFace(polyData.facePositions[selectedTile]);
      setLookingAtStrike(false);
    }
  };

  const redCount = tileStates.filter((s) => s === "red").length;
  const blueCount = tileStates.filter((s) => s === "blue").length;
  const humanToMove =
    screen === "game" && !gameOver && typeOf(currentPlayer) === "human";
  const isTouchDevice =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(hover: none)").matches;

  const statusText = (() => {
    if (gameOver) return `${playerName(winner)} wins in ${turnCount} turns!`;
    if (aiThinking) return message;
    if (!humanToMove) return message;
    if (selectedTile === null)
      return `${playerName(currentPlayer)}'s turn: pick one of your tiles`;
    const verb = isTouchDevice ? "Tap" : "Click";
    return strikeTarget !== null
      ? `${verb} a green tile to move, or the orange ring to eliminate`
      : `${verb} a green tile to move`;
  })();

  const previewLabel = (() => {
    if (!preview) return null;
    const parts = [];
    if (preview.kind === "move") {
      parts.push(
        preview.captured > 0
          ? `Move · captures ${preview.captured}`
          : "Move · no captures",
      );
    } else {
      parts.push("Eliminate this tile");
    }
    if (preview.territory > 0) parts.push(`+${preview.territory} territory`);
    if (preview.theirGain > 0)
      parts.push(`${playerName(currentPlayer === "red" ? "blue" : "red")} +${preview.theirGain}`);
    return parts.join(" · ");
  })();

  const setMenuField = (patch) => setMenu((m) => ({ ...m, ...patch }));

  return (
    <div className="flex flex-col h-[100dvh] w-full overflow-hidden fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-gradient-to-r from-slate-900/50 to-slate-800/50 backdrop-blur-sm">
        <h1 className="text-xl sm:text-2xl font-black text-gradient-purple">
          Red vs Blue
        </h1>
        {screen === "game" && (
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>
              Turn <span className="text-white font-bold">{turnCount + 1}</span>
            </span>
            <button
              onClick={() => setShowHelp(true)}
              className="icon-btn"
              aria-label="How to play"
              title="How to play"
            >
              ?
            </button>
            <button onClick={goToMenu} className="icon-btn px-3 w-auto">
              Menu
            </button>
          </div>
        )}
      </div>

      {/* Phone: scores + status strip */}
      {screen === "game" && (
        <div className="lg:hidden flex items-center gap-2 px-2 py-1.5 border-b border-white/10">
          <ScoreChip
            color="red"
            count={redCount}
            active={currentPlayer === "red" && !gameOver}
            who={redPlayer}
          />
          <div className="flex-1 text-center text-xs font-semibold text-gray-200 leading-tight px-1">
            {statusText}
          </div>
          <ScoreChip
            color="blue"
            count={blueCount}
            active={currentPlayer === "blue" && !gameOver}
            who={bluePlayer}
          />
        </div>
      )}

      {/* Main Game Area */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Desktop sidebar */}
        {screen === "game" && (
          <div className="hidden lg:flex lg:w-72 flex-col gap-2 p-3 overflow-y-auto border-r border-white/10">
            {/* Score Board */}
            <div className="flex flex-col gap-2">
              {["red", "blue"].map((p) => (
                <div
                  key={p}
                  className={`score-badge p-2 transition-all duration-300 ${
                    currentPlayer === p && !gameOver ? `active active-${p}` : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-5 h-5 rounded-full shadow-lg ${
                        p === "red"
                          ? "bg-gradient-to-br from-red-500 to-red-600 shadow-red-500/50"
                          : "bg-gradient-to-br from-blue-500 to-blue-600 shadow-blue-500/50"
                      }`}
                    ></div>
                    <div className="flex-1">
                      <div
                        className={`${
                          p === "red" ? "text-red-400" : "text-blue-400"
                        } font-bold text-xs uppercase`}
                      >
                        {playerName(p)}
                      </div>
                      <div className="text-gray-400 text-xs">
                        {typeOf(p) === "human"
                          ? "👤 Human"
                          : `🤖 ${AI_TYPES[typeOf(p)]?.name}`}
                      </div>
                    </div>
                    <div className="text-2xl font-black text-white tabular-nums">
                      {p === "red" ? redCount : blueCount}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Status */}
            <div className="card-elevated p-3 text-center">
              <div
                className={`text-sm font-semibold ${
                  gameOver
                    ? winner === "red"
                      ? "text-gradient-red text-lg font-black"
                      : "text-gradient-blue text-lg font-black"
                    : "text-gray-200"
                }`}
              >
                {statusText}
              </div>
              {aiThinking && <ThinkingDots />}
            </div>

            {/* Selection help */}
            {selectedTile !== null && humanToMove && (
              <div className="card p-3 text-xs text-gray-300 space-y-2">
                <div className="flex items-start gap-2">
                  <Swatch className="bg-green-500" />
                  <span>
                    <b className="text-white">Move</b> to a green tile. Hover
                    one to see what it captures.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Swatch className="bg-orange-500 ring-2 ring-white/80" />
                  {strikeTarget !== null ? (
                    <span>
                      <b className="text-white">Eliminate</b> the ringed orange
                      tile on the far side of the sphere.
                    </span>
                  ) : (
                    <span>
                      No elimination from this tile: the tile opposite it is
                      already taken.
                    </span>
                  )}
                </div>
                {strikeTarget !== null && (
                  <button
                    onClick={toggleLookAtStrike}
                    className="btn-secondary w-full text-xs py-2"
                  >
                    {lookingAtStrike
                      ? "↩ Back to my tile"
                      : "🔭 Show elimination target"}
                  </button>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <button
                  onClick={undo}
                  disabled={!canUndo}
                  className="btn-secondary flex-1 text-sm py-2"
                >
                  ↶ Undo
                </button>
                {selectedTile !== null && !gameOver && (
                  <button
                    onClick={cancelSelection}
                    className="btn-secondary flex-1 text-sm py-2"
                  >
                    ✕ Cancel
                  </button>
                )}
              </div>
            </div>

            {/* Quick toggles */}
            <div className="flex gap-2">
              <button
                onClick={() => setAutoRotate(!autoRotate)}
                className={`flex-1 px-2 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                  autoRotate
                    ? "bg-cyan-600 text-white shadow-lg shadow-cyan-500/30"
                    : "bg-slate-700 text-gray-300"
                }`}
              >
                🎯 Focus {autoRotate ? "on" : "off"}
              </button>
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`flex-1 px-2 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                  soundEnabled
                    ? "bg-green-600 text-white shadow-lg shadow-green-500/30"
                    : "bg-slate-700 text-gray-300"
                }`}
              >
                {soundEnabled ? "🔊 Sound on" : "🔇 Sound off"}
              </button>
            </div>

            {/* Legend */}
            <div className="card p-3">
              <div className="text-xs font-bold text-gray-400 mb-2">Legend</div>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-gray-300">
                <LegendItem className="bg-red-500" label="Red" />
                <LegendItem className="bg-blue-500" label="Blue" />
                <LegendItem className="bg-gray-300" label="Empty" />
                <LegendItem className="bg-yellow-400" label="Selected" />
                <LegendItem className="bg-green-500" label="Move" />
                <LegendItem className="bg-orange-500" label="Eliminate" />
                <LegendItem
                  className="bg-red-300"
                  label="Would flip"
                  wide
                />
              </div>
            </div>
          </div>
        )}

        {/* Canvas */}
        <div className="flex-1 relative overflow-hidden">
          <div className="canvas-container h-full relative group">
            <div
              ref={containerRef}
              className={`w-full h-full touch-none ${
                hoverTile !== null && preview
                  ? "cursor-pointer"
                  : "cursor-grab active:cursor-grabbing"
              }`}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={(e) => {
                handleMouseUp(e);
                setHoverTile(null);
              }}
              onClick={handleClick}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            />

            {/* Floating preview label */}
            {screen === "game" && preview && chipPos && previewLabel && (
              <div
                className="absolute pointer-events-none -translate-x-1/2 -translate-y-full"
                style={{ left: chipPos.x, top: chipPos.y - 4 }}
              >
                <div
                  className={`preview-chip ${
                    preview.kind === "move" ? "chip-move" : "chip-strike"
                  }`}
                >
                  {preview.wins && <span className="mr-1">🏆 Winning move ·</span>}
                  {previewLabel}
                  {touchPreviewTile !== null && (
                    <div className="text-[10px] font-medium opacity-80">
                      Tap again to confirm
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Game over card */}
            {screen === "game" && gameOver && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(92%,22rem)] card-elevated p-4 text-center pop-in">
                <div
                  className={`text-2xl font-black ${
                    winner === "red" ? "text-gradient-red" : "text-gradient-blue"
                  }`}
                >
                  {playerName(winner)} wins!
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  {turnCount} turns · {redCount} red vs {blueCount} blue
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={applySettings}
                    className="btn-primary flex-1 text-sm py-2 px-2 whitespace-nowrap"
                  >
                    Play again
                  </button>
                  {canUndo && (
                    <button
                      onClick={undo}
                      className="btn-secondary text-sm py-2 px-3"
                    >
                      ↶ Undo
                    </button>
                  )}
                  <button
                    onClick={goToMenu}
                    className="btn-secondary text-sm py-2 px-3"
                  >
                    Menu
                  </button>
                </div>
              </div>
            )}

            {/* Desktop hint */}
            {screen === "game" && !gameOver && (
              <div className="hidden lg:block absolute bottom-4 left-1/2 -translate-x-1/2 glass px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                <span className="text-gray-300 text-xs">
                  🖱️ Drag or use arrow keys to rotate • Click tiles to play
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Phone: action bar */}
      {screen === "game" && !gameOver && (
        <div className="lg:hidden flex items-center gap-2 p-2 border-t border-white/10 bg-slate-900/60">
          <button
            onClick={undo}
            disabled={!canUndo}
            className="btn-secondary text-xs py-2 px-3 whitespace-nowrap"
          >
            ↶ Undo
          </button>
          {selectedTile !== null && humanToMove ? (
            <>
              <button
                onClick={cancelSelection}
                className="btn-secondary text-xs py-2 px-3"
              >
                ✕
              </button>
              <button
                onClick={toggleLookAtStrike}
                disabled={strikeTarget === null}
                className="btn-secondary flex-1 text-xs py-2 px-2 whitespace-nowrap"
              >
                {strikeTarget === null
                  ? "No elimination"
                  : lookingAtStrike
                    ? "↩ Back to my tile"
                    : "🔭 Elimination target"}
              </button>
            </>
          ) : (
            <div className="flex-1" />
          )}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="icon-btn"
            aria-label="Toggle sound"
          >
            {soundEnabled ? "🔊" : "🔇"}
          </button>
          <button
            onClick={() => setAutoRotate(!autoRotate)}
            className={`icon-btn ${autoRotate ? "ring-1 ring-cyan-400" : ""}`}
            aria-label="Toggle auto-focus"
          >
            🎯
          </button>
        </div>
      )}

      {/* Start menu */}
      {screen === "menu" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/40">
          <div className="menu-card w-full max-w-md max-h-full overflow-y-auto pop-in">
            <div className="text-center mb-4">
              <div className="text-4xl sm:text-5xl font-black tracking-tight">
                <span className="text-gradient-red">Red</span>{" "}
                <span className="text-gray-400 text-2xl align-middle">vs</span>{" "}
                <span className="text-gradient-blue">Blue</span>
              </div>
              <div className="text-gray-400 text-sm mt-1">
                A territory game played on a sphere
              </div>
            </div>

            <MenuSection title="Players">
              <Segmented
                value={menu.mode}
                onChange={(mode) => setMenuField({ mode })}
                options={[
                  { value: "computer", label: "🤖 Vs computer" },
                  { value: "two", label: "👥 Two players" },
                ]}
              />
              {menu.mode === "computer" ? (
                <>
                  <div className="text-xs text-gray-400 mt-3 mb-1.5">You play</div>
                  <Segmented
                    value={menu.humanColor}
                    onChange={(humanColor) => setMenuField({ humanColor })}
                    options={[
                      { value: "red", label: "🔴 Red · goes first" },
                      { value: "blue", label: "🔵 Blue" },
                    ]}
                  />
                  <div className="text-xs text-gray-400 mt-3 mb-1.5">
                    Computer style
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(AI_TYPES).map(([key, { name, blurb }]) => (
                      <button
                        key={key}
                        onClick={() => setMenuField({ ai: key })}
                        className={`option-card text-left ${
                          menu.ai === key ? "option-card-on" : ""
                        }`}
                      >
                        <div className="text-sm font-bold text-white">
                          {name}
                        </div>
                        <div className="text-[11px] text-gray-400 leading-snug">
                          {blurb}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-xs text-gray-400 mt-2">
                  Take turns on this device. Red goes first.
                </div>
              )}
            </MenuSection>

            <MenuSection title="Sphere">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(SPHERE_TYPES).map(([key, { name }]) => (
                  <button
                    key={key}
                    onClick={() => setMenuField({ sphereType: key })}
                    className={`chip-btn ${
                      menu.sphereType === key ? "chip-btn-on" : ""
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {SPHERE_TYPES[menu.sphereType]?.hasDetail ? (
                <div className="mt-2">
                  <Segmented
                    value={menu.detail}
                    onChange={(detail) => setMenuField({ detail })}
                    options={SIZE_OPTIONS.map((o) => ({
                      value: o.detail,
                      label: (
                        <span>
                          {o.label}
                          <span className="block text-[10px] opacity-70">
                            {tileCountFor(menu.sphereType, o.detail)} tiles
                          </span>
                        </span>
                      ),
                    }))}
                  />
                </div>
              ) : (
                <div className="text-xs text-gray-400 mt-2">
                  {tileCountFor(menu.sphereType, 0)} tiles · one size only
                </div>
              )}
            </MenuSection>

            <details className="mb-4 group/adv">
              <summary className="cursor-pointer text-xs text-gray-400 hover:text-gray-200 select-none">
                More options
              </summary>
              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">
                    Starting tiles each:{" "}
                    <span className="text-purple-300 font-bold">
                      {menu.startingTiles}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="8"
                    value={menu.startingTiles}
                    onChange={(e) =>
                      setMenuField({ startingTiles: parseInt(e.target.value) })
                    }
                    className="input-range w-full"
                  />
                </div>
                <div>
                  <div className="text-xs text-gray-400 mb-1">
                    Elimination aim
                  </div>
                  <Segmented
                    value={menu.exactElimination}
                    onChange={(exactElimination) =>
                      setMenuField({ exactElimination })
                    }
                    options={[
                      { value: true, label: "🎯 Exact" },
                      { value: false, label: "📍 Nearest" },
                    ]}
                  />
                  <div className="text-[11px] text-gray-500 mt-1">
                    {menu.exactElimination
                      ? "Only the tile directly opposite can be eliminated."
                      : "If the opposite tile is taken, the nearest empty one is used."}
                  </div>
                </div>
              </div>
            </details>

            <div className="flex flex-col gap-2">
              {gameStarted && !gameOver && (
                <button onClick={resumeGame} className="btn-secondary py-2.5">
                  ▶ Resume game
                </button>
              )}
              <button
                onClick={() => startGame(menu)}
                className="btn-primary py-3 text-lg"
              >
                {gameStarted ? "New game" : "Play"}
              </button>
              <button
                onClick={() => setShowHelp(true)}
                className="text-sm text-gray-400 hover:text-white py-1"
              >
                How to play
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How to play */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="menu-card w-full max-w-md max-h-full overflow-y-auto pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-black text-white">How to play</h2>
              <button
                onClick={() => setShowHelp(false)}
                className="icon-btn"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <ol className="space-y-3 text-sm text-gray-300">
              <HelpStep n={1} color="#fbbf24" title="Pick a tile">
                On your turn, choose one of your tiles. It turns yellow.
              </HelpStep>
              <HelpStep n={2} color="#22c55e" title="Move">
                Slide it to a green neighbour. Every enemy tile touching the
                spot you land on switches to your colour.
              </HelpStep>
              <HelpStep n={3} color="#f97316" title="…or eliminate">
                Instead of moving, remove the empty tile directly opposite
                yours on the far side of the sphere (marked with a ring). It's
                gone for the rest of the game.
              </HelpStep>
              <HelpStep n={4} color="#a855f7" title="Claim territory">
                Any empty area that only touches your tiles becomes yours.
              </HelpStep>
              <HelpStep n={5} color="#ef4444" title="Win">
                Leave your opponent with no move and no elimination on their
                turn.
              </HelpStep>
            </ol>
            <div className="mt-4 p-3 rounded-xl bg-white/5 text-xs text-gray-400 space-y-1">
              <div>
                👆 {isTouchDevice ? "Tap" : "Hover"} a green or orange tile to
                preview what it does
                {isTouchDevice ? ", then tap again to play it." : "."}
              </div>
              <div>🌐 Drag to turn the sphere. Arrow keys work too.</div>
              <div>↶ Made a mistake? Undo takes back your last move.</div>
            </div>
            <button
              onClick={() => setShowHelp(false)}
              className="btn-primary w-full mt-4 py-2"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ SMALL UI PIECES ============
function ScoreChip({ color, count, active, who }) {
  const isRed = color === "red";
  return (
    <div
      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-all ${
        active
          ? isRed
            ? "border-red-400 bg-red-500/20 shadow-lg shadow-red-500/20"
            : "border-blue-400 bg-blue-500/20 shadow-lg shadow-blue-500/20"
          : "border-white/10 bg-white/5"
      }`}
    >
      <div
        className={`w-3 h-3 rounded-full ${isRed ? "bg-red-500" : "bg-blue-500"}`}
      />
      <span className="text-base font-black tabular-nums">{count}</span>
      <span className="text-[10px] text-gray-400">
        {who === "human" ? "👤" : "🤖"}
      </span>
    </div>
  );
}

function ThinkingDots() {
  return (
    <div className="flex items-center justify-center gap-2 mt-1">
      {[0, 150, 300].map((d) => (
        <div
          key={d}
          className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </div>
  );
}

function Swatch({ className }) {
  return <span className={`mt-0.5 w-3 h-3 shrink-0 rounded ${className}`} />;
}

function LegendItem({ className, label, wide }) {
  return (
    <div className={`flex items-center gap-1.5 ${wide ? "col-span-2" : ""}`}>
      <div className={`w-3 h-3 rounded ${className}`} />
      <span>{label}</span>
    </div>
  );
}

function MenuSection({ title, children }) {
  return (
    <div className="mb-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">
        {title}
      </div>
      {children}
    </div>
  );
}

function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`segmented-btn ${value === o.value ? "segmented-on" : ""}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function HelpStep({ n, color, title, children }) {
  return (
    <li className="flex gap-3">
      <svg viewBox="0 0 24 24" className="w-7 h-7 shrink-0">
        <polygon points="12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7" fill={color} />
        <text
          x="12"
          y="16"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#0f172a"
        >
          {n}
        </text>
      </svg>
      <div>
        <div className="font-bold text-white">{title}</div>
        <div className="text-gray-400 text-[13px] leading-snug">{children}</div>
      </div>
    </li>
  );
}

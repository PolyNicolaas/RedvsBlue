// ============ GAME RULES ============
// 1. On your turn, grow: claim one empty tile next to any of your tiles.
// 2. Capture: an empty area that touches only your tiles becomes yours
//    (eliminated tiles don't count as touching anyone).
// 3. Echo: every tile you capture eliminates the tile directly opposite it
//    on the sphere, if that tile is empty. Eliminated tiles are holes.
// 4. When the player to move has nowhere to grow, the game ends.
//    Most tiles wins; Blue wins a tie (Red moved first).

const other = (p) => (p === "red" ? "blue" : "red");

// The tile directly opposite each tile on the sphere
export const buildAntipodes = (facePositions) =>
  facePositions.map(([x, y, z]) => {
    let best = -1;
    let bestDist = Infinity;
    facePositions.forEach(([a, b, c], j) => {
      const d = (a + x) ** 2 + (b + y) ** 2 + (c + z) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = j;
      }
    });
    return best;
  });

// Empty tiles the player can grow onto
export const growthMoves = (player, states, neighbors) => {
  const out = [];
  const seen = new Uint8Array(states.length);
  for (let i = 0; i < states.length; i++) {
    if (states[i] !== player) continue;
    for (const n of neighbors[i] || []) {
      if (states[n] === "empty" && !seen[n]) {
        seen[n] = 1;
        out.push(n);
      }
    }
  }
  return out;
};

// Capture surrounded empty areas (mover first) and apply the echo.
// Mutates `s`. Returns the tiles captured and the tiles eliminated.
const resolve = (s, mover, neighbors, antipodes) => {
  const captured = [];
  const eliminated = [];
  const N = s.length;
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of [mover, other(mover)]) {
      const seen = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        if (s[i] !== "empty" || seen[i]) continue;
        const group = [];
        const queue = [i];
        let mine = false;
        let theirs = false;
        seen[i] = 1;
        while (queue.length) {
          const c = queue.pop();
          group.push(c);
          for (const n of neighbors[c] || []) {
            const v = s[n];
            if (v === "empty") {
              if (!seen[n]) {
                seen[n] = 1;
                queue.push(n);
              }
            } else if (v === p) mine = true;
            else if (v !== "eliminated") theirs = true;
          }
        }
        if (mine && !theirs) {
          for (const t of group) {
            s[t] = p;
            captured.push(t);
          }
          for (const t of group) {
            const j = antipodes[t];
            if (s[j] === "empty") {
              s[j] = "eliminated";
              eliminated.push(j);
            }
          }
          changed = true;
        }
      }
      if (changed) break;
    }
  }
  return { captured, eliminated };
};

// Play a growth move; returns the new board and what happened
export const applyGrowth = (states, tile, player, neighbors, antipodes) => {
  const s = [...states];
  s[tile] = player;
  const { captured, eliminated } = resolve(s, player, neighbors, antipodes);
  return { states: s, captured, eliminated };
};

export const countTiles = (states, player) => {
  let c = 0;
  for (const v of states) if (v === player) c++;
  return c;
};

export const finalResult = (states) => {
  const red = countTiles(states, "red");
  const blue = countTiles(states, "blue");
  return { red, blue, winner: red > blue ? "red" : "blue", tie: red === blue };
};

// ============ COMPUTER PLAYER ============
// Looks `depth` moves ahead (alternating players), keeping the `beam`
// best-looking moves at each step.
export const AI_LEVELS = {
  random: { name: "Random", blurb: "Grows anywhere. Good for learning.", depth: 0 },
  greedy: { name: "Greedy", blurb: "Takes whatever gains most right now.", depth: 1 },
  strategic: { name: "Planner", blurb: "Looks 2 moves ahead.", depth: 2 },
  expert: { name: "Expert", blurb: "Looks 4 moves ahead.", depth: 4 },
};

const evaluate = (states, p, neighbors) => {
  const o = other(p);
  return (
    (countTiles(states, p) - countTiles(states, o)) * 10 +
    (growthMoves(p, states, neighbors).length -
      growthMoves(o, states, neighbors).length)
  );
};

const search = (states, p, depth, alpha, beta, ctx, top) => {
  const moves = growthMoves(p, states, ctx.neighbors);
  if (moves.length === 0) {
    const d = countTiles(states, p) - countTiles(states, other(p));
    // Blue wins ties
    const tieScore = p === "blue" ? 50000 : -50000;
    return { score: d > 0 ? 100000 + d : d < 0 ? -100000 + d : tieScore };
  }
  if (depth === 0) return { score: evaluate(states, p, ctx.neighbors) };

  const cands = moves.map((m) => {
    const r = applyGrowth(states, m, p, ctx.neighbors, ctx.antipodes);
    return {
      m,
      s: r.states,
      sc: evaluate(r.states, p, ctx.neighbors) + Math.random() * 0.5,
    };
  });
  cands.sort((a, b) => b.sc - a.sc);
  const k = Math.min(cands.length, ctx.beam);

  let best = -Infinity;
  let bestMove = cands[0].m;
  for (let i = 0; i < k; i++) {
    const v = -search(cands[i].s, other(p), depth - 1, -beta, -alpha, ctx, false)
      .score;
    if (v > best) {
      best = v;
      bestMove = cands[i].m;
    }
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return top ? { score: best, move: bestMove } : { score: best };
};

export const chooseGrowth = (level, player, states, neighbors, antipodes) => {
  const moves = growthMoves(player, states, neighbors);
  if (moves.length === 0) return null;
  const depth = AI_LEVELS[level]?.depth ?? 2;
  if (depth === 0) return moves[Math.floor(Math.random() * moves.length)];
  const ctx = { neighbors, antipodes, beam: 6 };
  return search(states, player, depth, -Infinity, Infinity, ctx, true).move;
};

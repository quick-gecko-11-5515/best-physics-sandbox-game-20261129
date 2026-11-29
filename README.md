[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/quick-gecko-11-5515/best-physics-sandbox-game-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/quick-gecko-11-5515/best-physics-sandbox-game-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# TUMBLEWORKS

**TUMBLEWORKS** is an original offline 2D rigid-body physics sandbox game built from scratch with HTML5 Canvas 2D, vanilla ES modules, and procedural WebAudio for the [make.fun Best Physics Sandbox Game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## Highlights

- **Custom 2D Rigid-Body Physics Engine (`game/src/physics.js`)**: Oriented bounding boxes (2D SAT with 2-point contact clipping), circles, Coulomb friction, restitution, motorized wheels, pin/weld joints, breakable braided ropes, Hookean coil springs, earthquakes, wind gusts, and radial blast physics.
- **Tactile Build & Launch Workshop**: Snap timber beams, forged steel girders, motorized rubber wheels, cargo crates, cast-iron spheres, brass pin hinges, braided ropes, and coil springs on a blueprint grid with 15° rotation (`R`) and auto-bolting anchors; right-click or `Delete` to remove; slingshot cannonballs, bowling balls, and TNT kegs.
- **3 Scored Challenges + Free Play**:
  1. **Bridge Crossing** — Span the alpine ravine and drive the test rover to the finish flag.
  2. **Quake Tower** — Engineer a tall tower that survives 10 seconds of violent seismic shaking.
  3. **Demolition** — Slingshot cannonballs to collapse the fortified tower below the red line.
  4. **Free Play** — Open workshop proving ground with full parts and disaster triggers.
- **Zero External Requests**: 100% static offline files under `game/`, procedurally painted materials, and synthesized WebAudio effects.

## Local Play & Packaging

```bash
# Play locally at http://127.0.0.1:8080
node serve.ts

# Build deterministic output + dossier.json
MAKEFUN_OUTPUT_DIR=out node main.ts
```

import { MultilayerIjump } from "algos/multi-layer-ijump/MultilayerIjump"
import { test, expect } from "bun:test"

/**
 * Reproduction for issue #92: Wild trace jumps
 *
 * The bug: getNeighbors() checked node.parent?.obstacleHit to decide whether
 * to block the forward direction. But parent.obstacleHit is the obstacle the
 * PARENT hit in a DIFFERENT direction (grandparent→parent), not the obstacle
 * ahead in the current forward direction (parent→node). This caused the router
 * to incorrectly block forward movement after turning around an obstacle,
 * creating unnecessary zigzag "wild trace jumps."
 *
 * The fix: check node.obstacleHit instead, which correctly represents the
 * obstacle in the current forward direction.
 */

const input = {
  layerCount: 2,
  minTraceWidth: 0.16,
  obstacles: [
    // Vertical wall of 3 obstacles blocking the direct path
    {
      type: "rect" as const,
      layers: ["top"],
      center: { x: 0, y: 0 },
      width: 1,
      height: 1,
      connectedTo: ["obstacle1"],
    },
    {
      type: "rect" as const,
      layers: ["top"],
      center: { x: 0, y: 1.2 },
      width: 1,
      height: 1,
      connectedTo: ["obstacle2"],
    },
    {
      type: "rect" as const,
      layers: ["top"],
      center: { x: 0, y: -1.2 },
      width: 1,
      height: 1,
      connectedTo: ["obstacle3"],
    },
  ],
  connections: [
    {
      name: "trace1",
      pointsToConnect: [
        { x: -4, y: 0, layer: "top" },
        { x: 4, y: 0, layer: "top" },
      ],
    },
  ],
  bounds: {
    minX: -6,
    maxX: 6,
    minY: -4,
    maxY: 4,
  },
}

test("repro3: no wild trace jumps when routing around obstacle wall", () => {
  const autorouter = new MultilayerIjump({
    input: input as any,
    MAX_ITERATIONS: 500,
  })

  const solution = autorouter.solveAndMapToTraces()

  expect(solution).toHaveLength(1)

  // Count direction changes in the route to detect wild jumps
  const trace = solution[0]
  if (trace.type === "pcb_trace") {
    const wirePoints = trace.route.filter((r) => r.route_type === "wire")

    let directionChanges = 0
    for (let i = 2; i < wirePoints.length; i++) {
      const prev = wirePoints[i - 2] as { x: number; y: number }
      const curr = wirePoints[i - 1] as { x: number; y: number }
      const next = wirePoints[i] as { x: number; y: number }

      const dx1 = Math.sign(curr.x - prev.x)
      const dy1 = Math.sign(curr.y - prev.y)
      const dx2 = Math.sign(next.x - curr.x)
      const dy2 = Math.sign(next.y - curr.y)

      if (dx1 !== dx2 || dy1 !== dy2) {
        directionChanges++
      }
    }

    // A clean route around a wall should have ~4 direction changes
    // (go right, turn up/down, go past wall, turn right, arrive)
    // Wild jumps would produce 8+ direction changes
    expect(directionChanges).toBeLessThanOrEqual(6)
  }
})

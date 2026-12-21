import { CubicBezierCurve3, CurvePath, LineCurve3, Vector3 } from 'three'
import portSpec from './cable-port.json' with { type: 'json' }

export const wireRadius = 0.013
const plugDepth = 0.096

export function cablePort(caseId) {
  const [x, z] = portSpec.centerMm.map((value) => value / 100)
  const [halfX, halfZ] = portSpec.halfOpeningMm.map((value) => value / 100)
  return { x, y: (portSpec.caseHeightsMm[caseId] ?? portSpec.defaultHeightMm) / 100, z, halfX, halfZ }
}

export function gpuSocket(id, depth) {
  if (id === 'gpu-rtx4080s-16g') return [0.216, 0.19, 0.714]
  if (id === 'gpu-rtx4090-24g') return [0.30, 0, 0.707]
  return [0.216, 0, depth / 2 + 0.084]
}

export function boardTrayPort(caseId, heightMm, widthMm) {
  const spec = portSpec.boardTray
  const north = caseId === 'case-fd-north-xl'
  return {
    x: (north ? spec.northXlCenterMm : spec.centerMm) / 100,
    z: (north ? spec.northXlSurfaceMm : Math.max(spec.surfaceMm, -widthMm / 2 + spec.minSurfaceInsetMm)) / 100,
    halfX: spec.halfWidthMm / 100,
    lower: (heightMm - spec.roofMarginsMm[0]) / 100,
    upper: (heightMm - spec.roofMarginsMm[1]) / 100,
  }
}

export function boardDepthOffset(caseId, widthMm) {
  if (caseId === 'case-fd-north-xl') return 0
  return boardTrayPort(caseId, 0, widthMm).z - portSpec.boardTray.surfaceMm / 100
}

export function boardCableRoute(caseId, heightMm, widthMm, socket, boardEdge) {
  const [socketX, socketY, socketZ] = socket
  const port = boardTrayPort(caseId, heightMm, widthMm)
  if (port.x < Math.max(socketX, boardEdge) + .10) return null
  const exitY = Math.max(port.lower + .25, Math.min(port.upper - .25, socketY))
  const wires = Array.from({ length: 11 }, (_, index) => {
    const lane = (index - 5) * .038
    const start = new Vector3(socketX + .036, socketY + lane, socketZ + .035)
    const bend = new Vector3(port.x, exitY + lane, port.z + .18)
    const entry = new Vector3(port.x, exitY + lane, port.z + .035)
    const end = new Vector3(port.x, exitY + lane, port.z - (caseId === 'case-fd-north-xl' ? .055 : .027))
    const path = new CurvePath()
    path.add(new CubicBezierCurve3(start, new Vector3(start.x, start.y, start.z + .23),
      new Vector3(bend.x, bend.y, Math.max(start.z + .20, bend.z + .14)), bend))
    path.add(new LineCurve3(bend, entry))
    path.add(new LineCurve3(entry, end))
    return path
  })
  return { wires, plug: [socketX + .006, socketY, socketZ], plugSize: [.125, .438, .09] }
}

export function gpuCableClearance(caseId, widthMm, [, socketY, socketZ]) {
  const port = cablePort(caseId)
  const startingZ = socketZ + plugDepth - 0.014
  const bendZ = Math.min(widthMm / 200 - 0.105, Math.max(port.z + 0.08, startingZ + 0.095))
  const drop = socketY - port.y
  return { port, startingZ, bendZ, drop, fits: drop >= 0.33 && bendZ >= startingZ + 0.035 }
}

export function gpuCableRoute(caseId, widthMm, socket, { wideConnector, connectorCount }) {
  const [socketX, socketY, socketZ] = socket
  const { port, startingZ, bendZ, drop, fits } = gpuCableClearance(caseId, widthMm, socket)
  if (!fits) return null
  const count = wideConnector ? 6 : Math.min(connectorCount, 2) * 4
  const wires = Array.from({ length: count }, (_, index) => {
    const offset = (index - (count - 1) / 2) * 0.03
    const start = new Vector3(socketX + offset, socketY, startingZ)
    const bend = new Vector3(start.x, socketY - Math.min(drop * 0.33, 0.22), bendZ)
    const entry = new Vector3(port.x + offset, port.y + 0.13, port.z)
    const end = new Vector3(entry.x, port.y - 0.065, entry.z)
    const path = new CurvePath()
    path.add(new CubicBezierCurve3(start, new Vector3(start.x, start.y, bendZ),
      new Vector3(bend.x, bend.y + 0.085, bendZ), bend))
    path.add(new CubicBezierCurve3(bend, new Vector3(bend.x, bend.y - 0.08, bend.z),
      new Vector3(entry.x, entry.y + 0.09, entry.z), entry))
    path.add(new LineCurve3(entry, end))
    return path
  })
  return { wires, plug: [socketX, socketY, socketZ + plugDepth / 2 - 0.006],
    plugSize: [wideConnector ? 0.244 : connectorCount > 1 ? 0.281 : 0.194, 0.115, plugDepth] }
}

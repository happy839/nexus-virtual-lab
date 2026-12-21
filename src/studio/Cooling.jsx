import { Batch, Plate } from '../components/pc/Detail'
import { Solid, Blower, Loom, Ring } from './Hardware'

const silver = '#868d93',
  copper = '#bd8047',
  dark = '#272b32'
export function Cooling({ l, item, run, rig, cooling }) {
  const id = item.id
  const white = id.endsWith('white'),
    base = white ? '#dfdfdb' : dark
  const [x, y, z] = l.at(l.cpu, l.heatSeat)
  const { radiator, roof, pump, air } = cooling
  if (radiator) {
    const { length, count, fanSize: size } = radiator
    const [, roofY, roofZ] = roof.center
    const portX = roof.right - .083
    const tubes = pump.fittings.map(({ offset, start, bend }) => [
      [x + start[0], y + start[1], z + start[2]],
      [x + bend[0], y + bend[1], z + bend[2]],
      [x + 0.82, y + 0.12 + offset, 0.29],
      [portX - 0.19, roofY - 0.63 + offset, 0.52],
      [portX, roofY - 0.43, roofZ + offset],
      [portX, roofY - 0.24, roofZ + offset],
      [portX, roofY - 0.153, roofZ + offset],
    ])
    return (
      <>
        <group position={[x, y, z]}>
          <Solid p={[0, 0, 0.036]} d={[0.455, 0.455, 0.072]} c={copper} />
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.23]} castShadow>
            <cylinderGeometry args={[0.334, 0.334, 0.378, 56]} />
            <meshStandardMaterial color={base} metalness={0.53} />
          </mesh>
          {pump.fittings.map(({ offset, socket, size: fittingSize }) => (
            <Solid key={offset} p={socket} d={fittingSize} c={silver} />
          ))}
          <Ring r={0.31} z={0.426} lit={run} />
          <Plate position={[0, 0, 0.423]} width={0.446} height={0.12} text={length * 100 + ' mm'} />
        </group>
        <group position={roof.center}>
          <Solid p={[0, 0.003, 0]} d={[roof.length, 0.256, size]} c={base} />
          <Batch
            metal={0.74}
            items={Array.from({ length: count * 28 }, (_, i) => [
              -roof.length / 2 + 0.055 + (i * size) / 28,
              0.012,
              size / 2,
              0.017,
              0.177,
              0.012,
              silver,
            ])}
          />
          {Array.from({ length: count }, (_, i) => (
            <group
              key={i}
              position={[(i + 0.5) * size - roof.length / 2 + .075, -0.132, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <Blower size={size - 0.03} lit={run} run={run} />
            </group>
          ))}
          {[-.096, .096].map((offset) => (
            <Solid key={offset} p={[roof.length / 2 - .083, -.149, offset]} d={[.093, .06, .092]} c="#292a30" />
          ))}
        </group>
        {tubes.map((points, i) => (
          <Loom key={i} r={0.049} c={white ? '#c8cace' : '#17171a'} points={points} />
        ))}
      </>
    )
  }
  const { passive, low, blocks, depth, span, fanSize, top, bottom, finCount } = air
  const pipes = Number(id.match(/(\d)pipe/)?.[1]) || rig.Cooler.heatPipes
  const cover =
    id.includes('nhd15') && !id.includes('black') ? '#916551' : id.includes('pa120') ? '#414850' : base
  const rows = Math.max(8, Math.round(finCount * (low ? 0.76 : 1)))
  const fins = blocks.flatMap(({ offset: dx }) =>
    Array.from({ length: rows }, (_, i) => [
      dx,
      0,
      bottom + (i * (top - bottom)) / rows,
      depth,
      span,
      0.009,
      silver,
    ]),
  )
  return (
    <group position={[x, y, z]}>
      <Solid p={[0, 0, 0.042]} d={[0.413, 0.398, 0.084]} c={copper} />
      <Batch items={fins} metal={0.72} />
      {blocks.map(({ offset: dx, fanX, fanLift }, i) => (
        <group key={i}>
          <Solid p={[dx, 0, top]} d={[depth, span, 0.031]} c={cover} />
          {!low && (
            <>
              <Plate
                position={[dx, 0, top + 0.017]}
                width={span * 0.56}
                height={0.126}
                rotation={[0, 0, Math.PI / 2]}
                text={item.name.split(' ')[0]}
              />
              <Batch
                round
                metal={0.8}
                items={Array.from({ length: pipes }, (_, j) => [
                  dx + (j % 2 ? 1 : -1) * depth * 0.286,
                  ((j + 0.5) / pipes - 0.5) * span * 0.875,
                  top + 0.027,
                  0.049,
                  0.049,
                  0.04,
                  silver,
                ])}
              />
              {Array.from({ length: pipes }, (_, j) => {
                const yy = (j + 0.5) / pipes - 0.5,
                  edge = dx + (j % 2 ? 1 : -1) * depth * 0.286
                return (
                  <Loom
                    key={j}
                    r={0.023} metal
                    c={copper}
                    points={[
                      [0, yy * 0.325, 0.074],
                      [edge * 0.74, yy * span * 0.712, bottom * 0.51],
                      [edge, yy * span * 0.875, bottom],
                      [edge, yy * span * 0.875, top],
                    ]}
                  />
                )
              })}
            </>
          )}
          {!passive && (
            <group
              position={low ? [0, 0, top + 0.017] : [fanX, 0, top - fanSize / 2 + fanLift]}
              rotation={[0, low ? 0 : Math.PI / 2, 0]}
            >
              <Blower bladeCount={id.includes("nhd15") ? 7 : 9} run={run} lit={run && /argb|r4000|cr1000/.test(id)} size={fanSize} />
            </group>
          )}
        </group>
      ))}
    </group>
  )
}

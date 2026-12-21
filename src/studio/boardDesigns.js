// Approximate teaching layouts for SKUs without a calibrated photograph.
// Slot sequences denote long and short mechanical slots, not lane counts.
// VRM topology, finish, expansion slots, M.2 covers, chipset profile, choke count.
const designs = {
  'mb-z790-tuf-ddr5': ['tower', 'iron', 'LSLSL', [1, 3, 4], 'crest', 11],
  'mb-b760m-ds3h-ddr4': ['rail', 'ash', 'LSL', [1], 'steps', 7],
  'mb-b650m-riptide': ['tower', 'indigo', 'LL', [1, 2], 'steps', 9],
  'mb-x670e-strix': ['tower', 'violet', 'LLL', [1, 2, 4], 'bridge', 12],
  'mb-b550m-vdh': ['rail', 'iron', 'LSS', [], 'steps', 6],
  'mb-x670e-prime': ['split', 'ice', 'LSLL', [1, 3], 'bridge', 10],
  'mb-h610m-ddr4': ['bare', 'ash', 'LS', [], 'steps', 5],
  'mb-b760-tomahawk': ['tower', 'black', 'LSL', [1, 2, 4], 'bridge', 10],
  'mb-b550-aorus': ['split', 'iron', 'LSSL', [1], 'crest', 9],
  'mb-b650e-master': ['tower', 'violet', 'LLL', [1, 2, 3, 4], 'bridge', 11],
  'mb-h610m-d4': ['bare', 'ice', 'LS', [], 'crest', 4],
  'mb-h610m-d5': ['bare', 'black', 'LS', [], 'steps', 6],
  'mb-b660m-d4': ['split', 'ash', 'LSL', [1], 'steps', 8],
  'mb-b660-atx': ['rail', 'ice', 'LSLS', [1], 'crest', 7],
  'mb-b760m-d4': ['rail', 'ice', 'LL', [1], 'crest', 6],
  'mb-b760-atx': ['rail', 'ice', 'LSLS', [1, 3], 'steps', 8],
  'mb-b760i-itx': ['tower', 'iron', 'L', [1], 'steps', 6],
  'mb-z790-d5': ['tower', 'ice', 'LSLSL', [1, 2, 3, 4], 'bridge', 12],
  'mb-z790-d4': ['tower', 'ice', 'LSSLL', [1, 2, 4], 'crest', 10],
  'mb-h810m': ['bare', 'ash', 'LS', [], 'crest', 6],
  'mb-b860m': ['tower', 'ice', 'LSL', [1, 2], 'bridge', 10],
  'mb-z890-atx': ['tower', 'ice', 'LLL', [1, 2, 3, 4], 'crest', 12],
  'mb-a520m': ['bare', 'iron', 'LS', [], 'steps', 4],
  'mb-b550m': ['rail', 'black', 'LSS', [], 'crest', 7],
  'mb-b550-atx': ['split', 'iron', 'LSSL', [3], 'crest', 8],
  'mb-x570': ['split', 'black', 'LSLSL', [1, 3], 'rotor', 10],
  'mb-x570s': ['tower', 'black', 'LLSL', [1, 2, 3, 4], 'bridge', 12],
  'mb-a620m': ['rail', 'ash', 'LS', [], 'steps', 5],
  'mb-b650m': ['tower', 'iron', 'LSL', [1], 'crest', 9],
  'mb-b650-atx': ['split', 'black', 'LLL', [1, 3], 'bridge', 9],
  'mb-b650e': ['tower', 'violet', 'LSLL', [1, 2, 4], 'crest', 11],
  'mb-b840m': ['rail', 'ash', 'LL', [1], 'steps', 7],
  'mb-b850m': ['split', 'ice', 'LSL', [1, 2], 'crest', 9],
  'mb-b850-atx': ['tower', 'ash', 'LLL', [1, 2, 4], 'bridge', 10],
  'mb-x670e': ['tower', 'black', 'LLL', [1, 2, 3, 4], 'crest', 11],
  'mb-x870': ['split', 'ice', 'LSLL', [1, 2, 4], 'bridge', 9],
  'mb-x870e': ['tower', 'violet', 'LLL', [1, 2, 3, 4], 'crest', 12],
}
const finishes = {
  ice: '#d7d9db',
  iron: '#53545b',
  indigo: '#384875',
  ash: '#93979d',
  black: '#363a41',
  violet: '#605678',
}
export function designFor(id) {
  const entry = designs[id]
  if (!entry) return null
  const [vrm, finish, slots, covers, chipset, chokes] = entry
  return { vrm, tone: finishes[finish], slots, covers, chipset, chokes }
}

const order = ['GPU', 'Cooler', 'Memory', 'SSD', 'CPU', 'HDD', 'PSU', 'Motherboard', 'Case']

export const servicePart = (key) => key.split(':')[0]

export function serviceBenchView(type, item) {
  return type === 'HDD' || type === 'PSU' || (type === 'Cooler' && /^cool-aio\d/.test(item.id)) ||
    (type === 'SSD' && !/M\.2|NVMe|PCIe/i.test(item.compatible.interface))
}

export function serviceItems(selection, lookup, access = {}) {
  return order.flatMap((type) => {
    const item = lookup(selection[type])
    if (!item) return []
    const count = type === 'Memory' ? item.compatible.modules ?? 1 : 1
    return Array.from({ length: count }, (_, index) => {
      const key = type === 'Memory' ? `Memory:${index}` : type
      return {
        key,
        type,
        index,
        model: item.name,
        modelId: item.id,
        socket: item.compatible.socket,
        boardDrive: type === 'SSD' && /M\.2|NVMe|PCIe/i.test(item.compatible.interface),
        benchView: serviceBenchView(type, item),
        access: access[key] ?? [],
      }
    })
  })
}

export function serviceBlockers(items, removed, target) {
  if (!target) return []
  const boardMounted = (item) => ['GPU', 'Cooler', 'Memory', 'CPU'].includes(item.type) || item.boardDrive
  if (removed.includes(target.key)) {
    const install = items.filter((item) => (
      (target.type !== 'Case' && item.type === 'Case') ||
      (boardMounted(target) && item.type === 'Motherboard') ||
      (target.type === 'Cooler' && item.type === 'CPU')
    ) && removed.includes(item.key)).map((item) => ({ ...item, action: '装回' }))
    const clear = items.filter((item) => target.access.includes(item.key) && !removed.includes(item.key))
      .map((item) => ({ ...item, action: '拆下' }))
    return [...install, ...clear]
  }
  return items.filter((item) => item.key !== target.key && !removed.includes(item.key) && (
    target.type === 'Case' ||
    (target.type === 'Motherboard' && boardMounted(item)) ||
    (target.type === 'CPU' && item.type === 'Cooler') ||
    target.access.includes(item.key)
  )).map((item) => ({ ...item, action: '拆下' }))
}

export function moveServicePart(items, removed, key) {
  const target = items.find((item) => item.key === key)
  if (!target || serviceBlockers(items, removed, target).length) return removed
  return removed.includes(key) ? removed.filter((entry) => entry !== key) : [...removed, key]
}

export function m2Travel(progress, dock, side) {
  const phase = (from, to) => {
    const amount = Math.max(0, Math.min(1, (progress - from) / (to - from)))
    return amount * amount * (3 - 2 * amount)
  }
  const tilt = phase(0, .22)
  const slide = phase(.22, .44)
  const lift = phase(.44, .76)
  const park = phase(.76, 1)
  return {
    x: -.15 * side * slide * (1 - park) + dock[0] * park,
    z: .065 * slide * (1 - lift) + dock[2] * lift,
    angle: side * .43 * tilt,
  }
}

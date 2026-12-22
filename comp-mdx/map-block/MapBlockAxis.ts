// The ruler of an axis of the editor (MapBlockRangeAxis.tsx, doc/map-block-edit.md#the-axes): which
// cells of the grid shown get a tick, and which a number, for an axis of a length on the screen.
//
// A cell is counted by its index, as the range of the grid is (grid.colStart … colEnd), so a tick
// stands at the middle of its cell. The first and the last cell of the range always have a tick and
// their number. Between them, numbers stand at a round step (1, 2, 5, 10, 20, 50 …), the smallest
// whose numbers keep numberSpacePx apart on the screen; small ticks at a finer step that divides it,
// minorSpacePx apart at least. A number too near one of the ends is left out (the ends keep theirs),
// and so is one under what a host puts on the axis (hiddenFromPx … hiddenToPx), whose place the
// ruler then leaves to it. The editor puts nothing there: the controls of its range stand beyond
// the ruler, and every number is seen.
//
//   mapBlockAxisTickListGet({ start: 0, end: 39, lengthPx: 900, numberSpacePx: 26 })
//     -> [{ index: 0, at: 0.0125, isEnd: true, isMajor: true, isNumbered: true }, …]
//        at: where along the axis, 0 … 1 (its start to its end)

export type MapBlockAxisTick = {
  index: number
  at: number
  isEnd: boolean
  isMajor: boolean
  isNumbered: boolean
}

export type MapBlockAxisTickOption = {
  start: number
  end: number
  lengthPx: number
  numberSpacePx: number
  minorSpacePx?: number
  hiddenFromPx?: number
  hiddenToPx?: number
}

const STEP_LIST = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]

const isOnStep = (index: number, step: number) => ((index % step) + step) % step === 0

export function mapBlockAxisNumberStepGet(cellPx: number, numberSpacePx: number) {
  return STEP_LIST.find((step) => step * cellPx >= numberSpacePx) ?? STEP_LIST[STEP_LIST.length - 1]
}

export function mapBlockAxisTickListGet({ start, end, lengthPx, numberSpacePx, minorSpacePx = 5, hiddenFromPx, hiddenToPx }: MapBlockAxisTickOption): MapBlockAxisTick[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return []
  const count = end - start + 1
  const at = (index: number) => (index - start + 0.5) / count
  const endTick = (index: number): MapBlockAxisTick => ({ index, at: at(index), isEnd: true, isMajor: true, isNumbered: true })
  // not drawn yet (no length measured): the ends alone
  if (!(lengthPx > 0)) return start === end ? [endTick(start)] : [endTick(start), endTick(end)]
  const cellPx = lengthPx / count
  const numberStep = mapBlockAxisNumberStepGet(cellPx, numberSpacePx)
  const minorStep = STEP_LIST.find((step) => isOnStep(numberStep, step) && step * cellPx >= minorSpacePx) ?? numberStep
  const isHidden = (px: number) => hiddenFromPx !== undefined && hiddenToPx !== undefined && px > hiddenFromPx - numberSpacePx / 2 && px < hiddenToPx + numberSpacePx / 2
  const startPx = at(start) * lengthPx
  const endPx = at(end) * lengthPx
  const tickList: MapBlockAxisTick[] = []
  for (let index = start; index <= end; index += 1) {
    if (index === start || index === end) {
      tickList.push(endTick(index))
      continue
    }
    const isMajor = isOnStep(index, numberStep)
    if (!isMajor && !isOnStep(index, minorStep)) continue
    const px = at(index) * lengthPx
    const isNumbered = isMajor && px - startPx >= numberSpacePx && endPx - px >= numberSpacePx && !isHidden(px)
    tickList.push({ index, at: at(index), isEnd: false, isMajor, isNumbered })
  }
  return tickList
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { NumValue } from '@wwf971/react-comp-misc'
import { mapBlockAxisTickListGet } from './MapBlockAxis'

// An axis of the editor, beside the map in the edit mode (doc/map-block-edit.md#the-axes): the
// columns over the map, the rows left of it. Along its edge next to the map, a ruler of the cells
// shown: a tick at the middle of a cell, a number over some (the first and the last cell always,
// round steps between: MapBlockAxis.ts), so the index of a cell is read off the axis. Beyond the
// ruler, away from the map (over the ruler of the columns, left of the ruler of the rows), at the
// middle of the axis: the range shown (its first and last cell), each changed there, by a drag on
// its value, by typing it, or by − and +. THE RANGE NEVER STANDS ON THE RULER: every tick and every
// number of the ruler is seen, whatever the range reads.
//
//                     [ − 12 + ] – [ − 105 + ]
//   12   15   20   25   30   35  …           …   95  100   105
//   ┴┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴                ┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴
//   the map
//
// Lengths are measured as the axis is drawn and when it is resized (zoom, the window): how many
// numbers fit is the screen's question. The ruler is drawn again only when what it shows changed.

type MapBlockRangeKey = 'rowStart' | 'rowEnd' | 'colStart' | 'colEnd'

type MapBlockRangeAxisProps = {
  orientation: 'horizontal' | 'vertical'
  start: number
  end: number
  startKey: MapBlockRangeKey
  endKey: MapBlockRangeKey
  startLabel: string
  endLabel: string
  ariaLabel: string
  onChange: (key: MapBlockRangeKey, delta: number) => void
}

// the room a number needs along the axis: its width beside, its height above and below
const numberSpaceGet = (orientation: 'horizontal' | 'vertical', start: number, end: number) => {
  if (orientation === 'vertical') return 17
  const digitCount = Math.max(String(start).length, String(end).length)
  return digitCount * 6.5 + 14
}

export function MapBlockRangeAxis({ orientation, start, end, startKey, endKey, startLabel, endLabel, ariaLabel, onChange }: MapBlockRangeAxisProps) {
  const rulerRef = useRef<HTMLDivElement>(null)
  const isHorizontal = orientation === 'horizontal'
  // the length of the ruler along the axis (whole pixels)
  const [lengthPx, lengthPxSet] = useState(0)
  useEffect(() => {
    const ruler = rulerRef.current
    if (!ruler) return undefined
    const measure = () => {
      const rulerRect = ruler.getBoundingClientRect()
      const lengthNext = Math.round(isHorizontal ? rulerRect.width : rulerRect.height)
      lengthPxSet((before) => (before === lengthNext ? before : lengthNext))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(ruler)
    measure()
    return () => observer.disconnect()
  }, [isHorizontal])

  const ruler = useMemo(() => {
    // nothing stands on the ruler (the range is beyond it), so no number gives way
    const tickList = mapBlockAxisTickListGet({ start, end, lengthPx, numberSpacePx: numberSpaceGet(orientation, start, end) })
    return (
      <div ref={rulerRef} className="map-block-axis-ruler" aria-hidden>
        <span className="map-block-axis-line" />
        {tickList.map((tick) => (
          <span
            key={tick.index}
            className={`map-block-axis-tick ${tick.isMajor ? 'is-major' : ''} ${tick.isEnd ? 'is-end' : ''}`}
            style={isHorizontal ? { left: `${tick.at * 100}%` } : { top: `${tick.at * 100}%` }}
          >
            {tick.isNumbered ? <span className="map-block-axis-number">{tick.index}</span> : null}
          </span>
        ))}
      </div>
    )
  }, [start, end, lengthPx, orientation, isHorizontal])

  const valueControl = (key: MapBlockRangeKey, value: number, label: string) => (
    <div className="map-block-range-value" title={label} aria-label={label}>
      <NumValue
        data={{ value }}
        config={{ step: 1 }}
        onEvent={(eventType: string, eventData: Record<string, unknown>) => {
          if (eventType !== 'valueChangeAttempt') return
          const valueNext = Math.round(Number(eventData.value))
          if (Number.isFinite(valueNext) && valueNext !== value) onChange(key, valueNext - value)
        }}
      />
    </div>
  )

  return (
    <div className={`map-block-range-axis map-block-range-axis-${orientation}`}>
      {ruler}
      <div className="map-block-range-center" aria-label={ariaLabel}>
        {valueControl(startKey, start, startLabel)}
        <span className="map-block-range-dash" aria-hidden />
        {valueControl(endKey, end, endLabel)}
      </div>
    </div>
  )
}

import type { Offset } from '@open-tabletop/hex'
import type { ExportResult } from '../render/MapRenderer'

/** Viewport actions, wired up by the map canvas once the renderer exists. */
export const view = {
  fit: () => {},
  /**
   * Pixels at the view's top covered by something over the map (a trip's status strip):
   * fitting the map leaves them out, so no cell starts hidden under it.
   */
  topInset: 0,
  /** Fits the map again if it's shown whole and its top is under what covers the view's. */
  uncover: () => {},
  /** Zooms in (over 1) or out on the middle of the view. */
  zoomBy: (() => {}) as (factor: number) => void,
  /** Centers a hex; before the renderer exists the request is kept in `pendingCenter`. */
  centerOn: (cell: Offset) => {
    view.pendingCenter = cell
  },
  pendingCenter: null as Offset | null,
  /** Centers a point of the map, in hexes (a label's `x` / `y`). Nothing before the renderer exists. */
  centerOnPoint: (() => {}) as (p: { x: number; y: number }) => void,
  exportCanvas: null as
    | ((options: {
        pixelsPerUnit: number
        background: number | null
        emptyWhite?: boolean
        frame?: { x: number; y: number; width: number; height: number }
      }) => ExportResult)
    | null,
  /** What an export covers, in world units (the whole map with a little padding). */
  exportBounds: null as (() => { x: number; y: number; width: number; height: number }) | null,
}

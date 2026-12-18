import { create } from 'zustand'
import type { ModuleId } from '../domain/types'

interface UiState {
  paletteOpen: boolean
  setPaletteOpen: (open: boolean) => void
  /** How Requirements was last looked at; `#/` without `?view=` opens it the same way. */
  mainView: 'list' | 'map'
  setMainView: (v: 'list' | 'map') => void
  /** On a branch: lists show only what the change touches, which is what you came for. Kept while you move between Requirements and modules. */
  onlyChanged: boolean
  setOnlyChanged: (on: boolean) => void
  /** The module last opened. The map focuses it on return, so zooming out keeps your place. */
  lastModule: ModuleId | null
  setLastModule: (m: ModuleId) => void
  /**
   * The requirement last looked at, per module and branch (`risk@main`, `risk@next`, `risk@PR-43`) — selected again when
   * you come back without `?req=`. Per branch, because on a branch you came to see the change, not main.
   */
  lastReq: Record<string, string>
  /** Remembers a requirement as the place you were in its module (and the module as the place on the map). */
  rememberReq: (m: ModuleId, id: string, branch: string | undefined) => void
}

export const useUi = create<UiState>((set) => ({
  paletteOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  mainView: 'list',
  setMainView: (mainView) => set({ mainView }),
  onlyChanged: true,
  setOnlyChanged: (onlyChanged) => set({ onlyChanged }),
  lastModule: null,
  setLastModule: (lastModule) => set({ lastModule }),
  lastReq: {},
  rememberReq: (m, id, branch) =>
    set((s) => ({ lastModule: m, lastReq: { ...s.lastReq, [reqKey(m, branch)]: id } })),
}))

export const reqKey = (m: ModuleId, branch: string | undefined) => `${m}@${branch ?? 'main'}`

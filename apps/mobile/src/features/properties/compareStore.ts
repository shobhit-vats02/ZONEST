import { create } from 'zustand';

export const MAX_COMPARE_ITEMS = 3;

interface CompareState {
  ids: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
}

/**
 * Session-local comparison selection (max 3 homes). Adding a fourth is
 * refused rather than silently evicting an earlier pick — the discovery
 * UI says why.
 */
export const useCompareStore = create<CompareState>()((set) => ({
  ids: [],
  toggle: (id) =>
    set((state) => {
      if (state.ids.includes(id)) {
        return { ids: state.ids.filter((item) => item !== id) };
      }
      if (state.ids.length >= MAX_COMPARE_ITEMS) return state;
      return { ids: [...state.ids, id] };
    }),
  remove: (id) => set((state) => ({ ids: state.ids.filter((item) => item !== id) })),
  clear: () => set({ ids: [] }),
}));

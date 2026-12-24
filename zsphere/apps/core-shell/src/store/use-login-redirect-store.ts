import { create } from "zustand";

export interface LoginRedirectStore {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  forceLogout?: boolean;
  sessionId: string | null;
}

export const useLoginRedirectStore = create<LoginRedirectStore>((set) => ({
  visible: false,
  sessionId: null,
  setVisible: (visible) => set({ visible }),
}));

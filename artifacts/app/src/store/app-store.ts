import { create } from "zustand";

export interface SessionUser {
  id: number;
  name: string;
}

interface AppState {
  activeProjectId: number | null;
  setActiveProjectId: (id: number | null) => void;

  selectedSprintId: number | null;
  setSelectedSprintId: (id: number | null) => void;

  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  currentUser: SessionUser;
  setCurrentUser: (user: SessionUser) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeProjectId: null,
  setActiveProjectId: (id) => set({ activeProjectId: id }),

  selectedSprintId: null,
  setSelectedSprintId: (id) => set({ selectedSprintId: id }),

  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  currentUser: { id: 1, name: "You" },
  setCurrentUser: (user) => set({ currentUser: user }),
}));

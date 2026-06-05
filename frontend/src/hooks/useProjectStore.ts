import { create } from 'zustand';

export interface Project {
  id: string;
  name: string;
}

interface ProjectState {
  projects: Project[];
  selectedProjectId: string | null;
  isCreateModalOpen: boolean;
  isSidebarOpen: boolean;
  setSelectedProjectId: (id: string | null) => void;
  addProject: (project: Project) => void;
  setIsCreateModalOpen: (isOpen: boolean) => void;
  toggleSidebar: () => void;
}

// Mock initial data as per requirements (shell only)
export const useProjectStore = create<ProjectState>((set) => ({
  projects: [
    { id: 'proj-1', name: 'Default Project' },
    { id: 'proj-2', name: 'Marketing Documents' }
  ],
  selectedProjectId: 'proj-1',
  isCreateModalOpen: false,
  isSidebarOpen: false,
  setSelectedProjectId: (id) => set({ selectedProjectId: id }),
  addProject: (project) => set((state) => ({ projects: [...state.projects, project] })),
  setIsCreateModalOpen: (isOpen) => set({ isCreateModalOpen: isOpen }),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
}));

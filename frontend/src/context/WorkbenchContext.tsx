import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type WorkbenchMode = "demo" | "lab";

const MODE_STORAGE_KEY = "biostat_workbench_mode";

interface WorkbenchContextValue {
  mode: WorkbenchMode;
  setMode: (next: WorkbenchMode) => void;
  projectionWide: boolean;
  toggleProjectionWide: () => void;
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

function loadInitialMode(): WorkbenchMode {
  const saved = localStorage.getItem(MODE_STORAGE_KEY);
  return saved === "lab" ? "lab" : "demo";
}

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<WorkbenchMode>(loadInitialMode);
  const [projectionWide, setProjectionWide] = useState(false);

  const setMode = useCallback((next: WorkbenchMode) => {
    setModeState(next);
    localStorage.setItem(MODE_STORAGE_KEY, next);
  }, []);

  const toggleProjectionWide = useCallback(() => {
    setProjectionWide((prev) => !prev);
  }, []);

  return (
    <WorkbenchContext.Provider
      value={{ mode, setMode, projectionWide, toggleProjectionWide }}
    >
      {children}
    </WorkbenchContext.Provider>
  );
}

export function useWorkbench() {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) {
    throw new Error("useWorkbench must be used inside WorkbenchProvider");
  }
  return ctx;
}

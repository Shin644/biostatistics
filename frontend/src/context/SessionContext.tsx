import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "../api/client";
import type { StudentSession } from "../types/lab";

const STORAGE_ID_KEY = "biostat_lab_student_id";
const STORAGE_NAME_KEY = "biostat_lab_student_name";

interface SessionContextValue {
  student: StudentSession;
  syncing: boolean;
  backendOnline: boolean;
  syncError: string | null;
  switchStudent: (studentId: string, name: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function loadInitialStudent(): StudentSession {
  const savedId = localStorage.getItem(STORAGE_ID_KEY)?.trim() || "20240101";
  const savedName = localStorage.getItem(STORAGE_NAME_KEY)?.trim() || "张三";
  return { student_id: savedId, name: savedName };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<StudentSession>(loadInitialStudent);
  const [syncing, setSyncing] = useState(false);
  const [backendOnline, setBackendOnline] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const syncWithBackend = useCallback(async (studentId: string, name: string) => {
    setSyncing(true);
    setSyncError(null);
    try {
      const synced = await api.loginSession(studentId, name);
      setStudent(synced);
      setBackendOnline(true);
    } catch (err) {
      setBackendOnline(false);
      setSyncError(err instanceof Error ? err.message : "后端连接异常");
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void syncWithBackend(student.student_id, student.name);
    // Only sync initial localStorage identity once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchStudent = useCallback(
    async (studentId: string, name: string) => {
      const cleanId = studentId.trim();
      const cleanName = name.trim();
      if (!cleanId || !cleanName) return;

      localStorage.setItem(STORAGE_ID_KEY, cleanId);
      localStorage.setItem(STORAGE_NAME_KEY, cleanName);
      setStudent({ student_id: cleanId, name: cleanName });
      await syncWithBackend(cleanId, cleanName);
    },
    [syncWithBackend]
  );

  return (
    <SessionContext.Provider
      value={{ student, syncing, backendOnline, syncError, switchStudent }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useStudentSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useStudentSession must be used inside SessionProvider");
  }
  return ctx;
}

import type {
  DatasetResponse,
  LabMeta,
  StudentSession,
  SubmissionPayload,
  SubmissionRecord,
} from "../types/lab";

const API_BASE = "/api";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => response.statusText);
    throw new Error(`API ${response.status}: ${detail}`);
  }
  return (await response.json()) as T;
}

export const api = {
  health: () =>
    requestJson<{ status: string; service: string }>("/health"),

  loginSession: (student_id: string, name: string) =>
    requestJson<StudentSession>("/session/login", {
      method: "POST",
      body: JSON.stringify({ student_id, name }),
    }),

  listLabs: () => requestJson<LabMeta[]>("/labs"),

  getLabDataset: <TSummary = Record<string, unknown>>(
    labId: string,
    studentId: string
  ) =>
    requestJson<DatasetResponse<TSummary>>(
      `/labs/${encodeURIComponent(labId)}/dataset?student_id=${encodeURIComponent(
        studentId
      )}`
    ),

  submitLab: (labId: string, body: SubmissionPayload) =>
    requestJson<SubmissionRecord>(`/labs/${encodeURIComponent(labId)}/submit`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listStudentSubmissions: (studentId: string) =>
    requestJson<SubmissionRecord[]>(
      `/submissions?student_id=${encodeURIComponent(studentId)}`
    ),

  getTeacherRecords: () => requestJson<SubmissionRecord[]>("/teacher/records"),
};

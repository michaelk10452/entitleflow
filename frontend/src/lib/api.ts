const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(error.detail || `HTTP ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// Types
export interface Project {
  id: string;
  name: string;
  location_city: string;
  location_state: string;
  project_type: string;
  readiness_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectDetail extends Project {
  files: ProjectFile[];
  checklist_items: ChecklistItem[];
  compliance_findings: ComplianceFinding[];
}

export interface ProjectFile {
  id: string;
  project_id: string;
  filename: string;
  original_filename: string;
  category: string;
  file_size: number;
  version: number;
  is_duplicate: boolean;
  duplicate_of: string | null;
  uploaded_at: string;
}

export interface FileUploadResult {
  files: ProjectFile[];
  duplicates_detected: number;
  categories_assigned: Record<string, number>;
}

export interface ChecklistItem {
  id: string;
  project_id: string;
  requirement_name: string;
  category: string;
  status: 'complete' | 'missing' | 'needs_review';
  matched_file_id: string | null;
  notes: string | null;
}

export interface ComplianceFinding {
  id: string;
  project_id: string;
  issue: string;
  citation: string;
  source_document: string | null;
  document_reference: string | null;
  confidence: number;
  severity: string;
  created_at: string;
}

export interface OrganizationIssues {
  duplicate_files: ProjectFile[];
  version_conflicts: { base_filename: string; files: { id: string; filename: string; version: number }[]; latest_version: number }[];
  total_files: number;
  categorized_files: Record<string, number>;
}

export interface ReadinessReport {
  project_id: string;
  project_name: string;
  readiness_score: number;
  total_requirements: number;
  complete_count: number;
  missing_count: number;
  needs_review_count: number;
  checklist: ChecklistItem[];
  compliance_findings: ComplianceFinding[];
  organization_issues: OrganizationIssues;
}

// API functions
export const api = {
  listProjects: () => request<Project[]>('/projects'),

  createProject: (data: { name: string; location_city: string; location_state: string; project_type: string }) =>
    request<Project>('/projects', { method: 'POST', body: JSON.stringify(data) }),

  getProject: (id: string) => request<ProjectDetail>(`/projects/${id}`),

  deleteProject: (id: string) => request<void>(`/projects/${id}`, { method: 'DELETE' }),

  uploadFiles: (projectId: string, files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return request<FileUploadResult>(`/projects/${projectId}/files`, {
      method: 'POST',
      body: formData,
    });
  },

  deleteFile: (projectId: string, fileId: string) =>
    request<void>(`/projects/${projectId}/files/${fileId}`, { method: 'DELETE' }),

  runScan: (projectId: string) => request<ReadinessReport>(`/projects/${projectId}/scan`, { method: 'POST' }),
};

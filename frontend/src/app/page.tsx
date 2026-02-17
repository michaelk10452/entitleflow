'use client';

import { useEffect, useState } from 'react';
import { Plus, FolderOpen, MapPin, ChevronRight, Trash2, Building2 } from 'lucide-react';
import { api, Project } from '@/lib/api';
import { clsx } from 'clsx';

const PROJECT_TYPES = [
  { value: 'multifamily', label: 'Multifamily' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'mixed_use', label: 'Mixed Use' },
  { value: 'industrial', label: 'Industrial' },
  { value: 'residential', label: 'Residential' },
  { value: 'retail', label: 'Retail' },
];

export default function HomePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', location_city: '', location_state: '', project_type: 'multifamily' });
  const [error, setError] = useState('');

  const loadProjects = async () => {
    try {
      const data = await api.listProjects();
      setProjects(data);
    } catch {
      setError('Failed to load projects. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadProjects(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.location_city || !form.location_state) return;
    setCreating(true);
    try {
      await api.createProject(form);
      setForm({ name: '', location_city: '', location_state: '', project_type: 'multifamily' });
      setShowCreate(false);
      await loadProjects();
    } catch {
      setError('Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Delete this project and all its files?')) return;
    try {
      await api.deleteProject(id);
      await loadProjects();
    } catch {
      setError('Failed to delete project');
    }
  };

  const scoreColor = (score: number | null) => {
    if (score === null) return 'text-gray-400';
    if (score >= 80) return 'text-emerald-600';
    if (score >= 50) return 'text-amber-600';
    return 'text-red-600';
  };

  const scoreBg = (score: number | null) => {
    if (score === null) return 'bg-gray-100';
    if (score >= 80) return 'bg-emerald-50';
    if (score >= 50) return 'bg-amber-50';
    return 'bg-red-50';
  };

  return (
    <div className="animate-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your entitlement submission packages</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          New Project
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError('')} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="card w-full max-w-lg mx-4 p-6 animate-in">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Create New Project</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="label">Project Name</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., Riverside Mixed-Use Development"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">City</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g., Los Angeles"
                    value={form.location_city}
                    onChange={(e) => setForm({ ...form, location_city: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">State</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g., CA"
                    value={form.location_state}
                    onChange={(e) => setForm({ ...form, location_state: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="label">Project Type</label>
                <select
                  className="input"
                  value={form.project_type}
                  onChange={(e) => setForm({ ...form, project_type: e.target.value })}
                >
                  {PROJECT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary flex-1">
                  {creating ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project List */}
      {loading ? (
        <div className="text-center py-20">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand-600"></div>
          <p className="text-sm text-gray-500 mt-3">Loading projects...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-20">
          <FolderOpen className="mx-auto h-12 w-12 text-gray-300" />
          <h3 className="mt-3 text-lg font-medium text-gray-900">No projects yet</h3>
          <p className="mt-1 text-sm text-gray-500">Create your first project to get started.</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">
            <Plus className="h-4 w-4 mr-2" />
            New Project
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map((project) => (
            <a
              key={project.id}
              href={`/project/${project.id}`}
              className="card p-5 flex items-center gap-5 hover:shadow-md hover:border-gray-300 transition-all duration-200 group"
            >
              <div className={clsx('w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0', scoreBg(project.readiness_score))}>
                <Building2 className={clsx('h-6 w-6', scoreColor(project.readiness_score))} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold text-gray-900 group-hover:text-brand-700 transition-colors">
                  {project.name}
                </h3>
                <div className="flex items-center gap-3 mt-1">
                  <span className="inline-flex items-center text-xs text-gray-500">
                    <MapPin className="h-3 w-3 mr-1" />
                    {project.location_city}, {project.location_state}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 capitalize">
                    {project.project_type.replace('_', ' ')}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4 flex-shrink-0">
                {project.readiness_score !== null && (
                  <div className={clsx('text-right')}>
                    <div className={clsx('text-xl font-bold', scoreColor(project.readiness_score))}>
                      {Math.round(project.readiness_score)}
                    </div>
                    <div className="text-xs text-gray-500">Score</div>
                  </div>
                )}
                <button
                  onClick={(e) => handleDelete(project.id, e)}
                  className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-gray-500 transition-colors" />
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

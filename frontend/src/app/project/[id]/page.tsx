'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, FileText, Shield, AlertTriangle, CheckCircle2, XCircle,
  Clock, Loader2, FolderOpen, Copy, GitBranch, ScanSearch, MapPin,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api, ProjectDetail, ReadinessReport } from '@/lib/api';
import { FileUploader } from '@/components/FileUploader';
import { ScoreRing } from '@/components/ScoreRing';
import { StatusBadge, SeverityBadge } from '@/components/StatusBadge';

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  plans: { label: 'Plans', color: 'bg-blue-100 text-blue-700' },
  reports: { label: 'Reports', color: 'bg-purple-100 text-purple-700' },
  legal: { label: 'Legal', color: 'bg-amber-100 text-amber-700' },
  studies: { label: 'Studies', color: 'bg-emerald-100 text-emerald-700' },
  misc: { label: 'Misc', color: 'bg-gray-100 text-gray-600' },
};

type Tab = 'files' | 'checklist' | 'compliance' | 'overview';

export default function ProjectPage() {
  const params = useParams();
  const projectId = params.id as string;

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [report, setReport] = useState<ReadinessReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('files');
  const [error, setError] = useState('');

  const loadProject = useCallback(async () => {
    try {
      const data = await api.getProject(projectId);
      setProject(data);
      if (data.checklist_items.length > 0) {
        setActiveTab('overview');
      }
    } catch {
      setError('Failed to load project');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { loadProject(); }, [loadProject]);

  const handleUpload = async (files: File[]) => {
    setUploading(true);
    setError('');
    try {
      await api.uploadFiles(projectId, files);
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    setError('');
    try {
      const result = await api.runScan(projectId);
      setReport(result);
      await loadProject();
      setActiveTab('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (loading) {
    return (
      <div className="text-center py-20">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand-600"></div>
        <p className="text-sm text-gray-500 mt-3">Loading project...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <XCircle className="mx-auto h-12 w-12 text-red-300" />
        <h3 className="mt-3 text-lg font-medium text-gray-900">Project not found</h3>
        <a href="/" className="btn-secondary mt-4 inline-flex">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Projects
        </a>
      </div>
    );
  }

  const hasFiles = project.files.length > 0;
  const hasReport = project.checklist_items.length > 0 || report !== null;

  // Use report data if available, otherwise derive from project
  const checklist = report?.checklist || project.checklist_items.map(item => ({
    ...item,
    status: item.status as 'complete' | 'missing' | 'needs_review',
  }));
  const findings = report?.compliance_findings || project.compliance_findings;
  const score = report?.readiness_score ?? project.readiness_score;

  const completeCount = checklist.filter((i) => i.status === 'complete').length;
  const missingCount = checklist.filter((i) => i.status === 'missing').length;
  const reviewCount = checklist.filter((i) => i.status === 'needs_review').length;

  const tabs: { key: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'overview', label: 'Overview', icon: <ScanSearch className="h-4 w-4" /> },
    { key: 'files', label: 'Files', icon: <FolderOpen className="h-4 w-4" />, count: project.files.length },
    { key: 'checklist', label: 'Checklist', icon: <CheckCircle2 className="h-4 w-4" />, count: checklist.length },
    { key: 'compliance', label: 'Compliance', icon: <Shield className="h-4 w-4" />, count: findings.length },
  ];

  return (
    <div className="animate-in">
      {/* Breadcrumb + Header */}
      <div className="mb-6">
        <a href="/" className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Projects
        </a>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="inline-flex items-center text-sm text-gray-500">
                <MapPin className="h-3.5 w-3.5 mr-1" />
                {project.location_city}, {project.location_state}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 capitalize">
                {project.project_type.replace('_', ' ')}
              </span>
            </div>
          </div>
          <button
            onClick={handleScan}
            disabled={scanning || !hasFiles}
            className="btn-primary"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <ScanSearch className="h-4 w-4 mr-2" />
                Run Readiness Scan
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError('')} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-1 -mb-px">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={clsx(
                'inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.key
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              )}
            >
              {tab.icon}
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={clsx(
                  'px-1.5 py-0.5 rounded-full text-xs',
                  activeTab === tab.key ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-600'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {!hasReport ? (
            <div className="card p-12 text-center">
              <ScanSearch className="mx-auto h-12 w-12 text-gray-300" />
              <h3 className="mt-3 text-lg font-medium text-gray-900">No scan results yet</h3>
              <p className="mt-1 text-sm text-gray-500">
                Upload your submission files, then run a readiness scan to get your report.
              </p>
            </div>
          ) : (
            <>
              {/* Score + Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="card p-6 flex flex-col items-center justify-center md:row-span-2">
                  <ScoreRing score={score ?? 0} size={140} />
                  <p className="mt-3 text-sm font-medium text-gray-700">Readiness Score</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {(score ?? 0) >= 80 ? 'Looking good!' : (score ?? 0) >= 50 ? 'Needs attention' : 'Not ready'}
                  </p>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">{completeCount}</p>
                      <p className="text-xs text-gray-500">Complete</p>
                    </div>
                  </div>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
                      <XCircle className="h-5 w-5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">{missingCount}</p>
                      <p className="text-xs text-gray-500">Missing</p>
                    </div>
                  </div>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
                      <Clock className="h-5 w-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">{reviewCount}</p>
                      <p className="text-xs text-gray-500">Needs Review</p>
                    </div>
                  </div>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                      <FileText className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">{project.files.length}</p>
                      <p className="text-xs text-gray-500">Files Uploaded</p>
                    </div>
                  </div>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                      <Copy className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">
                        {project.files.filter((f) => f.is_duplicate).length}
                      </p>
                      <p className="text-xs text-gray-500">Duplicates</p>
                    </div>
                  </div>
                </div>

                <div className="card p-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center">
                      <AlertTriangle className="h-5 w-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900">{findings.length}</p>
                      <p className="text-xs text-gray-500">Compliance Flags</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Missing Documents Alert */}
              {missingCount > 0 && (
                <div className="card border-red-200 bg-red-50/50 p-5">
                  <div className="flex items-start gap-3">
                    <XCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-red-800">Missing Documents</h3>
                      <ul className="mt-2 space-y-1">
                        {checklist.filter((i) => i.status === 'missing').map((item) => (
                          <li key={item.id} className="text-sm text-red-700 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
                            {item.requirement_name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Compliance Risks Summary */}
              {findings.length > 0 && (
                <div className="card border-amber-200 bg-amber-50/50 p-5">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div className="w-full">
                      <h3 className="text-sm font-semibold text-amber-800">
                        {findings.length} Compliance Risk{findings.length !== 1 ? 's' : ''} Detected
                      </h3>
                      <div className="mt-2 space-y-2">
                        {findings.slice(0, 3).map((f) => (
                          <div key={f.id} className="flex items-start gap-2 text-sm text-amber-700">
                            <SeverityBadge severity={f.severity} />
                            <span className="flex-1">{f.issue}</span>
                          </div>
                        ))}
                        {findings.length > 3 && (
                          <button
                            onClick={() => setActiveTab('compliance')}
                            className="text-sm font-medium text-amber-700 hover:text-amber-900 underline"
                          >
                            View all {findings.length} findings
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Organization Issues */}
              {report?.organization_issues && (report.organization_issues.version_conflicts.length > 0) && (
                <div className="card border-blue-200 bg-blue-50/50 p-5">
                  <div className="flex items-start gap-3">
                    <GitBranch className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-blue-800">Version Conflicts</h3>
                      <div className="mt-2 space-y-1">
                        {report.organization_issues.version_conflicts.map((vc, i) => (
                          <p key={i} className="text-sm text-blue-700">
                            <span className="font-medium">{vc.base_filename}</span>: {vc.files.length} versions found (latest: v{vc.latest_version})
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Files Tab */}
      {activeTab === 'files' && (
        <div className="space-y-6">
          <FileUploader onUpload={handleUpload} isUploading={uploading} />

          {project.files.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900">
                  Uploaded Files ({project.files.length})
                </h3>
              </div>
              <div className="divide-y divide-gray-100">
                {project.files.map((file) => (
                  <div key={file.id} className="px-5 py-3 flex items-center gap-4 hover:bg-gray-50 transition-colors">
                    <FileText className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className={clsx('text-sm font-medium truncate', file.is_duplicate ? 'text-gray-400 line-through' : 'text-gray-900')}>
                        {file.original_filename}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatSize(file.file_size)}
                        {file.version > 1 && ` · v${file.version}`}
                        {file.is_duplicate && ' · Duplicate'}
                      </p>
                    </div>
                    <span className={clsx(
                      'px-2.5 py-0.5 rounded-full text-xs font-medium',
                      CATEGORY_LABELS[file.category]?.color || 'bg-gray-100 text-gray-600'
                    )}>
                      {CATEGORY_LABELS[file.category]?.label || file.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Checklist Tab */}
      {activeTab === 'checklist' && (
        <div className="space-y-4">
          {checklist.length === 0 ? (
            <div className="card p-12 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-gray-300" />
              <h3 className="mt-3 text-lg font-medium text-gray-900">No checklist generated</h3>
              <p className="mt-1 text-sm text-gray-500">Run a readiness scan to generate the document checklist.</p>
            </div>
          ) : (
            <>
              {/* Progress bar */}
              <div className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-900">Document Completeness</h3>
                  <span className="text-sm font-medium text-gray-700">
                    {completeCount} of {checklist.length} complete
                  </span>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 rounded-full transition-all duration-1000"
                    style={{ width: `${checklist.length ? (completeCount / checklist.length) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Group by category */}
              {['plans', 'reports', 'legal', 'studies'].map((cat) => {
                const items = checklist.filter((i) => i.category === cat);
                if (items.length === 0) return null;
                return (
                  <div key={cat} className="card overflow-hidden">
                    <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        {CATEGORY_LABELS[cat]?.label || cat}
                      </h4>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {items.map((item) => (
                        <div key={item.id} className="px-5 py-3.5 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {item.status === 'complete' && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
                            {item.status === 'missing' && <XCircle className="h-5 w-5 text-red-400" />}
                            {item.status === 'needs_review' && <Clock className="h-5 w-5 text-amber-500" />}
                            <div>
                              <p className="text-sm font-medium text-gray-900">{item.requirement_name}</p>
                              {item.notes && <p className="text-xs text-gray-500 mt-0.5">{item.notes}</p>}
                            </div>
                          </div>
                          <StatusBadge status={item.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Compliance Tab */}
      {activeTab === 'compliance' && (
        <div className="space-y-4">
          {findings.length === 0 ? (
            <div className="card p-12 text-center">
              <Shield className="mx-auto h-12 w-12 text-gray-300" />
              <h3 className="mt-3 text-lg font-medium text-gray-900">No compliance findings</h3>
              <p className="mt-1 text-sm text-gray-500">
                {hasReport ? 'No compliance risks detected.' : 'Run a readiness scan to check for compliance risks.'}
              </p>
            </div>
          ) : (
            findings.map((finding) => (
              <div key={finding.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className={clsx(
                      'h-5 w-5 mt-0.5 flex-shrink-0',
                      finding.severity === 'high' ? 'text-red-500' :
                      finding.severity === 'medium' ? 'text-amber-500' : 'text-blue-500'
                    )} />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{finding.issue}</p>
                      {finding.source_document && (
                        <p className="text-xs text-gray-500 mt-1">Source: {finding.source_document}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <SeverityBadge severity={finding.severity} />
                    <span className="text-xs text-gray-500">{Math.round(finding.confidence * 100)}%</span>
                  </div>
                </div>

                <div className="ml-8 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <p className="text-xs font-medium text-gray-500 mb-1">
                    {finding.document_reference || 'Code Citation'}
                  </p>
                  <p className="text-sm text-gray-700 leading-relaxed">{finding.citation}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

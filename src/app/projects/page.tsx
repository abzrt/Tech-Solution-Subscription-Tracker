"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  GitBranch,
  GitPullRequest,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Star,
  Edit3,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { formatRelativeTime } from "@/lib/formatters";
import { PROJECT_STATUSES } from "@/lib/validators";

interface ProjectItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  clientName: string | null;
  repoOwner: string | null;
  repoName: string | null;
  repoUrl: string | null;
  isPrivate: boolean;
  defaultBranch: string;
  language: string | null;
  stars: number;
  openIssues: number;
  lastCommitAt: string | null;
  productionUrl: string | null;
  status: string;
  healthChecks: Array<{
    status: string;
    responseTimeMs: number;
    checkedAt: string;
  }>;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [languageFilter, setLanguageFilter] = useState("ALL");

  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Add Project modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    name: "",
    clientName: "",
    description: "",
    repoUrl: "",
    language: "TypeScript",
    productionUrl: "",
    status: "ACTIVE",
  });

  // Quick Edit modal state
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    clientName: "",
    productionUrl: "",
    status: "ACTIVE",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (languageFilter !== "ALL") params.set("language", languageFilter);

      const res = await fetch(`/api/projects?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load projects");
      }
      setProjects(json.data.projects);
      setLanguages(json.data.languages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, languageFilter]);

  useEffect(() => {
    const timer = setTimeout(loadProjects, 150);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const handleSyncGitHub = async () => {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/github/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "GitHub sync failed");
      }
      const r = json.data;
      setBanner({
        type: "success",
        text: `Synced ${r.syncedCount} repositories from ${r.source} (${r.createdCount} new, ${r.updatedCount} updated).`,
      });
      await loadProjects();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "GitHub sync failed",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdd(true);
    setBanner(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addForm),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to create project");
      }
      setShowAddModal(false);
      setAddForm({
        name: "",
        clientName: "",
        description: "",
        repoUrl: "",
        language: "TypeScript",
        productionUrl: "",
        status: "ACTIVE",
      });
      setBanner({ type: "success", text: `Project "${json.data.name}" created.` });
      await loadProjects();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create project",
      });
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditModal = (project: ProjectItem) => {
    setEditingProject(project);
    setEditForm({
      clientName: project.clientName || "",
      productionUrl: project.productionUrl || "",
      status: project.status,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSavingEdit(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/projects/${editingProject.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to update project");
      }
      setEditingProject(null);
      setBanner({ type: "success", text: `Updated "${json.data.name}".` });
      await loadProjects();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update project",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            GitHub Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Sync repositories from GitHub and configure production health check URLs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncGitHub}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync GitHub"}
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Add Project
          </button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/30 bg-rose-950/30 text-rose-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <label htmlFor="project-search" className="sr-only">
            Search projects
          </label>
          <input
            id="project-search"
            type="search"
            placeholder="Search name, client, repo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="language-filter" className="sr-only">
            Filter by language
          </label>
          <select
            id="language-filter"
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Languages</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <LoadingState message="Loading projects..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadProjects} />}
      {!loading && !error && projects.length === 0 && (
        <EmptyState
          title="No matching projects"
          description="Try adjusting your filters, add a new project, or sync repositories from GitHub."
          action={
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Add Project
            </button>
          }
        />
      )}

      {!loading && !error && projects.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const latestHealth = project.healthChecks[0];
            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-white">
                          {project.name}
                        </h2>
                        {project.isPrivate && (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-label="Private repository"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {project.clientName || "Internal / Unassigned Client"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge value={latestHealth?.status || "UNKNOWN"} />
                      <StatusBadge value={project.status} />
                    </div>
                  </div>

                  {project.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-300">
                      {project.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                    {project.language && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        {project.language}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5" />
                      {project.stars}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitPullRequest className="h-3.5 w-3.5" />
                      {project.openIssues} issues
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="h-3.5 w-3.5" />
                      {project.defaultBranch}
                    </span>
                    <span>Push: {formatRelativeTime(project.lastCommitAt)}</span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5 text-xs">
                  <div className="min-w-0 truncate text-slate-400">
                    {project.productionUrl ? (
                      <span className="font-mono text-slate-300">
                        {project.productionUrl}
                      </span>
                    ) : (
                      <span className="italic text-slate-500">
                        No production URL set
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        Repo <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(project)}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 font-medium text-emerald-300 hover:bg-slate-700"
                    >
                      <Edit3 className="h-3 w-3" />
                      Quick Edit
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Project Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="add-project-title" className="text-lg font-semibold text-white">
                Add New Project
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddProject} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="add-name" className="block text-xs font-medium text-slate-300">
                  Project Name *
                </label>
                <input
                  id="add-name"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. TECH Payroll API"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-client" className="block text-xs font-medium text-slate-300">
                    Client Name
                  </label>
                  <input
                    id="add-client"
                    value={addForm.clientName}
                    onChange={(e) =>
                      setAddForm({ ...addForm, clientName: e.target.value })
                    }
                    placeholder="PT Example Indonesia"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="add-lang" className="block text-xs font-medium text-slate-300">
                    Primary Language
                  </label>
                  <input
                    id="add-lang"
                    value={addForm.language}
                    onChange={(e) =>
                      setAddForm({ ...addForm, language: e.target.value })
                    }
                    placeholder="TypeScript"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="add-desc" className="block text-xs font-medium text-slate-300">
                  Description
                </label>
                <textarea
                  id="add-desc"
                  rows={2}
                  value={addForm.description}
                  onChange={(e) =>
                    setAddForm({ ...addForm, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-repo" className="block text-xs font-medium text-slate-300">
                  GitHub Repository URL
                </label>
                <input
                  id="add-repo"
                  type="url"
                  value={addForm.repoUrl}
                  onChange={(e) => setAddForm({ ...addForm, repoUrl: e.target.value })}
                  placeholder="https://github.com/org/repo"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-prod" className="block text-xs font-medium text-slate-300">
                    Production Health URL
                  </label>
                  <input
                    id="add-prod"
                    type="url"
                    value={addForm.productionUrl}
                    onChange={(e) =>
                      setAddForm({ ...addForm, productionUrl: e.target.value })
                    }
                    placeholder="https://api.example.com/health"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="add-status" className="block text-xs font-medium text-slate-300">
                    Status
                  </label>
                  <select
                    id="add-status"
                    value={addForm.status}
                    onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {savingAdd ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Edit Modal */}
      {editingProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="edit-project-title" className="text-lg font-semibold text-white">
                Edit {editingProject.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="edit-client" className="block text-xs font-medium text-slate-300">
                  Client Name
                </label>
                <input
                  id="edit-client"
                  value={editForm.clientName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, clientName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-prod" className="block text-xs font-medium text-slate-300">
                  Production Health URL
                </label>
                <input
                  id="edit-prod"
                  type="url"
                  value={editForm.productionUrl}
                  onChange={(e) =>
                    setEditForm({ ...editForm, productionUrl: e.target.value })
                  }
                  placeholder="https://api.example.com/health"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-status" className="block text-xs font-medium text-slate-300">
                  Project Status
                </label>
                <select
                  id="edit-status"
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react'
import {
  ArrowDownwardOutlined,
  ArrowUpwardOutlined,
  CloseOutlined,
  AddOutlined,
} from '@mui/icons-material'
import Button from '../../../../components/ui/button/Button'
import { useApi } from '../../../../services/api'
import type { ProjectTaskStatus, TaskCategory } from '../tasks.types'

interface ProjectStatusesResponse {
  status: boolean
  statusMessage?: string
  data?: { statuses: ProjectTaskStatus[] }
}

interface ProjectStatusesPanelProps {
  open: boolean
  projectId: string
  onClose: () => void
  onSave: (statuses: ProjectTaskStatus[]) => void
}

const categories = [
  { value: 'new', label: 'New' },
  { value: 'inprogress', label: 'In progress' },
  { value: 'onhold', label: 'On hold' },
  { value: 'done', label: 'Done' },
] satisfies { value: TaskCategory; label: string }[]

const inputClass =
  'h-8 w-full rounded-md border border-app-border bg-app-surface px-2.5 text-xs text-app-text outline-none transition-colors focus:border-app-primary-500 focus:ring-2 focus:ring-app-primary-100'

const ProjectStatusesPanel = ({
  open,
  projectId,
  onClose,
  onSave,
}: ProjectStatusesPanelProps) => {
  const { GET, PUT } = useApi<ProjectStatusesResponse>()
  const [draft, setDraft] = useState<ProjectTaskStatus[]>([])
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<TaskCategory>('new')
  const [hasLoaded, setHasLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    const loadStatuses = async () => {
      setError('')
      setHasLoaded(false)
      const response = await GET(
        `projects/${encodeURIComponent(projectId)}/statuses`,
      )
      if (!active) return
      if (!response?.status || !response.data?.statuses) {
        setError(response?.statusMessage || 'Could not load project statuses.')
      } else {
        setDraft(response.data.statuses)
      }
      setHasLoaded(true)
    }
    void loadStatuses()
    return () => {
      active = false
    }
  }, [GET, open, projectId])

  if (!open) return null

  const updateStatus = (id: string, patch: Partial<ProjectTaskStatus>) => {
    setDraft((current) =>
      current.map((status) =>
        status.id === id ? { ...status, ...patch } : status,
      ),
    )
  }

  const addStatus = () => {
    const name = newName.trim()
    if (!name) return
    if (draft.some((status) => status.name.toLowerCase() === name.toLowerCase())) {
      setError('A status with this name already exists.')
      return
    }
    setDraft((current) => [
      ...current,
      {
        id: `new-${Date.now()}-${current.length}`,
        name,
        category: newCategory,
      },
    ])
    setNewName('')
    setError('')
  }

  const moveStatus = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= draft.length) return
    setDraft((current) => {
      const reordered = [...current]
      ;[reordered[index], reordered[targetIndex]] = [
        reordered[targetIndex],
        reordered[index],
      ]
      return reordered
    })
  }

  const saveStatuses = async () => {
    if (saving || draft.length === 0) return
    const names = draft.map((status) => status.name.trim().toLowerCase())
    if (names.some((name) => !name) || new Set(names).size !== names.length) {
      setError('Status names must be filled in and unique.')
      return
    }
    setSaving(true)
    setError('')
    const response = await PUT(
      `projects/${encodeURIComponent(projectId)}/statuses`,
      {
        statuses: draft.map((status) => ({
          ...status,
          name: status.name.trim(),
        })),
      },
    )
    if (!response?.status || !response.data?.statuses) {
      setError(response?.statusMessage || 'Could not save project statuses.')
      setSaving(false)
      return
    }
    onSave(response.data.statuses)
    setSaving(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-statuses-title"
        className="ml-auto flex h-full w-full max-w-md flex-col bg-app-surface shadow-xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-app-border px-5 py-4">
          <div>
            <h2
              id="project-statuses-title"
              className="text-lg font-semibold text-app-text"
            >
              Configure statuses
            </h2>
            <p className="mt-1 text-xs text-app-text-muted">
              Rename statuses, choose a category, and set their order.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close status configuration"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-app-text-muted hover:bg-app-bg hover:text-app-text"
          >
            <CloseOutlined fontSize="small" />
          </button>
        </header>

        <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <section className="rounded-lg border border-app-border bg-app-bg/40 p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_130px_34px] items-end gap-2">
              <label className="min-w-0 text-[11px] font-medium text-app-text-secondary">
                Status name
                <input
                  type="text"
                  maxLength={50}
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addStatus()
                    }
                  }}
                  placeholder="Add a status"
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="min-w-0 text-[11px] font-medium text-app-text-secondary">
                Category
                <select
                  value={newCategory}
                  onChange={(event) =>
                    setNewCategory(event.target.value as TaskCategory)
                  }
                  className={`${inputClass} mt-1`}
                >
                  {categories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                aria-label="Add status"
                title="Add status"
                disabled={!newName.trim()}
                onClick={addStatus}
                className="flex h-8 w-[34px] items-center justify-center rounded-md bg-app-primary-500 text-white transition-colors hover:bg-app-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AddOutlined fontSize="small" />
              </button>
            </div>
          </section>

          {error && (
            <p role="alert" className="rounded-md bg-app-error-soft px-3 py-2 text-xs text-app-error">
              {error}
            </p>
          )}

          {!hasLoaded ? (
            <p className="rounded-lg border border-dashed border-app-border p-4 text-center text-sm text-app-text-muted">
              Loading project statuses...
            </p>
          ) : draft.length === 0 ? (
            <p className="rounded-lg border border-dashed border-app-border p-4 text-center text-sm text-app-text-muted">
              Add your first project status above.
            </p>
          ) : (
            <div className="space-y-2">
              {draft.map((status, index) => (
                <div
                  key={status.id}
                  className="grid grid-cols-[minmax(0,1fr)_130px_32px] items-center gap-2 rounded-lg border border-app-border p-2"
                >
                  <input
                    type="text"
                    maxLength={50}
                    value={status.name}
                    aria-label={`Status ${index + 1} name`}
                    onChange={(event) =>
                      updateStatus(status.id, { name: event.target.value })
                    }
                    className={inputClass}
                  />
                  <select
                    value={status.category}
                    aria-label={`Status ${index + 1} category`}
                    onChange={(event) =>
                      updateStatus(status.id, {
                        category: event.target.value as TaskCategory,
                      })
                    }
                    className={inputClass}
                  >
                    {categories.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-col">
                    <button
                      type="button"
                      aria-label={`Move ${status.name} up`}
                      disabled={index === 0}
                      onClick={() => moveStatus(index, -1)}
                      className="flex h-4 w-8 items-center justify-center rounded text-app-text-muted hover:bg-app-bg disabled:opacity-30"
                    >
                      <ArrowUpwardOutlined sx={{ fontSize: 14 }} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${status.name} down`}
                      disabled={index === draft.length - 1}
                      onClick={() => moveStatus(index, 1)}
                      className="flex h-4 w-8 items-center justify-center rounded text-app-text-muted hover:bg-app-bg disabled:opacity-30"
                    >
                      <ArrowDownwardOutlined sx={{ fontSize: 14 }} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-app-border p-3">
          <Button label="Cancel" variant="outlined" size="sm" onClick={onClose} />
          <Button
            label={saving ? 'Saving...' : 'Save statuses'}
            size="sm"
            onClick={() => void saveStatuses()}
            disabled={!hasLoaded || saving || draft.length === 0}
          />
        </footer>
      </aside>
    </div>
  )
}

export default ProjectStatusesPanel

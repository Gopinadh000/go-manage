import { useEffect, useMemo, useState } from 'react'
import {
  AddOutlined,
  CheckOutlined,
  CloseOutlined,
  SearchOutlined,
} from '@mui/icons-material'
import Button from '../../../../components/ui/button/Button'
import { useApi } from '../../../../services/api'
import type { ProjectMember } from '../tasks.types'

interface ProjectMembersResponse {
  status: boolean
  statusMessage?: string
  data?: { members: ProjectMember[] }
}

interface ProjectMemberActionResponse {
  status: boolean
  statusMessage?: string
}

interface ProjectMembersPanelProps {
  open: boolean
  projectId: string
  onClose: () => void
}

const panelClass = 'fixed inset-0 z-50 bg-black/30'

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

const ProjectMembersPanel = ({
  open,
  projectId,
  onClose,
}: ProjectMembersPanelProps) => {
  const { GET, POST, PUT, DELETE } = useApi<
    ProjectMembersResponse | ProjectMemberActionResponse
  >()
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    const loadMembers = async () => {
      setError('')
      const response = await GET(
        `projects/${encodeURIComponent(projectId)}/members`,
      )
      if (!active) return
      if (!response?.status || !('data' in response) || !response.data?.members) {
        setError(response?.statusMessage || 'Could not load project members.')
        setHasLoaded(true)
        return
      }
      setMembers(
        response.data.members.map((member) => ({
          ...member,
          isMember: Boolean(member.isMember),
          isOwner: Boolean(member.isOwner),
        })),
      )
      setHasLoaded(true)
    }
    void loadMembers()
    return () => {
      active = false
    }
  }, [GET, open, projectId])

  const visibleMembers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    if (!normalizedSearch) return members
    return members.filter((member) =>
      `${member.name} ${member.role}`.toLowerCase().includes(normalizedSearch),
    )
  }, [members, search])

  const toggleMember = async (member: ProjectMember) => {
    if (busyUserId) return
    setBusyUserId(member.id)
    setError('')
    const response = member.isMember
      ? await DELETE(
          `projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(member.id)}`,
        )
      : await POST(
          `projects/${encodeURIComponent(projectId)}/members`,
          { userId: member.id },
        )

    if (!response?.status) {
      setError(response?.statusMessage || 'Could not update project members.')
    } else {
      setMembers((current) =>
        current.map((item) =>
          item.id === member.id
            ? { ...item, isMember: !member.isMember }
            : item,
        ),
      )
    }
    setBusyUserId(null)
  }

  const makeOwner = async (member: ProjectMember) => {
    if (busyUserId || !member.isMember || member.isOwner) return
    setBusyUserId(member.id)
    setError('')
    const response = await PUT(
      `projects/${encodeURIComponent(projectId)}/owner`,
      { ownerId: member.id },
    )
    if (!response?.status) {
      setError(response?.statusMessage || 'Could not update the project owner.')
    } else {
      setMembers((current) =>
        current.map((item) => ({
          ...item,
          isOwner: item.id === member.id,
          isMember: item.id === member.id ? true : item.isMember,
        })),
      )
    }
    setBusyUserId(null)
  }

  if (!open) return null

  return (
    <div
      className={panelClass}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-members-title"
        className="ml-auto flex h-full w-full max-w-md flex-col bg-app-surface shadow-xl"
      >
        <header className="border-b border-app-border px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="project-members-title"
                className="text-lg font-semibold text-app-text"
              >
                Project members
              </h2>
              <p className="mt-1 text-xs text-app-text-muted">
                Click a person to add or remove them. Changes save instantly.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close project members"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-app-text-muted hover:bg-app-bg hover:text-app-text"
            >
              <CloseOutlined fontSize="small" />
            </button>
          </div>
          <label className="mt-4 flex h-9 items-center gap-2 rounded-md border border-app-border px-2.5 focus-within:border-app-primary-500">
            <SearchOutlined fontSize="small" className="text-app-text-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a workspace member"
              aria-label="Find a workspace member"
              className="min-w-0 flex-1 bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-muted"
            />
          </label>
        </header>

        {error && (
          <p role="alert" className="mx-4 mt-3 rounded-md bg-app-error-soft px-3 py-2 text-xs text-app-error">
            {error}
          </p>
        )}

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
          {!hasLoaded ? (
            <p className="p-5 text-center text-sm text-app-text-muted">
              Loading workspace members...
            </p>
          ) : visibleMembers.length === 0 ? (
            <p className="p-5 text-center text-sm text-app-text-muted">
              {members.length ? 'No members match your search.' : 'No workspace members found.'}
            </p>
          ) : (
            <div className="space-y-1">
              {visibleMembers.map((member) => {
                const busy = busyUserId === member.id
                const cannotRemoveOwner = member.isOwner && member.isMember
                return (
                  <div
                    key={member.id}
                    className="flex items-center gap-2 rounded-lg p-2 transition-colors hover:bg-app-bg"
                  >
                    <button
                      type="button"
                      aria-pressed={member.isMember}
                      disabled={Boolean(busyUserId) || cannotRemoveOwner}
                      onClick={() => void toggleMember(member)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-app-primary-50 text-xs font-semibold text-app-primary-700"
                      >
                        {getInitials(member.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-app-text">
                          {member.name}
                        </span>
                        <span className="block truncate text-xs text-app-text-muted">
                          {member.role || 'Workspace member'}
                        </span>
                      </span>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          member.isMember
                            ? 'bg-app-primary-50 text-app-primary-700'
                            : 'text-app-text-muted'
                        }`}
                      >
                        {busy ? (
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                        ) : member.isMember ? (
                          <CheckOutlined sx={{ fontSize: 17 }} />
                        ) : (
                          <AddOutlined sx={{ fontSize: 19 }} />
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyUserId) || !member.isMember || member.isOwner}
                      onClick={() => void makeOwner(member)}
                      className={`shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors disabled:cursor-default ${
                        member.isOwner
                          ? 'bg-app-primary-50 text-app-primary-700'
                          : 'text-app-text-muted hover:bg-app-surface-muted hover:text-app-text'
                      }`}
                    >
                      {member.isOwner ? 'Owner' : 'Set owner'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <footer className="flex justify-end border-t border-app-border p-3">
          <Button label="Done" variant="outlined" size="sm" onClick={onClose} />
        </footer>
      </aside>
    </div>
  )
}

export default ProjectMembersPanel

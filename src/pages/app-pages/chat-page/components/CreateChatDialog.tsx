import { useMemo, useState } from 'react'
import axios from 'axios'
import { CloseOutlined, GroupsOutlined, SearchOutlined } from '@mui/icons-material'
import type { ChatUser } from '../chat.types'
import ChatAvatar from './ChatAvatar'

interface CreateChatDialogProps {
  open: boolean
  users: ChatUser[]
  onClose: () => void
  onCreate: (name: string, memberIds: number[]) => Promise<void>
}

const CreateChatDialog = ({ open, users, onClose, onCreate }: CreateChatDialogProps) => {
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const visibleUsers = useMemo(
    () =>
      users.filter((user) =>
        `${user.name ?? ''} ${user.email ?? ''}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [query, users],
  )

  if (!open) return null

  const toggleUser = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
    setError('')
  }

  const handleCreate = async () => {
    if (!selectedIds.length) {
      setError('Choose at least one person.')
      return
    }
    if (selectedIds.length > 1 && !name.trim()) {
      setError('Add a name for this group chat.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onCreate(name.trim(), selectedIds)
      setQuery('')
      setName('')
      setSelectedIds([])
    } catch (cause) {
      const message = axios.isAxiosError<{ statusMessage?: string }>(cause)
        ? cause.response?.data?.statusMessage
        : cause instanceof Error
          ? cause.message
          : undefined
      setError(message || 'Unable to start this chat.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-chat-title"
        className="flex h-[min(34rem,90dvh)] w-full max-w-md flex-col overflow-hidden rounded-xl border border-app-border bg-app-surface shadow-xl"
      >
        <header className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-app-primary-50 text-app-primary-700">
              <GroupsOutlined fontSize="small" />
            </span>
            <div>
              <h2 id="create-chat-title" className="text-sm font-semibold text-app-text">
                New chat
              </h2>
              <p className="text-[11px] text-app-text-muted">
                Choose one person for a direct chat, or several for a group.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            disabled={submitting}
            className="flex h-8 w-8 items-center justify-center rounded-full text-app-text-muted hover:bg-app-bg"
          >
            <CloseOutlined fontSize="small" />
          </button>
        </header>

        <div className="space-y-3 px-4 py-3">
          {selectedIds.length > 1 && (
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              placeholder="Group name"
              aria-label="Group name"
              className="h-9 w-full rounded-md border border-app-border bg-app-surface px-3 text-xs text-app-text outline-none focus:border-app-primary-500"
            />
          )}
          <label className="flex h-9 items-center gap-2 rounded-full bg-app-bg px-3 text-app-text-muted">
            <SearchOutlined sx={{ fontSize: 17 }} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find people"
              className="min-w-0 flex-1 bg-transparent text-xs text-app-text outline-none"
            />
          </label>
        </div>

        <div
          aria-label="Workspace users"
          className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"
        >
          {visibleUsers.map((user) => {
            const checked = selectedIds.includes(user.id)
            const userName = user.name?.trim() || user.email || 'Unknown user'
            return (
              <label
                key={user.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-app-bg"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleUser(user.id)}
                  className="h-4 w-4 accent-app-primary-500"
                />
                <ChatAvatar name={userName} availability={user.availability} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-app-text">{userName}</span>
                  <span className="block truncate text-[10px] text-app-text-muted">{user.email}</span>
                </span>
                <span className="text-[10px] capitalize text-app-text-muted">{user.availability}</span>
              </label>
            )
          })}
          {!visibleUsers.length && (
            <p className="px-4 py-8 text-center text-xs text-app-text-muted">No people found.</p>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-app-border px-4 py-3">
          <div className="min-w-0 flex-1">
            {error && <p role="alert" className="text-[11px] text-app-error">{error}</p>}
            {!error && (
              <p className="text-[11px] text-app-text-muted">
                {selectedIds.length ? `${selectedIds.length} selected` : 'Select people to continue'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={submitting || !selectedIds.length}
            className="rounded-full bg-app-primary-500 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Starting…' : selectedIds.length > 1 ? 'Create group' : 'Start chat'}
          </button>
        </footer>
      </section>
    </div>
  )
}

export default CreateChatDialog

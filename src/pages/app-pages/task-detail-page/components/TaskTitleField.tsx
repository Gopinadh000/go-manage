import { useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Check, Close } from '@mui/icons-material'

interface TaskTitleFieldProps {
  value: string
  onSave: (value: string) => Promise<void>
}

const TaskTitleField = ({ value, onSave }: TaskTitleFieldProps) => {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const savingRef = useRef(false)

  const save = async () => {
    if (savingRef.current || !editing) return
    const taskName = draft.trim()
    if (!taskName) {
      setError('Task name is required.')
      return
    }
    if (taskName === value) {
      setEditing(false)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(taskName)
      setEditing(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save task name.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const cancel = () => {
    setDraft(value)
    setError('')
    setEditing(false)
  }

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const nextTarget = event.relatedTarget
    if (nextTarget instanceof Node && containerRef.current?.contains(nextTarget)) return
    void save()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void save()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
    }
  }

  return (
    <div ref={containerRef} className="min-w-0">
      {editing ? (
        <>
          <input
            autoFocus
            aria-label="Task name"
            value={draft}
            maxLength={150}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            disabled={saving}
            className="h-10 w-full min-w-0 rounded-md border border-app-primary-500 bg-app-surface px-2 text-xl font-semibold text-app-text outline-none"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              aria-label="Save task name"
              title="Save"
              disabled={saving}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void save()}
              className="flex h-8 w-8 items-center justify-center rounded border border-app-border bg-app-surface text-app-text-secondary hover:bg-app-bg hover:text-app-primary-500 disabled:opacity-50"
            >
              <Check fontSize="small" />
            </button>
            <button
              type="button"
              aria-label="Cancel task name edit"
              title="Cancel"
              disabled={saving}
              onMouseDown={(event) => event.preventDefault()}
              onClick={cancel}
              className="flex h-8 w-8 items-center justify-center rounded border border-app-border bg-app-surface text-app-text-secondary hover:bg-app-bg hover:text-app-error disabled:opacity-50"
            >
              <Close fontSize="small" />
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          aria-label="Edit task name"
          onClick={() => {
            setDraft(value)
            setError('')
            setEditing(true)
          }}
          className="group block w-full min-w-0 max-w-full rounded px-1 text-left hover:bg-app-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-primary-500"
        >
          <h1 className="truncate text-xl font-semibold leading-8 text-app-text group-hover:text-app-primary-500">
            {value}
          </h1>
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskTitleField

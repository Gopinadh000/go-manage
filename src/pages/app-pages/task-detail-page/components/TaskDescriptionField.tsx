import { useRef, useState, type KeyboardEvent } from 'react'
import TaskDescriptionEditor from '../../tasks-page/components/create-task/fields/TaskDescriptionEditor'
import TaskRichText from './TaskRichText'

interface TaskDescriptionFieldProps {
  value: string
  onSave: (value: string) => Promise<void>
}

const TaskDescriptionField = ({ value, onSave }: TaskDescriptionFieldProps) => {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  const save = async () => {
    if (savingRef.current || !editing) return
    if (draft === value) {
      setEditing(false)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(draft)
      setEditing(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save description.')
      setEditing(false)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void save()
    }
  }

  return (
    <div className="min-w-0">
      {editing ? (
        <div onKeyDown={handleKeyDown} aria-busy={saving}>
          <TaskDescriptionEditor
            value={draft}
            autoFocus
            showLabel={false}
            showFooter={false}
            onChange={setDraft}
            onBlur={() => void save()}
          />
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="Edit description"
          onClick={() => {
            setDraft(value)
            setError('')
            setEditing(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setDraft(value)
              setError('')
              setEditing(true)
            }
          }}
          className="min-h-8 cursor-text rounded px-1 py-1 hover:bg-app-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-primary-500"
        >
          {value.trim()
            ? <TaskRichText value={value} />
            : <span className="text-sm text-app-text-muted">Add a description...</span>}
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskDescriptionField

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Chip } from '@mui/material'
import dayjs from 'dayjs'
import SelectField from '../../../../components/ui/inputs/select-field/SelectField'
import DatePickerField from '../../../../components/ui/inputs/date-picker-field/DatePickerField'

export interface TaskFieldOption {
  value: string
  label: string
}

interface TaskDetailFieldProps {
  label: string
  value: string
  type?: 'text' | 'date' | 'datetime-local' | 'select'
  options?: TaskFieldOption[]
  badge?: boolean
  chips?: boolean
  emptyOptionLabel?: string
  displayLeading?: ReactNode
  onSave: (value: string) => Promise<void>
}

const TaskDetailField = ({
  label,
  value,
  type = 'text',
  options = [],
  badge = false,
  chips = false,
  emptyOptionLabel = 'Not set',
  displayLeading,
  onSave,
}: TaskDetailFieldProps) => {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputId = useId()
  const draftRef = useRef(value)
  const savingRef = useRef(false)

  const updateDraft = (nextValue: string) => {
    draftRef.current = nextValue
    setDraft(nextValue)
  }

  const save = async (nextValue = draftRef.current) => {
    if (savingRef.current || !editing) return
    if (nextValue === value) {
      setEditing(false)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(nextValue)
      setEditing(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save this field.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && type !== 'datetime-local') {
      event.preventDefault()
      void save()
    }
  }

  const displayValue = options.find((option) => option.value === value)?.label || value
  const selectOptions = [
    { value: '', label: emptyOptionLabel },
    ...(draft && !options.some((option) => option.value === draft)
      ? [{ value: draft, label: displayValue || draft }]
      : []),
    ...options.filter((option) => option.value !== ''),
  ]
  const parsedDate = draft ? dayjs(draft) : null
  const dateValue = parsedDate?.isValid() ? parsedDate : null

  return (
    <div className="group min-w-0 py-2">
      <div className="mb-1 text-xs font-medium text-app-text-secondary">{label}</div>
      {editing ? (
        <div className="flex min-w-0 items-center gap-2">
          {displayLeading}
          {type === 'select' ? (
            <SelectField
              name={inputId}
              value={draft}
              options={selectOptions}
              placeholder={emptyOptionLabel}
              autoOpen
              disabled={saving}
              onChange={(event) => {
                const nextValue = String(event.target.value)
                updateDraft(nextValue)
                void save(nextValue)
              }}
            />
          ) : type === 'date' ? (
            <DatePickerField
              id={inputId}
              value={dateValue}
              disabled={saving}
              onChange={(nextDate) => {
                if (nextDate && !nextDate.isValid()) return
                const nextValue = nextDate?.format('YYYY-MM-DD') ?? ''
                updateDraft(nextValue)
                void save(nextValue)
              }}
            />
          ) : (
            <input
              autoFocus
              id={inputId}
              type={type}
              value={draft}
              onChange={(event) => updateDraft(event.target.value)}
              onBlur={() => void save()}
              onKeyDown={handleKeyDown}
              disabled={saving}
              className="h-9 w-full min-w-0 rounded border border-app-primary-500 bg-app-surface px-2 text-sm text-app-text outline-none"
            />
          )}
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Edit ${label}`}
          onClick={() => {
            updateDraft(value)
            setError('')
            setEditing(true)
          }}
          className="flex min-h-8 w-full min-w-0 items-center gap-2 rounded px-1 text-left text-sm text-app-text hover:bg-app-bg hover:text-app-primary-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-primary-500"
          title={displayValue}
        >
          {displayLeading}
          {chips ? (
            <span className="flex min-w-0 flex-wrap gap-1">
              {value.split(',').map((item) => item.trim()).filter(Boolean).map((item) => (
                <Chip
                  key={item}
                  label={item}
                  size="small"
                  className="max-w-full"
                  sx={{
                    height: 24,
                    borderRadius: '4px',
                    backgroundColor: 'var(--app-primary-50)',
                    color: 'var(--app-primary-800)',
                    '& .MuiChip-label': { px: 1, fontSize: '0.75rem' },
                  }}
                />
              ))}
              {!value.trim() && <span className="text-app-text-muted">{emptyOptionLabel}</span>}
            </span>
          ) : (
            <span className="min-w-0 truncate">
              {displayValue ? (
                badge ? (
                  <span className="inline-flex max-w-full items-center truncate rounded-full bg-app-primary-50 px-2.5 py-1 text-xs font-medium text-app-primary-800">
                    {displayValue}
                  </span>
                ) : displayValue
              ) : (
                <span className="text-app-text-muted">{emptyOptionLabel}</span>
              )}
            </span>
          )}
        </button>
      )}
      {error && <p role="alert" className="pt-1 text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskDetailField

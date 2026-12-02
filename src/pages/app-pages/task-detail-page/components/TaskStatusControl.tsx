import { useRef, useState } from 'react'
import { ExpandMore } from '@mui/icons-material'
import { Menu, MenuItem } from '@mui/material'
import type { TaskFieldOption } from './TaskDetailField'

interface TaskStatusControlProps {
  value: string
  options: TaskFieldOption[]
  onSave: (value: string) => Promise<void>
}

const TaskStatusControl = ({ value, options, onSave }: TaskStatusControlProps) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const isOpen = Boolean(anchorEl)
  const statusOptions = options.some((option) => option.value === value)
    ? options
    : value
      ? [{ value, label: value }, ...options]
      : options

  const selectStatus = async (nextValue: string) => {
    setAnchorEl(null)
    if (savingRef.current || nextValue === value) return

    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(nextValue)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update status.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-label="Change task status"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        disabled={saving}
        onClick={(event) => {
          setError('')
          setAnchorEl(event.currentTarget)
        }}
        className="inline-flex h-9 min-w-[140px] items-center justify-between gap-2 rounded border border-app-border bg-app-bg px-3 text-sm font-medium text-app-text transition-colors hover:bg-app-surface-muted disabled:cursor-wait disabled:opacity-60"
      >
        <span className="truncate">{value || 'Set status'}</span>
        <ExpandMore fontSize="small" />
      </button>
      <Menu
        anchorEl={anchorEl}
        open={isOpen}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              minWidth: 180,
              border: '1px solid var(--app-border)',
              backgroundColor: 'var(--app-surface)',
              color: 'var(--app-text)',
            },
          },
        }}
        MenuListProps={{ 'aria-label': 'Task status options' }}
      >
        {statusOptions.length ? statusOptions.map((option) => (
          <MenuItem
            key={option.value}
            selected={option.value === value}
            disabled={saving}
            onClick={() => void selectStatus(option.value)}
          >
            {option.label}
          </MenuItem>
        )) : (
          <MenuItem disabled>No statuses available</MenuItem>
        )}
      </Menu>
      {error && <p role="alert" className="mt-1 text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskStatusControl

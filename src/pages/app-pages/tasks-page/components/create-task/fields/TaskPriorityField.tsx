import { FormControl, MenuItem, Select } from '@mui/material'
import type { SelectChangeEvent } from '@mui/material/Select'
import { KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material'
interface TaskPriorityFieldProps {
  value: string
  error?: string
  onChange: (value: string) => void
}

const priorityOptions = [
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' },
]

const priorityIcon = (priority: string) => {
  if (priority === 'HIGH') return <KeyboardArrowUp fontSize="small" />
  if (priority === 'LOW') return <KeyboardArrowDown fontSize="small" />
  return <span className="text-xs font-bold">=</span>
}

const TaskPriorityField = ({
  value,
  error,
  onChange,
}: TaskPriorityFieldProps) => {
  const handleChange = (event: SelectChangeEvent<string>) => {
    onChange(event.target.value)
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor="taskPriority" className="text-[13px] font-medium text-app-text">
        Priority
      </label>
      <FormControl fullWidth size="small" error={Boolean(error)}>
        <Select
          id="taskPriority"
          value={value}
          onChange={handleChange}
          displayEmpty
          renderValue={(selected) => {
            const priority = priorityOptions.find((item) => item.value === selected)
            if (!priority) return <span className="text-app-text-muted">Select priority</span>
            return (
              <span className="flex items-center gap-2">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full ${
                  priority.value === 'HIGH'
                    ? 'bg-app-error-soft text-app-error'
                    : priority.value === 'LOW'
                      ? 'bg-app-success-soft text-app-success'
                      : 'bg-app-warning-soft text-app-warning'
                }`}>
                  {priorityIcon(priority.value)}
                </span>
                <span>{priority.label}</span>
              </span>
            )
          }}
          sx={{
            borderRadius: '4px',
            color: 'var(--app-text)',
            backgroundColor: 'var(--app-surface)',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: error ? 'var(--app-error)' : 'var(--app-border)',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: error ? 'var(--app-error)' : 'var(--app-border-strong)',
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: 'var(--app-primary-500)',
            },
            '& .MuiSelect-select': { py: 1.2 },
          }}
          MenuProps={{
            slotProps: {
              paper: {
                sx: {
                  backgroundColor: 'var(--app-surface)',
                  color: 'var(--app-text)',
                  border: '1px solid var(--app-border)',
                },
              },
            },
          }}
        >
          {priorityOptions.map((priority) => (
            <MenuItem key={priority.value} value={priority.value}>
              <span className="flex items-center gap-2">
                {priorityIcon(priority.value)}
                {priority.label}
              </span>
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {error && <p role="alert" className="text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskPriorityField

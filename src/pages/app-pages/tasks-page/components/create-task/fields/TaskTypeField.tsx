import { FormControl, MenuItem, Select } from '@mui/material'
import type { SelectChangeEvent } from '@mui/material/Select'
import { BugReportOutlined, FeaturedPlayListOutlined } from '@mui/icons-material'

interface TaskTypeFieldProps {
  value: string
  error?: string
  onChange: (value: string) => void
}

const taskTypeOptions = [
  { label: 'Feature', value: 'FEATURE' },
  { label: 'Bug', value: 'BUG' },
  { label: 'Story', value: 'STORY' },
  { label: 'Epic', value: 'EPIC' },
]

const TaskTypeField = ({ value, error, onChange }: TaskTypeFieldProps) => {
  const handleChange = (event: SelectChangeEvent<string>) => {
    onChange(event.target.value)
  }
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor="taskType" className="text-[13px] font-medium text-app-text">
        Task type
      </label>
      <FormControl fullWidth size="small" error={Boolean(error)}>
        <Select
          id="taskType"
          value={value}
          onChange={handleChange}
          displayEmpty
          renderValue={(selected) => {
            const taskType = taskTypeOptions.find((item) => item.value === selected)
            if (!taskType) return <span className="text-app-text-muted">Select task type</span>
            return (
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-app-primary-50 text-app-primary-500">
                  {taskType.value === 'BUG'
                    ? <BugReportOutlined sx={{ fontSize: 14 }} />
                    : <FeaturedPlayListOutlined sx={{ fontSize: 14 }} />}
                </span>
                {taskType.label}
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
          {taskTypeOptions.map((taskType) => (
            <MenuItem key={taskType.value} value={taskType.value}>
              <span className="flex items-center gap-2">
                {taskType.value === 'BUG'
                  ? <BugReportOutlined fontSize="small" />
                  : <FeaturedPlayListOutlined fontSize="small" />}
                {taskType.label}
              </span>
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {error && <p role="alert" className="text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskTypeField

import { FormControl, MenuItem, Select } from '@mui/material'
import type { SelectChangeEvent } from '@mui/material/Select'
import { FolderOutlined } from '@mui/icons-material'
import type { TaskProjectOption } from '../create-task.types'

interface TaskProjectFieldProps {
  value: string
  projects: TaskProjectOption[]
  loading: boolean
  error?: string
  disabled?: boolean
  onChange: (projectId: string) => void
}

const TaskProjectField = ({
  value,
  projects,
  loading,
  error,
  disabled = false,
  onChange,
}: TaskProjectFieldProps) => {
  const handleChange = (event: SelectChangeEvent<string>) => {
    onChange(event.target.value)
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor="taskProject" className="text-[13px] font-medium text-app-text">
        Project
      </label>
      <FormControl fullWidth size="small" error={Boolean(error)}>
        <Select
          id="taskProject"
          value={value}
          onChange={handleChange}
          displayEmpty
          disabled={disabled || loading}
          renderValue={(selected) => {
            const project = projects.find((item) => item.id === selected)
            if (!project) {
              return (
                <span className="text-app-text-muted">
                  {loading ? 'Loading projects...' : 'Select a project'}
                </span>
              )
            }
            return (
              <span className="flex min-w-0 items-center gap-2">
                <FolderOutlined fontSize="small" className="shrink-0 text-app-text-muted" />
                <span className="truncate">{project.name}</span>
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
                  maxHeight: 280,
                  backgroundColor: 'var(--app-surface)',
                  color: 'var(--app-text)',
                  border: '1px solid var(--app-border)',
                },
              },
            },
          }}
        >
          {projects.length > 0 ? (
            projects.map((project) => (
              <MenuItem key={project.id} value={project.id}>
                <span className="flex min-w-0 items-center gap-2">
                  <FolderOutlined fontSize="small" className="shrink-0 text-app-text-muted" />
                  <span className="truncate">{project.name}</span>
                </span>
              </MenuItem>
            ))
          ) : (
            <MenuItem disabled value="">
              {loading ? 'Loading projects...' : 'No projects available'}
            </MenuItem>
          )}
        </Select>
      </FormControl>
      {error && <p role="alert" className="text-xs text-app-error">{error}</p>}
    </div>
  )
}

export default TaskProjectField

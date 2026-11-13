import { Avatar, FormControl, MenuItem, Select } from '@mui/material'
import type { SelectChangeEvent } from '@mui/material/Select'
import type { TaskAssignee } from '../create-task.types'

interface TaskAssigneeFieldProps {
  value: string
  assignees: TaskAssignee[]
  loading: boolean
  error?: string
  onChange: (assigneeId: string) => void
}

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

const AssigneeAvatar = ({ assignee }: { assignee: TaskAssignee }) => (
  <Avatar
    src={assignee.avatarUrl}
    alt=""
    sx={{
      width: 30,
      height: 30,
      fontSize: '0.7rem',
      bgcolor: 'var(--app-primary-50)',
      color: 'var(--app-primary-800)',
    }}
  >
    {getInitials(assignee.name)}
  </Avatar>
)

const TaskAssigneeField = ({
  value,
  assignees,
  loading,
  error,
  onChange,
}: TaskAssigneeFieldProps) => {
  const selectedAssignee = assignees.find((assignee) => assignee.id === value)

  const handleChange = (event: SelectChangeEvent<string>) => {
    onChange(event.target.value)
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor="taskAssignee" className="text-[13px] font-medium text-app-text">
        Assignee
      </label>
      <FormControl fullWidth size="small" error={Boolean(error)}>
        <Select
          id="taskAssignee"
          value={value}
          onChange={handleChange}
          displayEmpty
          disabled={loading || assignees.length === 0}
          renderValue={(selected) => {
            if (!selected || !selectedAssignee) {
              return (
                <span className="text-app-text-muted">
                  {loading ? 'Loading people...' : 'Select an assignee'}
                </span>
              )
            }

            return (
              <span className="flex min-w-0 items-center gap-2">
                <AssigneeAvatar assignee={selectedAssignee} />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{selectedAssignee.name}</span>
                  {selectedAssignee.role && (
                    <span className="block truncate text-[10px] leading-3 text-app-text-muted">
                      {selectedAssignee.role}
                    </span>
                  )}
                </span>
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
            '& .MuiSelect-select': {
              display: 'flex',
              alignItems: 'center',
              minHeight: '40px',
              boxSizing: 'border-box',
              py: 0.5,
            },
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
          {assignees.length > 0 ? (
            assignees.map((assignee) => (
              <MenuItem key={assignee.id} value={assignee.id}>
                <span className="flex min-w-0 items-center gap-2">
                  <AssigneeAvatar assignee={assignee} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{assignee.name}</span>
                    {assignee.role && (
                      <span className="block truncate text-xs text-app-text-muted">
                        {assignee.role}
                      </span>
                    )}
                  </span>
                </span>
              </MenuItem>
            ))
          ) : (
            <MenuItem disabled value="">
              {loading ? 'Loading people...' : 'No assignees available'}
            </MenuItem>
          )}
        </Select>
      </FormControl>
      {error ? (
        <p role="alert" className="text-xs text-app-error">{error}</p>
      ) : null}
    </div>
  )
}

export default TaskAssigneeField

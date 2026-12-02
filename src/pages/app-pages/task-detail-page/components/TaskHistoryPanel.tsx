import { Avatar } from '@mui/material'
import { ArrowForward } from '@mui/icons-material'
import { useGetTaskHistoryQuery } from '../../../../services/redux/api/tasks.api'
import type { TaskHistoryEntry } from '../task-detail.types'
import { getApiErrorMessage, getItemsFromResponse, getPersonName } from '../task-detail.utils'

const getEntryTitle = (entry: TaskHistoryEntry) => {
  if (entry.description || entry.message) return entry.description ?? entry.message
  if (entry.actionType === 'TASK_CREATED') return 'created this task'
  if (entry.actionType === 'COMMENT_ADDED') return 'added a comment'
  if (entry.fieldName) {
    const fieldName = entry.fieldName === 'taskName' ? 'Summary' : entry.fieldName
    return `updated the ${fieldName}`
  }
  return entry.action ?? 'Task updated'
}

const getEntryChange = (entry: TaskHistoryEntry) => {
  if (entry.actionType === 'COMMENT_ADDED') return entry.newValue
  if (!entry.fieldName || (!entry.oldValue && !entry.newValue)) return ''
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <span className="min-w-0 break-words">{entry.oldValue || 'None'}</span>
      <ArrowForward fontSize="inherit" />
      <span className="min-w-0 break-words">{entry.newValue || 'None'}</span>
    </span>
  )
}

interface TaskHistoryPanelProps {
  taskId: string
  includeComments?: boolean
}

const TaskHistoryPanel = ({ taskId, includeComments = false }: TaskHistoryPanelProps) => {
  const { data, error, isLoading } = useGetTaskHistoryQuery(taskId)
  const entries = getItemsFromResponse(data).filter(
    (entry) => includeComments || entry.actionType !== 'COMMENT_ADDED',
  )

  if (isLoading) return <p className="text-sm text-app-text-muted">Loading history...</p>
  if (error) {
    return <p role="alert" className="text-sm text-app-error">{getApiErrorMessage(error)}</p>
  }
  if (!entries.length) {
    return <p className="text-sm text-app-text-muted">No activity recorded yet.</p>
  }

  return (
    <ol className="space-y-3">
      {entries.map((entry, index) => {
        const actor = entry.actor ?? entry.user
        const name = getPersonName(actor) || 'User'
        const avatarUrl = typeof actor === 'object' ? actor.avatarUrl : undefined
        const change = getEntryChange(entry)

        return (
          <li
            key={entry.id ?? `${entry.createdAt ?? 'activity'}-${index}`}
            className="flex min-w-0 gap-3 rounded-md border border-app-border bg-app-surface px-3 py-3"
          >
            <Avatar src={avatarUrl} alt="" sx={{ width: 32, height: 32, fontSize: 12 }}>
              {name.slice(0, 1).toUpperCase()}
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-app-text">
                <span className="font-semibold">{name}</span>{' '}
                <span>{getEntryTitle(entry)}</span>
              </p>
              {entry.createdAt && (
                <time className="mt-1 block text-xs text-app-text-muted">
                  {new Date(entry.createdAt).toLocaleString()}
                </time>
              )}
              {change && (
                <div className="mt-2 text-sm text-app-text-secondary">{change}</div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default TaskHistoryPanel

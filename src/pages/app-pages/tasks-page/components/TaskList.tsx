import { useNavigate } from 'react-router'
import DataTable from '../../../../components/ui/data-table/DataTable'
import type { WorkspaceMode } from '../tasks.types'
import { taskDescriptionToPlainText } from '../task-description.utils'

const TaskList = ({
  mode,
  projectId,
  refreshKey,
}: {
  mode: WorkspaceMode
  projectId?: string
  refreshKey?: string | number
}) => {
  const navigate = useNavigate()
  const isProjectMode = mode === 'project'
  const params = new URLSearchParams()
  if (isProjectMode && projectId) params.set('projectId', projectId)
  if (!isProjectMode) params.set('assignedToMe', 'true')

  return (
    <DataTable
      rowKey="taskId"
      refreshKey={`${projectId ?? 'my-tasks'}-${refreshKey ?? ''}`}
      tableUrlConfig={{
        pageName: '/tasks',
        payloadParams: params.toString(),
      }}
      customCells={[
        {
          fieldName: 'taskDescription',
          cell: (value) => {
            const description = typeof value === 'string'
              ? taskDescriptionToPlainText(value)
              : ''
            return (
              <span
                className="block max-w-[320px] whitespace-normal break-words"
                title={description}
              >
                {description}
              </span>
            )
          },
        },
      ]}
      onRowClick={(row) => {
        const taskId = row.taskId
        if (typeof taskId === 'string' || typeof taskId === 'number') {
          navigate(`/tasks/${encodeURIComponent(String(taskId))}`, {
            state: { source: isProjectMode ? 'project-tasks' : 'my-tasks' },
          })
        }
      }}
    />
  )
}

export default TaskList

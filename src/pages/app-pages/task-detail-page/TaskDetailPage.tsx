import { useMemo } from 'react'
import { ArrowBack, CalendarTodayOutlined, FolderOutlined } from '@mui/icons-material'
import { Avatar } from '@mui/material'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  useGetTaskQuery,
  useGetTaskUsersQuery,
  useUpdateTaskMutation,
} from '../../../services/redux/api/tasks.api'
import Tabs from '../../../components/ui/tabs/Tabs'
import TaskDetailField, { type TaskFieldOption } from './components/TaskDetailField'
import TaskTitleField from './components/TaskTitleField'
import TaskDescriptionField from './components/TaskDescriptionField'
import TaskDetailAccordion from './components/TaskDetailAccordion'
import TaskStatusControl from './components/TaskStatusControl'
import TaskSubtasks from './components/TaskSubtasks'
import TaskCommentsPanel from './components/TaskCommentsPanel'
import TaskHistoryPanel from './components/TaskHistoryPanel'
import type { TaskDetail, TaskPerson } from './task-detail.types'
import {
  getApiErrorMessage,
  getPersonName,
  getTaskFromResponse,
} from './task-detail.utils'

const activityTabs = [
  { id: 'all', key: 'all', label: 'All' },
  { id: 'comments', key: 'comments', label: 'Comments' },
  { id: 'history', key: 'history', label: 'History' },
]

const getDateValue = (value?: string, includeTime = false) => {
  if (!value) return ''
  if (!includeTime && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  if (includeTime && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return value.slice(0, 16)
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, includeTime ? 16 : 10)
  const localDate = includeTime
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    : date
  return localDate.toISOString().slice(0, includeTime ? 16 : 10)
}

const getString = (value: unknown) => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return ''
}

const getPersonId = (person: string | TaskPerson | null | undefined) => {
  if (!person || typeof person !== 'object') return ''
  return getString(person.id ?? person.userid)
}

const TaskDetailPage = () => {
  const { taskId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationState = location.state as { source?: string } | null
  const listLabel = navigationState?.source === 'my-tasks' ? 'My Tasks' : 'Projects'
  const listPath = navigationState?.source === 'my-tasks' ? '/tasks' : '/projects'
  const [searchParams] = useSearchParams()
  const selectedActivityTab = searchParams.get('activity')
  const activeActivityTab = activityTabs.some((tab) => tab.key === selectedActivityTab)
    ? selectedActivityTab
    : 'all'
  const { data, error, isLoading } = useGetTaskQuery(taskId, { skip: !taskId })
  const { data: usersResponse, error: usersError } = useGetTaskUsersQuery()
  const [updateTask] = useUpdateTaskMutation()

  const task = useMemo(() => getTaskFromResponse(data), [data])
  const users = usersResponse?.data?.items ?? []
  const userOptions: TaskFieldOption[] = users.map((user) => ({
    value: String(user.userid),
    label: `${user.firstName} ${user.lastName}`.trim(),
  }))

  const saveField = async (changes: Partial<TaskDetail> & Record<string, unknown>) => {
    const response = await updateTask({ taskId, changes }).unwrap()
    if (response.status === false) {
      throw new Error(response.statusMessage || 'Unable to update task.')
    }
  }

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-sm text-app-text-muted">Loading task...</div>
  }
  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p role="alert" className="text-sm text-app-error">{getApiErrorMessage(error)}</p>
        <button type="button" onClick={() => navigate(-1)} className="text-sm text-app-primary-500 hover:underline">
          Go back
        </button>
      </div>
    )
  }
  if (!task) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-app-text-muted">{data?.statusMessage || 'Task details were not returned.'}</p>
        <button type="button" onClick={() => navigate(-1)} className="text-sm text-app-primary-500 hover:underline">
          Go back
        </button>
      </div>
    )
  }

  const taskName = getString(task.taskName) || taskId
  const description = task.description ?? task.taskDescription
  const currentAssigneeId = getString(task.assigneeId) || getPersonId(task.assignee)
  const currentReporterId = getString(task.reporterId) || getPersonId(task.reporter)
  const currentAssignee = getPersonName(task.assignee) ||
    userOptions.find((option) => option.value === currentAssigneeId)?.label || ''
  const currentReporter = getPersonName(task.reporter) ||
    userOptions.find((option) => option.value === currentReporterId)?.label || ''
  const labels = Array.isArray(task.labels) ? task.labels.join(', ') : getString(task.labels)
  const dueField = Object.prototype.hasOwnProperty.call(task, 'dueDate') ? 'dueDate' : 'endDate'
  const extraFields = task.extraFields && typeof task.extraFields === 'object'
    ? Object.entries(task.extraFields)
    : []

  const updateTextField = (field: string) => (value: string) =>
    saveField({ [field]: value })

  const updateLabels = (value: string) =>
    saveField({ labels: value.split(',').map((label) => label.trim()).filter(Boolean) })

  const updateExtraField = (field: string) => (value: string) =>
    saveField({
      extraFields: {
        ...task.extraFields,
        [field]: value,
      },
    })

  const assigneeOptions = [...userOptions]
  if (currentAssigneeId && !assigneeOptions.some((option) => option.value === currentAssigneeId)) {
    assigneeOptions.push({ value: currentAssigneeId, label: currentAssignee || currentAssigneeId })
  }
  const reporterOptions = [...userOptions]
  if (currentReporterId && !reporterOptions.some((option) => option.value === currentReporterId)) {
    reporterOptions.push({ value: currentReporterId, label: currentReporter || currentReporterId })
  }
  const selectedAssignee = users.find((user) => String(user.userid) === currentAssigneeId)
  const avatarPerson = task.assignee && typeof task.assignee === 'object'
    ? task.assignee as TaskPerson
    : undefined
  const dueDate = getString(task[dueField])
  const dueDateLabel = dueDate
    ? new Date(`${dueDate.slice(0, 10)}T00:00:00`).toLocaleDateString()
    : 'No due date'
  const statusLabel = getString(task.status)
  const statusOptions = (task.statusOptions ?? []).map((value) => ({ value, label: value }))
  const priorityOptions = (task.priorityOptions ?? []).map((value) => ({ value, label: value }))

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-app-surface">
      <div className="grid h-full min-h-0 w-full grid-cols-1 grid-rows-[minmax(0,1.35fr)_minmax(0,1fr)] desktop:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.85fr)] desktop:grid-rows-1">
        <main className="custom-scrollbar min-h-0 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 tablet:px-6">
        <nav aria-label="Breadcrumb" className="flex h-12 items-center gap-2 border-b border-app-border text-xs text-app-text-muted">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
            className="mr-1 flex h-7 w-7 items-center justify-center rounded hover:bg-app-bg hover:text-app-text"
          >
            <ArrowBack fontSize="small" />
          </button>
          <Link to={listPath} className="hover:text-app-primary-500">{listLabel}</Link>
          <span>/</span>
          {task.projectName && task.projectId ? (
            <Link
              to={`/projects/${encodeURIComponent(String(task.projectId))}/tasks`}
              className="max-w-[200px] truncate hover:text-app-primary-500"
            >
              {task.projectName}
            </Link>
          ) : (
            <span className="max-w-[200px] truncate">{task.projectName || 'Tasks'}</span>
          )}
          <span>/</span>
          <span className="text-app-text-secondary">{task.taskKey || taskId}</span>
        </nav>

            <header className="pb-3 pt-4">
              <TaskTitleField value={taskName} onSave={updateTextField('taskName')} />
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-app-text-muted">
                {task.projectName && (
                  <span className="inline-flex items-center gap-1.5">
                    <FolderOutlined fontSize="inherit" />
                    {task.projectName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarTodayOutlined fontSize="inherit" />
                  {dueDate ? `Due ${dueDateLabel}` : dueDateLabel}
                </span>
                {task.priority && <span>{getString(task.priority)}</span>}
              </div>
            </header>

            <div className="space-y-6 pt-3">
              <section>
                <h2 className="mb-2 text-sm font-semibold text-app-text">Description</h2>
                <TaskDescriptionField
                  value={description ?? ''}
                  onSave={(value) => saveField({ description: value })}
                />
              </section>

              <TaskSubtasks subtasks={task.subtasks ?? []} />

              <section className="border-t border-app-border pt-5">
                <div className="flex flex-col items-start gap-3">
                  <h2 className="text-sm font-semibold text-app-text">Activity</h2>
                  <Tabs
                    tabs={activityTabs}
                    defaultTab="all"
                    urlParam="activity"
                    variant="segmented"
                  />
                </div>
                <div className="pt-4">
                  {activeActivityTab === 'all' && (
                    <TaskHistoryPanel taskId={taskId} includeComments />
                  )}
                  {activeActivityTab === 'comments' && <TaskCommentsPanel taskId={taskId} />}
                  {activeActivityTab === 'history' && <TaskHistoryPanel taskId={taskId} />}
                </div>
              </section>
            </div>
        </main>

          <aside className="custom-scrollbar  min-h-0 min-w-0 space-y-2 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 tablet:px-6">
            <TaskStatusControl
              value={statusLabel}
              options={statusOptions}
              onSave={updateTextField('status')}
            />
            <TaskDetailAccordion title="Details">
              <TaskDetailField
                label="Priority"
                value={getString(task.priority)}
                type="select"
                options={priorityOptions}
                badge
                emptyOptionLabel="None"
                onSave={updateTextField('priority')}
              />
              <TaskDetailField
                label="Assignee"
                value={currentAssigneeId}
                type="select"
                options={assigneeOptions}
                emptyOptionLabel="Unassigned"
                displayLeading={
                  <Avatar
                    src={avatarPerson?.avatarUrl ?? selectedAssignee?.avatarUrl}
                    alt=""
                    sx={{ width: 24, height: 24, fontSize: 10 }}
                  >
                    {currentAssignee.slice(0, 1).toUpperCase()}
                  </Avatar>
                }
                onSave={updateTextField('assigneeId')}
              />
              {usersResponse?.status === false && (
                <p role="alert" className="text-xs text-app-error">
                  {usersResponse.statusMessage || 'Unable to load people for assignment.'}
                </p>
              )}
              {usersError && (
                <p role="alert" className="text-xs text-app-error">
                  {getApiErrorMessage(usersError)}
                </p>
              )}
              <TaskDetailField
                label="Reporter"
                value={currentReporterId}
                type="select"
                options={reporterOptions}
                emptyOptionLabel="Unassigned"
                onSave={updateTextField('reporterId')}
              />
             
              
            
              <TaskDetailField
                label="Due date"
                value={getDateValue(dueDate)}
                type="date"
                onSave={updateTextField(dueField)}
              />
               <TaskDetailField
                label="Labels"
                value={labels}
                chips
                onSave={updateLabels}
              />
             
                <TaskDetailField
                label="Updated"
                value={getDateValue(task.updatedAt, true)}
                type="datetime-local"
                onSave={updateTextField('updatedAt')}
              />
               <TaskDetailField
                label="Created"
                value={getDateValue(task.createdAt, true)}
                type="datetime-local"
                onSave={updateTextField('createdAt')}
              />
            </TaskDetailAccordion>

            {extraFields.length > 0 && (
              <TaskDetailAccordion title="Additional information">
                {extraFields.map(([field, value]) => (
                  <TaskDetailField
                    key={field}
                    label={field}
                    value={value === null ? '' : String(value)}
                    onSave={updateExtraField(field)}
                  />
                ))}
              </TaskDetailAccordion>
            )}
          </aside>
      </div>
    </div>
  )
}

export default TaskDetailPage

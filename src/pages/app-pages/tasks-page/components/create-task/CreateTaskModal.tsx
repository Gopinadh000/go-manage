import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Dayjs } from 'dayjs'
import {
  AddTaskOutlined,
  Close,
  ExpandMore,
  LightbulbOutlined,
} from '@mui/icons-material'
import dayjs from 'dayjs'
import APPModal from '../../../../../components/ui/modal/Modal'
import Button from '../../../../../components/ui/button/Button'
import { useApi } from '../../../../../services/api'
import { useTaskState } from '../../../../../services/redux/hooks/useTaskState'
import { resetCreateDraft, setCreateDraftField } from '../../../../../services/redux/slices/tasks.slice'
import { useCreateTaskMutation } from '../../../../../services/redux/api/tasks.api'
import TaskAssigneeField from './fields/TaskAssigneeField'
import TaskDateField from './fields/TaskDateField'
import TaskDescriptionEditor from './fields/TaskDescriptionEditor'
import TaskNameField from './fields/TaskNameField'
import TaskPriorityField from './fields/TaskPriorityField'
import TaskProjectField from './fields/TaskProjectField'
import TaskTypeField from './fields/TaskTypeField'
import TaskSummaryPanel from './TaskSummaryPanel'
import type {
  CreateTaskFormValues,
  CreateTaskPayload,
  ProjectsTableResponse,
  TaskAssignee,
  TaskProjectOption,
  UsersTableResponse,
} from './create-task.types'

interface CreateTaskModalProps {
  open: boolean
  onClose: () => void
  onCreated?: () => void
  projectId?: string
  projectName?: string
}

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data !== null && 'statusMessage' in data) {
      return String(data.statusMessage)
    }
  }
  return 'Unable to create task.'
}

const CreateTaskModal = ({
  open,
  onClose,
  onCreated,
  projectId,
  projectName,
}: CreateTaskModalProps) => {
  const { state, dispatch } = useTaskState()
  const form: CreateTaskFormValues = {
    ...state.createDraft,
    projectId: projectId ?? state.createDraft.projectId,
  }
  const { GET: getUsers, loading: isLoadingAssignees } = useApi<UsersTableResponse>()
  const { GET: getProjects, loading: isLoadingProjects } = useApi<ProjectsTableResponse>()
  const [createTask, { isLoading: isSubmitting }] = useCreateTaskMutation()
  const formRef = useRef<HTMLFormElement>(null)
  const [assignees, setAssignees] = useState<TaskAssignee[]>([])
  const [projects, setProjects] = useState<TaskProjectOption[]>([])
  const [assigneeError, setAssigneeError] = useState('')
  const [projectError, setProjectError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CreateTaskFormValues, string>>
  >({})
  const [submitError, setSubmitError] = useState('')
  const [showAdditionalOptions, setShowAdditionalOptions] = useState(false)

  useEffect(() => {
    if (!open) return

    let cancelled = false
    const loadOptions = async () => {
      const [usersResponse, projectsResponse] = await Promise.all([
        getUsers('/users/table?page=1&pageSize=100'),
        projectId ? Promise.resolve(null) : getProjects('/projects/table?page=1&pageSize=100'),
      ])
      if (cancelled) return

      if (!usersResponse?.status) {
        setAssignees([])
        setAssigneeError(usersResponse?.statusMessage || 'Unable to load assignees.')
      } else {
        setAssignees(
          (usersResponse.data?.items ?? []).map((user) => ({
            id: String(user.userid),
            name: `${user.firstName} ${user.lastName}`.trim(),
            role: typeof user.role === 'string' ? user.role : user.role?.label,
            avatarUrl: user.avatarUrl,
          })),
        )
      }

      if (!projectId) {
        if (!projectsResponse?.status) {
          setProjects([])
          setProjectError(projectsResponse?.statusMessage || 'Unable to load projects.')
        } else {
          setProjects(
            (projectsResponse.data?.items ?? []).map((project) => ({
              id: String(project.projectid),
              name: project.projectName,
            })),
          )
        }
      } else {
        setProjects([{ id: projectId, name: projectName || 'Current project' }])
      }
    }

    void loadOptions()
    return () => {
      cancelled = true
    }
  }, [getProjects, getUsers, open, projectId, projectName])

  const handleClose = () => {
    if (isSubmitting) return
    dispatch(resetCreateDraft(projectId))
    setFieldErrors({})
    setSubmitError('')
    setAssigneeError('')
    setProjectError('')
    setShowAdditionalOptions(false)
    onClose()
  }

  const updateForm = (field: keyof CreateTaskFormValues, value: string) => {
    dispatch(setCreateDraftField({ field, value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    setSubmitError('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.taskName.trim()) {
      setFieldErrors({ taskName: 'Task name is required.' })
      return
    }

    if (
      form.startDate &&
      form.endDate &&
      dayjs(form.endDate).isBefore(dayjs(form.startDate), 'day')
    ) {
      setFieldErrors({ endDate: 'End date must be on or after the start date.' })
      return
    }

    const payload: CreateTaskPayload = {
      taskName: form.taskName.trim(),
      ...(form.description && { description: form.description }),
      ...(form.priority && { priority: form.priority }),
      ...(form.taskType && { taskType: form.taskType }),
      ...(form.assigneeId && { assigneeId: form.assigneeId }),
      ...(form.startDate && { startDate: form.startDate }),
      ...(form.endDate && { endDate: form.endDate }),
      ...(form.projectId && { projectId: form.projectId }),
    }

    setFieldErrors({})
    setSubmitError('')
    try {
      const response = await createTask(payload).unwrap()
      if (!response.status) {
        throw new Error(response.statusMessage || 'Unable to create task.')
      }
      onCreated?.()
      dispatch(resetCreateDraft(projectId))
      setShowAdditionalOptions(false)
      onClose()
    } catch (error) {
      setSubmitError(getErrorMessage(error))
    }
  }

  const updateDate = (field: 'startDate' | 'endDate', value: Dayjs | null) => {
    updateForm(field, value?.format('YYYY-MM-DD') ?? '')
    if (
      field === 'startDate' &&
      value &&
      form.endDate &&
      dayjs(form.endDate).isBefore(value, 'day')
    ) {
      updateForm('endDate', value.format('YYYY-MM-DD'))
    }
  }

  const selectedAssignee = assignees.find((assignee) => assignee.id === form.assigneeId)
  const selectedProject =
    projects.find((project) => project.id === form.projectId) ??
    (projectId ? { id: projectId, name: projectName || 'Current project' } : undefined)

  return (
    <APPModal
      open={open}
      onClose={handleClose}
      modalType="center"
      size="taskCreate"
      bodyClassName="min-h-0 flex-1 overflow-hidden bg-app-surface text-app-text"
      headerComponent={
        <header className="flex h-[62px] shrink-0 items-center justify-between border-b border-app-border px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-app-primary-50 text-app-primary-500">
              <AddTaskOutlined />
            </span>
            <div className="min-w-0">
              <h1 id="transition-modal-title" className="text-base font-semibold text-app-text">
                Create Task
              </h1>
              <p className="truncate text-xs text-app-text-muted">
                {selectedProject?.name
                  ? `Add a new task to ${selectedProject.name}`
                  : 'Add a new task to your project'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close create task"
            onClick={handleClose}
            disabled={isSubmitting}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-app-text-muted transition-colors hover:bg-app-bg hover:text-app-text disabled:opacity-50"
          >
            <Close fontSize="small" />
          </button>
        </header>
      }
      footerComponent={
        <div className="flex w-full justify-end gap-2">
          <Button
            label="Cancel"
            variant="outlined"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting}
          />
          <Button
            label={isSubmitting ? 'Creating...' : 'Create Task'}
            size="sm"
            startIcon={<AddTaskOutlined fontSize="small" />}
            onClick={() => formRef.current?.requestSubmit()}
            disabled={isSubmitting}
          />
        </div>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-1 laptop:grid-cols-[minmax(0,1.8fr)_minmax(270px,0.9fr)]">
        <div className="custom-scrollbar min-h-0 overflow-y-auto px-5 py-4 tablet:px-6">
          {submitError && (
            <p role="alert" className="mb-4 rounded-md bg-app-error-soft p-3 text-sm text-app-error">
              {submitError}
            </p>
          )}
          {(assigneeError || projectError) && (
            <p role="alert" className="mb-4 rounded-md bg-app-error-soft p-3 text-sm text-app-error">
              {[assigneeError, projectError].filter(Boolean).join(' ')}
            </p>
          )}
          <form
            ref={formRef}
            id="create-task-form"
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            <TaskNameField
              value={form.taskName}
              error={fieldErrors.taskName}
              onChange={(value) => updateForm('taskName', value)}
            />
            <TaskDescriptionEditor
              value={form.description}
              onChange={(value) => updateForm('description', value)}
            />
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <TaskPriorityField
                value={form.priority}
                onChange={(value) => updateForm('priority', value)}
              />
              <TaskTypeField
                value={form.taskType}
                onChange={(value) => updateForm('taskType', value)}
              />
            </div>
            <TaskAssigneeField
              value={form.assigneeId}
              assignees={assignees}
              loading={isLoadingAssignees}
              onChange={(value) => updateForm('assigneeId', value)}
            />
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <TaskDateField
                label="Start date"
                name="taskStartDate"
                value={form.startDate ? dayjs(form.startDate) : null}
                onChange={(value) => updateDate('startDate', value)}
              />
              <TaskDateField
                label="End date"
                name="taskEndDate"
                value={form.endDate ? dayjs(form.endDate) : null}
                minDate={form.startDate ? dayjs(form.startDate) : undefined}
                error={fieldErrors.endDate}
                onChange={(value) => updateDate('endDate', value)}
              />
            </div>
            <TaskProjectField
              value={form.projectId}
              projects={projects}
              loading={isLoadingProjects}
              disabled={Boolean(projectId)}
              onChange={(value) => updateForm('projectId', value)}
            />
            <div className="border-t border-app-border pt-2">
              <button
                type="button"
                aria-expanded={showAdditionalOptions}
                onClick={() => setShowAdditionalOptions((visible) => !visible)}
                className="flex items-center gap-2 py-2 text-xs font-medium text-app-primary-500 hover:text-app-primary-800"
              >
                <ExpandMore
                  fontSize="small"
                  className={`transition-transform ${showAdditionalOptions ? 'rotate-180' : ''}`}
                />
                Additional Options
              </button>
              {showAdditionalOptions && (
                <div className="mt-1 rounded-md bg-app-bg px-3 py-3">
                  <p className="flex items-start gap-2 text-xs leading-5 text-app-text-secondary">
                    <LightbulbOutlined fontSize="small" className="mt-0.5 shrink-0 text-app-primary-500" />
                    Labels, attachments, and subtasks can be added after the task is created.
                  </p>
                </div>
              )}
            </div>
          </form>
        </div>
        <TaskSummaryPanel
          form={form}
          assignee={selectedAssignee}
          project={selectedProject}
        />
      </div>
    </APPModal>
  )
}

export default CreateTaskModal

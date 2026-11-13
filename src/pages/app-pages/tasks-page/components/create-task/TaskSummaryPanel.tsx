import type { ReactNode } from 'react'
import {
  AssignmentOutlined,
  CalendarMonthOutlined,
  FolderOutlined,
  LightbulbOutlined,
  PersonOutlined,
  PriorityHigh,
  SubjectOutlined,
  TaskAltOutlined,
} from '@mui/icons-material'
import { Avatar } from '@mui/material'
import dayjs from 'dayjs'
import type { CreateTaskFormValues, TaskAssignee, TaskProjectOption } from './create-task.types'

interface TaskSummaryPanelProps {
  form: CreateTaskFormValues
  assignee?: TaskAssignee
  project?: TaskProjectOption
}

const SummaryRow = ({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) => (
  <div className="flex gap-3 border-b border-app-border py-3 last:border-b-0">
    <span className="mt-0.5 text-app-text-muted">{icon}</span>
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-app-text-muted">{label}</p>
      <p className="mt-1 break-words text-xs text-app-text">{value}</p>
    </div>
  </div>
)

const formatDate = (value: string) =>
  value ? dayjs(value).format('MMM D, YYYY') : 'Not selected'

const formatChoice = (value: string) =>
  value ? value.charAt(0) + value.slice(1).toLowerCase() : 'Not selected'

const TaskSummaryPanel = ({ form, assignee, project }: TaskSummaryPanelProps) => (
  <aside className="custom-scrollbar hidden min-h-0 overflow-y-auto border-l border-app-border bg-app-bg/40 p-4 laptop:block">
    <h2 className="text-base font-semibold text-app-text">Task summary</h2>
    <div className="mt-4 flex items-center gap-3 rounded-lg border border-app-primary-100 bg-app-primary-50 p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-app-primary-500 text-white">
        <TaskAltOutlined />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-app-text">
          {form.taskName.trim() || 'New task'}
        </p>
        <p className="truncate text-xs text-app-text-muted">
          {project?.name || 'Choose a project'}
        </p>
      </div>
    </div>

    <div className="mt-3">
      <SummaryRow
        icon={<AssignmentOutlined fontSize="small" />}
        label="Task name"
        value={form.taskName.trim() || 'Not added yet'}
      />
      <SummaryRow
        icon={<SubjectOutlined fontSize="small" />}
        label="Description"
        value={form.description.replace(/<[^>]*>/g, '').trim() || 'Not added yet'}
      />
      <SummaryRow
        icon={<PriorityHigh fontSize="small" />}
        label="Priority"
        value={formatChoice(form.priority)}
      />
      <SummaryRow
        icon={<TaskAltOutlined fontSize="small" />}
        label="Task type"
        value={formatChoice(form.taskType)}
      />
      <SummaryRow
        icon={assignee ? <Avatar src={assignee.avatarUrl} sx={{ width: 22, height: 22, fontSize: 10 }}>{assignee.name.slice(0, 1)}</Avatar> : <PersonOutlined fontSize="small" />}
        label="Assignee"
        value={assignee?.name || 'Not selected'}
      />
      <SummaryRow
        icon={<CalendarMonthOutlined fontSize="small" />}
        label="Start date"
        value={formatDate(form.startDate)}
      />
      <SummaryRow
        icon={<CalendarMonthOutlined fontSize="small" />}
        label="End date"
        value={formatDate(form.endDate)}
      />
      <SummaryRow
        icon={<FolderOutlined fontSize="small" />}
        label="Project"
        value={project?.name || 'Not selected'}
      />
    </div>

    <div className="mt-4 rounded-lg border border-app-primary-100 bg-app-primary-50/70 p-3">
      <div className="flex items-start gap-2">
        <LightbulbOutlined fontSize="small" className="shrink-0 text-app-primary-500" />
        <div>
          <p className="text-xs font-semibold text-app-text">Tip</p>
          <p className="mt-1 text-[11px] leading-4 text-app-text-secondary">
            Add labels, attachments, and subtasks after creating the task.
          </p>
        </div>
      </div>
    </div>
  </aside>
)

export default TaskSummaryPanel

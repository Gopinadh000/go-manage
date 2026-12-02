import { useState, type ReactNode } from 'react'
import { AddOutlined } from '@mui/icons-material'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import { Link } from 'react-router-dom'
import Button from '../../../../components/ui/button/Button'
import PageHeader from '../../../../components/ui/page-header/PageHeader'
import Tabs from '../../../../components/ui/tabs/Tabs'
import type { TaskView, WorkspaceMode } from '../tasks.types'
import { getProjectIcon } from '../../projects-page/project-icons'
import TaskList from './TaskList'
import TaskBoard from './TaskBoard'
import CreateTaskModal from './create-task/CreateTaskModal'
import useTableRefresh from '../../../../components/ui/data-table/hooks/useTableRefresh'

const taskTabs = [
  { id: 'list', key: 'list', label: 'List' },
  { id: 'board', key: 'board', label: 'Board' },
]

interface TaskWorkspaceProps {
  mode: WorkspaceMode
  view: TaskView
  projectId?: string
  projectName?: string
  projectDescription?: string
  projectIcon?: string
  actionsSlot?: ReactNode
}

const TaskWorkspace = ({
  mode,
  view,
  projectId,
  projectName,
  projectDescription,
  projectIcon,
  actionsSlot,
}: TaskWorkspaceProps) => {
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const { refreshKey, refreshTable } = useTableRefresh()
  const isProjectMode = mode === 'project'
  const pageTitle = isProjectMode ? projectName || 'Project Tasks' : 'My Tasks'
  const pageSubtitle = isProjectMode
    ? projectDescription || 'Tasks for the selected project.'
    : 'Tasks assigned to you across your projects.'
  const projectIconAsset = getProjectIcon(projectIcon)
  const title = isProjectMode ? (
    <span className="flex min-w-0 items-center gap-2">
      <img src={projectIconAsset.src} alt="" className="h-7 w-7 shrink-0" />
      <span className="truncate">{pageTitle}</span>
    </span>
  ) : pageTitle

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <PageHeader title={title} subtitle={pageSubtitle}>
        <Tabs tabs={taskTabs} defaultTab="list" />
        <Button
          startIcon={<AddOutlined />}
          label="Create Task"
          size="sm"
          onClick={() => setCreateTaskOpen(true)}
        />
        {actionsSlot}
      </PageHeader>
      {isProjectMode && (
        <nav
          aria-label="Breadcrumb"
          className="-mt-2 mb-2 flex items-center gap-1 px-2 text-xs"
        >
          <Link
            to="/projects"
            className="font-medium text-app-primary-700 hover:underline"
          >
            All projects
          </Link>
          <ChevronRightOutlined
            aria-hidden="true"
            sx={{ fontSize: 15 }}
            className="text-app-text-muted"
          />
          <span className="truncate text-app-text-muted">{pageTitle}</span>
        </nav>
      )}

      <div className="min-h-0 flex-1">
        {view === 'list' ?
         <TaskList mode={mode} projectId={projectId} refreshKey={refreshKey} /> : <TaskBoard />}
      </div>
      <CreateTaskModal
        open={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        onCreated={refreshTable}
        projectId={isProjectMode ? projectId : undefined}
        projectName={isProjectMode ? projectName : undefined}
      />
    </div>
  )
}

export default TaskWorkspace

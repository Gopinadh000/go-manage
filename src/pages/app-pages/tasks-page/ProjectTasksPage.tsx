import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useApi } from '../../../services/api'
import type { TaskProject } from './tasks.types'
import TaskWorkspace from './components/TaskWorkspace'
import ProjectActions from './components/ProjectActions'
import ProjectMembersPanel from './components/ProjectMembersPanel'
import ProjectStatusesPanel from './components/ProjectStatusesPanel'
import DeleteProjectDialog from './components/DeleteProjectDialog'

interface ProjectRouteState {
  projectName?: string
  projectDescription?: string
  projectIcon?: string
}

interface ProjectDetailsResponse {
  status: boolean
  statusMessage?: string
  data?: {
    project?: {
      name: string
      description: string | null
      icon: string
    }
  }
}

const ProjectTasksPage = () => {
  const { projectId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { GET } = useApi<ProjectDetailsResponse>()
  const routeState = location.state as ProjectRouteState | null
  const [project, setProject] = useState<TaskProject>(() => ({
    id: projectId,
    name: routeState?.projectName || 'Project Tasks',
    description: routeState?.projectDescription || 'Tasks for the selected project.',
    icon: routeState?.projectIcon || 'workspace',
    ownerId: '',
    memberIds: [],
    statuses: [],
  }))
  const [activePanel, setActivePanel] = useState<'members' | 'statuses' | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    let active = true
    const loadProject = async () => {
      const response = await GET(`projects/${encodeURIComponent(projectId)}`)
      const projectDetails = response?.data?.project
      if (!response?.status || !projectDetails) {
        console.error(response?.statusMessage || 'Could not load project details.')
        return
      }
      if (!active) return
      setProject((current) => ({
        ...current,
        id: projectId,
        name: projectDetails.name,
        description: projectDetails.description || '',
        icon: projectDetails.icon || 'workspace',
      }))
    }
    void loadProject()
    return () => {
      active = false
    }
  }, [GET, projectId])

  return (
    <>
      <TaskWorkspace
        mode="project"
        view={new URLSearchParams(location.search).get('view') === 'board' ? 'board' : 'list'}
        projectId={project.id}
        projectName={project.name}
        projectDescription={project.description}
        projectIcon={project.icon}
        actionsSlot={
          <ProjectActions
            onAddMembers={() => setActivePanel('members')}
            onConfigureStatuses={() => setActivePanel('statuses')}
            onDelete={() => setDeleteOpen(true)}
          />
        }
      />
      {activePanel === 'members' && (
        <ProjectMembersPanel
          open
          projectId={project.id}
          onClose={() => setActivePanel(null)}
        />
      )}
      {activePanel === 'statuses' && (
        <ProjectStatusesPanel
          open
          projectId={project.id}
          onClose={() => setActivePanel(null)}
          onSave={(statuses) => setProject((current) => ({ ...current, statuses }))}
        />
      )}
      <DeleteProjectDialog
        open={deleteOpen}
        projectName={project.name}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false)
          navigate('/projects')
        }}
      />
    </>
  )
}

export default ProjectTasksPage

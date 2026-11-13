export interface TaskAssignee {
  id: string
  name: string
  role?: string
  avatarUrl?: string
}

export interface CreateTaskFormValues {
  taskName: string
  description: string
  priority: string
  taskType: string
  assigneeId: string
  startDate: string
  endDate: string
  projectId: string
}

export interface CreateTaskPayload {
  taskName: string
  description?: string
  priority?: string
  taskType?: string
  assigneeId?: string
  startDate?: string
  endDate?: string
  projectId?: string
}

export interface CreateTaskResponse {
  status: boolean
  statusMessage?: string
  data?: {
    taskdata?: unknown
  }
}

export interface TaskProjectOption {
  id: string
  name: string
  description?: string
}

export interface UsersTableResponse {
  status: boolean
  statusMessage?: string
  data?: {
    items?: Array<{
      userid: string | number
      firstName: string
      lastName: string
      role?: string | { label?: string }
      avatarUrl?: string
    }>
  }
}

export interface ProjectsTableResponse {
  status: boolean
  statusMessage?: string
  data?: {
    items?: Array<{
      projectid: string | number
      projectName: string
    }>
  }
}

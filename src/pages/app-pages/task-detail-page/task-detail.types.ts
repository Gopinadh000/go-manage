export interface TaskPerson {
  id?: string | number
  userid?: string | number
  name?: string
  firstName?: string
  lastName?: string
  avatarUrl?: string
}

export interface TaskSubtask {
  id?: string | number
  taskId?: string | number
  taskName?: string
  name?: string
}

export interface TaskDetail {
  taskId?: string | number
  taskKey?: string
  taskName?: string
  description?: string
  taskDescription?: string
  projectId?: string | number
  projectName?: string
  status?: string
  priority?: string
  assigneeId?: string | number
  assignee?: string | TaskPerson | null
  reporterId?: string | number
  reporter?: string | TaskPerson | null
  createdAt?: string
  updatedAt?: string
  startDate?: string
  endDate?: string
  dueDate?: string
  statusOptions?: string[]
  priorityOptions?: string[]
  labels?: string[] | string
  subtasks?: TaskSubtask[]
  extraFields?: Record<string, string | number | null>
  [key: string]: unknown
}

export interface TaskComment {
  id?: string | number
  comment?: string
  content?: string
  createdAt?: string
  author?: string | TaskPerson
  user?: string | TaskPerson
}

export interface TaskHistoryEntry {
  id?: string | number
  action?: string
  actionType?: string
  fieldName?: string
  oldValue?: string | null
  newValue?: string | null
  description?: string
  message?: string
  createdAt?: string
  actor?: string | TaskPerson
  user?: string | TaskPerson
}

export interface TaskApiResponse<T> {
  status?: boolean
  statusMessage?: string
  data?: T | {
    task?: T
    taskdata?: T
    taskDetails?: T
  }
}

export interface TaskApiListResponse<T> {
  status?: boolean
  statusMessage?: string
  data?: T[] | {
    items?: T[]
    comments?: T[]
    history?: T[]
    activities?: T[]
  }
}

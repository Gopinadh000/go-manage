import type {
  TaskApiListResponse,
  TaskApiResponse,
  TaskDetail,
  TaskPerson,
} from './task-detail.types'

export const getTaskFromResponse = (
  response?: TaskApiResponse<TaskDetail>,
): TaskDetail | undefined => {
  const data = response?.data
  if (!data) return undefined
  if ('task' in data) return data.task
  if ('taskdata' in data) return data.taskdata
  if ('taskDetails' in data) return data.taskDetails
  return data
}

export const getItemsFromResponse = <T,>(
  response?: TaskApiListResponse<T>,
): T[] => {
  const data = response?.data
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.items ?? data.comments ?? data.history ?? data.activities ?? []
}

export const getPersonName = (person?: string | TaskPerson | null): string => {
  if (typeof person === 'string') return person
  if (!person) return ''
  return person.name || [person.firstName, person.lastName].filter(Boolean).join(' ')
}

export const getApiErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data !== null && 'statusMessage' in data) {
      return String(data.statusMessage)
    }
    if (typeof data === 'string') return data
  }
  return 'The request could not be completed.'
}

import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react'
import axios, { type AxiosRequestConfig } from 'axios'
import { apiClient } from '../../api/axios.instance'
import type {
  CreateTaskPayload,
  CreateTaskResponse,
} from '../../../pages/app-pages/tasks-page/components/create-task/create-task.types'
import type {
  TaskApiListResponse,
  TaskApiResponse,
  TaskComment,
  TaskDetail,
  TaskHistoryEntry,
} from '../../../pages/app-pages/task-detail-page/task-detail.types'
import type { UsersTableResponse } from '../../../pages/app-pages/tasks-page/components/create-task/create-task.types'

interface AxiosQueryArgs {
  url: string
  method: AxiosRequestConfig['method']
  data?: unknown
}

interface AxiosQueryError {
  status: number | string
  data: unknown
}

const axiosBaseQuery: BaseQueryFn<AxiosQueryArgs, unknown, AxiosQueryError> =
  async ({ url, method, data }) => {
    try {
      const response = await apiClient.request({
        url,
        method,
        data,
      })
      return { data: response.data }
    } catch (error) {
      if (!axios.isAxiosError(error)) {
        return {
          error: {
            status: 'FETCH_ERROR',
            data: error instanceof Error ? error.message : 'Unexpected request error',
          },
        }
      }

      return {
        error: {
          status: error.response?.status ?? 'FETCH_ERROR',
          data: error.response?.data ?? error.message,
        },
      }
    }
  }

export const tasksApi = createApi({
  reducerPath: 'tasksApi',
  baseQuery: axiosBaseQuery,
  tagTypes: ['Task', 'TaskComments', 'TaskHistory', 'TaskUsers'],
  endpoints: (builder) => ({
    createTask: builder.mutation<CreateTaskResponse, CreateTaskPayload>({
      query: (task) => ({
        url: '/tasks',
        method: 'POST',
        data: task,
      }),
      invalidatesTags: [{ type: 'Task', id: 'LIST' }],
    }),
    getTask: builder.query<TaskApiResponse<TaskDetail>, string>({
      query: (taskId) => ({
        url: `/tasks/${encodeURIComponent(taskId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, taskId) => [{ type: 'Task', id: taskId }],
    }),
    updateTask: builder.mutation<
      TaskApiResponse<TaskDetail>,
      { taskId: string; changes: Partial<TaskDetail> & Record<string, unknown> }
    >({
      query: ({ taskId, changes }) => ({
        url: `/tasks/${encodeURIComponent(taskId)}`,
        method: 'PUT',
        data: changes,
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'Task', id: taskId },
        { type: 'TaskHistory', id: taskId },
      ],
    }),
    getTaskUsers: builder.query<UsersTableResponse, void>({
      query: () => ({
        url: '/users/table?page=1&pageSize=100',
        method: 'GET',
      }),
      providesTags: ['TaskUsers'],
    }),
    getTaskComments: builder.query<TaskApiListResponse<TaskComment>, string>({
      query: (taskId) => ({
        url: `/tasks/${encodeURIComponent(taskId)}/comments`,
        method: 'GET',
      }),
      providesTags: (_result, _error, taskId) => [
        { type: 'TaskComments', id: taskId },
      ],
    }),
    addTaskComment: builder.mutation<
      TaskApiResponse<TaskComment>,
      { taskId: string; comment: string }
    >({
      query: ({ taskId, comment }) => ({
        url: `/tasks/${encodeURIComponent(taskId)}/comments`,
        method: 'POST',
        data: { comment },
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'TaskComments', id: taskId },
        { type: 'TaskHistory', id: taskId },
      ],
    }),
    getTaskHistory: builder.query<TaskApiListResponse<TaskHistoryEntry>, string>({
      query: (taskId) => ({
        url: `/tasks/${encodeURIComponent(taskId)}/history`,
        method: 'GET',
      }),
      providesTags: (_result, _error, taskId) => [
        { type: 'TaskHistory', id: taskId },
      ],
    }),
  }),
})

export const {
  useCreateTaskMutation,
  useGetTaskQuery,
  useUpdateTaskMutation,
  useGetTaskUsersQuery,
  useGetTaskCommentsQuery,
  useAddTaskCommentMutation,
  useGetTaskHistoryQuery,
} = tasksApi

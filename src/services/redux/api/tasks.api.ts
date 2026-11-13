import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react'
import axios, { type AxiosRequestConfig } from 'axios'
import { apiClient } from '../../api/axios.instance'
import type {
  CreateTaskPayload,
  CreateTaskResponse,
} from '../../../pages/app-pages/tasks-page/components/create-task/create-task.types'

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
  tagTypes: ['Task'],
  endpoints: (builder) => ({
    createTask: builder.mutation<CreateTaskResponse, CreateTaskPayload>({
      query: (task) => ({
        url: '/tasks',
        method: 'POST',
        data: task,
      }),
      invalidatesTags: ['Task'],
    }),
  }),
})

export const { useCreateTaskMutation } = tasksApi

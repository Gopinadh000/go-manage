import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { CreateTaskFormValues } from '../../../pages/app-pages/tasks-page/components/create-task/create-task.types'

interface TasksState {
  createDraft: CreateTaskFormValues
}

const emptyDraft: CreateTaskFormValues = {
  taskName: '',
  description: '',
  priority: '',
  taskType: '',
  assigneeId: '',
  startDate: '',
  endDate: '',
  projectId: '',
}

const initialState: TasksState = {
  createDraft: emptyDraft,
}

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setCreateDraftField(
      state,
      action: PayloadAction<{ field: keyof CreateTaskFormValues; value: string }>,
    ) {
      state.createDraft[action.payload.field] = action.payload.value
    },
    resetCreateDraft(state, action: PayloadAction<string | undefined>) {
      state.createDraft = {
        ...emptyDraft,
        projectId: action.payload ?? '',
      }
    },
  },
})

export const { setCreateDraftField, resetCreateDraft } = tasksSlice.actions
export default tasksSlice.reducer
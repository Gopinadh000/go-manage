import { useDispatch, useSelector } from 'react-redux'
import type { AppDispatch, RootState } from '../store'

export const useTaskState = () => {
  const state = useSelector((rootState: RootState) => rootState.tasks)
  const dispatch = useDispatch<AppDispatch>()

  return { state, dispatch }
}

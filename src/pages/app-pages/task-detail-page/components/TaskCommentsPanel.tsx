import { useState, type FormEvent } from 'react'
import { Avatar } from '@mui/material'
import { SendOutlined } from '@mui/icons-material'
import Button from '../../../../components/ui/button/Button'
import {
  useAddTaskCommentMutation,
  useGetTaskCommentsQuery,
} from '../../../../services/redux/api/tasks.api'
import type { TaskComment } from '../task-detail.types'
import { getApiErrorMessage, getItemsFromResponse, getPersonName } from '../task-detail.utils'

const getCommentAuthor = (comment: TaskComment) =>
  getPersonName(comment.author ?? comment.user) || 'User'

const CommentsPanel = ({ taskId }: { taskId: string }) => {
  const { data, error, isLoading } = useGetTaskCommentsQuery(taskId)
  const [addComment, { isLoading: isSubmitting }] = useAddTaskCommentMutation()
  const [draft, setDraft] = useState('')
  const [submitError, setSubmitError] = useState('')
  const comments = getItemsFromResponse(data)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const comment = draft.trim()
    if (!comment) return
    setSubmitError('')
    try {
      const response = await addComment({ taskId, comment }).unwrap()
      if (response.status === false) {
        throw new Error(response.statusMessage || 'Unable to add comment.')
      }
      setDraft('')
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError))
    }
  }

  return (
    <section className="space-y-3">
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-2 rounded-md border border-app-border bg-app-surface p-3"
      >
        <label htmlFor="task-comment" className="text-sm font-semibold text-app-text">Add a comment</label>
        <textarea
          id="task-comment"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={2}
          placeholder="Write a comment..."
          className="w-full resize-none rounded-md border border-app-border bg-app-surface p-3 text-sm text-app-text outline-none placeholder:text-app-text-muted focus:border-app-primary-500"
        />
        {submitError && <p role="alert" className="text-xs text-app-error">{submitError}</p>}
        <div className="flex justify-end ">
          <Button
            label={isSubmitting ? 'Sending...' : 'Comment'}
            startIcon={<SendOutlined  fontSize="small" />}
            type="submit"
            variant="contained"
            size="sm"
            disabled={isSubmitting || !draft.trim()}
          />
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-app-text-muted">Loading comments...</p>
      ) : error ? (
        <p role="alert" className="text-sm text-app-error">{getApiErrorMessage(error)}</p>
      ) : comments.length ? (
        <ul className="space-y-3">
          {comments.map((comment, index) => {
            const author = comment.author ?? comment.user
            const name = getCommentAuthor(comment)
            const avatarUrl = typeof author === 'object' ? author.avatarUrl : undefined
            return (
              <li
                key={comment.id ?? `${comment.createdAt ?? 'comment'}-${index}`}
                className="flex gap-3 rounded-md border border-app-border bg-app-surface p-3"
              >
                <Avatar src={avatarUrl} alt="" sx={{ width: 32, height: 32, fontSize: 12 }}>
                  {name.slice(0, 1).toUpperCase()}
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-app-text">{name}</span>
                    {comment.createdAt && (
                      <time className="text-xs text-app-text-muted">
                        {new Date(comment.createdAt).toLocaleString()}
                      </time>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-app-text-secondary">
                    {comment.comment ?? comment.content}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="border-t border-app-border pt-4 text-sm text-app-text-muted">
          No comments yet.
        </p>
      )}
    </section>
  )
}

export default CommentsPanel

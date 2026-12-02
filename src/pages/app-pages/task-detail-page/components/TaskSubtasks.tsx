import type { TaskSubtask } from '../task-detail.types'

interface TaskSubtasksProps {
  subtasks: TaskSubtask[]
}

const TaskSubtasks = ({ subtasks }: TaskSubtasksProps) => (
  <section className="border-t border-app-border pt-5">
    <h2 className="mb-3 text-sm font-semibold text-app-text">Subtasks</h2>
    {subtasks.length ? (
      <ul className="space-y-2">
        {subtasks.map((subtask, index) => (
          <li
            key={subtask.taskId ?? subtask.id ?? `${subtask.taskName ?? subtask.name}-${index}`}
            className="flex items-center gap-2 text-sm text-app-text-secondary"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-app-primary-500" />
            {subtask.taskName ?? subtask.name}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-app-text-muted">No subtasks.</p>
    )}
  </section>
)

export default TaskSubtasks

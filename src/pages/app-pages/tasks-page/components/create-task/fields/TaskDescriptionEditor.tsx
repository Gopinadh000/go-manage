import { useEffect, useRef, type FocusEvent, type MouseEvent } from 'react'
import {
  FormatBold,
  FormatItalic,
  FormatListBulleted,
  FormatListNumbered,
  FormatStrikethrough,
  FormatUnderlined,
  Link as LinkIcon,
  Redo,
  Undo,
} from '@mui/icons-material'
import { sanitizeTaskDescriptionHtml } from '../../../task-description.utils'

interface TaskDescriptionEditorProps {
  value: string
  error?: string
  autoFocus?: boolean
  showLabel?: boolean
  showFooter?: boolean
  onChange: (value: string) => void
  onBlur?: () => void
}

const toolbarActions = [
  { label: 'Bold', command: 'bold', icon: <FormatBold fontSize="small" /> },
  { label: 'Italic', command: 'italic', icon: <FormatItalic fontSize="small" /> },
  { label: 'Underline', command: 'underline', icon: <FormatUnderlined fontSize="small" /> },
  { label: 'Strikethrough', command: 'strikeThrough', icon: <FormatStrikethrough fontSize="small" /> },
  { label: 'Bulleted list', command: 'insertUnorderedList', icon: <FormatListBulleted fontSize="small" /> },
  { label: 'Numbered list', command: 'insertOrderedList', icon: <FormatListNumbered fontSize="small" /> },
  { label: 'Undo', command: 'undo', icon: <Undo fontSize="small" /> },
  { label: 'Redo', command: 'redo', icon: <Redo fontSize="small" /> },
]

const TaskDescriptionEditor = ({
  value,
  error,
  autoFocus = false,
  showLabel = true,
  showFooter = true,
  onChange,
  onBlur,
}: TaskDescriptionEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return

    const safeValue = sanitizeTaskDescriptionHtml(value)
    const currentValue = editor.innerHTML
    if (currentValue !== safeValue) editor.innerHTML = safeValue
  }, [value])

  useEffect(() => {
    if (autoFocus) editorRef.current?.focus()
  }, [autoFocus])

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return
    onBlur?.()
  }

  const runCommand = (event: MouseEvent<HTMLButtonElement>, command: string) => {
    event.preventDefault()
    editorRef.current?.focus()
    if (command === 'createLink') {
      const url = window.prompt('Enter a URL')
      if (!url) return
      document.execCommand(command, false, url)
    } else {
      document.execCommand(command)
    }
    if (editorRef.current) {
      onChange(sanitizeTaskDescriptionHtml(editorRef.current.innerHTML))
    }
  }

  const handleLink = (event: MouseEvent<HTMLButtonElement>) => {
    runCommand(event, 'createLink')
  }

  return (
    <div className="flex w-full flex-col gap-1" onBlur={handleBlur}>
      {showLabel && (
        <label className="text-[13px] font-medium text-app-text" htmlFor="taskDescriptionEditor">
          Description
        </label>
      )}
      <div className={`overflow-hidden rounded-md border bg-app-surface ${error ? 'border-app-error' : 'border-app-border focus-within:border-app-primary-500'}`}>
        <div
          className="flex min-h-10 flex-wrap items-center gap-0.5 border-b border-app-border px-2 py-1"
          role="toolbar"
          aria-label="Description formatting"
        >
          {toolbarActions.slice(0, 4).map((action) => (
            <button
              key={action.command}
              type="button"
              aria-label={action.label}
              title={action.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => runCommand(event, action.command)}
              className="flex h-8 w-8 items-center justify-center rounded text-app-text-secondary hover:bg-app-bg hover:text-app-text"
            >
              {action.icon}
            </button>
          ))}
          <span className="mx-1 h-5 border-l border-app-border" />
          {toolbarActions.slice(4, 6).map((action) => (
            <button
              key={action.command}
              type="button"
              aria-label={action.label}
              title={action.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => runCommand(event, action.command)}
              className="flex h-8 w-8 items-center justify-center rounded text-app-text-secondary hover:bg-app-bg hover:text-app-text"
            >
              {action.icon}
            </button>
          ))}
          <span className="mx-1 h-5 border-l border-app-border" />
          <button
            type="button"
            aria-label="Add link"
            title="Add link"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleLink}
            className="flex h-8 w-8 items-center justify-center rounded text-app-text-secondary hover:bg-app-bg hover:text-app-text"
          >
            <LinkIcon fontSize="small" />
          </button>
          <span className="mx-1 h-5 border-l border-app-border" />
          {toolbarActions.slice(6).map((action) => (
            <button
              key={action.command}
              type="button"
              aria-label={action.label}
              title={action.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => runCommand(event, action.command)}
              className="flex h-8 w-8 items-center justify-center rounded text-app-text-secondary hover:bg-app-bg hover:text-app-text"
            >
              {action.icon}
            </button>
          ))}
        </div>
        <div
          ref={editorRef}
          id="taskDescriptionEditor"
          role="textbox"
          aria-label="Task description"
          aria-multiline="true"
          aria-invalid={Boolean(error)}
          contentEditable
          suppressContentEditableWarning
          onInput={(event) =>
            onChange(sanitizeTaskDescriptionHtml(event.currentTarget.innerHTML))
          }
          className="custom-scrollbar min-h-[150px] max-h-[260px] overflow-y-auto px-3 py-3 text-sm leading-6 text-app-text outline-none empty:before:text-app-text-muted empty:before:content-['Describe_the_task_in_detail...']"
        />
      </div>
      {showFooter && (
        <div className="flex justify-between gap-3 text-[11px]">
          {error ? <span role="alert" className="text-app-error">{error}</span> : <span className="text-app-text-muted">Add context and acceptance details for the task.</span>}
          <span className="shrink-0 text-app-text-muted">{value.replace(/<[^>]*>/g, '').length}/5000</span>
        </div>
      )}
    </div>
  )
}

export default TaskDescriptionEditor

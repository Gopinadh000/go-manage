import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { AttachFileOutlined, CloseOutlined, SendOutlined } from '@mui/icons-material'

interface ChatMessageInputProps {
  onSendMessage: (message: string, files: File[]) => Promise<void>
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_FILES = 5

const ChatMessageInput = ({ onSendMessage }: ChatMessageInputProps) => {
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? [])
    if (selected.some((file) => file.size > MAX_FILE_SIZE)) {
      setError('Each file must be 10 MB or smaller.')
      event.target.value = ''
      return
    }
    if (files.length + selected.length > MAX_FILES) {
      setError('Attach up to five files per message.')
      event.target.value = ''
      return
    }
    setFiles((current) => [...current, ...selected])
    setError('')
    event.target.value = ''
  }

  const submit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    if ((!message.trim() && !files.length) || sending) return
    setSending(true)
    setError('')
    try {
      await onSendMessage(message, files)
      setMessage('')
      setFiles([])
    } catch {
      setError('Message could not be sent. Your draft is still here; try again.')
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="shrink-0 border-t border-app-border bg-app-surface px-3 py-3 tablet:px-5"
    >
      {error && <p role="alert" className="mb-2 text-[11px] text-app-error">{error}</p>}
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.lastModified}-${index}`}
              className="flex max-w-52 items-center gap-1 rounded-full bg-app-bg px-2.5 py-1 text-[10px] text-app-text"
            >
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full hover:bg-app-border"
              >
                <CloseOutlined sx={{ fontSize: 12 }} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        <button
          type="button"
          aria-label="Attach files"
          title="Attach files (up to 10 MB each)"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending || files.length >= MAX_FILES}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-app-text-muted transition hover:bg-app-bg hover:text-app-primary-700 disabled:opacity-50"
        >
          <AttachFileOutlined fontSize="small" />
        </button>
        <label className="sr-only" htmlFor="chat-message">Write a message</label>
        <textarea
          id="chat-message"
          name="message"
          rows={1}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Write a message…"
          autoComplete="off"
          className="max-h-28 min-h-10 min-w-0 flex-1 resize-y rounded-lg border border-app-border bg-app-bg px-3.5 py-2 text-[13px] leading-5 text-app-text outline-none placeholder:text-app-text-muted focus:border-app-primary-500 focus:ring-2 focus:ring-app-primary-100"
        />
        <button
          type="submit"
          disabled={sending || (!message.trim() && !files.length)}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-app-primary-500 text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SendOutlined sx={{ fontSize: 17 }} />
        </button>
      </div>
      <p className="sr-only">Press Enter to send. Press Shift and Enter for a new line.</p>
    </form>
  )
}

export default ChatMessageInput

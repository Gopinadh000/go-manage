import { memo, useEffect, useRef } from 'react'
import { AttachFileOutlined, DeleteOutlineOutlined } from '@mui/icons-material'
import type { ChatConversation, ChatMessage } from '../chat.types'
import ChatAvatar from './ChatAvatar'

interface ChatMessageHistoryProps {
  conversation: ChatConversation
  messages: ChatMessage[]
  currentUserId: number | null
  loading: boolean
  onDeleteMessage: (messageId: string) => void
  onDownloadFile: (fileId: number, fileName: string) => void
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value))

const formatMessageTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const startsMessageGroup = (
  previous: ChatMessage | undefined,
  current: ChatMessage,
) => {
  if (!previous || previous.senderId !== current.senderId) return true

  const previousTime = new Date(previous.createdAt)
  const currentTime = new Date(current.createdAt)
  return (
    previousTime.toDateString() !== currentTime.toDateString() ||
    currentTime.getTime() - previousTime.getTime() > 5 * 60 * 1000
  )
}

const ChatMessageHistory = memo(({
  conversation,
  messages,
  currentUserId,
  loading,
  onDeleteMessage,
  onDownloadFile,
}: ChatMessageHistoryProps) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = scrollContainerRef.current
    if (container) container.scrollTop = container.scrollHeight
  }, [messages.length])

  return (
    <div
      ref={scrollContainerRef}
      className="custom-scrollbar min-h-0 flex-1 overflow-y-auto bg-app-bg px-3 py-4 tablet:px-5"
      aria-live="polite"
      aria-label={`Message history with ${conversation.name}`}
    >
      {loading ? (
        <p role="status" className="py-8 text-center text-xs text-app-text-muted">
          Loading messages…
        </p>
      ) : messages.length ? (
        <ul className="space-y-1">
          {messages.map((message, index) => {
            const isMine = message.senderId === currentUserId
            const previous = messages[index - 1]
            const next = messages[index + 1]
            const showDate =
              !previous ||
              new Date(previous.createdAt).toDateString() !==
                new Date(message.createdAt).toDateString()
            const showGroupHeader = startsMessageGroup(previous, message)
            const isLastInGroup = !next || startsMessageGroup(message, next)
            const readers = conversation.participants.filter(
              (participant) =>
                participant.id !== currentUserId &&
                participant.lastReadMessageId >= message.cursor,
            ).length

            return (
              <li key={message.id}>
                {showDate && (
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-app-border" />
                    <time className="rounded-full bg-app-surface px-3 py-1 text-[10px] text-app-text-muted">
                      {formatDate(message.createdAt)}
                    </time>
                    <span className="h-px flex-1 bg-app-border" />
                  </div>
                )}
                <div
                  className={`group flex items-end gap-2 ${
                    isMine ? 'justify-end' : 'justify-start'
                  } ${showGroupHeader ? 'mt-4' : 'mt-1'}`}
                >
                  {!isMine &&
                    (showGroupHeader ? (
                      <ChatAvatar name={message.senderName} size="sm" />
                    ) : (
                      <span className="w-8 shrink-0" aria-hidden="true" />
                    ))}
                  <div
                    className={`flex min-w-0 max-w-[min(82%,42rem)] flex-col ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    {showGroupHeader && (
                      <div
                        className={`mb-1 flex items-center gap-1 px-2 text-[10px] text-app-text-muted ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <span className="font-medium text-app-text-secondary">
                          {isMine ? 'You' : message.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <time>{formatMessageTime(message.createdAt)}</time>
                      </div>
                    )}
                    {message.deleted ? (
                      <p className="rounded-2xl border border-dashed border-app-border px-3 py-2 text-xs italic text-app-text-muted">
                        This message was deleted
                      </p>
                    ) : (
                      <>
                        {message.text && (
                          <p
                            className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13px] leading-5 ${
                              isMine
                                ? 'rounded-br-md'
                                : 'rounded-bl-md'
                            } border border-app-border bg-app-surface text-app-text`}
                          >
                            {message.text}
                          </p>
                        )}
                        {message.files.map((file) => (
                          <button
                            type="button"
                            key={file.id}
                            onClick={() =>
                              onDownloadFile(file.id, file.fileName)
                            }
                            className="mt-1 flex max-w-full items-center gap-2 rounded-xl border border-app-border bg-app-surface px-3 py-2 text-left text-app-text"
                          >
                            <AttachFileOutlined sx={{ fontSize: 16 }} />
                            <span className="min-w-0">
                              <span className="block max-w-56 truncate text-[11px] font-medium">
                                {file.fileName}
                              </span>
                              <span className="block text-[10px] opacity-70">
                                {formatSize(file.byteSize)}
                              </span>
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    {isMine && (
                      <div className="mt-1 flex items-center gap-2 px-2">
                        {isLastInGroup && !message.deleted && (
                          <span className="text-[10px] text-app-text-muted">
                            {readers > 0
                              ? conversation.type === 'group'
                                ? `Seen by ${readers}`
                                : 'Seen'
                              : 'Sent'}
                          </span>
                        )}
                        {!message.deleted && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(message.id)}
                            aria-label="Delete message"
                            title="Delete message"
                            className="hidden h-5 w-5 items-center justify-center rounded text-app-text-muted hover:bg-app-error-soft hover:text-app-error group-hover:inline-flex"
                          >
                            <DeleteOutlineOutlined sx={{ fontSize: 14 }} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="flex h-full flex-col items-center justify-center text-center">
          <p className="text-xs font-medium text-app-text">No messages yet</p>
          <p className="mt-1 text-[11px] text-app-text-muted">
            Send a message to get started.
          </p>
        </div>
      )}
    </div>
  )
})

ChatMessageHistory.displayName = 'ChatMessageHistory'

export default ChatMessageHistory

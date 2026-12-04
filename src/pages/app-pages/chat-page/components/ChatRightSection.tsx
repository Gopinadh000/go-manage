import { memo } from 'react'
import { ArrowBackOutlined } from '@mui/icons-material'
import type { ChatConversation, ChatMessage } from '../chat.types'
import ChatAvatar from './ChatAvatar'
import ChatMessageHistory from './ChatMessageHistory'
import ChatMessageInput from './ChatMessageInput'

interface ChatRightSectionProps {
  conversation: ChatConversation | null
  messages: ChatMessage[]
  currentUserId: number | null
  loading: boolean
  socketConnected: boolean
  error: string
  onSendMessage: (message: string, files: File[]) => Promise<void>
  onDeleteMessage: (messageId: string) => void
  onDownloadFile: (fileId: number, fileName: string) => void
  onBack: () => void
}

const ChatRightSection = memo(({
  conversation,
  messages,
  currentUserId,
  loading,
  socketConnected,
  error,
  onSendMessage,
  onDeleteMessage,
  onDownloadFile,
  onBack,
}: ChatRightSectionProps) => {
  const counterpart = conversation?.participants.find(
    (participant) => participant.id !== currentUserId,
  )
  const onlineCount = conversation?.participants.filter(
    (participant) => participant.availability === 'online',
  ).length ?? 0

  return (
    <section
      className={`${conversation ? 'flex' : 'hidden tablet:flex'} min-h-0 min-w-0 flex-1 flex-col bg-app-surface`}
      aria-label="Chat conversation"
    >
      {conversation ? (
        <>
          <header className="flex h-[3.75rem] shrink-0 items-center justify-between gap-3 border-b border-app-border px-3 tablet:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to conversations"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-app-text-muted hover:bg-app-bg tablet:hidden"
              >
                <ArrowBackOutlined fontSize="small" />
              </button>
              <ChatAvatar
                name={conversation.name}
                isGroup={conversation.type === 'group'}
                availability={counterpart?.availability}
                size="sm"
              />
              <div className="min-w-0">
                <h2 className="truncate text-[13px] font-semibold text-app-text">{conversation.name}</h2>
                <p className="truncate text-[10px] text-app-text-muted">
                  {conversation.type === 'group'
                    ? `${conversation.participants.length} people · ${onlineCount} online`
                    : counterpart?.availability === 'online'
                      ? 'Online'
                      : counterpart?.availability === 'away'
                        ? 'Away'
                        : counterpart?.availability === 'busy'
                          ? 'Do not disturb'
                          : 'Offline'}
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
              role="status"
            >
              {socketConnected ? 'Live' : 'Reconnecting'}
            </span>
          </header>

          {error && (
            <p role="alert" className="border-b border-app-border bg-app-error-soft px-4 py-2 text-[11px] text-app-error">
              {error}
            </p>
          )}
          <ChatMessageHistory
            conversation={conversation}
            messages={messages}
            currentUserId={currentUserId}
            loading={loading}
            onDeleteMessage={onDeleteMessage}
            onDownloadFile={onDownloadFile}
          />
          <ChatMessageInput onSendMessage={onSendMessage} />
        </>
      ) : (
        <div className="hidden flex-1 flex-col items-center justify-center px-6 text-center tablet:flex">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-app-primary-50 text-app-primary-700">
            <span className="text-lg font-semibold">G</span>
          </span>
          <h2 className="text-sm font-semibold text-app-text">Your conversations</h2>
          <p className="mt-1 max-w-xs text-xs text-app-text-muted">
            Choose a chat or start a new conversation.
          </p>
        </div>
      )}
    </section>
  )
})

ChatRightSection.displayName = 'ChatRightSection'

export default ChatRightSection

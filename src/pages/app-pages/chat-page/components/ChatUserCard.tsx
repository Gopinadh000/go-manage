import { memo } from 'react'
import type { ChatConversation } from '../chat.types'
import ChatAvatar from './ChatAvatar'

interface ChatUserCardProps {
  conversation: ChatConversation
  selected: boolean
  onClick: () => void
  currentUserId: number | null
}

const formatTime = (date: string | null) => {
  if (!date) return ''
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  const now = new Date()
  return parsed.toDateString() === now.toDateString()
    ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(parsed)
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed)
}

const ChatUserCard = memo(({ conversation, selected, onClick, currentUserId }: ChatUserCardProps) => {
  const counterpart = conversation.participants.find((participant) => participant.id !== currentUserId)
  const isOnline = conversation.type === 'direct' && counterpart?.availability === 'online'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? 'true' : undefined}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
        selected ? 'bg-app-primary-50' : 'hover:bg-app-bg'
      }`}
    >
      <ChatAvatar
        name={conversation.name}
        isGroup={conversation.type === 'group'}
        availability={isOnline ? 'online' : counterpart?.availability ?? 'offline'}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-app-text">{conversation.name}</span>
          <time className="shrink-0 text-[10px] text-app-text-muted">
            {formatTime(conversation.lastMessageAt)}
          </time>
        </span>
        <span className="mt-1 flex items-center gap-2">
          <span className="truncate text-[10px] text-app-text-muted">
            {conversation.lastMessage || (conversation.type === 'group' ? 'Group created' : 'Start a conversation')}
          </span>
          {conversation.unreadCount > 0 && (
            <span className="ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-app-primary-500 px-1 text-[10px] font-semibold text-white">
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </span>
          )}
        </span>
      </span>
    </button>
  )
})

ChatUserCard.displayName = 'ChatUserCard'

export default ChatUserCard

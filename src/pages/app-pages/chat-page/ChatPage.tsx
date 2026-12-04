import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import ChatLeftSection from './components/ChatLeftSection'
import ChatRightSection from './components/ChatRightSection'
import CreateChatDialog from './components/CreateChatDialog'
import type {
  ChatAvailability,
  ChatConversation,
  ChatMessage,
  ChatUser,
} from './chat.types'
import { apiClient } from '../../../services/api/axios.instance'

interface ApiEnvelope<T> {
  status: boolean
  statusMessage?: string
  data: T
}

interface ConversationListResponse {
  conversations: ChatConversation[]
  currentUserId: number
}

interface MessageListResponse {
  messages: ChatMessage[]
}

interface PresenceUpdate {
  userId: number
  availability: ChatAvailability
  lastSeenAt: string | null
}

const getSocketOrigin = () =>
  new URL(apiClient.defaults.baseURL ?? window.location.origin, window.location.origin).origin

// Create the multipart body in one place so text-only and file messages share the same request.
const createMessageFormData = (text: string, files: File[]) => {
  const formData = new FormData()
  const trimmedText = text.trim()

  if (trimmedText) {
    formData.append('text', trimmedText)
  }

  files.forEach((file) => formData.append('files', file))
  return formData
}

// Use text as the preview, or fall back to the first attachment name.
const getMessagePreview = (text: string, files: File[]) => {
  const trimmedText = text.trim()
  if (trimmedText) return trimmedText

  const firstFile = files[0]
  return firstFile ? firstFile.name : 'Attachment'
}

// REST and Socket.IO can deliver the same message, so keep the history idempotent.
const appendMessageIfMissing = (
  currentMessages: ChatMessage[],
  newMessage: ChatMessage,
) => {
  const messageAlreadyExists = currentMessages.some(
    (currentMessage) => currentMessage.id === newMessage.id,
  )

  if (messageAlreadyExists) {
    return currentMessages
  }

  const updatedMessages = [...currentMessages, newMessage]
  return updatedMessages
}

// Update only the matching conversation while preserving the other list entries.
const updateConversationPreview = (
  currentConversations: ChatConversation[],
  conversationId: string,
  previewText: string,
  messageTime: string,
) => {
  const updatedConversations = currentConversations.map((conversation) => {
    const isTargetConversation = conversation.id === conversationId
    if (!isTargetConversation) return conversation

    const updatedConversation = {
      ...conversation,
      lastMessage: previewText,
      lastMessageAt: messageTime,
    }
    return updatedConversation
  })

  return updatedConversations
}

const ChatPage = () => {
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [users, setUsers] = useState<ChatUser[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [selectedConversationId, setSelectedConversationId] = useState('')
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [myAvailability, setMyAvailability] = useState<ChatAvailability>('online')
  const [socketConnected, setSocketConnected] = useState(false)
  const [loadingConversations, setLoadingConversations] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [pageError, setPageError] = useState('')
  const [messageError, setMessageError] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const conversationRef = useRef('')

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId],
  )

  const loadConversations = useCallback(async () => {
    const [conversationResponse, userResponse] = await Promise.all([
      apiClient.get<ApiEnvelope<ConversationListResponse>>('/chat/conversations'),
      apiClient.get<ApiEnvelope<{ users: ChatUser[] }>>('/chat/users'),
    ])
    setConversations(conversationResponse.data.data.conversations)
    setCurrentUserId(conversationResponse.data.data.currentUserId)
    setUsers(
      userResponse.data.data.users.map((user) => ({
        ...user,
        id: Number(user.id),
      })),
    )
    setSelectedConversationId((current) => {
      if (current && conversationResponse.data.data.conversations.some((item) => item.id === current)) {
        return current
      }
      return conversationResponse.data.data.conversations[0]?.id ?? ''
    })
  }, [])

  const updatePresence = useCallback((update: PresenceUpdate) => {
    if (currentUserId === update.userId) {
      setMyAvailability(update.availability)
    }
    setUsers((current) =>
      current.map((user) =>
        user.id === update.userId
          ? { ...user, availability: update.availability, lastSeenAt: update.lastSeenAt }
          : user,
      ),
    )
    setConversations((current) =>
      current.map((conversation) => ({
        ...conversation,
        participants: conversation.participants.map((participant) =>
          participant.id === update.userId
            ? {
                ...participant,
                availability: update.availability,
                lastSeenAt: update.lastSeenAt,
              }
            : participant,
        ),
      })),
    )
  }, [currentUserId])

  const markRead = useCallback(async (conversationId: string) => {
    try {
      const response = await apiClient.post<ApiEnvelope<{ lastReadMessageId: number }>>(
        `/chat/conversations/${encodeURIComponent(conversationId)}/read`,
      )
      const lastReadMessageId = response.data.data.lastReadMessageId
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                unreadCount: 0,
                lastReadMessageId,
                participants: conversation.participants.map((participant) =>
                  participant.id === currentUserId
                    ? { ...participant, lastReadMessageId }
                    : participant,
                ),
              }
            : conversation,
        ),
      )
    } catch (error) {
      console.error('Unable to mark chat as read:', error)
    }
  }, [currentUserId])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      setLoadingConversations(true)
      setPageError('')
      try {
        await loadConversations()
      } catch (error) {
        if (active) {
          setPageError(
            error instanceof Error ? error.message : 'Unable to load conversations.',
          )
        }
      } finally {
        if (active) setLoadingConversations(false)
      }
    }
    void initialize()
    return () => {
      active = false
    }
  }, [loadConversations])

  useEffect(() => {
    const socket = io(getSocketOrigin(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setSocketConnected(true)
      setMessageError('')
      void loadConversations().catch((error: unknown) => {
        console.error('Unable to synchronize chats after reconnect:', error)
      })
      const activeConversationId = conversationRef.current
      if (activeConversationId) {
        void apiClient
          .get<ApiEnvelope<MessageListResponse>>(
            `/chat/conversations/${encodeURIComponent(activeConversationId)}/messages`,
          )
          .then((response) => {
            if (conversationRef.current === activeConversationId) {
              setMessages(response.data.data.messages)
              void markRead(activeConversationId)
            }
          })
          .catch((error: unknown) => {
            console.error('Unable to synchronize active chat after reconnect:', error)
          })
      }
    })
    socket.on('disconnect', () => {
      setSocketConnected(false)
      setMyAvailability('offline')
    })
    socket.on('connect_error', (error: Error) => {
      setSocketConnected(false)
      setMessageError(`Realtime connection unavailable: ${error.message}`)
    })
    socket.on('presence:snapshot', (presence: PresenceUpdate[]) => {
      presence.forEach(updatePresence)
    })
    socket.on('presence:update', updatePresence)
    socket.on('chat:conversation:new', () => {
      void loadConversations().catch((error: unknown) => {
        console.error('Unable to refresh conversations:', error)
      })
    })
    socket.on(
      'chat:message:new',
      ({ conversationId, message }: { conversationId: string; message: ChatMessage }) => {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  lastMessage: message.text || message.files[0]?.fileName || 'Attachment',
                  lastMessageAt: message.createdAt,
                  unreadCount:
                    message.senderId !== currentUserId && conversationId !== conversationRef.current
                      ? conversation.unreadCount + 1
                      : conversation.unreadCount,
                }
              : conversation,
          ).sort(
            (left, right) =>
                new Date(right.lastMessageAt ?? 0).getTime() -
                new Date(left.lastMessageAt ?? 0).getTime(),
          ),
        )
        if (conversationId === conversationRef.current) {
          setMessages((current) =>
            current.some((existing) => existing.id === message.id)
              ? current
              : [...current, message],
          )
          if (message.senderId !== currentUserId) void markRead(conversationId)
        }
      },
    )
    socket.on(
      'chat:message:deleted',
      ({
        conversationId,
        messageId,
      }: {
        conversationId: string
        messageId: string
      }) => {
        setMessages((current) =>
          current.map((message) =>
            message.id === messageId
              ? { ...message, text: '', deleted: true, files: [] }
              : message,
          ),
        )
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? { ...conversation, lastMessage: 'Message deleted' }
              : conversation,
          ),
        )
      },
    )
    socket.on(
      'chat:read',
      ({
        conversationId,
        userId,
        lastReadMessageId,
      }: {
        conversationId: string
        userId: number
        lastReadMessageId: number
      }) => {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                    unreadCount: userId === currentUserId ? 0 : conversation.unreadCount,
                  participants: conversation.participants.map((participant) =>
                    participant.id === userId
                      ? { ...participant, lastReadMessageId }
                      : participant,
                  ),
                }
              : conversation,
          ),
        )
        if (userId !== currentUserId && conversationId === conversationRef.current) {
          setMessages((current) =>
            current.map((message) =>
              message.senderId === currentUserId && message.cursor <= lastReadMessageId
                ? { ...message, seen: true }
                : message,
            ),
          )
        }
      },
    )
    socket.on('chat:error', ({ message }: { message: string }) => setMessageError(message))

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [currentUserId, loadConversations, markRead, updatePresence])

  useEffect(() => {
    conversationRef.current = selectedConversationId
    if (!selectedConversationId) return

    let active = true
    const loadMessages = async () => {
      setLoadingMessages(true)
      setMessageError('')
      try {
        const response = await apiClient.get<ApiEnvelope<MessageListResponse>>(
          `/chat/conversations/${encodeURIComponent(selectedConversationId)}/messages`,
        )
        if (!active) return
        setMessages(response.data.data.messages)
        await markRead(selectedConversationId)
      } catch (error) {
        if (active) {
          setMessageError(
            error instanceof Error ? error.message : 'Unable to load messages.',
          )
        }
      } finally {
        if (active) setLoadingMessages(false)
      }
    }
    void loadMessages()
    return () => {
      active = false
    }
  }, [markRead, selectedConversationId])

  const sendMessage = async (text: string, files: File[]) => {
    if (!selectedConversation) return

    const formData = createMessageFormData(text, files)

    try {
      const response = await apiClient.post<ApiEnvelope<{ message: ChatMessage }>>(
        `/chat/conversations/${encodeURIComponent(selectedConversation.id)}/messages`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )

      const sentMessage = response.data.data.message
      const previewText = getMessagePreview(text, files)

      setMessages((currentMessages) => {
        const updatedMessages = appendMessageIfMissing(
          currentMessages,
          sentMessage,
        )
        return updatedMessages
      })

      setConversations((currentConversations) => {
        const updatedConversations = updateConversationPreview(
          currentConversations,
          selectedConversation.id,
          previewText,
          sentMessage.createdAt,
        )
        return updatedConversations
      })

      setMessageError('')
    } catch (error) {
      setMessageError(
        error instanceof Error ? error.message : 'Unable to send message.',
      )
      throw error
    }
  }

  const createConversation = async (name: string, memberIds: number[]) => {
    const response = await apiClient.post<ApiEnvelope<{ conversationId: string }>>(
      '/chat/conversations',
      { name, memberIds },
    )
    await loadConversations()
    setMessages([])
    setSelectedConversationId(response.data.data.conversationId)
    setCreateDialogOpen(false)
  }

  const deleteMessage = async (messageId: string) => {
    try {
      await apiClient.delete(`/chat/messages/${encodeURIComponent(messageId)}`)
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? { ...message, text: '', deleted: true, files: [] }
            : message,
        ),
      )
    } catch (error) {
      setMessageError(
        error instanceof Error ? error.message : 'Unable to delete message.',
      )
    }
  }

  const downloadFile = async (fileId: number, fileName: string) => {
    try {
      const response = await apiClient.get(`/chat/files/${fileId}`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setMessageError(
        error instanceof Error ? error.message : 'Unable to download attachment.',
      )
    }
  }

  const setAvailability = (availability: ChatAvailability) => {
    setMyAvailability(availability)
    socketRef.current?.emit('presence:set', availability)
  }

  const selectConversation = (conversationId: string) => {
    conversationRef.current = conversationId
    setMessages([])
    setSelectedConversationId(conversationId)
  }

  return (
    <main className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-app-border bg-app-surface shadow-sm">
      {pageError ? (
        <div role="alert" className="m-auto max-w-lg p-6 text-center text-sm text-app-error">
          {pageError}
          <button
            type="button"
            className="ml-3 text-app-primary-700 underline"
            onClick={() => void loadConversations().catch(() => setPageError('Unable to load conversations.'))}
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <ChatLeftSection
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={selectConversation}
            onCreateConversation={() => setCreateDialogOpen(true)}
            mobileHidden={Boolean(selectedConversation)}
            loading={loadingConversations}
            availability={myAvailability}
            onAvailabilityChange={setAvailability}
            currentUserId={currentUserId}
          />
          <ChatRightSection
            conversation={selectedConversation}
            messages={messages}
            currentUserId={currentUserId}
            loading={loadingMessages}
            socketConnected={socketConnected}
            error={messageError}
            onSendMessage={sendMessage}
            onDeleteMessage={deleteMessage}
            onDownloadFile={downloadFile}
            onBack={() => selectConversation('')}
          />
        </>
      )}
      <CreateChatDialog
        open={createDialogOpen}
        users={users}
        onClose={() => setCreateDialogOpen(false)}
        onCreate={createConversation}
      />
    </main>
  )
}

export default ChatPage

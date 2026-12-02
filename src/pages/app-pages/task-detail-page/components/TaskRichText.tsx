import type { ReactNode } from 'react'

const allowedTags = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'H1',
  'H2',
  'H3',
  'A',
])

const renderNode = (node: Node, key: string): ReactNode => {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof HTMLElement)) return null
  if (node.tagName === 'BR') return <br key={key} />

  const children = Array.from(node.childNodes).map((child, index) =>
    renderNode(child, `${key}-${index}`),
  )
  if (!allowedTags.has(node.tagName)) return children

  const className = {
    P: 'my-2 first:mt-0',
    UL: 'my-2 list-disc pl-6',
    OL: 'my-2 list-decimal pl-6',
    BLOCKQUOTE: 'my-2 border-l-2 border-app-border pl-3 italic',
    H1: 'my-3 text-lg font-semibold text-app-text',
    H2: 'my-3 text-base font-semibold text-app-text',
    H3: 'my-2 text-sm font-semibold text-app-text',
  }[node.tagName]
  const Component = node.tagName.toLowerCase() as
    | 'p'
    | 'br'
    | 'strong'
    | 'b'
    | 'em'
    | 'i'
    | 'u'
    | 's'
    | 'ul'
    | 'ol'
    | 'li'
    | 'blockquote'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'a'
  if (node.tagName === 'A') {
    const href = node.getAttribute('href')
    if (!href) return <>{children}</>
    try {
      const url = new URL(href, window.location.origin)
      if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return <>{children}</>
    } catch {
      return <>{children}</>
    }
    return <a key={key} href={href} target="_blank" rel="noreferrer">{children}</a>
  }
  return <Component key={key} className={className}>{children}</Component>
}

interface TaskRichTextProps {
  value?: string
}

const TaskRichText = ({ value }: TaskRichTextProps) => {
  if (!value?.trim()) {
    return <p className="text-sm text-app-text-muted">No description provided.</p>
  }

  const parsed = new DOMParser().parseFromString(value, 'text/html')
  return (
    <div className="task-rich-text text-sm leading-6 text-app-text-secondary">
      {Array.from(parsed.body.childNodes).map((node, index) =>
        renderNode(node, `description-${index}`),
      )}
    </div>
  )
}

export default TaskRichText

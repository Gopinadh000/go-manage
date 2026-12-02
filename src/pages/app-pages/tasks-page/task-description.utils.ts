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

const isSafeLink = (href: string) => {
  try {
    const protocol = new URL(href, window.location.origin).protocol
    return protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:'
  } catch {
    return false
  }
}

const cleanNode = (node: Node) => {
  if (!(node instanceof Element)) return

  if (!allowedTags.has(node.tagName)) {
    const parent = node.parentNode
    if (!parent) return
    Array.from(node.childNodes).forEach(cleanNode)
    while (node.firstChild) parent.insertBefore(node.firstChild, node)
    parent.removeChild(node)
    return
  }

  const href = node.tagName === 'A' ? node.getAttribute('href') : null
  Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name))
  if (href && isSafeLink(href)) node.setAttribute('href', href)

  Array.from(node.childNodes).forEach(cleanNode)
}

export const sanitizeTaskDescriptionHtml = (html: string) => {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  Array.from(parsed.body.childNodes).forEach(cleanNode)
  return parsed.body.innerHTML
}

export const taskDescriptionToPlainText = (description: string) => {
  const parsed = new DOMParser().parseFromString(description, 'text/html')
  parsed.body.querySelectorAll('script, style').forEach((node) => node.remove())
  parsed.body.querySelectorAll('br').forEach((node) => node.replaceWith(' '))
  parsed.body
    .querySelectorAll('p, div, li, blockquote, h1, h2, h3')
    .forEach((node) => {
      node.insertAdjacentText('beforebegin', ' ')
      node.insertAdjacentText('afterend', ' ')
    })

  return (parsed.body.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

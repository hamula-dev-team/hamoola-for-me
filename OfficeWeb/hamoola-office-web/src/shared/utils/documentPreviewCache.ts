// Session in-memory object URL cache for immediate uploaded/captured image thumbnails across wizard steps

const previewCache = new Map<string, string>()

export function setDocumentPreview(documentId: string, file: File): string | null {
  if (!documentId || !file.type.startsWith('image/')) return null
  const existing = previewCache.get(documentId)
  if (existing) {
    URL.revokeObjectURL(existing)
  }
  const url = URL.createObjectURL(file)
  previewCache.set(documentId, url)
  return url
}

export function getDocumentPreview(documentId?: string | null): string | null {
  if (!documentId) return null
  return previewCache.get(documentId) ?? null
}

export function removeDocumentPreview(documentId?: string | null): void {
  if (!documentId) return
  const existing = previewCache.get(documentId)
  if (existing) {
    URL.revokeObjectURL(existing)
    previewCache.delete(documentId)
  }
}

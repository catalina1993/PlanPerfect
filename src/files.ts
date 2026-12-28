/** Uploaded files are kept in IndexedDB on this device, because they can be large. */
const DB = 'planperfect-files'

function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('files')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('files', mode)
      const req = run(tx.objectStore('files'))
      tx.oncomplete = () => {
        resolve(req.result)
        db.close()
      }
      tx.onerror = tx.onabort = () => {
        reject(tx.error)
        db.close()
      }
    }
  })
}

export const saveFile = (id: string, file: Blob) => withStore('readwrite', (s) => s.put(file, id))
export const readFile = (id: string) =>
  withStore<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)
export const deleteFile = (id: string) =>
  withStore('readwrite', (s) => s.delete(id)).catch(() => undefined)

export function sizeText(bytes: number) {
  if (bytes < 1000) return `${bytes} bytes`
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

/** Shrinks a photo so that it fits in the space a browser gives the app. */
export async function shrinkPhoto(file: File, max = 900): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.75)
  } finally {
    URL.revokeObjectURL(url)
  }
}

interface ClaudeHost {
  use(name: string): Promise<{ save(f: { filename: string; data: Blob }): Promise<unknown> } | null>
}

/** Offers a file to the person. Inside Claude, pages must ask the host to do it. */
export async function download(name: string, data: Blob) {
  const host = (window as { claude?: ClaudeHost }).claude
  if (host) {
    const downloads = await host.use('downloads')
    if (!downloads) throw new Error('Downloads are not available here')
    await downloads.save({ filename: name, data })
    return
  }
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

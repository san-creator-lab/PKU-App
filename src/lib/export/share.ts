/** Getting a finished file off the device: the share sheet, or a download. */

export type FileKind = 'pdf' | 'xlsx' | 'csv'

export const FILE_TYPE: Record<FileKind, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
}

export const makeFile = (base: string, kind: FileKind, body: Uint8Array | string): File =>
  new File([body as BlobPart], `${base}.${kind}`, { type: FILE_TYPE[kind] })

/** Can this device hand such a file to another app (mail, WhatsApp, Files)? */
export function canShare(kind: FileKind): boolean {
  try {
    return navigator.canShare({ files: [makeFile('proef', kind, 'x')] })
  } catch {
    // no share sheet in this browser at all
    return false
  }
}

/**
 * Opens the share sheet. Has to run straight from a tap, so the file must be
 * ready. 'closed' means the parent changed their mind; that is not an error.
 */
export async function shareFile(file: File, title: string): Promise<'shared' | 'closed' | 'failed'> {
  try {
    await navigator.share({ files: [file], title })
    return 'shared'
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError' ? 'closed' : 'failed'
  }
}

export function saveFile(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  // Safari still reads the address after the click: do not take it away yet
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

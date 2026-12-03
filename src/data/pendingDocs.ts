/** Fotos/PDFs, die über „+ → Aus einem Brief erstellen“ gewählt wurden und sofort ausgewertet werden sollen */
let pending: File[] = []
export const setPendingDocs = (files: File[]) => { pending = files }
export const takePendingDocs = () => { const f = pending; pending = []; return f }

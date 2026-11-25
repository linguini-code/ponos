/**
 * Propose le fichier à l'utilisateur : feuille de partage (iPhone/Android : Fichiers, iCloud, Drive…)
 * si possible, sinon téléchargement classique. Retourne false si l'utilisateur a annulé.
 */
export async function shareOrDownload(fileName: string, content: string): Promise<boolean> {
  const file = new File([content], fileName, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // partage impossible : on retombe sur le téléchargement
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

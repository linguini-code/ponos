// Alertes de fin de repos : son (Web Audio), vibration, notification système.

let ctx: AudioContext | null = null

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } }

/**
 * À appeler lors d'un geste de l'utilisateur : iOS n'autorise le son qu'après une interaction.
 * Le type de session « transient » (Safari 16.4+) joue un son court en baissant la musique
 * au lieu de la couper.
 */
export function unlockAudio(): void {
  try {
    const nav = navigator as AudioSessionNavigator
    if (nav.audioSession && nav.audioSession.type !== 'transient') nav.audioSession.type = 'transient'
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      ctx = new Ctor()
      // son silencieux pour « débloquer » le contexte sur iOS
      const buf = ctx.createBuffer(1, 1, 22050)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* son indisponible : l'alerte visuelle reste */
  }
}

/** Trois bips courts, le dernier plus aigu. */
export function playEndSound(): void {
  if (!ctx) return
  try {
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime + 0.05
    ;[0, 0.3, 0.6].forEach((offset, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'sine'
      osc.frequency.value = i === 2 ? 1320 : 880
      const start = t0 + offset
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.6, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(start)
      osc.stop(start + 0.25)
    })
  } catch {
    /* ignore */
  }
}

/** Vibration (Android ; n'existe pas sur iPhone). */
export function vibrate(): void {
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300])
  } catch {
    /* ignore */
  }
}

export type NotificationState = 'unsupported' | NotificationPermission

export function notificationState(): NotificationState {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

export async function requestNotifications(): Promise<NotificationState> {
  if (typeof Notification === 'undefined') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/** Notification système via le service worker (seule voie possible sur Android et iPhone installé). */
export async function notify(title: string, body: string): Promise<void> {
  if (notificationState() !== 'granted') return
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    tag: 'ponos-repos',
    renotify: true,
    icon: 'pwa-192.png',
    badge: 'pwa-192.png',
    vibrate: [300, 150, 300],
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, options)
    else new Notification(title, options)
  } catch {
    /* ignore */
  }
}

// Ajouté au service worker généré : toucher la notification de fin de repos ramène à l'app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const client = clients.find((c) => 'focus' in c)
      return client ? client.focus() : self.clients.openWindow(self.registration.scope)
    }),
  )
})

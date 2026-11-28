const CACHE_NAME = 'orbit-cache-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/manifest.webmanifest',
];

// Simpan file inti ke cache saat pertama kali install
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Aktifkan service worker baru dan hapus cache lama
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Ambil dari cache jika offline, atau dari internet jika online
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});

// ==========================================
// FITUR NOTIFIKASI (ANTI TENGGELAM)
// ==========================================

// Terima pesan dari aplikasi utama untuk menampilkan notifikasi
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag } = event.data.payload;
    
    self.registration.showNotification(title, {
      body: body,
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      requireInteraction: true, // <--- KUNCI UTAMA: Notifikasi tidak akan hilang sampai diklik
      tag: tag, // Mencegah notifikasi dobel untuk event yang sama
      vibrate: [200, 100, 200], // Pola getar di HP
      data: event.data.payload.data
    });
  }
});

// Saat notifikasi diklik
self.addEventListener('notificationclick', (event) => {
  event.notification.close(); // Tutup notifikasi

  // Buka aplikasi saat notifikasi diklik
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
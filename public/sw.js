// Service Worker for Push Notifications and Offline Cache
const CACHE_NAME = 'promo-brindes-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
];

// Dynamic cache for API responses
const API_CACHE_NAME = 'promo-brindes-api-v2';
const API_CACHE_MAX_AGE = 5 * 60 * 1000; // 5 minutes

self.addEventListener('install', (event) => {
  console.log('[SW] Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Service Worker activated');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== API_CACHE_NAME)
          .map((name) => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => clients.claim())
  );
});

// Fetch handler with network-first strategy for API, cache-first for static
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip chrome-extension and other non-http requests
  if (!url.protocol.startsWith('http')) return;

  // NEVER intercept Supabase REST or Edge Functions — let the browser handle
  // them directly so real errors (CORS, 4xx/5xx, network) reach the app
  // instead of a synthetic 503 "Offline" response from the SW.
  if (
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/functions/') ||
    url.pathname.includes('/auth/v1/') ||
    url.pathname.includes('/storage/v1/') ||
    url.pathname.includes('/realtime/v1/') ||
    url.hostname.endsWith('.supabase.co') ||
    url.hostname.endsWith('.supabase.in') ||
    url.hostname.endsWith('.functions.supabase.co')
  ) {
    return; // bypass SW entirely
  }


  // Static assets - cache first, network fallback
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirstStrategy(request));
    return;
  }

  // HTML pages - network first
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirstStrategy(request));
    return;
  }

  // Default: try network, fallback to cache
  event.respondWith(networkFirstStrategy(request));
});

function isStaticAsset(url) {
  const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff', '.woff2', '.ttf'];
  return staticExtensions.some(ext => url.pathname.endsWith(ext));
}

async function cacheFirstStrategy(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    // Refresh cache in background
    fetch(request).then((response) => {
      if (response.ok) {
        caches.open(CACHE_NAME).then((cache) => cache.put(request, response));
      }
    }).catch(() => {});
    return cachedResponse;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.log('[SW] Cache first strategy failed:', error);
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirstStrategy(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(API_CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return offline page for navigation requests
    if (request.headers.get('accept')?.includes('text/html')) {
      const offlineResponse = await caches.match('/');
      if (offlineResponse) return offlineResponse;
    }
    
    return new Response(JSON.stringify({ error: 'Offline', cached: false }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received:', event);
  
  let data = {
    title: 'Novo Alerta',
    body: 'Você tem um novo alerta no sistema financeiro',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: 'alert-notification',
    data: {
      url: '/alertas'
    }
  };

  if (event.data) {
    try {
      const pushData = event.data.json();
      data = { ...data, ...pushData };
      console.log('[SW] Push data parsed:', data);
    } catch (e) {
      console.error('[SW] Error parsing push data:', e);
      try {
        const textData = event.data.text();
        data.body = textData;
      } catch (e2) {
        console.error('[SW] Error getting push text:', e2);
      }
    }
  }

  // Determine priority styling
  const isSecurityAlert = data.tag?.includes('security') || data.title?.includes('🔒');
  const isCritical = data.prioridade === 'critica' || data.severity === 'critical';
  const isHigh = data.prioridade === 'alta' || data.severity === 'high';

  const options = {
    body: data.body,
    icon: data.icon || '/favicon.ico',
    badge: data.badge || '/favicon.ico',
    tag: data.tag || 'alert-notification',
    data: data.data || { url: isSecurityAlert ? '/seguranca' : '/alertas' },
    vibrate: isCritical ? [500, 200, 500, 200, 500] : isHigh ? [300, 100, 300] : [200, 100, 200],
    requireInteraction: isCritical || isHigh,
    silent: false,
    renotify: true,
    timestamp: Date.now(),
    actions: isSecurityAlert ? [
      { action: 'view', title: '🔍 Ver Detalhes' },
      { action: 'resolve', title: '✓ Resolver' }
    ] : [
      { action: 'view', title: 'Ver Alerta' },
      { action: 'dismiss', title: 'Dispensar' }
    ]
  };

  console.log('[SW] Showing notification with options:', options);

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event);
  
  event.notification.close();

  const action = event.action;
  const notificationData = event.notification.data || {};

  if (action === 'dismiss') {
    console.log('[SW] Notification dismissed');
    return;
  }

  // Determine URL based on action and notification type
  let urlToOpen = notificationData.url || '/alertas';
  
  if (action === 'resolve' && notificationData.alertId) {
    urlToOpen = `/seguranca?resolve=${notificationData.alertId}`;
  } else if (action === 'view') {
    urlToOpen = notificationData.url || '/seguranca';
  }

  console.log('[SW] Opening URL:', urlToOpen);

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        // Aba já aberta: foca e pede a navegação ao app (NavigationTracker),
        // que passa pela guarda de não salvos. client.navigate() recarregaria
        // o documento e descartaria formulário em edição e escopo em memória.
        for (const client of windowClients) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            return client.focus().catch(() => client).then((focused) => {
              (focused || client).postMessage({ type: 'nav', url: urlToOpen });
            });
          }
        }
        // If no window is open, open a new one
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

self.addEventListener('notificationclose', (event) => {
  console.log('[SW] Notification closed:', event.notification.tag);
});

// Handle background sync for offline notifications
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag);
  if (event.tag === 'sync-notifications') {
    event.waitUntil(syncNotifications());
  }
});

async function syncNotifications() {
  console.log('[SW] Syncing pending notifications...');
  // This could be used to sync any pending notification states
}

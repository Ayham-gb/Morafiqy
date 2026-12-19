const CACHE_NAME = 'morafiqy-health-v15';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// تثبيت الملفات الأساسية للعمل بدون إنترنت وتفعيل التحديث فوراً
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

// حذف أي نسخ قديمة من الكاش والسيطرة الفورية على الصفحات
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// جلب البيانات بذكاء: يجرب النت أولاً (بمهلة 3 ثوانٍ للنت الضعيف)، وإلا يفتح النسخة الأوفلاين فوراً
self.addEventListener('fetch', (event) => {
  // تجاهل الطلبات الخارجية مثل روابط واتساب أو الاتصال الهاتفي
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    new Promise((resolve) => {
      let settled = false;

      // مهلة 3 ثوانٍ فقط، إذا تأخر النت يفتح النسخة المحفوظة حتى لا ينتظر المستخدم
      const timeoutId = setTimeout(() => {
        if (!settled) {
          caches.match(event.request).then((cached) => {
            if (cached) {
              settled = true;
              resolve(cached);
            }
          });
        }
      }, 3000);

      fetch(event.request)
        .then((networkRes) => {
          clearTimeout(timeoutId);
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          if (!settled) {
            settled = true;
            resolve(networkRes);
          }
        })
        .catch(() => {
          clearTimeout(timeoutId);
          caches.match(event.request).then((cached) => {
            if (!settled) {
              settled = true;
              resolve(cached || caches.match('./index.html'));
            }
          });
        });
    })
  );
});

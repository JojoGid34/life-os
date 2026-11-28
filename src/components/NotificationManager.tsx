'use client';

import { useEffect } from 'react';
import { requestNotificationPermission, checkAndShowNotifications } from '@/lib/notifications';

export default function NotificationManager() {
  useEffect(() => {
    // Minta izin notifikasi saat aplikasi pertama kali dibuka
    requestNotificationPermission().then(granted => {
      if (granted) {
        // Cek setiap 1 menit (60000 ms)
        const interval = setInterval(() => {
          checkAndShowNotifications();
        }, 60000);
        return () => clearInterval(interval);
      }
    });
  }, []);

  return null; // Komponen ini nggak nampilin UI apa-apa
}
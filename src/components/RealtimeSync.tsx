'use client';

import { useEffect } from 'react';
import { subscribeRealtimeSync } from '@/lib/sync';

export default function RealtimeSync() {
  useEffect(() => {
    const channel = subscribeRealtimeSync();
    return () => {
      if (channel) channel.unsubscribe();
    };
  }, []);
  return null;
}
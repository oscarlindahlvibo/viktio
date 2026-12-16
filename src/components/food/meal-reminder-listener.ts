import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { PluginListenerHandle } from '@capacitor/core';
import { useLocation } from 'react-router-dom';
import { useRouter } from '@/lib/navigation';
import { mealNotificationHref, refreshMealReminders, remindersSupported } from '@/lib/reminders';
import { supabase } from '@/lib/supabase/client';
import { FOOD_LOG_CHANGED } from './undo';

export function useMealReminderListener(userId: string | undefined) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const { key } = useLocation();

  useEffect(() => {
    if (!userId || !remindersSupported()) return;
    let active = true;
    const refresh = () => { void refreshMealReminders(userId, () => active).catch(() => undefined); };
    const listeners: PluginListenerHandle[] = [];

    function track(listener: Promise<PluginListenerHandle>) {
      void listener.then((handle) => {
        if (active) listeners.push(handle);
        else return handle.remove();
      }).catch(() => undefined);
    }

    // Wait until the effect survives StrictMode's setup/cleanup cycle before consuming a retained notification tap.
    queueMicrotask(() => {
      if (!active) return;
      track(LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        if (!active) return;
        const href = mealNotificationHref(notification.extra, userId);
        if (href) routerRef.current.push(href);
      }));
      track(App.addListener('appStateChange', ({ isActive }) => { if (isActive) refresh(); }));
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        active = false;
        void refreshMealReminders(null).catch(() => undefined);
      }
    });
    window.addEventListener(FOOD_LOG_CHANGED, refresh);
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, 60_000);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener(FOOD_LOG_CHANGED, refresh);
      window.clearInterval(timer);
      for (const handle of listeners) void handle.remove().catch(() => undefined);
    };
  }, [userId]);

  useEffect(() => {
    let active = true;
    if (userId) void refreshMealReminders(userId, () => active).catch(() => undefined);
    return () => { active = false; };
  }, [key, userId]);
}

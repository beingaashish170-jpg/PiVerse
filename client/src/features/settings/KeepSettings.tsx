import { useEffect, useEffectEvent } from 'react';
import { authApi, useAuth } from '../auth';
import { prefs } from './prefs';

/** Brings a student's settings along when they sign in, and sends what they change to their account. One of it, for the whole app. */
export default function KeepSettings() {
  const { user } = useAuth(), id = user?.id;
  const arrive = useEffectEvent(() => { if (user) prefs.take(user.id, user.settings ?? {}); });
  useEffect(() => {
    if (!id) return;
    let timer = 0;
    const send = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { const u = prefs.unsaved(); if (u) authApi.updateMe({ settings: u.patch }).then(u.saved, () => undefined); }, 700); // offline: it stays on the list, and goes with the next change or visit
    };
    arrive(); send();
    const off = prefs.on(send);
    return () => { off(); window.clearTimeout(timer); };
  }, [id]);
  return null;
}

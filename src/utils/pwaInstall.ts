import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    listeners.forEach((fn) => fn());
  });
}

export function usePwaInstall() {
  const [, forceRender] = useState(0);

  useEffect(() => {
    const notify = () => forceRender((n) => n + 1);
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  }, []);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

  const canPromptInstall = Boolean(deferredPromptGlobal) && !isStandalone;

  const triggerInstall = async (): Promise<boolean> => {
    if (!deferredPromptGlobal) return false;
    await deferredPromptGlobal.prompt();
    const choice = await deferredPromptGlobal.userChoice;
    if (choice.outcome === 'accepted') {
      deferredPromptGlobal = null;
      listeners.forEach((fn) => fn());
      return true;
    }
    return false;
  };

  return {
    canPromptInstall,
    isStandalone,
    triggerInstall,
  };
}

"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallState {
  platform: "apple-mobile" | "android" | "other" | null;
  installed: boolean;
  prompt: InstallPrompt | null;
  install: () => Promise<void>;
}

const InstallContext = createContext<InstallState>({ platform: null, installed: false, prompt: null, install: async () => {} });

export function SchedulerInstallProvider({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const [platform, setPlatform] = useState<InstallState["platform"]>(null);
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if (signedIn || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.getRegistration("/").then((registration) => {
      registration?.active?.postMessage({ type: "clear-scheduler-notifications" });
      return navigator.clearAppBadge?.();
    }).catch(() => {});
  }, [signedIn]);

  useEffect(() => {
    const device = navigator as Navigator & { standalone?: boolean };
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const syncDisplayMode = () => setInstalled(displayMode.matches || device.standalone === true);
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const completeInstallation = () => {
      setInstalled(true);
      setPrompt(null);
    };

    const appleMobile = /iPhone|iPad|iPod/.test(device.userAgent) || (device.platform === "MacIntel" && device.maxTouchPoints > 1);
    setPlatform(appleMobile ? "apple-mobile" : /Android/i.test(device.userAgent) ? "android" : "other");
    syncDisplayMode();
    displayMode.addEventListener("change", syncDisplayMode);
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", completeInstallation);
    return () => {
      displayMode.removeEventListener("change", syncDisplayMode);
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", completeInstallation);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    setPrompt(null);
    try {
      if ((await prompt.prompt()).outcome === "accepted") setInstalled(true);
    } catch {
      // Manual browser instructions remain available after a rejected prompt.
    }
  }

  return <InstallContext.Provider value={{ platform, installed, prompt, install }}>{children}</InstallContext.Provider>;
}

export function useSchedulerInstallation() {
  return useContext(InstallContext);
}

export function SchedulerInstallHelp() {
  const { platform, installed, prompt, install } = useSchedulerInstallation();

  return <section className="card" id="install-scheduler" aria-labelledby="install-scheduler-heading">
    <h2 id="install-scheduler-heading">Install Scheduler</h2>
    {installed ? <p role="status">Scheduler is installed on this device.</p> : <>
      {prompt && <p><button type="button" onClick={install}>Install Scheduler App</button></p>}
      {(platform === null || platform === "apple-mobile") &&
        <p><strong>iPhone or iPad.</strong> Open this site in Safari and tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. If offered, turn on <strong>Open as Web App</strong>. Tap the Guild icon on your Home Screen and sign in.</p>}
      {(platform === null || platform === "android") &&
        <p><strong>Android.</strong> Open the Chrome menu and choose <strong>Add to Home screen</strong> or <strong>Install app</strong>. Open the Guild icon and sign in.</p>}
      {platform === "other" &&
        <p>Use the install option in your browser’s address bar or menu. On a Mac in Safari, use <strong>File</strong> and <strong>Add to Dock</strong>.</p>}
      <p className="field-help">You can also use Scheduler in your browser.</p>
    </>}
  </section>;
}

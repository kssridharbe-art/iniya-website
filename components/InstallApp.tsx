"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Registers the service worker and shows an "Install app" button when the
 * browser offers an install prompt. On iOS Safari there is no prompt event,
 * so the button shows the Share -> Add to Home Screen hint instead.
 */
export function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [installed, setInstalled] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);

    const ua = window.navigator.userAgent;
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (ua.includes("Macintosh") && "ontouchend" in window);
    setIsIos(ios);

    // The head script captures the prompt before hydration; pick it up if it
    // already fired, and listen for it arriving later.
    const captured = (window as unknown as { __installPrompt?: BeforeInstallPromptEvent })
      .__installPrompt;
    if (captured) setPromptEvent(captured);

    const onReady = () => {
      const e = (window as unknown as { __installPrompt?: BeforeInstallPromptEvent })
        .__installPrompt;
      if (e) setPromptEvent(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("installprompt-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("installprompt-ready", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    const evt =
      promptEvent ??
      (window as unknown as { __installPrompt?: BeforeInstallPromptEvent })
        .__installPrompt ??
      null;
    if (evt) {
      await evt.prompt();
      const choice = await evt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      (window as unknown as { __installPrompt?: BeforeInstallPromptEvent | null })
        .__installPrompt = null;
      setPromptEvent(null);
      return;
    }
    setShowHint(true);
  }

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={install}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-400/20"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
        Install app
      </button>

      {showHint && (
        <div className="mt-2 rounded-xl border border-[#22304a] bg-[#0b1220] p-3 text-[11px] leading-relaxed text-slate-400">
          {isIos ? (
            <>
              On iPhone or iPad: tap <b className="text-slate-200">Share</b>, then{" "}
              <b className="text-slate-200">Add to Home Screen</b>.
            </>
          ) : (
            <>
              Open your browser menu and choose{" "}
              <b className="text-slate-200">Install app</b> or{" "}
              <b className="text-slate-200">Add to Home screen</b>. In Chrome
              and Edge the icon also appears in the address bar.
            </>
          )}
        </div>
      )}
    </div>
  );
}

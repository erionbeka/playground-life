import { createRoot } from "react-dom/client";
import { SplashScreen } from "@capacitor/splash-screen";
import { Capacitor } from "@capacitor/core";
import App from "./App.tsx";
import "./index.css";

const rootElement = document.getElementById("root");
const splash = document.getElementById("app-splash");

if (!rootElement) {
  throw new Error("Playground Life root element was not found.");
}

createRoot(rootElement).render(<App />);

const isNative = Capacitor.isNativePlatform();
let appReady = false;
let nativeHidden = false;
let dismissed = false;

function dismissHtmlSplash() {
  if (dismissed) return;
  dismissed = true;

  if (!splash) return;
  splash.classList.add("is-hidden");
  window.setTimeout(() => splash.remove(), 250);
}

function finishStartup() {
  if (!appReady || nativeHidden) return;
  nativeHidden = true;

  if (isNative) {
    void SplashScreen.hide()
      .catch((error) => {
        console.error("Could not hide native splash screen:", error);
      })
      .finally(dismissHtmlSplash);
    return;
  }

  dismissHtmlSplash();
}

const observer = new MutationObserver(() => {
  if (rootElement.textContent?.trim()) {
    appReady = true;
    observer.disconnect();
    finishStartup();
  }
});

observer.observe(rootElement, {
  childList: true,
  subtree: true,
  characterData: true,
});

if (rootElement.textContent?.trim()) {
  appReady = true;
  observer.disconnect();
  finishStartup();
}

// Safety fallback if the application cannot complete its initial render.
window.setTimeout(() => {
  if (dismissed) return;

  if (isNative && !nativeHidden) {
    nativeHidden = true;
    void SplashScreen.hide()
      .catch((error) => {
        console.error("Could not hide native splash screen after timeout:", error);
      })
      .finally(dismissHtmlSplash);
    return;
  }

  dismissHtmlSplash();
}, 10000);

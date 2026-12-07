"use client";
// On a phone or tablet in the browser, once per device after signing in: a
// hint that UNPAUSE is also available as an app.
import { useEffect, useState } from "react";
import {
  ANDROID_APK_URL,
  DOWNLOAD_URL,
  APP_STORE_URL,
  phoneSystem,
  type PhoneSystem,
} from "@/lib/app-links";
import { inDesktopApp, nativeApp } from "@/lib/native-app";
import { settingsHash } from "@/lib/settings-sections";
import { useT } from "./i18n";
import { Modal } from "./ui";

const SEEN = "unpause-app-promo";

export function AppPromo({ paused }: { paused: boolean }) {
  const t = useT();
  const [system, setSystem] = useState<PhoneSystem | null>(null);
  useEffect(() => {
    if (paused || nativeApp() || inDesktopApp() || "UnpauseApp" in window)
      return;
    const found = phoneSystem(navigator.userAgent, navigator.maxTouchPoints);
    if (!found) return;
    try {
      if (localStorage.getItem(SEEN)) return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => setSystem(found), 1500);
    return () => window.clearTimeout(timer);
  }, [paused]);
  const close = () => {
    try {
      localStorage.setItem(SEEN, String(Date.now()));
    } catch {}
    setSystem(null);
  };
  if (!system) return null;
  const ios = system === "ios";
  return (
    <Modal
      open
      sheet
      onClose={close}
      title={t("UNPAUSE gibt es auch als App", "UNPAUSE is an app, too")}
    >
      <p>
        {ios
          ? t(
              "Für iPhone und iPad gibt es UNPAUSE als App – mit Widgets, Mitteilungen, Siri und Kurzbefehlen, Teilen aus jeder App und einer Offline-Kopie. Du bekommst sie im App Store.",
              "UNPAUSE is available for iPhone and iPad – with widgets, notifications, Siri and Shortcuts, sharing from any app and an offline copy. It is available on the App Store.",
            )
          : t(
              "Für Android gibt es UNPAUSE als App – mit Widgets, Mitteilungen mit Knöpfen, Schnellerfassung als Kachel und Teilen aus jeder App. Du lädst sie direkt von github.com/Aryan012334/UNPAUSE, ohne Play Store; neue Versionen findet sie selbst.",
              "UNPAUSE is available for Android – with widgets, notifications with buttons, quick capture as a tile and sharing from any app.",
            )}
      </p>
      <p className="muted">
        {t(
          "In der App meldest du dich bei dieser Instanz an. ",
          "In the app you sign in to this instance. ",
        )}
        {!ios && (
          <>
            <a href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">
              {t("So geht die Installation", "How to install it")}
            </a>
            {" · "}
          </>
        )}
        <a
          href={settingsHash({
            area: "settings",
            section: "devices",
            anchor: "apps",
          })}
          onClick={close}
        >
          {t("Später in den Einstellungen", "Later in the settings")}
        </a>
      </p>
      <div className="modal-actions">
        <button type="button" className="button" onClick={close}>
          {t("Nicht jetzt", "Not now")}
        </button>
        <a
          className="button primary"
          href={ios ? APP_STORE_URL : ANDROID_APK_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
        >
          {ios
            ? t("Im App Store laden", "Download on the App Store")
            : t("App herunterladen", "Download the app")}
        </a>
      </div>
    </Modal>
  );
}

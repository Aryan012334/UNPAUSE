"use client";
// Settings â†’ Darstellung & Sprache: language (profile, all devices),
// light or dark (this device), the workspace's look, Unpause's own (#196) or
// the person's own accent and background (#796; profile, all devices), the page icon above or next to the title (#214,
// profile, all devices), the arrow after links to the web (#217, profile,
// all devices), the related pages and backlinks below pages
// and records (this device), what "> " creates in the editor (#230,
// profile, all devices), the formatting toolbar's buttons, order and
// groups (#292, profile, all devices), the editor's block handles and code blocks
// and draw.io's theme
// and interface (this device),
// "Schriftart" (#512, profile, all devices), "Animationen" (#260, profile, all devices), in the app for iPhone and
// iPad what the swipe from the left edge does (#285, this device), pages at full width (#257,
// profile, all devices),
// keyboard shortcuts, the introduction and "Neuigkeiten nach Updates" with
// "Was ist neu" (#223, profile, all devices), "Beim Ã–ffnen auf dem Handy"
// (lib/start-screen.ts, profile, all devices), "Funktionen" (#378,
// profile, all devices, components/settings/user/feature-modules.tsx).
import { useKeyboardHints } from "@/lib/keyboard-hints";
import { useInUnpauseApp } from "@/lib/native-app";
import { CircleHalf, Gift, Keyboard, Moon, Sun } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useT } from "../../i18n";
import { Select } from "../../select";
import { CONTROL, SaveState, SettingGroup, SettingRow, Switch, SwitchRow, useSaveState } from "../../settings-ui";
import { setLineNumbersByDefault, useLineNumbersByDefault } from "@/lib/code-block-prefs";
import { setBlockHandlesAlways, useBlockHandlesAlways } from "@/lib/block-handle-prefs";
import { setDiscoveryPanelsShown, useDiscoveryPanelsShown } from "@/lib/discovery-panels-prefs";
import { setEdgeSwipePref, useEdgeSwipeChoosable, useEdgeSwipePref, useForwardSwipeHere } from "@/lib/edge-swipe-pref";
import { useUserSettings } from "../user-context";
import { setDrawioPref, useDrawioPrefs } from "@/lib/drawio-prefs";
import { DRAWIO_UIS, type DrawioUi } from "@/lib/drawio";
import type { TextMenuPref } from "@/lib/text-menu-pref";
import { setTextMenuPrefLocal, textMenuPref, useTextMenuPref } from "@/lib/text-menu-pref-client";
import type { PageIconPref } from "@/lib/page-icon-pref";
import { pageIconPref, setPageIconPrefLocal, usePageIconPref } from "@/lib/page-icon-pref-client";
import { externalLinkIcon, setExternalLinkIconLocal, useExternalLinkIcon } from "@/lib/external-link-icon-pref-client";
import type { QuoteShortcutPref } from "@/lib/quote-shortcut-pref";
import { quoteShortcut, setQuoteShortcutLocal, useQuoteShortcut } from "@/lib/quote-shortcut-pref-client";
import type { FormattingToolbarPref } from "@/lib/toolbar-pref";
import { formattingToolbar, setFormattingToolbarLocal, useFormattingToolbar } from "@/lib/toolbar-pref-client";
import { ToolbarLayoutEditor } from "./toolbar-layout-editor";
import { AppearancePreview } from "../previews";
import { FeatureModulesSettings } from "./feature-modules";
import { SidebarToolsSettings } from "./sidebar-tools-settings";
import type { MotionPref } from "@/lib/motion-pref";
import { motionPref, setMotionPrefLocal, useMotionPref } from "@/lib/motion-pref-client";
import { fullWidthPages, setFullWidthPagesLocal, useFullWidthPages } from "@/lib/page-width-pref-client";
import { commentMargin, setCommentMarginLocal, useCommentMargin } from "@/lib/comment-margin-pref-client";
import { setStrikeDoneTasksLocal, strikeDoneTasks, useStrikeDoneTasks } from "@/lib/done-strike-pref-client";
import type { WhiteboardCanvasPref } from "@/lib/whiteboard-canvas-pref";
import { setWhiteboardCanvasLocal, useWhiteboardCanvas, whiteboardCanvas } from "@/lib/whiteboard-canvas-pref-client";
import type { UpdateNotesLevel } from "@/lib/update-notes-pref";
import type { StartScreen } from "@/lib/start-screen";
import { setStartScreenLocal, startScreen as startScreenNow, useStartScreen } from "@/lib/start-screen-client";
import { openWhatsNew, setUpdateNotesLevelLocal, updateNotesLevel, useUpdateNotesLevel } from "@/lib/update-notes-client";
import { PERSONAL_FONTS, personalFontOf } from "@/lib/personal-font";
import { DEFAULT_FONTS, SYSTEM_FONT, bundledFont, bundledFontFaces, customFontId, fontStack } from "@/lib/theme-fonts";
import type { Bootstrap } from "@/lib/types";
import type { LookChoice, PersonalLook } from "@/lib/workspace-theme";
import { AccentPicker, BackgroundPicker, SWATCHES } from "./look-pickers";

export default function AppearanceSection() {
  const t = useT();
  const keyHints = useKeyboardHints();
  // Inside the apps "automatic" follows the device, not a browser.
  const inApp = useInUnpauseApp();
  const { boot, mutate, theme, setTheme } = useUserSettings();
  const [status, run] = useSaveState();
  const [lookStatus, runLook] = useSaveState();
  const [fontStatus, runFont] = useSaveState();
  const lineNumbers = useLineNumbersByDefault();
  const handlesAlways = useBlockHandlesAlways();
  const discoveryPanels = useDiscoveryPanelsShown();
  const edgeSwipe = useEdgeSwipePref();
  const edgeSwipeChoosable = useEdgeSwipeChoosable();
  const forwardSwipe = useForwardSwipeHere();
  const drawio = useDrawioPrefs();
  const textMenu = useTextMenuPref();
  const [textMenuStatus, runTextMenu] = useSaveState();
  const chooseTextMenu = (value: TextMenuPref) => {
    const before = textMenuPref();
    setTextMenuPrefLocal(value);
    void runTextMenu(async () => {
      try {
        await mutate({ action: "profile.textMenu", textMenu: value });
      } catch (e) {
        setTextMenuPrefLocal(before);
        throw e;
      }
    });
  };
  const pageIcon = usePageIconPref();
  const [pageIconStatus, runPageIcon] = useSaveState();
  const choosePageIcon = (value: PageIconPref) => {
    const before = pageIconPref();
    setPageIconPrefLocal(value);
    void runPageIcon(async () => {
      try {
        await mutate({ action: "profile.pageIcon", pageIcon: value });
      } catch (e) {
        setPageIconPrefLocal(before);
        throw e;
      }
    });
  };
  const linkIcon = useExternalLinkIcon();
  const [linkIconStatus, runLinkIcon] = useSaveState();
  const chooseLinkIcon = (on: boolean) => {
    const before = externalLinkIcon();
    setExternalLinkIconLocal(on);
    void runLinkIcon(async () => {
      try {
        await mutate({ action: "profile.externalLinkIcon", externalLinkIcon: on });
      } catch (e) {
        setExternalLinkIconLocal(before);
        throw e;
      }
    });
  };
  const quoteMarker = useQuoteShortcut();
  const [quoteStatus, runQuote] = useSaveState();
  const chooseQuoteMarker = (value: QuoteShortcutPref) => {
    const before = quoteShortcut();
    setQuoteShortcutLocal(value);
    void runQuote(async () => {
      try {
        await mutate({ action: "profile.quoteShortcut", quoteShortcut: value });
      } catch (e) {
        setQuoteShortcutLocal(before);
        throw e;
      }
    });
  };
  const toolbar = useFormattingToolbar();
  const [toolbarStatus, runToolbar] = useSaveState();
  const chooseToolbar = (value: FormattingToolbarPref) => {
    const before = formattingToolbar();
    setFormattingToolbarLocal(value);
    void runToolbar(async () => {
      try {
        await mutate({ action: "profile.formattingToolbar", formattingToolbar: value });
      } catch (e) {
        setFormattingToolbarLocal(before);
        throw e;
      }
    });
  };
  const motion = useMotionPref(boot.motion);
  const [motionStatus, runMotion] = useSaveState();
  const chooseMotion = (value: MotionPref) => {
    const before = motionPref();
    setMotionPrefLocal(value);
    void runMotion(async () => {
      try {
        await mutate({ action: "profile.motion", motion: value });
      } catch (e) {
        setMotionPrefLocal(before);
        throw e;
      }
    });
  };
  const allWide = useFullWidthPages(!!boot.fullWidthPages);
  const [wideStatus, runWide] = useSaveState();
  const chooseWide = (on: boolean) => {
    const before = fullWidthPages();
    setFullWidthPagesLocal(on);
    void runWide(async () => {
      try {
        await mutate({ action: "profile.fullWidthPages", fullWidthPages: on });
      } catch (e) {
        setFullWidthPagesLocal(before);
        throw e;
      }
    });
  };
  const margin = useCommentMargin();
  const [marginStatus, runMargin] = useSaveState();
  const chooseMargin = (on: boolean) => {
    const before = commentMargin();
    setCommentMarginLocal(on);
    void runMargin(async () => {
      try {
        await mutate({ action: "profile.commentMargin", commentMargin: on });
      } catch (e) {
        setCommentMarginLocal(before);
        throw e;
      }
    });
  };
  const strikeDone = useStrikeDoneTasks();
  const [strikeStatus, runStrike] = useSaveState();
  const chooseStrike = (on: boolean) => {
    const before = strikeDoneTasks();
    setStrikeDoneTasksLocal(on);
    void runStrike(async () => {
      try {
        await mutate({ action: "profile.strikeDoneTasks", strikeDoneTasks: on });
      } catch (e) {
        setStrikeDoneTasksLocal(before);
        throw e;
      }
    });
  };
  const canvas = useWhiteboardCanvas();
  const [canvasStatus, runCanvas] = useSaveState();
  const chooseCanvas = (value: WhiteboardCanvasPref) => {
    const before = whiteboardCanvas();
    setWhiteboardCanvasLocal(value);
    void runCanvas(async () => {
      try {
        await mutate({ action: "profile.whiteboardCanvas", whiteboardCanvas: value });
      } catch (e) {
        setWhiteboardCanvasLocal(before);
        throw e;
      }
    });
  };
  const start = useStartScreen(boot.startScreen);
  const [startStatus, runStart] = useSaveState();
  const chooseStart = (value: StartScreen) => {
    const before = startScreenNow();
    setStartScreenLocal(value);
    void runStart(async () => {
      try {
        await mutate({ action: "profile.startScreen", startScreen: value });
      } catch (e) {
        setStartScreenLocal(before);
        throw e;
      }
    });
  };
  const notesLevel = useUpdateNotesLevel();
  const [notesStatus, runNotes] = useSaveState();
  const chooseNotesLevel = (value: UpdateNotesLevel) => {
    const before = updateNotesLevel();
    setUpdateNotesLevelLocal(value);
    void runNotes(async () => {
      try {
        await mutate({ action: "profile.updateNotes", level: value });
      } catch (e) {
        setUpdateNotesLevelLocal(before);
        throw e;
      }
    });
  };
  return (
    <>
      <AppearancePreview />
      <SettingGroup id="appearance" title={t("Erscheinungsbild", "Appearance")}>
        <SettingRow
          anchor="color-theme"
          label={t("Erscheinungsbild", "Appearance")}
          description={t("Automatisch folgt dem Hell- oder Dunkelmodus des GerÃ¤ts. Nur auf diesem GerÃ¤t.", "Automatic follows the device's light or dark mode. On this device only.")}
        >
          <div className="segmented" role="radiogroup" aria-label={t("Erscheinungsbild", "Appearance")}>
            <label data-active={theme === "system"}>
              <input type="radio" name="profile-theme" checked={theme === "system"} onChange={() => setTheme("system")} />
              <CircleHalf size={15} aria-hidden /> {t("Automatisch", "Automatic")}
            </label>
            <label data-active={theme === "light"}>
              <input type="radio" name="profile-theme" checked={theme === "light"} onChange={() => setTheme("light")} />
              <Sun size={15} aria-hidden /> {t("Hell", "Light")}
            </label>
            <label data-active={theme === "dark"}>
              <input type="radio" name="profile-theme" checked={theme === "dark"} onChange={() => setTheme("dark")} />
              <Moon size={15} aria-hidden /> {t("Dunkel", "Dark")}
            </label>
          </div>
        </SettingRow>
        <SettingRow
          anchor="whiteboard-canvas"
          label={t("Whiteboard-FlÃ¤che", "Whiteboard canvas")}
          description={t(
            "Im Dunkelmodus ist die FlÃ¤che der Whiteboards dunkel: Schwarze Striche und Texte erscheinen hell, helle Notizen und Formen gedÃ¤mpft. Nur die Anzeige Ã¤ndert sich â€“ gespeicherte Farben, die Ansicht der anderen und Exporte bleiben, wie sie sind. Gilt auf allen GerÃ¤ten.",
            "In dark mode the whiteboard canvas is dark: black strokes and text appear light, light notes and shapes toned down. Only the display changes â€“ stored colours, what others see and exports stay as they are. Applies on all devices.",
          )}
        >
          <SaveState status={canvasStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Whiteboard-FlÃ¤che", "Whiteboard canvas")}>
            {(
              [
                ["theme", t("Folgt dem Farbschema", "Follows the colour scheme")],
                ["light", t("Immer hell", "Always light")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={canvas === value}>
                <input type="radio" name="whiteboard-canvas" checked={canvas === value} onChange={() => chooseCanvas(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="motion"
          label={t("Animationen", "Animations")}
          description={t(
            "Normal: MenÃ¼s und Dialoge blenden kurz ein, Seitenleisten gleiten herein. Reduziert: nur kurzes Einblenden, nichts gleitet oder wÃ¤chst. Aus: nichts bewegt sich. Ist auf dem GerÃ¤t â€žBewegung reduzierenâ€œ an, bleiben Animationen immer aus. Gilt auf allen GerÃ¤ten.",
            "Normal: menus and dialogs fade in briefly, side panels slide in. Reduced: only a short fade, nothing slides or grows. Off: nothing moves. With â€œReduce motionâ€ on in the device's settings, animations always stay off. Applies on all devices.",
          )}
        >
          <SaveState status={motionStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Animationen", "Animations")}>
            {(
              [
                ["normal", t("Normal", "Normal")],
                ["reduced", t("Reduziert", "Reduced")],
                ["off", t("Aus", "Off")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={motion === value}>
                <input type="radio" name="motion" checked={motion === value} onChange={() => chooseMotion(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <LookChoiceRows boot={boot} status={lookStatus} save={(b) => void runLook(async () => await mutate(b))} />
        <SettingRow
          anchor="font"
          label={t("Schriftart", "Font")}
          description={t(
            "Die Schrift von MenÃ¼s, Texten und Seiten, auch in EintrÃ¤gen und Kommentaren. GroÃŸe Ãœberschriften, Code und Seiten in Serif oder Mono behalten ihre Schrift. Standard: die Schrift des Arbeitsbereichs oder Unpauses eigene. Seiten, die du teilst oder verÃ¶ffentlichst, sehen andere ebenso. Gilt auf allen GerÃ¤ten.",
            "The typeface of menus, text and pages, also in records and comments. Large headings, code and pages set in serif or mono keep theirs. Default: the workspace's typeface or UNPAUSE's own. Pages you share or publish look the same to others. Applies on all devices.",
          )}
        >
          <SaveState status={fontStatus} />
          <PersonalFontSelect boot={boot} onChange={(font) => void runFont(async () => await mutate({ action: "profile.font", font }))} />
        </SettingRow>
        <SettingRow
          anchor="page-icon"
          label={t("Seitensymbol", "Page icon")}
          description={t(
            "GroÃŸ Ã¼ber dem Titel oder klein neben dem Titel in seiner ersten Zeile â€“ weniger Platz Ã¼ber dem Text. Ein Cover bleibt darÃ¼ber. Titel und Symbol der Seite Ã¤ndern sich nicht; Seiten, die du teilst oder verÃ¶ffentlichst, sehen andere ebenso. Gilt auf allen GerÃ¤ten.",
            "Large above the title or small next to the title on its first line â€“ less space above the text. A cover stays above it. The page's title and icon do not change; pages you share or publish look the same to others. Applies on all devices.",
          )}
        >
          <SaveState status={pageIconStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Seitensymbol", "Page icon")}>
            {(
              [
                ["above", t("Ãœber dem Titel", "Above the title")],
                ["inline", t("Neben dem Titel", "Next to the title")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={pageIcon === value}>
                <input type="radio" name="page-icon" checked={pageIcon === value} onChange={() => choosePageIcon(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="external-link-icon"
          label={t("Symbol bei externen Links", "Icon on external links")}
          description={t(
            "Ein kleiner Pfeil hinter Links ins Web, in Seiten, EintrÃ¤gen und Kommentaren. Aus: Links bleiben farbig und unterstrichen. VerÃ¶ffentlichte Seiten zeigen den Pfeil weiter, gedruckt wird er nie. Gilt auf allen GerÃ¤ten.",
            "A small arrow after links to the web, in pages, records and comments. Off: links stay coloured and underlined. Published pages keep showing the arrow; it is never printed. Applies on all devices.",
          )}
        >
          <SaveState status={linkIconStatus} />
          <Switch checked={linkIcon} label={t("Symbol bei externen Links", "Icon on external links")} onChange={chooseLinkIcon} />
        </SettingRow>
        <SwitchRow
          anchor="discovery"
          label={t("Verwandte Seiten und RÃ¼ckverweise anzeigen", "Show related pages and backlinks")}
          description={t(
            "Unter Seiten und EintrÃ¤gen: Verwandte Seiten, â€žVerlinkt vonâ€œ, â€žVerknÃ¼pft vonâ€œ und nicht verlinkte ErwÃ¤hnungen. Nur auf diesem GerÃ¤t.",
            "Below pages and records: Related pages, Linked from and Unlinked mentions. On this device only.",
          )}
          checked={discoveryPanels}
          onChange={setDiscoveryPanelsShown}
        />
        {/* Only in the app (iPhone, iPad, Android) that takes the choice:
            in Safari the edge is always its back swipe, in browsers on
            Android the system's (lib/edge-swipe.ts). */}
        {edgeSwipeChoosable && (
          <SettingRow
            anchor="edge-swipe"
            label={t("Wischen vom linken Rand", "Swipe from the left edge")}
            description={
              // With "ZurÃ¼ck" the right edge goes forward again (#647) â€“
              // where the app lets the page have it (lib/forward-swipe.ts).
              forwardSwipe
                ? t(
                    "Seitenleiste Ã¶ffnen: Die Seitenleiste kommt Ã¼ber die Seite, nichts wird verlassen â€“ zurÃ¼ck geht es mit den Pfeilen oben links. ZurÃ¼ck: Das Wischen ganz am Rand geht einen Schritt zurÃ¼ck, die Seitenleiste Ã¶ffnet ein Wischen etwas weiter innen; vom rechten Rand gewischt geht es dann wieder vorwÃ¤rts. Nur auf diesem GerÃ¤t.",
                    "Open sidebar: the sidebar comes in over the page and nothing is left â€“ the arrows at the top left go back. Back: a swipe right at the edge goes one step back, a swipe a little further in opens the sidebar, and a swipe from the right edge then goes forward again. On this device only.",
                  )
                : t(
                    "Seitenleiste Ã¶ffnen: Die Seitenleiste kommt Ã¼ber die Seite, nichts wird verlassen â€“ zurÃ¼ck geht es mit den Pfeilen oben links. ZurÃ¼ck: Das Wischen ganz am Rand geht einen Schritt zurÃ¼ck, die Seitenleiste Ã¶ffnet ein Wischen etwas weiter innen. Nur auf diesem GerÃ¤t.",
                    "Open sidebar: the sidebar comes in over the page and nothing is left â€“ the arrows at the top left go back. Back: a swipe right at the edge goes one step back, a swipe a little further in opens the sidebar. On this device only.",
                  )
            }
          >
            <div className="segmented" role="radiogroup" aria-label={t("Wischen vom linken Rand", "Swipe from the left edge")}>
              {(
                [
                  ["drawer", t("Seitenleiste Ã¶ffnen", "Open sidebar")],
                  ["back", t("ZurÃ¼ck", "Back")],
                ] as const
              ).map(([value, label]) => (
                <label key={value} data-active={edgeSwipe === value}>
                  <input type="radio" name="edge-swipe" checked={edgeSwipe === value} onChange={() => setEdgeSwipePref(value)} /> {label}
                </label>
              ))}
            </div>
          </SettingRow>
        )}
      </SettingGroup>
      <SidebarToolsSettings />
      <FeatureModulesSettings />
      <SettingGroup id="start" title={t("Beim Ã–ffnen", "On opening")}>
        <SettingRow
          anchor="start-screen"
          label={t("Beim Ã–ffnen auf dem Handy", "When opening on a phone")}
          description={t(
            "Schnellerfassung: Ã–ffnest du Unpause auf dem Handy (App, installierte Web-App oder Browser), erscheint zuerst das Erfassen â€“ Titel antippen ist nicht nÃ¶tig, die Tastatur ist da. Nach dem Sichern geht es mit â€žNoch einsâ€œ weiter oder mit â€žZur Appâ€œ in den Arbeitsbereich. Links, Mitteilungen und Teilen Ã¶ffnen weiter ihr Ziel; Tablets und Computer zeigen immer die Startseite. Gilt auf allen GerÃ¤ten.",
            "Quick capture: when you open UNPAUSE on a phone (app, installed web app or browser), capturing comes first â€“ no need to tap the title, the keyboard is up. After saving, â€œOne moreâ€ goes on, â€œTo the appâ€ opens the workspace. Links, notifications and sharing still open their target; tablets and computers always show the home page. Applies on all devices.",
          )}
        >
          <SaveState status={startStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Beim Ã–ffnen auf dem Handy", "When opening on a phone")}>
            {(
              [
                ["home", t("Startseite", "Home")],
                ["capture", t("Schnellerfassung", "Quick capture")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={start === value}>
                <input type="radio" name="start-screen" checked={start === value} onChange={() => chooseStart(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
      </SettingGroup>
      <SettingGroup id="editor" title={t("Editor", "Editor")}>
        <SettingRow
          anchor="text-menu"
          label={t("MenÃ¼ bei Textauswahl", "Menu on text selection")}
          description={t(
            "Das MenÃ¼ mit Reaktionen, Formatierung und Kommentieren Ã¼ber markiertem Text. Nur am Computer: beim Markieren mit Maus, Trackpad oder Tastatur, nicht mit dem Finger. Ein Rechtsklick Ã¶ffnet es immer. Gilt auf allen GerÃ¤ten.",
            "The menu with reactions, formatting and comments above selected text. Only on a computer: when selecting with a mouse, trackpad or keyboard, not with a finger. A right click always opens it. Applies on all devices.",
          )}
        >
          <SaveState status={textMenuStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("MenÃ¼ bei Textauswahl", "Menu on text selection")}>
            {(
              [
                ["always", t("Immer", "Always")],
                ["computer", t("Nur am Computer", "Only on a computer")],
                ["never", t("Nie", "Never")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={textMenu === value}>
                <input type="radio" name="text-menu" checked={textMenu === value} onChange={() => chooseTextMenu(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="formatting-toolbar"
          label={t("Formatierungsleiste", "Formatting toolbar")}
          description={t(
            "Die feste Leiste Ã¼ber dem Text von Seiten und EintrÃ¤gen. Ausgeblendet bietet das MenÃ¼ Ã¼ber markiertem Text alle Formatierungen, wie im Fokusmodus. Auf dem Handy bleibt die Leiste Ã¼ber der Tastatur. Gilt auf allen GerÃ¤ten.",
            "The fixed bar above the text of pages and records. Hidden, the menu above selected text offers all formatting, as in focus mode. On a phone the bar above the keyboard stays. Applies on all devices.",
          )}
        >
          <SaveState status={toolbarStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Formatierungsleiste", "Formatting toolbar")}>
            {(
              [
                ["show", t("Anzeigen", "Show")],
                ["hide", t("Ausblenden", "Hide")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={toolbar === value}>
                <input type="radio" name="formatting-toolbar" checked={toolbar === value} onChange={() => chooseToolbar(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <ToolbarLayoutEditor save={(toolbarLayout) => mutate({ action: "profile.toolbarLayout", toolbarLayout })} />
        <SettingRow
          anchor="full-width-pages"
          label={t("Seiten in voller Breite anzeigen", "Show pages at full width")}
          description={t(
            "Alle Seiten und als Seite geÃ¶ffneten EintrÃ¤ge nutzen die ganze Breite, als hÃ¤tte jede â€žVolle Breiteâ€œ. Nur deine Ansicht: Die Einstellung der einzelnen Seite bleibt, wie sie ist, und gilt weiter fÃ¼r alle anderen. Gilt auf allen GerÃ¤ten.",
            "All pages and records opened as a page use the whole width, as if each had â€œFull widthâ€ on. Only how you see them: each page's own setting stays as it is and still applies for everyone else. Applies on all devices.",
          )}
        >
          <SaveState status={wideStatus} />
          <Switch checked={allWide} label={t("Seiten in voller Breite anzeigen", "Show pages at full width")} onChange={chooseWide} />
        </SettingRow>
        <SettingRow
          anchor="strike-done-tasks"
          label={t("Erledigte Aufgaben durchstreichen", "Strike through done tasks")}
          description={t(
            "Der Text erledigter Aufgaben wird durchgestrichen â€“ in Dokumenten, Journalen, EintrÃ¤gen, Meine Aufgaben und den Widgets der Startseite. Aus: Erledigte Aufgaben zeigen nur das HÃ¤kchen und blassere Schrift. Das Dokument bleibt, wie es ist; Seiten, die du teilst oder verÃ¶ffentlichst, sehen andere ebenso. Gilt auf allen GerÃ¤ten.",
            "The text of done tasks is struck through â€“ in documents, journals, records, My tasks and the start page's widgets. Off: done tasks show only the tick and fainter text. The document stays as it is; pages you share or publish look the same to others. Applies on all devices.",
          )}
        >
          <SaveState status={strikeStatus} />
          <Switch checked={strikeDone} label={t("Erledigte Aufgaben durchstreichen", "Strike through done tasks")} onChange={chooseStrike} />
        </SettingRow>
        <SettingRow
          anchor="comment-margin"
          label={t("Textkommentare", "Text comments")}
          description={t(
            "Auf breiten Bildschirmen stehen offene Textkommentare als Karten am Rand neben ihrer Textstelle. Auf schmalen Bildschirmen und Handys stehen sie immer unter dem Dokument. Gilt auf allen GerÃ¤ten.",
            "On wide screens open text comments appear as cards in the margin beside their passage. On narrow screens and phones they are always below the document. Applies on all devices.",
          )}
        >
          <SaveState status={marginStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Textkommentare", "Text comments")}>
            {(
              [
                [true, t("Am Rand", "In the margin")],
                [false, t("Unter dem Dokument", "Below the document")],
              ] as const
            ).map(([value, label]) => (
              <label key={String(value)} data-active={margin === value}>
                <input type="radio" name="comment-margin" checked={margin === value} onChange={() => chooseMargin(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="quote-shortcut"
          label={t("â€ž>â€œ erzeugt", "â€œ>â€ creates")}
          description={t(
            "Was â€ž>â€œ und ein Leerzeichen am Anfang einer leeren Zeile erzeugen. Ein Zitat bekommst du immer mit â€ž\"â€œ und einem Leerzeichen; eingefÃ¼gtes und importiertes Markdown â€ž> Textâ€œ bleibt ein Zitat. Gilt auf allen GerÃ¤ten.",
            "What â€œ>â€ and a space at the start of an empty line create. A quote is always â€œ\"â€ and a space; pasted and imported Markdown â€œ> textâ€ stays a quote. Applies on all devices.",
          )}
        >
          <SaveState status={quoteStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("â€ž>â€œ erzeugt", "â€œ>â€ creates")}>
            {(
              [
                ["toggle", t("Aufklappbaren Block", "Toggle")],
                ["quote", t("Zitat", "Quote")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={quoteMarker === value}>
                <input type="radio" name="quote-shortcut" checked={quoteMarker === value} onChange={() => chooseQuoteMarker(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SwitchRow
          anchor="block-handles"
          label={t("Griffe immer anzeigen", "Always show block handles")}
          description={t(
            "Den Griff â ¿ neben jedem Block zeigen, nicht nur am Block unter dem Mauszeiger und am Block mit dem Cursor. Nur auf diesem GerÃ¤t.",
            "Show the â ¿ handle next to every block, not only at the block under the pointer and the block with the caret. On this device only.",
          )}
          checked={handlesAlways}
          onChange={setBlockHandlesAlways}
        />
        <SwitchRow
          anchor="line-numbers"
          label={t("Zeilennummern standardmÃ¤ÃŸig anzeigen", "Show line numbers by default")}
          description={t(
            "FÃ¼r CodeblÃ¶cke ohne eigene Einstellung, beim Bearbeiten und Lesen. Nur auf diesem GerÃ¤t.",
            "For code blocks without a setting of their own, when editing and reading. On this device only.",
          )}
          checked={lineNumbers}
          onChange={setLineNumbersByDefault}
        />
        <SettingRow
          anchor="drawio-theme"
          label={t("draw.io-Design", "draw.io theme")}
          description={t(
            "Hell oder dunkel beim Bearbeiten von draw.io-Diagrammen; Automatisch folgt Unpause. Nur auf diesem GerÃ¤t.",
            "Light or dark when editing draw.io diagrams; Automatic follows UNPAUSE. On this device only.",
          )}
        >
          <div className="segmented" role="radiogroup" aria-label={t("draw.io-Design", "draw.io theme")}>
            {(
              [
                ["auto", t("Automatisch", "Automatic")],
                ["light", t("Hell", "Light")],
                ["dark", t("Dunkel", "Dark")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={drawio.theme === value}>
                <input type="radio" name="drawio-theme" checked={drawio.theme === value} onChange={() => setDrawioPref("theme", value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="drawio-ui"
          label={t("draw.io-OberflÃ¤che", "draw.io interface")}
          description={t("Wie draw.io beim Bearbeiten aussieht. Nur auf diesem GerÃ¤t.", "How draw.io looks while editing. On this device only.")}
        >
          <Select
            className={CONTROL.md}
            name="drawio-ui"
            aria-label={t("draw.io-OberflÃ¤che", "draw.io interface")}
            value={drawio.ui}
            onChange={(e) => setDrawioPref("ui", DRAWIO_UIS.includes(e.target.value as DrawioUi) ? (e.target.value as DrawioUi) : "kennedy")}
          >
            <option value="kennedy">{t("Standard (Kennedy)", "Standard (Kennedy)")}</option>
            <option value="min">{t("Minimal", "Minimal")}</option>
            <option value="sketch">{t("Skizze (Sketch)", "Sketch")}</option>
          </Select>
        </SettingRow>
      </SettingGroup>
      <SettingGroup id="help" title={t("Hilfe", "Help")}>
        <SettingRow
          anchor="keyboard-shortcuts"
          label={t("Alle TastenkÃ¼rzel", "All keyboard shortcuts")}
          description={
            keyHints.visible
              ? t(`Die Ãœbersicht Ã¶ffnet sich Ã¼berall mit ? oder ${keyHints.keys("Mod+/")}.`, `The overview opens anywhere with ? or ${keyHints.keys("Mod+/")}.`)
              : t("FÃ¼r eine angeschlossene Tastatur.", "For an attached keyboard.")
          }
        >
          <button type="button" className="button" onClick={() => window.dispatchEvent(new Event("unpause:shortcuts"))}>
            <Keyboard size={16} aria-hidden="true" />
            {t("TastenkÃ¼rzel anzeigen", "Show keyboard shortcuts")}
          </button>
        </SettingRow>
        <SettingRow anchor="introduction" label={t("EinfÃ¼hrung ansehen", "Show introduction")} description={t("Die kurze Tour durch UNPAUSE und die ersten Einstellungen, wie nach dem Anlegen des Kontos.", "The short tour of UNPAUSE and the first settings, as after creating your account.")}>
          <button type="button" className="button" onClick={() => window.dispatchEvent(new Event("unpause:onboarding"))}>
            {t("EinfÃ¼hrung starten", "Start introduction")}
          </button>
        </SettingRow>
        <SettingRow
          anchor="update-notes"
          label={t("Neuigkeiten nach Updates", "Whatâ€™s new after updates")}
          description={t(
            "Nach einem Update von Unpause einmal zeigen, was sich geÃ¤ndert hat. Nur Breaking Changes: nur wenn sich etwas so Ã¤ndert, dass du dich darauf einstellen musst. Gilt auf allen GerÃ¤ten.",
            "After UNPAUSE was updated, show once what changed. Only breaking changes: only when something changes in a way you need to adapt to. Applies on all devices.",
          )}
        >
          <SaveState status={notesStatus} />
          <div className="segmented" role="radiogroup" aria-label={t("Neuigkeiten nach Updates", "Whatâ€™s new after updates")}>
            {(
              [
                ["all", t("Alle anzeigen", "Show all")],
                ["breaking", t("Nur Breaking Changes", "Only breaking changes")],
                ["never", t("Nie", "Never")],
              ] as const
            ).map(([value, label]) => (
              <label key={value} data-active={notesLevel === value}>
                <input type="radio" name="update-notes" checked={notesLevel === value} onChange={() => chooseNotesLevel(value)} /> {label}
              </label>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          anchor="whats-new"
          label={t("Was ist neu", "Whatâ€™s new")}
          description={t("Die Versionshinweise der letzten Versionen, unabhÃ¤ngig von der Einstellung darÃ¼ber.", "The release notes of the latest versions, whatever the setting above.")}
        >
          <button type="button" className="button" onClick={openWhatsNew}>
            <Gift size={16} aria-hidden="true" />
            {t("Was ist neu anzeigen", "Show whatâ€™s new")}
          </button>
        </SettingRow>
      </SettingGroup>
    </>
  );
}

// "Schriftart" (#512, lib/personal-font.ts): each choice shown in its own
// face, as in a workspace's look (components/settings/user/workspace-look.tsx).
// The @font-face rules are only declared here; a browser downloads a face
// when the open list shows text in it.
function PersonalFontSelect({ boot, onChange }: { boot: Bootstrap; onChange: (font: string | null) => void }) {
  const t = useT();
  const value = personalFontOf(boot.uiFont) ?? "";
  // What "Standard" means for this person: the workspace's interface font
  // (unless they chose Unpause's own look or their own colours), else Unpause's.
  const workspaceUi = boot.plainLook || boot.lookChoice === "own" ? undefined : boot.look?.theme?.fonts?.ui;
  const custom = customFontId(workspaceUi);
  const customFont = custom ? boot.look?.fonts.find((f) => f.id === custom) : undefined;
  const standardRef = workspaceUi && (!custom || customFont) ? workspaceUi : DEFAULT_FONTS.ui;
  const standardName =
    standardRef === SYSTEM_FONT ? t("Systemschrift", "System font") : customFont && standardRef === workspaceUi ? customFont.name : (bundledFont(standardRef)?.name ?? standardRef);
  const faces = PERSONAL_FONTS.map(bundledFontFaces).filter(Boolean).join("\n");
  // Unpause's own face is a choice of its own only where "Standard" means
  // another (a workspace's) â€“ or when it was chosen.
  const group = (category: "sans" | "serif") =>
    PERSONAL_FONTS.filter((id) => id !== SYSTEM_FONT && bundledFont(id)?.category === category && (id !== DEFAULT_FONTS.ui || standardRef !== DEFAULT_FONTS.ui || id === value));
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: faces }} />
      <Select
        className={CONTROL.lg}
        name="profile-font"
        aria-label={t("Schriftart", "Font")}
        value={value}
        onChange={(e) => onChange(personalFontOf(e.target.value))}
      >
        <option value="" data-font={fontStack("ui", standardRef, customFont) ?? undefined}>{`${t("Standard", "Default")} (${standardName})`}</option>
        <option value={SYSTEM_FONT} data-font={fontStack("ui", SYSTEM_FONT) ?? undefined}>
          {t("Systemschrift", "System font")}
        </option>
        {(
          [
            ["sans", t("Serifenlos", "Sans serif")],
            ["serif", t("Mit Serifen", "Serif")],
          ] as const
        ).map(([category, label]) => (
          <optgroup key={category} label={label}>
            {group(category).map((id) => (
              <option key={id} value={id} data-font={fontStack("ui", id) ?? undefined}>
                {bundledFont(id)!.name}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
    </>
  );
}

// "Darstellung in Arbeitsbereichen" (#796, lib/workspace-theme.ts shownLook):
// the workspace's look, Unpause's own, or this person's own accent and
// background â€“ the same pickers as the workspace's look. Each choice is
// saved at once; the colour picker's drag is saved when it rests.
function LookChoiceRows({ boot, status, save }: { boot: Bootstrap; status: ReturnType<typeof useSaveState>[0]; save: (b: Record<string, unknown>) => void }) {
  const t = useT();
  const choice: LookChoice = boot.lookChoice ?? (boot.plainLook ? "unpause" : "workspace");
  const [own, setOwn] = useState<PersonalLook>(boot.personalLook ?? { accent: SWATCHES[0] });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const saveOwn = (next: PersonalLook, wait = 0) => {
    setOwn(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save({ action: "profile.personalLook", look: next }), wait);
  };
  const choose = (next: LookChoice) => (next === "own" ? saveOwn(own) : save({ action: "profile.plainLook", plain: next === "unpause" }));
  const label = t("Darstellung in Arbeitsbereichen", "Look in workspaces");
  return (
    <>
      <SettingRow
        anchor="workspace-look"
        label={label}
        description={t(
          "Die Darstellung, die EigentÃ¼mer fÃ¼r ihren Arbeitsbereich gewÃ¤hlt haben, Unpauses eigene oder deine eigene Akzentfarbe mit Hintergrund â€“ nur fÃ¼r dich, in allen Arbeitsbereichen und auf allen GerÃ¤ten.",
          "The look owners chose for their workspace, UNPAUSE's own, or your own accent colour and background â€“ just for you, in every workspace and on all devices.",
        )}
      >
        <SaveState status={status} />
        <div className="segmented" role="radiogroup" aria-label={label}>
          {(
            [
              ["workspace", t("Arbeitsbereich", "Workspace")],
              ["unpause", t("Unpause", "UNPAUSE default")],
              ["own", t("Eigene", "Your own")],
            ] as const
          ).map(([value, text]) => (
            <label key={value} data-active={choice === value}>
              <input type="radio" name="look-choice" checked={choice === value} onChange={() => choose(value)} /> {text}
            </label>
          ))}
        </div>
      </SettingRow>
      {choice === "own" && (
        <SettingRow
          label={t("Deine Farben", "Your colours")}
          description={t(
            "Statt Akzentfarbe, Hintergrund, Schriften und Logo-Farbe des Arbeitsbereichs; deine Schriftart bleibt. FÃ¼r die Lesbarkeit angepasst wie die eines Arbeitsbereichs.",
            "Instead of the workspace's accent colour, background, typefaces and logo colour; your font stays. Adjusted for readability like a workspace's.",
          )}
          wide
        >
          <div className="personal-look">
            <AccentPicker value={own.accent} background={own.background} onChange={(accent) => accent && saveOwn({ ...own, accent }, 400)} />
            <BackgroundPicker value={own.background} onChange={(background) => saveOwn({ ...own, background })} />
          </div>
        </SettingRow>
      )}
    </>
  );
}

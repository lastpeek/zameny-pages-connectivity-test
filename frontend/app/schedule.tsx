"use client";
import ThemeToggle from "./theme-toggle";
import NotificationDays from "./notification-days";
import PushSettings from "./push-settings";
import ChangeJournal from "./change-journal";
import { BELL_SCHEDULES } from "../src/ui/bells";
import { pairCountdown, bellRange, type BellRange, type PairStatus } from "../src/ui/pair-timer";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Entry } from "../src/ui/api-state";
import {staticPath} from "../src/ui/static-path";
import {liveScheduleUrl} from "../src/ui/live-source";
import {preliminaryExpectedDate} from "../src/ui/preliminary";
import {scheduleShareText, telegramShareUrl} from "../src/ui/share";
import {readStaticState, dataAge, confirmedChangeTime} from "../src/ui/static-state";
import { pilot, collegeDate, supportedGroups } from "../src/config";
import {
  GROUP_STORAGE_KEY,
  availableDates,
  entriesForDate,
  weekdayIndex,
  weekdayNavigation,
  resolveScheduleDate,
  weekdayUrl,
  readableDayMonth,
  readableDate,
  readableInstant,
  restoredGroup,
  searchGroups,
  stateBanner,
  weekday,
  validDate,
  type ApiState,
  type GroupOption,
} from "../src/ui/view";

const SHORT_WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт"] as const;

// Keep keyboard focus inside the modal, including Chromium's browser-chrome boundary.
function keepDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const dialog = event.currentTarget;
  const controls = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]',
    ),
  ).filter((node) => node.getClientRects().length > 0);
  const first = controls[0],
    last = controls.at(-1);
  if (!first || !last) {
    event.preventDefault();
    dialog.focus();
    return;
  }
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

type IconName =
  | "bell"
  | "chevron"
  | "close"
  | "clock"
  | "external"
  | "search"
  | "calendar"
  | "refresh"
  | "notice"
  | "mark"
  | "telegram";
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 1.8" />
      </>
    ),
    external: (
      <>
        <path d="M14 3h7v7m0-7L10 14" />
        <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 2v6m10-6v6M3 11h18" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 11a8 8 0 0 0-14.5-4.5L3 9m0-6v6h6m-5 4a8 8 0 0 0 14.5 4.5L21 15m0 6v-6h-6" />
      </>
    ),
    notice: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6m0 4h.01" />
      </>
    ),
    // Two swapped timetable cells: a quiet mark for "замена".
    mark: (
      <>
        <rect x="3.5" y="3.5" width="8.5" height="8.5" rx="2.2" fill="currentColor" stroke="none" />
        <rect x="12" y="12" width="8.5" height="8.5" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </>
    ),
    telegram: (
      <>
        <path d="M21 4.5 3.6 11.2c-.8.3-.8 1.4 0 1.7l4.2 1.5 1.5 4.4c.2.7 1.1.9 1.6.3l2.4-2.6 4.2 3.1c.6.4 1.4.1 1.6-.6L22 5.6c.2-.8-.4-1.4-1-1.1Z" />
      </>
    ),
  };
  return (
    <svg
      className="icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
function Notice({
  title,
  children,
  tone = "warning",
}: {
  title: string;
  children: React.ReactNode;
  tone?: "warning" | "error" | "neutral";
}) {
  return (
    <div
      className={`notice notice-${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon name="notice" />
      <div>
        <p className="notice-title">{title}</p>
        <div className="notice-body">{children}</div>
      </div>
    </div>
  );
}
function RecordCard({
  entry,
  groupLabel,
  classification,
  time,
  countdown,
}: {
  entry: Entry;
  groupLabel: string;
  classification: string;
  time: BellRange | null;
  countdown: PairStatus | null;
}) {
  // These are published source records, not a reconstructed final daily timetable.
  const knownChange =
    entry.changeType !== "unknown" && classification === "verified";
  const needsReview = !entry.pair || (!entry.subject && !knownChange);
  const kind = !knownChange
    ? "Занятие"
    : entry.changeType === "cancellation"
      ? "Отмена занятия"
      : entry.changeType === "replacement"
        ? "Замена в расписании"
        : "Занятие";
  const pair = entry.pair
    ? entry.pair.from === entry.pair.to
      ? entry.pair.from === 0
        ? "0 пара"
        : `Пара ${entry.pair.from}`
      : `Пары ${entry.pair.from}–${entry.pair.to}`
    : "Пара требует проверки";
  return (
    <article
      className="record-card"
      aria-label={`${pair}. ${entry.subject || kind}, группа ${groupLabel}`}
    >
      <div className="record-when" data-testid="pair-time">
        {time ? (
          <>
            <b>{time.start}</b>
            <span>{time.end}</span>
          </>
        ) : (
          <b className="record-when-dash">—</b>
        )}
        <small>{pair}</small>
      </div>
      <div className="record-main">
        {(countdown || needsReview || knownChange) && (
          <div className="record-badges">
            {countdown && (
              <span
                className="pair-countdown"
                data-testid="pair-countdown"
                data-phase={countdown.phase}
              >
                {countdown.text}
              </span>
            )}
            {needsReview ? (
              <span className="status-tag">Неполные данные</span>
            ) : knownChange ? (
              <span className="status-tag">{kind}</span>
            ) : null}
          </div>
        )}
        <h3>
          {entry.subject ||
            (knownChange && entry.changeType === "cancellation"
              ? "Занятие отменено"
              : "Описание не указано")}
        </h3>
        <div className="record-meta">
          {entry.room ? (
            <span className="room-chip">каб. {entry.room}</span>
          ) : (
            <span className="room-chip room-chip-empty">кабинет не указан</span>
          )}
          {entry.teacher && (
            <span className="teacher">
              <span className="sr-only">Преподаватель: </span>
              {entry.teacher}
            </span>
          )}
          {entry.publishedTime && (
            <span className="published-time">
              В источнике: {entry.publishedTime.start}–{entry.publishedTime.end}
            </span>
          )}
        </div>
        <details className="source-details">
          <summary>Данные первоисточника</summary>
          <div className="source-details-body">
            <p>
              {needsReview
                ? "Не все поля записи удалось прочитать. Уточните номер пары или описание в официальном документе. Отсутствующие значения не подставляются автоматически."
                : "Запись опубликованного источника. Мы показываем прочитанные поля буквально, не утверждая, что это полное итоговое расписание дня."}
            </p>
            <p>Подробные координаты ячеек не передаются публичным API. Для сверки откройте официальный источник.</p>
            <a href={pilot.officialPage} target="_blank" rel="noopener noreferrer">
              Открыть документ <Icon name="external" />
              <span className="sr-only"> (в новой вкладке)</span>
            </a>
          </div>
        </details>
      </div>
    </article>
  );
}
const fallbackGroups: GroupOption[] = supportedGroups.map(g=>({...g,aliases:[...g.aliases]}));
export default function Schedule() {
  const [pushOpen, setPushOpen] = useState(false);
  const [clock,setClock]=useState(0);
  useEffect(()=>{
    const tick=()=>{const now=Date.now();setClock(now);const today=collegeDate(now,pilot.timeZone);setState(s=>s&&s.today!==today?{...s,today}:s)};
    tick();const timer=setInterval(tick,30000);
    const visible=()=>{if(document.visibilityState==='visible')tick()};document.addEventListener('visibilitychange',visible);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible)};
  },[]);
  const [offline, setOffline] = useState(false),
    [receivedAt, setReceivedAt] = useState<string | null>(null),
    [bindingError, setBindingError] = useState<string | null>(null);

  const [remoteState, setState] = useState<ApiState | null>(null),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [clientError, setClientError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null),
    [selectedWeekday, setSelectedWeekday] = useState<number | null>(null),
    [linkedDate, setLinkedDate] = useState("");
  const [dateNotice, setDateNotice] = useState("");
  const previousAutomaticDate = useRef<{group: string; index: number; date: string} | null>(null);
  const weekdayStrip = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(""),
    [storageUnavailable, setStorageUnavailable] = useState(false);
  const groupDialog = useRef<HTMLDialogElement>(null),
    notificationDialog = useRef<HTMLDialogElement>(null),
    bellsDialog = useRef<HTMLDialogElement>(null),
    searchInput = useRef<HTMLInputElement>(null);
  const requestRef = useRef(false),
    stored = useRef<string | null>(null);
  void requestRef;
  const state = remoteState?.group===selectedGroup ? remoteState : null;
  const groups = fallbackGroups;
  const [switching,setSwitching]=useState(false);
  useEffect(() => {
    try {
      stored.current = localStorage.getItem(GROUP_STORAGE_KEY);
    } catch {
      setStorageUnavailable(true);
    }
    const params = new URLSearchParams(window.location.search);
    if (
      (!params.get("group") || restoredGroup(params.get("group"), fallbackGroups)) &&
      validDate(params.get("date") || "")
    ) {
      setLinkedDate(params.get("date")!);
    }
    setSelectedGroup(restoredGroup(params.get("group"),fallbackGroups)||restoredGroup(stored.current,fallbackGroups)||pilot.group);
  }, []);
  useEffect(() => {
    if(!selectedGroup)return;
    setLoading(true);setClientError(null);
    setOffline(!navigator.onLine);
    let inFlight=false;
    let alive = true;
    let painted = false;
    let activeController: AbortController | null = null;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      const controller = new AbortController();
      activeController = controller;
      if (alive) setRefreshing(true);
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const early = window.__zamenyEarlySchedule;
        let earlyRaw: Promise<unknown> = Promise.resolve(null);
        if (early?.group === selectedGroup) {
          delete window.__zamenyEarlySchedule;
          earlyRaw = early.promise.catch(() => null);
        }
        // Ask the live API right away: it must not wait for the published copy.
        const liveController = new AbortController();
        const liveTimer = setTimeout(() => liveController.abort(), 5000);
        const liveRaw: Promise<unknown> = fetch(liveScheduleUrl(selectedGroup!), {
          cache: "no-store",
          signal: liveController.signal,
        })
          .then(async (response) => {
            if (!response.ok) return null;
            const candidate = await response.json();
            // Never let a malformed live answer displace a valid published copy.
            readStaticState(candidate, Date.now(), selectedGroup!);
            return candidate;
          })
          .catch(() => null)
          .finally(() => clearTimeout(liveTimer));
        // A day opened from a push notice waits for live data instead of flashing
        // the previously published schedule for a moment.
        const pinnedDay = Boolean(new URLSearchParams(location.search).get("date"));
        let raw: unknown = null;
        if (!painted && pinnedDay) {
          raw = await liveRaw;
          if (raw === null) raw = await earlyRaw;
        } else {
          const published = await earlyRaw;
          if (published !== null && alive) {
            try {
              setState(readStaticState(published, Date.now(), selectedGroup!));
              painted = true;
            } catch {}
          }
          raw = await liveRaw;
          if (raw === null) raw = published;
        }
        if (controller.signal.aborted) throw new Error("Request cancelled");
        if (raw === null) {
          const response = await fetch(staticPath("/stage1-data/"+encodeURIComponent(selectedGroup!)+"/schedule.json"), {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("API unavailable");
          raw = await response.json();
        }
        const data = readStaticState(raw,Date.now(),selectedGroup!);
        if (
          data.group!==selectedGroup ||
          !Array.isArray(data.entries) ||
          !Array.isArray(data.coverage) ||
          !Array.isArray(data.groupCatalog?.groups) ||
          !data.today
        )
          throw new Error("API format");
        if (alive) {
          const received = new Date().toISOString();
          setReceivedAt(received);
          setOffline(!navigator.onLine);
          if ("serviceWorker" in navigator) {
            void Promise.race([
              navigator.serviceWorker.ready,
              new Promise<undefined>((resolve) =>
                setTimeout(() => resolve(undefined), 5000),
              ),
            ])
              .then((reg) =>
                reg?.active?.postMessage({
                  type: "STATE_OBSERVED",
                  receivedAt: received,
                  lastSuccessfulCheck: data.lastSuccessfulCheck,
                }),
              )
              .catch(() => {});
          }
          setState(data);
          painted = true;
          setClientError(null);

        }
      } catch {
        if (alive)
          setClientError(
            "Не удалось получить данные сервиса. Попробуйте обновить экран позже.",
          );
      } finally {
        clearTimeout(timeout);
        inFlight = false;
        if (alive) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }
    void refresh();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60000);
    const manual = () => void refresh();
    window.addEventListener("pilot:refresh", manual);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const networkChanged = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) void refresh();
    };
    window.addEventListener("online", networkChanged);
    window.addEventListener("offline", networkChanged);
    return () => {
      alive = false;
      activeController?.abort();
      clearInterval(interval);
      window.removeEventListener("pilot:refresh", manual);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", networkChanged);
      window.removeEventListener("offline", networkChanged);
      inFlight = false;
    };
  }, [selectedGroup]);
  // Each refresh has a separate timeout; failed requests do not poison later refreshes.
  const current =
    groups.find((g) => g.id === selectedGroup) ||
    {id:"",label:"…",aliases:[]};
  const dates = state ? availableDates(state, current.id) : [];
  const weekdayOptions = weekdayNavigation(state?.today || null, dates);
  const collegeWeekday = state?.today ? weekdayIndex(state.today) : null;
  const activeWeekday =
    selectedWeekday ??
    (collegeWeekday && collegeWeekday <= 5 ? collegeWeekday : 1);
  const day = resolveScheduleDate(state?.today || null, dates, activeWeekday, linkedDate);
  const preliminaryDay = state && day ? preliminaryExpectedDate(state.today || null, day, dates, state.pages?.journals) : null;
  const pastDate = Boolean(day && state?.today && day < state.today);
  useEffect(() => {
    if (!state || loading || linkedDate) {
      previousAutomaticDate.current = null;
      return;
    }
    const previous = previousAutomaticDate.current;
    if (previous && previous.group === current.id && previous.index === activeWeekday && previous.date !== day) {
      setDateNotice(day
        ? `Опубликованные даты обновились. Открыто: ${weekday(day)}, ${readableDate(day)}.`
        : "Расписание на этот день ещё не опубликовано. Ранее выбранной даты больше нет в доступном источнике.");
    }
    previousAutomaticDate.current = {group: current.id, index: activeWeekday, date: day};
  }, [state, loading, linkedDate, current.id, activeWeekday, day]);
  // Scroll only the horizontal strip, never jump the whole page on initial load.
  useEffect(() => {
    const strip = weekdayStrip.current;
    if (!strip) return;
    const reveal = () => {
      const active = strip.querySelector<HTMLElement>(
        'button[aria-selected="true"]',
      );
      if (!active) return;
      const box = strip.getBoundingClientRect(),
        target = active.getBoundingClientRect();
      if (target.left < box.left + 6)
        strip.scrollLeft -= box.left + 6 - target.left;
      else if (target.right > box.right - 6)
        strip.scrollLeft += target.right - box.right + 6;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [day]);
  const entries =
    state && day ? entriesForDate(state.entries, current.id, day) : [];
  const shareText =
    entries.length > 0 ? scheduleShareText(entries, current.label, day) : "";
  const shareHref = shareText ? telegramShareUrl(shareText) : null;
  /** The native share sheet keeps the site link at the bottom of the text. */
  function shareSchedule(event: React.MouseEvent<HTMLAnchorElement>) {
    const nav = navigator as Navigator & {
      share?: (data: { text: string }) => Promise<void>;
    };
    if (!shareHref || navigator.maxTouchPoints < 1 || typeof nav.share !== "function")
      return;
    event.preventDefault();
    void nav.share({ text: shareText }).catch((error: unknown) => {
      if ((error as Error)?.name !== "AbortError")
        window.open(shareHref, "_blank", "noopener,noreferrer");
    });
  }
  const coverage = state?.coverage.find((c) => c.date === day);
  const banner = state ? stateBanner({...state, isStale:state.isStale || Boolean(clientError) || offline || Boolean(state.lastSuccessfulCheck && (clock||Date.now())-Date.parse(state.lastSuccessfulCheck)>1800000)}) : null;
  const timeZone = state?.timeZone || pilot.timeZone;
  async function selectGroup(group: GroupOption) {
    if(switching)return;
    setSwitching(true);setBindingError(null);
    try {
      // Stage 1 changes the displayed group only; no subscription API is connected.
      setState(null);setLoading(true);setSelectedGroup(group.id);setSelectedWeekday(null);setLinkedDate('');setDateNotice('');
      stored.current=group.id;
      try{localStorage.setItem(GROUP_STORAGE_KEY,group.id)}catch{setStorageUnavailable(true)}
      const url=new URL(location.href);url.searchParams.delete('date');url.searchParams.delete('dates');url.searchParams.delete('group');history.replaceState(null,'',url.pathname+url.search+url.hash);
      groupDialog.current?.close();
    } catch(e:any){setBindingError(e.message)} finally{setSwitching(false)}
  }
  function openGroups() {
    setQuery("");
    groupDialog.current?.showModal();
    requestAnimationFrame(() => searchInput.current?.focus());
  }
  const visibleGroups = searchGroups(groups, query);
  const noCurrentData = state?.status === "not_loaded";
  return (
    <>
      <a className="skip-link" href="#schedule-content">
        Перейти к записям
      </a>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="mark" />
            </span>
            <span className="brand-text">
              <b>zameny</b>
              <small>расписание колледжа</small>
            </span>
          </div>
          <div className="topbar-actions">
            <ThemeToggle />
            <button
              type="button"
              className="button-quiet notifications-trigger"
              onClick={() => {
                setPushOpen(true);
                notificationDialog.current?.showModal();
              }}
              aria-label="Настроить уведомления"
            >
              <Icon name="bell" />
              <span className="btn-label">Уведомления</span>
            </button>
          </div>
        </header>
        <main className="main-layout">
          <section className="overview" aria-labelledby="page-title">
            <h1 id="page-title" className="sr-only">
              {current.label} — расписание
            </h1>
            <div className="group-control">
              <span className="field-label" id="group-field-label">
                Ваша группа
              </span>
              <button
                type="button"
                className="group-trigger"
                onClick={openGroups}
                aria-haspopup="dialog"
                aria-labelledby="group-field-label selected-group"
              >
                <span id="selected-group">{current.label}</span>
                <Icon name="chevron" />
              </button>
            </div>
            <button
              type="button"
              className="link-button bells-trigger"
              aria-haspopup="dialog"
              onClick={() => bellsDialog.current?.showModal()}
            >
              <Icon name="clock" /> Расписание звонков
            </button>
            {storageUnavailable && (
              <p className="storage-warning" role="status">
                Браузер не разрешил сохранить группу. Выбор действует в этой
                вкладке.
              </p>
            )}
            <div className="freshness">
              <p className="freshness-label">
                <span className="status-dot" aria-hidden="true" />
                {state?.lastSuccessfulCheck
                  ? "Успешная проверка"
                  : "Время проверки"}
              </p>
              <p className="check-time">
                {loading
                  ? "Загружаем…"
                  : readableInstant(
                      state?.lastSuccessfulCheck || null,
                      timeZone,
                    )}
              </p>
            </div>
            <p className="field-hint" data-testid="last-observed-change">
              Изменения замечены: {confirmedChangeTime(state) ? readableInstant(confirmedChangeTime(state), timeZone) : "нет подтверждённых данных"}
            </p>
            {(offline || clientError || (state && (state.isStale || state.status === "stale" || Boolean(state.lastSuccessfulCheck && (clock||Date.now())-Date.parse(state.lastSuccessfulCheck)>1800000)))) && (
              <p className="storage-warning" role="status" data-testid="freshness-warning">
                {offline ? "Нет подключения. Показанные данные могут быть устаревшими." : clientError ? "Не удалось обновить данные. Показанное расписание может быть устаревшим." : `Данные могут быть устаревшими. С последней успешной проверки: ${dataAge(state?.lastSuccessfulCheck||null,clock||Date.now())}.`}
              </p>
            )}
            <button
              type="button"
              className="link-button refresh-button"
              disabled={refreshing}
              onClick={() => window.dispatchEvent(new Event("pilot:refresh"))}
            >
              <Icon name="refresh" />
              {refreshing ? "Обновляем экран…" : "Обновить экран"}
            </button>
          </section>
          <section
            className="feed"
            id="schedule-content"
            tabIndex={-1}
            aria-labelledby="feed-heading"
            aria-busy={loading}
          >
            <div
              className="date-controls"
              ref={weekdayStrip}
              role="tablist"
              aria-label="День недели"
              aria-describedby="weekday-navigation-hint"
            >
              {weekdayOptions.map((option) => (
                <button
                  key={option.index}
                  type="button"
                  role="tab"
                  className={option.past ? "is-past" : undefined}
                  aria-selected={!linkedDate && activeWeekday === option.index}
                  aria-label={`${option.label}, ${option.date ? readableDayMonth(option.date) : "дата не опубликована"}${option.past ? ", прошедшая дата" : ""}`}
                  tabIndex={activeWeekday === option.index ? 0 : -1}
                  onKeyDown={(event) => {
                    const buttons = Array.from(event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
                    const index = buttons.indexOf(event.currentTarget);
                    const next = event.key === "ArrowRight" ? (index + 1) % buttons.length : event.key === "ArrowLeft" ? (index - 1 + buttons.length) % buttons.length : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : -1;
                    if (next >= 0) { event.preventDefault(); buttons[next].focus(); buttons[next].click(); }
                  }}
                  onClick={() => {
                    previousAutomaticDate.current = null;
                    setDateNotice("");
                    setLinkedDate("");
                    setSelectedWeekday(option.index);
                    window.history.replaceState(null, "", weekdayUrl(window.location.href));
                  }}
                >
                  <span className="weekday-tab-name">
                    {SHORT_WEEKDAYS[option.index - 1] ?? option.label}
                  </span>
                  <b className="weekday-tab-day">
                    {option.date ? Number(option.date.slice(8, 10)) : "—"}
                  </b>
                </button>
              ))}
            </div>
            <p className="weekday-scroll-hint sr-only">Листайте дни влево и вправо</p>
            <p className="weekday-date-hint sr-only" id="weekday-navigation-hint">
              {linkedDate
                ? "Открыта выбранная дата. Вкладка дня вернёт актуальную."
                : "Даты — на вкладках. Прошедшие отмечены."}
            </p>
            {pastDate && <p className="past-date-note">{linkedDate
              ? "Прошедшая дата, выбрана вами."
              : "Прошедшая дата. Новая ещё не опубликована."}</p>}
            {preliminaryDay && (
              <p className="date-update-note preliminary-note" role="status">
                Предварительное расписание. Дата в источнике ещё не обновлена; вероятно, это расписание на {readableDayMonth(preliminaryDay)} ({weekday(preliminaryDay)}).
              </p>
            )}
            {dateNotice && <p className="date-update-note" role="status" aria-live="polite">{dateNotice}</p>}
            <div className="feed-heading">
              <div>
                <p className="eyebrow">
                  {day ? weekday(day) : "ОПУБЛИКОВАННЫЕ ДАННЫЕ"}
                </p>
                <h2 id="feed-heading">
                  {day ? readableDate(day) : "Расписание занятий"}
                </h2>
              </div>
              {!loading && entries.length > 0 && (
                <span className="entry-count">
                  {entries.length}{" "}
                  {entries.length === 1
                    ? "запись"
                    : entries.length < 5
                      ? "записи"
                      : "записей"}
                </span>
              )}
            </div>
            <div
              className="client-announcement sr-only"
              role="status"
              aria-live="polite"
            >
              {!loading && day
                ? `${readableDate(day)}. Записей: ${entries.length}.`
                : ""}
            </div>
            {offline && (
              <Notice tone="warning" title="Нет подключения к интернету">
                Показаны только ранее полученные данные.{" "}
                {receivedAt
                  ? `Ответ сервиса получен: ${readableInstant(receivedAt, timeZone)} (Владивосток).`
                  : "Время получения на устройстве неизвестно."}{" "}
                Свежесть сейчас не подтверждена.
              </Notice>
            )}
            {bindingError && (
              <Notice
                tone="error"
                title="Привязка уведомлений требует проверки"
              >
                {bindingError}
              </Notice>
            )}
            {clientError && (
              <Notice
                tone="error"
                title={
                  state
                    ? "Не удалось обновить экран"
                    : "Сервис временно недоступен"
                }
              >
                {state
                  ? "Показаны ранее полученные данные. Свежесть сейчас подтвердить не удалось."
                  : clientError}
              </Notice>
            )}
            {banner && (
              <Notice title={banner.title} tone={banner.tone}>
                {banner.body}
              </Notice>
            )}
            {loading ? (
              <div
                className="loading-state"
                role="status"
                aria-label="Загрузка данных"
              >
                <p>Загружаем сохранённые данные…</p>
                {[1, 2].map((n) => (
                  <div className="skeleton-card" key={n} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                ))}
              </div>
            ) : state && noCurrentData ? (
              <div className="empty-state">
                <span className="empty-icon">
                  <Icon name="calendar" />
                </span>
                <h3>Данных ещё нет</h3>
                <p>
                  Сервер ещё не выполнил успешную загрузку. Загляните позже или
                  откройте официальный источник.
                </p>
              </div>
            ) : state && entries.length > 0 ? (
              <div className="record-list">
                {entries.map((e) => (
                  <RecordCard
                    key={e.id}
                    entry={e}
                    groupLabel={current.label}
                    classification={state.classification}
                    time={bellRange(e.lessonDate, e.pair?.from ?? -1)}
                    countdown={clock ? pairCountdown(clock, e.lessonDate, e.pair?.from ?? -1) : null}
                  />
                ))}
              </div>
            ) : state && !clientError ? (
              <div className="empty-state">
                <span className="empty-icon">
                  <Icon name="calendar" />
                </span>
                <h3>
                  {banner && !state.lastSuccessfulCheck
                    ? "Надёжных данных пока нет"
                    : !day
                      ? "Расписание на этот день ещё не опубликовано"
                      : coverage?.groupFound
                        ? "Записей для группы не найдено"
                        : "На эту дату нет подтверждённых данных"}
                </h3>
                <p>
                  {banner && !state.lastSuccessfulCheck
                    ? "Когда источник снова удастся прочитать, здесь появятся записи. Пока расписание на эту дату неизвестно."
                    : coverage?.groupFound
                      ? "В доступном источнике не найдено записей для выбранной группы и даты. Это не означает, что занятий нет."
                      : "В сохранённом источнике нет подтверждённого блока вашей группы на эту дату. Проверьте другие даты или первоисточник."}
                </p>
              </div>
            ) : null}
            <div className="feed-actions">
              {shareHref && (
                <a
                  className="share-button"
                  href={shareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={shareSchedule}
                >
                  <Icon name="telegram" />
                  Поделиться расписанием
                  <span className="sr-only"> (в Telegram)</span>
                </a>
              )}
              <a
                className="source-link"
                href={state?.sourceUrl || pilot.officialPage}
                target="_blank"
                rel="noopener noreferrer"
              >
                Официальный источник <Icon name="external" />
                <span className="sr-only"> (в новой вкладке)</span>
              </a>
            </div>
            {day && <><NotificationDays/><ChangeJournal key={current.id+day} data={state?.pages?.journals[day]||null} /></>}
            {dates.length > 0 && <details className="other-dates">
              <summary>Другие даты</summary>
              <label>Открыть точную опубликованную дату
                <select aria-label="Другие даты" value={dates.includes(day) ? day : ""} onChange={e => {
                  if (!validDate(e.target.value)) return;
                  previousAutomaticDate.current = null;
                  setDateNotice("");
                  setLinkedDate(e.target.value);
                  const url = new URL(window.location.href);
                  url.searchParams.set("date", e.target.value);
                  url.searchParams.delete("dates");
                  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
                }}>
                  <option value="" disabled>Выберите дату</option>
                  {dates.map(d => <option key={d} value={d}>{readableDate(d)}{state?.today && d < state.today ? " · прошедшая" : ""}</option>)}
                </select>
              </label>
            </details>}
            <details className="schedule-help" id="schedule-help">
              <summary>Как читать расписание</summary>
              <p><strong>Проверки и свежесть.</strong> Существующий сервер проверяет источник раз в 15 минут. GitHub Actions отдельно публикует готовое расписание и журнал на Pages примерно раз в 15 минут; возможны задержки. При ошибке остаётся предыдущий корректный выпуск. «Обновить экран» читает файлы Pages, не запускает проверку источника. Вверху отдельно показаны время успешной проверки, давность данных и время подготовки выпуска.</p>
              <p><strong>Выбор даты.</strong> Вкладка дня открывает ближайшую опубликованную дату сегодня или в будущем. Если её нет — последнюю прошедшую, с пометкой. Если данных нет совсем, дата не подставляется. Дата, открытая по ссылке или через «Другие даты», не переключается сама; нажатие вкладки возвращает автоматический выбор.</p>
              <p><strong>Что показано.</strong> Это опубликованные записи источника, а не подтверждение полного расписания дня. Пустая ячейка и исчезновение записи не означают отмену занятия. Жёлтая заливка не трактуется; «С/З» и пара «0» показаны буквально.</p>
              <p><strong>Группа.</strong> Подключены 311а и 1621а. Выбор группы сохраняется на устройстве. Это не полный список групп колледжа.</p>
              <p><strong>Журнал изменений.</strong> Сравниваются записи одной группы и точной даты: предмет, преподаватель, кабинет, номер пары и явно указанное время. Первая корректная загрузка создаёт исходное состояние, без рассылки старых событий.</p>
              <p><strong>Уведомления.</strong> Разрешение запрашивается только после вашего согласия и нажатия кнопки включения.</p>
            </details>
          </section>
        </main>
        <footer className="footer">
          <p>Неофициальный сервис. Первоисточник — сайт колледжа</p>
          <p className="project-contact">Вопросы или идеи? <a href="https://t.me/matvidel34" target="_blank" rel="noopener noreferrer">Напишите @matvidel34<span className="sr-only"> в Telegram (в новой вкладке)</span></a></p>
          <p>Создатель проекта — matvidel34</p>
        </footer>
      </div>
      <dialog
        onKeyDown={keepDialogFocus}
        ref={bellsDialog}
        className="dialog bells-dialog"
        aria-labelledby="bells-title"
      >
        <div className="dialog-top">
          <div>
            <p className="eyebrow">ВЛАДИВОСТОК · UTC+10</p>
            <h2 id="bells-title">Расписание звонков</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={() => bellsDialog.current?.close()}
            aria-label="Закрыть расписание звонков"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="bells-tables">
          {BELL_SCHEDULES.map((schedule) => (
            <table className="bells-table" key={schedule.id}>
              <caption>{schedule.label}</caption>
              <thead>
                <tr>
                  <th scope="col">Пара</th>
                  <th scope="col">Время</th>
                </tr>
              </thead>
              <tbody>
                {schedule.rows.map((row) => (
                  <tr key={row.pair}>
                    <th scope="row">{row.pair} пара</th>
                    <td>
                      <time>{row.start}</time> – <time>{row.end}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
        <button
          className="button button-primary full-width"
          type="button"
          onClick={() => bellsDialog.current?.close()}
        >
          Понятно
        </button>
      </dialog>
      <dialog
        onKeyDown={keepDialogFocus}
        ref={groupDialog}
        className="dialog group-dialog"
        aria-labelledby="groups-title"
        aria-describedby="groups-note"
      >
        <div className="dialog-top">
          <div>
            <p className="eyebrow">НАСТРОЙКИ ПРОСМОТРА</p>
            <h2 id="groups-title">Ваша группа</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={() => groupDialog.current?.close()}
            aria-label="Закрыть выбор группы"
          >
            <Icon name="close" />
          </button>
        </div>
        <p className="dialog-description" id="groups-note">
          {state?.groupCatalog.note ||
            `Подключены 311а и 1621а. Это не полный список групп колледжа.`}
        </p>
        <label className="field-label" htmlFor="group-search">
          Поиск группы
        </label>
        <div className="search-field">
          <Icon name="search" />
          <input
            ref={searchInput}
            id="group-search"
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Название или номер"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p className="sr-only" role="status">
          Найдено групп: {visibleGroups.length}
        </p>
        {visibleGroups.length ? (
          <ul className="group-options">
            {visibleGroups.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  className={g.id === current.id ? "is-selected" : undefined}
                  disabled={switching}
                  onClick={() => selectGroup(g)}
                  aria-label={`Выбрать группу ${g.label}`}
                >
                  <span>
                    <strong>{g.label}</strong>
                    <small>
                      Подтверждённое обозначение: {g.aliases.join(" / ")}
                    </small>
                  </span>
                  {g.id === current.id && (
                    <span className="selected-label">Выбрана</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="no-groups" role="status">
            Такая группа не найдена среди подключённых к сервису. Полного
            справочника колледжа пока нет.
          </p>
        )}
        {bindingError&&<p role="alert">{bindingError}</p>}
        <p className="dialog-footnote">
          Выбор и оформление хранятся на устройстве без срока со стороны приложения. Очистка данных сайта или ограничения браузера могут удалить их. Здесь меняется только просматриваемая группа. Группу уведомлений можно переключить отдельно с подтверждением в настройках уведомлений.
        </p>
      </dialog>
      <dialog
        onKeyDown={keepDialogFocus}
        ref={notificationDialog}
        className="dialog notifications-dialog"
        aria-labelledby="notifications-title"
        onClose={() => setPushOpen(false)}
      >
        <div className="dialog-top">
          <div>
            <p className="eyebrow">НАСТРОЙКИ</p>
            <h2 id="notifications-title">Уведомления</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={() => {
              setPushOpen(false);
              notificationDialog.current?.close();
            }}
            aria-label="Закрыть настройки уведомлений"
          >
            <Icon name="close" />
          </button>
        </div>
        <PushSettings group={current.id} open={pushOpen} />
        <button
          className="button button-primary full-width"
          type="button"
          onClick={() => {
            setPushOpen(false);
            notificationDialog.current?.close();
          }}
        >
          Понятно
        </button>
      </dialog>
      <noscript>
        <div className="noscript-message">
          Для загрузки сохранённых записей нужен JavaScript.{" "}
          <a href={pilot.officialPage}>
            Откройте официальный источник колледжа.
          </a>
        </div>
      </noscript>
    </>
  );
}

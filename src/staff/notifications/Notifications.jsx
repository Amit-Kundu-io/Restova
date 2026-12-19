import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  X,
  ReceiptText,
  GlassWater,
  ConciergeBell,
  Utensils,
} from "lucide-react";
import { taskEvents, newTaskEvents } from "./events";
import {
  readDismissed,
  rememberDismissed,
  readHistory,
  saveHistory,
  dismissedStorageKey,
} from "./dismissed";
import "./notifications.css";

const icons = {
  order: Utensils,
  payment: ReceiptText,
  water: GlassWater,
  waiter: ConciergeBell,
};
function TaskIcon({ kind }) {
  const Icon = icons[kind] || Bell;
  return (
    <span className={"notification-icon " + kind}>
      <Icon size={19} />
    </span>
  );
}

function Toast({ task, dismiss, remove, open }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => dismiss(task.key), 6500);
    return () => clearTimeout(id);
  }, [task.key, dismiss, paused]);
  return (
    <article
      className="staff-toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      <button className="notification-content" onClick={() => open(task)}>
        <TaskIcon kind={task.kind} />
        <span>
          <strong>{task.title}</strong>
          <small>
            {task.table}
            {task.detail ? " · " + task.detail : ""}
          </small>
        </span>
      </button>
      <button
        className="notification-close"
        aria-label="Delete notification"
        onClick={() => remove(task.key)}
      >
        <X size={18} />
      </button>
    </article>
  );
}

export default function Notifications({
  snapshot,
  kitchen,
  navigate,
  storageScope,
}) {
  const [savedDismissed] = useState(() => readDismissed(storageScope));
  const [savedHistory] = useState(() => readHistory(storageScope));
  const seen = useRef(
    new Set([...savedDismissed, ...savedHistory.map((t) => t.key)]),
  );
  const deleted = useRef(new Set(savedDismissed));
  const initialized = useRef(false);
  const wrapper = useRef(null);
  const bell = useRef(null);
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(savedHistory);
  const [toasts, setToasts] = useState([]);
  const dismiss = React.useCallback(
    (key) => setToasts((old) => old.filter((t) => t.key !== key)),
    [],
  );
  useEffect(() => {
    if (!snapshot) return;
    const events = taskEvents(snapshot, kitchen);
    const arrived = newTaskEvents(
      events.filter((e) => !deleted.current.has(e.key)),
      seen.current,
    );
    const first = !initialized.current;
    initialized.current = true;
    if (!arrived.length) return;
    const time = Date.now();
    const newest = arrived
      .map((e) => ({
        ...e,
        receivedAt: first ? Date.parse(e.time) || time : time,
      }))
      .sort((a, b) => b.receivedAt - a.receivedAt);
    setHistory((old) => [...newest, ...old].slice(0, 100));
    // Show existing tasks in the bell on login, but only toast changes after initial sync.
    if (!first) setToasts((old) => [...old, ...newest].slice(-3));
  }, [snapshot, kitchen]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!wrapper.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        bell.current?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  useEffect(() => {
    saveHistory(storageScope, history);
  }, [history, storageScope]);
  useEffect(() => {
    const sync = (event) => {
      if (event.key !== dismissedStorageKey(storageScope)) return;
      const updated = new Set(readDismissed(storageScope));
      deleted.current = updated;
      setHistory((old) => old.filter((t) => !updated.has(t.key)));
      setToasts((old) => old.filter((t) => !updated.has(t.key)));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageScope]);
  const unread = history.length;
  const remove = React.useCallback(
    (key) => {
      deleted.current = rememberDismissed(storageScope, deleted.current, [key]);
      setHistory((old) => old.filter((t) => t.key !== key));
      dismiss(key);
    },
    [storageScope, dismiss],
  );
  function clearAll() {
    deleted.current = rememberDismissed(
      storageScope,
      deleted.current,
      history.map((t) => t.key),
    );
    setHistory([]);
    setToasts([]);
  }
  function visit(task) {
    remove(task.key);
    setOpen(false);
    navigate(task.tab);
  }
  return (
    <>
      <div className="notification-wrapper" ref={wrapper}>
        <button
          ref={bell}
          type="button"
          className="staff-notification-bell"
          aria-label={unread + " unread notifications"}
          aria-expanded={open}
          aria-controls="staff-notifications-panel"
          onClick={() => setOpen((v) => !v)}
        >
          <Bell size={23} />
          {unread > 0 && (
            <span className="notification-count">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
        {open && (
          <section
            id="staff-notifications-panel"
            className="notification-panel"
            aria-label="Task notifications"
          >
            <div className="notification-heading">
              <h3>Notifications</h3>
              <button
                type="button"
                className="light"
                disabled={!unread}
                onClick={clearAll}
              >
                <CheckCheck size={17} /> Clear all
              </button>
            </div>
            {!history.length ? (
              <p className="notification-empty">You're all caught up.</p>
            ) : (
              <div className="notification-list">
                {history.map((t) => (
                  <button
                    type="button"
                    key={t.key}
                    className="notification-row unread"
                    onClick={() => visit(t)}
                  >
                    <TaskIcon kind={t.kind} />
                    <span className="notification-text">
                      <strong>{t.title}</strong>
                      <small>
                        {t.table}
                        {t.detail ? " · " + t.detail : ""}
                      </small>
                      <small>
                        {new Date(t.receivedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </span>
                    <span className="notification-dot" aria-label="Unread" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
      <div className="staff-toast-stack" role="status" aria-live="polite">
        {toasts.map((task) => (
          <Toast
            key={task.key}
            task={task}
            dismiss={dismiss}
            remove={remove}
            open={visit}
          />
        ))}
      </div>
    </>
  );
}

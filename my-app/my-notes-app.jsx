import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pin, PinOff, Trash2, Search, Save, Moon, Sun, Tag, Filter, X } from "lucide-react";

/**
 * Higher-Order Component: withLocalStorage
 * Persists a piece of state into localStorage and rehydrates on load.
 * Injects props: storageValue, setStorageValue, storageKey
 */
function withLocalStorage(Wrapped, storageKey) {
  return function WithLocalStorage(props) {
    const [storageValue, setStorageValue] = useState(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.warn("Failed to parse localStorage", e);
        return null;
      }
    });

    useEffect(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(storageValue));
      } catch (e) {
        console.warn("Failed to write localStorage", e);
      }
    }, [storageValue]);

    return (
      <Wrapped
        {...props}
        storageKey={storageKey}
        storageValue={storageValue}
        setStorageValue={setStorageValue}
      />
    );
  };
}

/**
 * Higher-Order Component: withHotkeys
 * Adds global hotkeys and injects a simple API as props.
 * - Ctrl/Cmd+N: new note
 * - Ctrl/Cmd+S or Ctrl/Cmd+Enter: save note
 * - Escape: blur editor / clear selection
 */
function withHotkeys(Wrapped) {
  return function WithHotkeys(props) {
    const handlersRef = useRef({});

    useEffect(() => {
      function onKeyDown(e) {
        const isMac = navigator.platform.toUpperCase().includes("MAC");
        const mod = isMac ? e.metaKey : e.ctrlKey;
        if (mod && (e.key === "s" || e.key === "S")) {
          e.preventDefault();
          handlersRef.current.onSave?.();
        } else if (mod && (e.key === "n" || e.key === "N")) {
          e.preventDefault();
          handlersRef.current.onNew?.();
        } else if (mod && e.key === "Enter") {
          e.preventDefault();
          handlersRef.current.onSave?.();
        } else if (e.key === "Escape") {
          handlersRef.current.onEscape?.();
        }
      }
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const hotkeyApi = useMemo(
      () => ({
        register: (handlers) => {
          handlersRef.current = handlers || {};
        },
      }),
      []
    );

    return <Wrapped {...props} hotkeys={hotkeyApi} />;
  };
}

// Utility helpers
const uid = () => Math.random().toString(36).slice(2, 10);
const nowISO = () => new Date().toISOString();

const EMPTY_NOTES = [];

function BaseApp({ storageValue, setStorageValue, storageKey, hotkeys }) {
  // Theme
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("noteapp:theme");
    return saved ? saved === "dark" : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("noteapp:theme", dark ? "dark" : "light");
  }, [dark]);

  // Notes state (persisted through HOC)
  const [notes, setNotes] = useState(() => storageValue ?? EMPTY_NOTES);
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState("");
  const [filterPinned, setFilterPinned] = useState(false);

  // Keep HOC storage in sync when internal notes change
  useEffect(() => {
    setStorageValue(notes);
  }, [notes, setStorageValue]);

  // Rehydrate when HOC loads existing storageValue (first mount)
  useEffect(() => {
    if (storageValue && storageValue !== notes) {
      setNotes(storageValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Derived data
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = [...notes];
    if (filterPinned) list = list.filter((n) => n.pinned);
    if (!q) return list.sort(sorter);
    return list
      .filter((n) =>
        (n.title + "\n" + n.content + "\n" + (n.tags || []).join(" ")).toLowerCase().includes(q)
      )
      .sort(sorter);
  }, [notes, query, filterPinned]);

  function sorter(a, b) {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  }

  const selected = notes.find((n) => n.id === selectedId) || null;

  // Hotkeys
  useEffect(() => {
    hotkeys.register({
      onSave: () => {
        // Nothing explicit here; editor auto-saves on change.
        // Provide feedback by updating timestamp.
        if (selected) {
          touch(selected.id);
        }
      },
      onNew: () => newNote(),
      onEscape: () => setSelectedId(null),
    });
  }, [hotkeys, selected]);

  // CRUD
  function newNote() {
    const n = {
      id: uid(),
      title: "Untitled",
      content: "",
      tags: [],
      color: "",
      pinned: false,
      createdAt: nowISO(),
      updatedAt: nowISO(),
    };
    setNotes((prev) => [n, ...prev]);
    setSelectedId(n.id);
  }

  function removeNote(id) {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function updateNote(id, patch) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n))
    );
  }

  function touch(id) {
    updateNote(id, {});
  }

  function togglePin(id) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: nowISO() } : n))
    );
  }

  // UI helpers
  const highlight = (text) => {
    const q = query.trim();
    if (!q) return text;
    try {
      const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, "gi"));
      return parts.map((p, i) => (
        <span key={i} className={p.toLowerCase() === q.toLowerCase() ? "bg-yellow-200 dark:bg-yellow-700 rounded px-0.5" : ""}>
          {p}
        </span>
      ));
    } catch (e) {
      return text;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg" />
            </motion.div>
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Notes (HOC)</h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Local, fast, keyboard-friendly.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDark((d) => !d)}
              className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-sm shadow-sm hover:shadow transition"
              title="Toggle theme"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={newNote}
              className="inline-flex items-center gap-2 rounded-2xl bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900 px-4 py-2 text-sm shadow hover:opacity-90 active:scale-95 transition"
            >
              <Plus size={16} /> New
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-3 py-2">
              <Search size={18} className="opacity-70" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, content, tags…"
                className="w-full bg-transparent outline-none text-sm"
              />
              {query && (
                <button onClick={() => setQuery("")} className="opacity-60 hover:opacity-100">
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterPinned((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm shadow-sm transition ${
                filterPinned
                  ? "border-indigo-500 text-indigo-600 dark:text-indigo-400"
                  : "border-zinc-200 dark:border-zinc-800"
              }`}
              title="Show only pinned notes"
            >
              <Filter size={16} /> {filterPinned ? "Pinned only" : "All notes"}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Notes list */}
          <div className="lg:col-span-1 space-y-3">
            <AnimatePresence initial={false}>
              {filtered.map((n) => (
                <motion.button
                  key={n.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full text-left rounded-2xl border p-3 shadow-sm hover:shadow transition ${
                    selectedId === n.id
                      ? "border-indigo-500"
                      : "border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium line-clamp-1">{highlight(n.title || "Untitled")}</div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                        {highlight(n.content || "")}
                      </div>
                      {!!(n.tags?.length) && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {n.tags.map((t) => (
                            <span key={t} className="text-[11px] rounded-full border px-2 py-0.5 border-zinc-200 dark:border-zinc-700">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="text-[10px] mt-2 opacity-60">
                        {new Date(n.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePin(n.id);
                      }}
                      className="opacity-70 hover:opacity-100"
                      title={n.pinned ? "Unpin" : "Pin"}
                    >
                      {n.pinned ? <Pin size={16} /> : <PinOff size={16} />}
                    </button>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center text-sm opacity-70">
                No notes yet. Click <span className="font-medium">New</span> or press <kbd className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700">Ctrl/Cmd+N</kbd>.
              </div>
            )}
          </div>

          {/* Editor */}
          <div className="lg:col-span-2">
            {selected ? (
              <motion.div layout className="rounded-3xl border border-zinc-200 dark:border-zinc-800 p-4 md:p-6 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={selected.title}
                    onChange={(e) => updateNote(selected.id, { title: e.target.value })}
                    placeholder="Note title"
                    className="w-full bg-transparent text-xl md:text-2xl font-semibold outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => togglePin(selected.id)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-sm"
                      title={selected.pinned ? "Unpin" : "Pin"}
                    >
                      {selected.pinned ? <Pin size={16} /> : <PinOff size={16} />} Pin
                    </button>
                    <button
                      onClick={() => removeNote(selected.id)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-red-200 text-red-600 dark:border-red-800 px-3 py-2 text-sm"
                    >
                      <Trash2 size={16} /> Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <textarea
                    value={selected.content}
                    onChange={(e) => updateNote(selected.id, { content: e.target.value })}
                    placeholder="Write your note… (Ctrl/Cmd+S to save timestamp)"
                    className="min-h-[40vh] w-full resize-y rounded-2xl bg-transparent outline-none p-3 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700"
                  />
                </div>

                {/* Tags */}
                <div className="mt-4 flex items-center gap-2">
                  <Tag size={16} className="opacity-70" />
                  <input
                    value={selected.tags?.join(", ") || ""}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const tags = raw
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .slice(0, 12);
                      updateNote(selected.id, { tags });
                    }}
                    placeholder="comma, separated, tags"
                    className="w-full bg-transparent outline-none text-sm"
                  />
                </div>

                {/* Footer */}
                <div className="mt-6 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center gap-2">
                    <Save size={14} /> Last saved {new Date(selected.updatedAt).toLocaleString()}
                  </div>
                  <div>Created {new Date(selected.createdAt).toLocaleString()}</div>
                </div>
              </motion.div>
            ) : (
              <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-700 p-10 text-center">
                <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg" />
                <h2 className="mt-4 text-xl font-semibold">Select a note to edit</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Or create a new one to get started.</p>
                <div className="mt-4">
                  <button
                    onClick={newNote}
                    className="inline-flex items-center gap-2 rounded-2xl bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900 px-4 py-2 text-sm shadow hover:opacity-90 active:scale-95 transition"
                  >
                    <Plus size={16} /> New note
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer helper */}
        <div className="mt-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
          <p>
            Hotkeys: <kbd className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700">Ctrl/Cmd+N</kbd> new,{' '}
            <kbd className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700">Ctrl/Cmd+S</kbd> save timestamp,{' '}
            <kbd className="px-1 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700">Esc</kbd> clear selection
          </p>
        </div>
      </div>
    </div>
  );
}

// Small regex escape helper
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const AppWithStorage = withLocalStorage(BaseApp, "noteapp:hoc:v1");
const AppWithHotkeys = withHotkeys(AppWithStorage);

export default AppWithHotkeys;

import { type Labels, labels, type Locale } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";

const GROUPS = [
  {
    title: (L: Labels) => L.menuPlaces,
    pages: [
      { to: "/", name: (L: Labels) => L.constituencies },
      { to: "/districts", name: (L: Labels) => L.districts },
      { to: "/map", name: (L: Labels) => L.map },
    ],
  },
  {
    title: (L: Labels) => L.menuPeople,
    pages: [
      { to: "/candidates", name: (L: Labels) => L.candidates },
      { to: "/mps", name: (L: Labels) => L.mps },
      { to: "/leaderboard", name: (L: Labels) => L.leaderboard },
      { to: "/parties", name: (L: Labels) => L.parties },
    ],
  },
  {
    title: (L: Labels) => L.menuMore,
    pages: [
      { to: "/elections", name: (L: Labels) => L.elections },
      { to: "/records", name: (L: Labels) => L.records.title },
      { to: "/play", name: (L: Labels) => L.play.daily },
      { to: "/guide", name: (L: Labels) => L.guide },
    ],
  },
] as const;

function PageLinks({ locale, onOpen }: { locale: Locale; onOpen?: () => void }) {
  const L = labels[locale];
  return (
    <div className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-3">
      {GROUPS.map(({ title, pages }) => (
        <div key={pages[0].to}>
          <p className="text-xs text-neutral-600">{title(L)}</p>
          <ul>
            {pages.map(({ to, name }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={onOpen}
                  activeOptions={{ exact: to === "/", includeSearch: false }}
                  className="flex min-h-11 items-center font-medium text-neutral-800 hover:underline aria-[current]:font-semibold aria-[current]:text-neutral-950 sm:min-h-9"
                >
                  {name(L)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SiteMenu({ locale }: { locale: Locale }) {
  const L = labels[locale];
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = ({ target }: Event) => {
      if (target instanceof Node && menu.current?.contains(target) === false) setIsOpen(false);
    };
    const closeOnEscape = ({ key }: KeyboardEvent) => {
      if (key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const closeOnChoice = () => {
    setIsOpen(false);
    button.current?.focus();
  };

  return (
    <div ref={menu}>
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 aria-expanded:bg-neutral-100 aria-expanded:text-neutral-900 md:min-h-0 md:px-2 md:py-1"
      >
        <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
          <path
            d={isOpen ? "M3.5 3.5l9 9M12.5 3.5l-9 9" : "M2 4h12M2 8h12M2 12h12"}
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
        <span className="max-md:sr-only">{L.menu}</span>
      </button>
      <nav
        id={panelId}
        aria-label={L.menu}
        hidden={!isOpen}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto border-b border-neutral-200 bg-white shadow-lg"
      >
        <div className="mx-auto max-w-3xl px-4 py-4">
          <PageLinks locale={locale} onOpen={closeOnChoice} />
        </div>
      </nav>
    </div>
  );
}

export function FooterLinks({ locale }: { locale: Locale }) {
  return (
    <nav aria-label={labels[locale].allPages}>
      <PageLinks locale={locale} />
    </nav>
  );
}

const HIGHLIGHTS = [
  { to: "/play", name: (L: Labels) => L.play.daily },
  { to: "/records", name: (L: Labels) => L.records.title },
  { to: "/guide", name: (L: Labels) => L.guide },
] as const;

export function Highlights({ locale }: { locale: Locale }) {
  const L = labels[locale];
  return (
    <ul className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 text-sm sm:mx-0 sm:flex-wrap sm:px-0">
      {HIGHLIGHTS.map(({ to, name }) => (
        <li key={to} className="shrink-0">
          <Link
            to={to}
            className="inline-flex min-h-11 items-center rounded-lg bg-white px-3.5 font-medium text-neutral-800 shadow-card hover:text-neutral-950 hover:underline"
          >
            {name(L)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

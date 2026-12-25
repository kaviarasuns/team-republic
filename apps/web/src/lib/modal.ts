export const lockScroll = (): (() => void) => {
  const root = document.documentElement;
  if (root.style.overflow === "hidden") return () => {};
  const scrollbar = window.innerWidth - root.clientWidth;
  const before = { overflow: root.style.overflow, padding: document.body.style.paddingRight };
  root.style.overflow = "hidden";
  if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
  return () => {
    root.style.overflow = before.overflow;
    document.body.style.paddingRight = before.padding;
  };
};

export const trapTab = (
  container: HTMLElement | null,
  event: Pick<KeyboardEvent, "shiftKey" | "preventDefault">,
): void => {
  const focusable = [
    ...(container?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)") ?? []),
  ];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (first === undefined || last === undefined) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
};

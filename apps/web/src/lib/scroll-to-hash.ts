import { useLocation } from "@tanstack/react-router";
import { useEffect } from "react";

export const useScrollToHash = (): void => {
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    const open = () => document.getElementById(hash)?.scrollIntoView();
    open();
    void document.fonts.ready.then(open);
  }, [hash]);
};

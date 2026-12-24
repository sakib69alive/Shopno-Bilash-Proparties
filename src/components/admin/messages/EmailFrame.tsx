"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function paint(frame: HTMLIFrameElement | null, html: string, onImage: () => void) {
  const page = frame?.contentDocument;
  // Still empty while the frame loads; its load event paints it then.
  if (!page?.documentElement) return;
  page.documentElement.innerHTML = html;
  page.querySelectorAll("img").forEach((img) => img.addEventListener("load", onImage));
}

/** The real email HTML in its own page, so the admin's styles cannot touch it. Rewritten in place, so typing does not make it flash. */
export function EmailFrame({ html, title }: { html: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Counted, not just true/false: coming back to this page loads the frame again, and it must be painted again.
  const [loads, setLoads] = useState(0);
  const [height, setHeight] = useState(600);

  const measure = useCallback(() => {
    const body = frame.current?.contentDocument?.body;
    if (body) setHeight(body.scrollHeight);
  }, []);

  useEffect(() => {
    paint(frame.current, html, measure);
    measure();
  }, [html, loads, measure]);

  useEffect(() => {
    if (!frame.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(frame.current);
    return () => watch.disconnect();
  }, [measure]);

  // No scripts are allowed inside, and links are not clickable: this is only a picture of the email.
  return <iframe ref={frame} title={title} sandbox="allow-same-origin" srcDoc="<!doctype html>" onLoad={() => setLoads((n) => n + 1)} tabIndex={-1} style={{ height }} className="pointer-events-none block w-full border-0 bg-[#f5f5f5]" />;
}

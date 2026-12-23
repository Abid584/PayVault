"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { FilterInput } from "./filters";

/** A text filter that writes to the URL shortly after typing stops. */
export function SearchFilter({ label, value, onChange, placeholder }: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value ?? "");
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);

  // Follow the URL when something else changed it, such as "Clear filters".
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setText(value ?? "");
      setSent(value);
    }
  }

  const send = useEffectEvent((next: string) => {
    if (next === (value ?? "")) return;
    setSent(next || undefined);
    onChange(next || undefined);
  });

  useEffect(() => {
    const timer = setTimeout(() => send(text), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return <FilterInput label={label} type="search" value={text} placeholder={placeholder} onChange={(v) => setText(v ?? "")} />;
}

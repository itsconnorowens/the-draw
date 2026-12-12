"use client";

import { useEffect, useRef, type FocusEvent, type FormEvent } from "react";
import { errorFields, startField } from "../lib/analytics";
import { track } from "./analytics";

/**
 * Where people stop on the create form, for the Google Search test (2026-12-11). Anonymous: field names
 * from an allowlist (`startField`), never a value, never a length. Sends:
 * - `start_field_focused` once, for the first field touched;
 * - `start_field_completed` once per field, when a text field is left non-empty or a choice is changed;
 * - `start_errors_shown` with the fields the server flagged, each time it does;
 * - `start_left` once, when the page goes away (closed, Back, or the redirect after creating), with
 *   seconds on the page, the last field touched, how many were completed, and whether Create was pressed.
 */
export function useStartTracking(errorKeys: readonly string[], formError: boolean) {
  const s = useRef({ since: 0, focused: false, last: "none", completed: new Set<string>(), tried: false, left: false, pending: 0 });

  useEffect(() => {
    const st = s.current;
    // A remount straight after an unmount (React's dev double effects) cancels the pending send.
    window.clearTimeout(st.pending);
    if (st.since === 0) st.since = performance.now();
    const leave = () => {
      if (st.left) return;
      st.left = true;
      track("start_left", {
        seconds: Math.round((performance.now() - st.since) / 1000),
        last_field: st.last,
        fields_completed: st.completed.size,
        create_pressed: st.tried,
      });
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      st.pending = window.setTimeout(leave, 0); // Left by client navigation (Back to the home page).
    };
  }, []);

  const errors = errorFields([...errorKeys, ...(formError ? ["form"] : [])]);
  useEffect(() => {
    if (errors) track("start_errors_shown", { fields: errors });
  }, [errors]);

  const complete = (field: string) => {
    const st = s.current;
    if (st.completed.has(field)) return;
    st.completed.add(field);
    track("start_field_completed", { field });
  };

  return {
    onFocus(e: FocusEvent<HTMLFormElement>) {
      const el = e.target as unknown as HTMLInputElement;
      if (!("name" in el) || !el.name || el.type === "hidden") return;
      const field = startField(el.name);
      s.current.last = field;
      if (!s.current.focused) {
        s.current.focused = true;
        track("start_field_focused", { field });
      }
    },
    onBlur(e: FocusEvent<HTMLFormElement>) {
      const el = e.target as unknown as HTMLInputElement;
      if (!el.name || ["checkbox", "radio", "hidden"].includes(el.type) || el.tagName === "SELECT") return;
      if (el.value.trim() !== "") complete(startField(el.name));
    },
    onChange(e: FormEvent<HTMLFormElement>) {
      const el = e.target as unknown as HTMLInputElement;
      if (el.name && (["checkbox", "radio"].includes(el.type) || el.tagName === "SELECT")) {
        s.current.last = startField(el.name);
        complete(startField(el.name));
      }
    },
    onSubmit() {
      s.current.tried = true;
    },
  };
}

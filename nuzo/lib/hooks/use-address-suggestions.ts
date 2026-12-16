"use client";

import { useEffect, useState } from "react";
import { MIN_QUERY_LENGTH, searchFrenchAddresses, type AddressSuggestion } from "@/lib/checkout/address-search";

const DEBOUNCE_MS = 250;
const NONE: readonly AddressSuggestion[] = [];

interface SuggestionsState {
  readonly query: string;
  readonly suggestions: readonly AddressSuggestion[];
}

/**
 * Suggestions for what the customer is typing, fetched after a short pause.
 * Pass `enabled: false` to stop searching (another country, or an address just picked).
 * A failed search shows nothing: the customer can still type the address by hand.
 */
export function useAddressSuggestions(query: string, enabled: boolean): readonly AddressSuggestion[] {
  const [result, setResult] = useState<SuggestionsState>({ query: "", suggestions: NONE });
  const trimmed = query.trim();
  const active = enabled && trimmed.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchFrenchAddresses(trimmed, controller.signal)
        .then((suggestions) => setResult({ query: trimmed, suggestions }))
        .catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === "AbortError") return;
          console.warn("[address-search]", cause instanceof Error ? cause.message : cause);
          setResult({ query: trimmed, suggestions: NONE });
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, trimmed]);

  // Only show results that belong to the current text, never stale ones.
  return active && result.query === trimmed ? result.suggestions : NONE;
}

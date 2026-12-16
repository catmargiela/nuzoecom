"use client";

import { useEffect } from "react";
import { recordView } from "@/lib/history/recently-viewed-store";

interface RecentlyViewedTrackerProps {
  slug: string;
}

/** Adds the product being viewed to the browser's history (localStorage). Renders nothing. */
export function RecentlyViewedTracker({ slug }: RecentlyViewedTrackerProps) {
  useEffect(() => {
    recordView(slug);
  }, [slug]);
  return null;
}

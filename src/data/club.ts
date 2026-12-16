import rawClubConfig from "@/data/club-config.json";
import type { Announcement, Run } from "@/types/club";

interface ClubFallback {
  weeklyRuns: Run[];
  announcements: Announcement[];
}

const fallback = rawClubConfig as unknown as ClubFallback;

/** Local content used when Supabase is not configured or temporarily unavailable. */
export const fallbackRuns = fallback.weeklyRuns;
export const fallbackAnnouncements = fallback.announcements;

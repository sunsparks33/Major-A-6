import { fallbackAnnouncements, fallbackRuns } from "@/data/club";
import { rsvpRepository } from "@/data/rsvpRepository";
import { supabase } from "@/lib/supabase";
import type { Announcement, NewRunRsvp, PaceGroup, Run, Rsvp } from "@/types/club";

export interface ClubScheduleData {
  runs: Run[];
  rsvpCounts: Record<string, number>;
  announcements: Announcement[];
  source: "supabase" | "local";
}

export interface ClubAnnouncementsResult {
  announcements: Announcement[];
  error: string | null;
  source: "supabase" | "local";
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asDistance(value: unknown) {
  if (typeof value === "number") return `${value} km`;
  return asString(value, "5 km");
}

function nextRunTime(run: Run) {
  const date = new Date();
  const days = (run.weekday - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + days);
  date.setHours(run.hour, run.minute, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 7);
  return date.getTime();
}

function asPaceGroups(value: unknown): PaceGroup[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const group = item as Record<string, unknown>;
    return [{ id: asString(group.id, `pace-${index + 1}`), label: asString(group.label, `Group ${index + 1}`), pace: asString(group.pace) }];
  });
}

function mapRun(row: Record<string, unknown>): Run {
  const startsAt = asString(row.starts_at ?? row.start_at ?? row.run_date);
  const start = startsAt ? new Date(startsAt) : null;
  const weekday = typeof row.weekday === "number" ? row.weekday : start && !Number.isNaN(start.getTime()) ? start.getDay() : 2;
  const hour = typeof row.hour === "number" ? row.hour : start && !Number.isNaN(start.getTime()) ? start.getHours() : 7;
  const minute = typeof row.minute === "number" ? row.minute : start && !Number.isNaN(start.getTime()) ? start.getMinutes() : 0;
  const groups = asPaceGroups(row.pace_groups ?? row.paceGroups);
  return {
    id: asString(row.id),
    title: asString(row.title ?? row.name, "Club run"),
    category: row.category === "Tempo" || row.category === "Long Run" ? row.category : "Easy",
    weekday,
    time: asString(row.time, new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date().setHours(hour, minute, 0, 0))),
    hour,
    minute,
    distance: asDistance(row.distance ?? row.distance_km),
    meetingPoint: asString(row.meeting_point ?? row.meetingPoint, "Casablanca"),
    mapsUrl: asString(row.maps_url ?? row.map_url ?? row.mapsUrl, "https://www.google.com/maps/search/Casablanca"),
    pace: asString(row.pace, groups.map((group) => group.pace).filter(Boolean).join(" · ")),
    description: asString(row.description),
    attendees: 0,
    paceGroups: groups.length ? groups : [{ id: "open", label: "All paces", pace: asString(row.pace, "Choose your pace") }],
  };
}

function mapAnnouncement(row: Record<string, unknown>): Announcement {
  return {
    id: asString(row.id),
    category: asString(row.category, "CLUB NEWS"),
    date: asString(row.created_at ?? row.published_at ?? row.date, "CLUB UPDATE"),
    title: asString(row.title ?? row.name, "Club announcement"),
    message: asString(row.message ?? row.body ?? row.content),
    pinned: Boolean(row.pinned ?? row.is_pinned ?? false),
  };
}

export async function fetchClubSchedule(): Promise<ClubScheduleData> {
  if (!supabase) return localSchedule();

  try {
    const [runsResult, announcementsResult] = await Promise.all([
      supabase.from("runs").select("*"),
      supabase.from("announcements").select("*"),
    ]);
    if (runsResult.error) throw runsResult.error;
    const runs = (runsResult.data ?? []).map((row) => mapRun(row as Record<string, unknown>)).sort((a, b) => nextRunTime(a) - nextRunTime(b));
    const counts: Record<string, number> = {};
    for (const run of runs) counts[run.id] = 0;
    const rsvpResult = await supabase.from("rsvps").select("run_id").in("run_id", runs.map((run) => run.id));
    if (rsvpResult.error) throw rsvpResult.error;
    for (const row of rsvpResult.data ?? []) {
      const runId = asString((row as { run_id?: unknown }).run_id);
      if (runId in counts) counts[runId] += 1;
    }
    return {
      runs,
      rsvpCounts: counts,
      announcements: announcementsResult.error ? fallbackAnnouncements : (announcementsResult.data ?? []).map((row) => mapAnnouncement(row as Record<string, unknown>)),
      source: "supabase",
    };
  } catch (error) {
    console.warn("[Club Major A-6] Runs or RSVP query failed; using local club data.", error);
    return localSchedule();
  }
}

export async function fetchClubAnnouncements(): Promise<ClubAnnouncementsResult> {
  if (!supabase) return { announcements: fallbackAnnouncements, error: null, source: "local" };
  try {
    const { data, error } = await supabase.from("announcements").select("*");
    if (error) {
      console.warn("[Club Major A-6] Could not load announcements from Supabase; using local announcements.", error.message);
      return { announcements: fallbackAnnouncements, error: error.message, source: "local" };
    }
    if (!data?.length) return { announcements: fallbackAnnouncements, error: null, source: "local" };
    const announcements = data.map((row) => mapAnnouncement(row as Record<string, unknown>)).sort((a, b) => {
      const pinOrder = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinOrder) return pinOrder;
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return Number.isNaN(dateA) || Number.isNaN(dateB) ? 0 : dateB - dateA;
    });
    return { announcements, error: null, source: "supabase" };
  } catch (error) {
    console.warn("[Club Major A-6] Announcement request failed; using local announcements.", error);
    return { announcements: fallbackAnnouncements, error: error instanceof Error ? error.message : "Announcement request failed", source: "local" };
  }
}

function localSchedule(): ClubScheduleData {
  return {
    runs: fallbackRuns,
    rsvpCounts: Object.fromEntries(fallbackRuns.map((run) => [run.id, run.attendees])),
    announcements: fallbackAnnouncements,
    source: "local",
  };
}

export async function createRunRsvp(input: NewRunRsvp): Promise<{ rsvp: Rsvp; persisted: boolean }> {
  if (supabase) {
    try {
      const { data, error } = await supabase.from("rsvps").insert({
        run_id: input.runId,
        name: input.name,
        pace_group: input.paceGroup,
      }).select("*").single();
      if (!error && data) {
        const row = data as Record<string, unknown>;
        return {
          persisted: true,
          rsvp: {
            id: asString(row.id, crypto.randomUUID()),
            runId: asString(row.run_id, input.runId),
            name: asString(row.name, input.name),
            paceGroupId: input.paceGroupId,
            paceGroup: asString(row.pace_group, input.paceGroup),
            createdAt: asString(row.created_at, new Date().toISOString()),
          },
        };
      }
      if (error) throw error;
    } catch {
      // Fall through to the session-only store when the remote write is unavailable.
    }
  }

  const local = await rsvpRepository.create(input);
  return { rsvp: { ...local, paceGroup: input.paceGroup }, persisted: false };
}

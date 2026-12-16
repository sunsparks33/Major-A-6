import type { NewRunRsvp, RunRsvp } from "@/types/club";

/** Persistence boundary for run signups; replace this adapter with Supabase/Prisma later. */
export interface RsvpRepository {
  list(): Promise<RunRsvp[]>;
  create(input: NewRunRsvp): Promise<RunRsvp>;
}

/** Session-only MVP adapter. The UI owns live React state; this adapter models the future data boundary. */
export class LocalRsvpRepository implements RsvpRepository {
  private records: RunRsvp[] = [];

  async list() {
    return [...this.records];
  }

  async create(input: NewRunRsvp) {
    const record: RunRsvp = {
      ...input,
      id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
    };
    this.records = [...this.records, record];
    return record;
  }
}

export const rsvpRepository: RsvpRepository = new LocalRsvpRepository();

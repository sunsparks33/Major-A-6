export type RunCategory = "Easy" | "Tempo" | "Long Run";

export interface ClubSite {
  clubName: string;
  badgeName: string;
  badgeDescriptor: string;
  city: string;
  country: string;
  bio: string;
  communityRunners: string;
  instagramHandle: string;
  instagramUrl: string;
  whatsappUrl: string;
}

export interface PaceGroup {
  id: string;
  label: string;
  pace: string;
}

export interface Run {
  id: string;
  title: string;
  category: RunCategory;
  /** Recurring day and local start time. Sunday is 0, Saturday is 6. */
  weekday: number;
  time: string;
  hour: number;
  minute: number;
  distance: string;
  meetingPoint: string;
  mapsUrl: string;
  pace: string;
  description: string;
  attendees: number;
  paceGroups: PaceGroup[];
}

export type RunEvent = Run;

export interface Rsvp {
  id: string;
  runId: string;
  name: string;
  paceGroupId: string;
  paceGroup: string;
  createdAt: string;
}

export interface NewRunRsvp {
  runId: string;
  name: string;
  paceGroupId: string;
  paceGroup: string;
}

export type RunRsvp = Rsvp;

export interface Route {
  id: string;
  name: string;
  area: string;
  distance: string;
  elevation: string;
  pace: string;
  surface: string;
  difficulty: "Easy" | "Moderate" | "Challenging";
  mapsUrl: string;
}

export interface ClubRule {
  title: string;
  detail: string;
}

export interface Announcement {
  id: string;
  category: string;
  date: string;
  title: string;
  message: string;
  pinned?: boolean;
}

export interface GalleryPhoto {
  src: string;
  alt: string;
  title: string;
  category: string;
  caption?: string;
}

export interface GalleryImage {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  storagePath: string;
  createdAt: string;
}

export interface CommunityLink {
  name: "Instagram" | "WhatsApp";
  description: string;
  href: string;
  label: string;
}

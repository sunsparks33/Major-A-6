import rawClubConfig from "@/data/club-config.json";
import type { Announcement, ClubRule, ClubSite, CommunityLink, RunEvent, Route } from "@/types/club";

/** Typed access to the organizer-editable JSON config in this directory. */
interface ClubConfig {
  site: ClubSite;
  weeklyRuns: RunEvent[];
  featuredRoutes: Route[];
  announcements: Announcement[];
  clubRules: ClubRule[];
}

const clubConfig = rawClubConfig as unknown as ClubConfig;

export const clubSite = clubConfig.site;
export const weeklyRuns = clubConfig.weeklyRuns;
export const featuredRoutes = clubConfig.featuredRoutes;
export const announcements = clubConfig.announcements;
export const clubRules = clubConfig.clubRules;
export const communityLinks: CommunityLink[] = [
  {
    name: "WhatsApp",
    description: "Rejoindre le groupe et confirmer votre prochaine sortie.",
    href: clubSite.whatsappUrl,
    label: "Join WhatsApp Group",
  },
  {
    name: "Instagram",
    description: `Suivez le club ${clubSite.instagramHandle}.`,
    href: clubSite.instagramUrl,
    label: `Follow ${clubSite.instagramHandle}`,
  },
];

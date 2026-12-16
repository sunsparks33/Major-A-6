import ClubCommunity from "@/components/ClubCommunity";
import FeaturedRoutes from "@/components/FeaturedRoutes";
import Hero from "@/components/Hero";
import ClubGallery from "@/components/ClubGallery";
import SiteHeader from "@/components/SiteHeader";
import WeeklySchedule from "@/components/WeeklySchedule";
import { clubSite, weeklyRuns } from "@/data/runs";
import { MapPin } from "lucide-react";

export default function RunClubApp() {
  return <main className="min-h-screen bg-paper text-ink">
    <SiteHeader />
    <Hero />
    <section className="stats-strip" aria-label="Club stats"><div className="stat-cell"><span className="stat-value">{clubSite.communityRunners}</span><span className="stat-label">RUNNERS · CASABLANCA</span></div><div className="stat-cell"><span className="stat-value">{weeklyRuns.length}×</span><span className="stat-label">SESSIONS / WEEK</span></div><div className="stat-cell"><span className="stat-value">5–14 km</span><span className="stat-label">SORTIES & RACE PREP</span></div><div className="weather-note"><MapPin size={22} /><span><strong>{clubSite.city}, Maroc</strong><br />Corniche · forêt · parcs</span></div></section>
    <WeeklySchedule />
    <FeaturedRoutes />
    <ClubGallery />
    <div id="community"><ClubCommunity /></div>
  </main>;
}

"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Heart, Instagram, MessageCircle } from "lucide-react";
import Image from "next/image";
import { clubRules, clubSite, communityLinks } from "@/data/runs";
import { fetchClubAnnouncements } from "@/lib/clubData";
import type { Announcement } from "@/types/club";

function communityIcon(name: string) {
  if (name === "Instagram") return <Instagram size={18} />;
  return <MessageCircle size={18} />;
}

export default function ClubCommunity() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementError, setAnnouncementError] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => { void fetchClubAnnouncements().then((result) => { if (active) { setAnnouncements(result.announcements); setAnnouncementError(result.error ?? ""); } }); };
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, []);

  return <>
    <section className="club-section content-section" id="about"><div className="club-story"><div className="club-story-mark">A-6<span>✳</span></div><p className="section-label">CLUB MAJOR A-6 · CASABLANCA</p><h2>Casablanca court.<br /><em>Plus forts ensemble.</em></h2><p>{clubSite.bio}</p><a href={clubSite.whatsappUrl} target="_blank" rel="noreferrer" className="button button-dark">Join WhatsApp Group <ArrowRight size={16} /></a></div>
      <div className="club-aside"><div className="community-card"><div className="community-photo"><Image src="/images/group-run-03.jpeg" alt="Club Major A-6 runners celebrating a Casablanca group run" fill sizes="(max-width: 700px) 100vw, 35vw" className="object-cover" /><span className="photo-note">CLUB MAJOR A-6<br />CASABLANCA</span></div><div className="community-caption"><span>THE BEST PART ISN’T THE FINISH.</span><Heart size={17} fill="currentColor" /></div></div>
        <div className="community-panel"><p className="section-label">REJOINDRE LA COMMUNAUTÉ</p><h3>{clubSite.clubName}<br /><small>{clubSite.instagramHandle}</small></h3>{communityLinks.map((link) => <a className="community-link" href={link.href} key={link.name} target="_blank" rel="noreferrer" aria-label={link.label}><span className={`community-icon icon-${link.name.toLowerCase()}`}>{communityIcon(link.name)}</span><span className="community-copy"><strong>{link.name === "WhatsApp" ? "Join WhatsApp Group" : clubSite.instagramHandle}</strong><small>{link.description}</small></span><ArrowUpRight size={15} /></a>)}
          <div className="announcements"><p className="section-label">LATEST FROM THE CLUB</p>{announcementError && <p className="announcement-status" role="status">Impossible de charger les annonces en direct. Les dernières informations locales sont affichées. <small>{announcementError}</small></p>}{announcements.map((announcement) => <article className="announcement" key={announcement.id}><div className="announcement-top"><span>{announcement.pinned ? "ÉPINGLÉ · " : ""}{announcement.category}</span><span>{announcement.date}</span></div><h4>{announcement.title}</h4><p>{announcement.message}</p></article>)}</div>
        </div>
      </div>
    </section>
    <section className="rules-section content-section" id="rules"><div className="rules-intro"><span className="rules-shield">✳</span><p className="section-label">L’ESPRIT DU CLUB</p><h2>Chaque allure<br /><em>a sa place.</em></h2></div><div className="rules-list">{clubRules.map((rule, index) => <article className="rule-item" key={rule.title}><span className="rule-number">0{index + 1}</span><div><h3>{rule.title}</h3><p>{rule.detail}</p></div></article>)}</div></section>
    <footer className="site-footer"><a href="#home" className="brand footer-brand"><Image src="/images/logo-major-a6.jpeg" alt="Club Major A-6 logo" width={50} height={50} className="major-logo rounded-full object-cover" /><span>{clubSite.clubName}<span className="brand-sub">CASABLANCA RUNNING CLUB</span></span></a><span className="footer-center">GROUP CASABLANCA RUNNING <span>✳</span></span><div className="footer-ctas"><a className="footer-top" href={clubSite.whatsappUrl} target="_blank" rel="noreferrer">JOIN WHATSAPP GROUP ↗</a><a className="footer-top" href={clubSite.instagramUrl} target="_blank" rel="noreferrer">{clubSite.instagramHandle} ↗</a></div></footer>
  </>;
}

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight, Clock3, MapPin } from "lucide-react";
import { weeklyRuns } from "@/data/runs";
import { clubSite } from "@/data/runs";
import type { RunEvent } from "@/types/club";

function getNextRun(run: RunEvent, now: Date) {
  const next = new Date(now);
  const daysUntil = (run.weekday - now.getDay() + 7) % 7;
  next.setDate(now.getDate() + daysUntil);
  next.setHours(run.hour, run.minute, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 7);
  return next;
}

function getCountdown(target: Date, now: Date) {
  const seconds = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return { days: Math.floor(seconds / 86400), hours: Math.floor((seconds % 86400) / 3600), minutes: Math.floor((seconds % 3600) / 60), seconds: seconds % 60 };
}

export default function Hero() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const nextRun = now ? weeklyRuns.map((run) => ({ run, startsAt: getNextRun(run, now) })).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0] : null;
  const countdown = nextRun && now ? getCountdown(nextRun.startsAt, now) : null;

  return <section className="hero" id="home">
    <div className="hero-copy">
      <div className="eyebrow"><span className="live-dot" /> CASABLANCA, MAROC · ALL PACES WELCOME</div>
      <h1>Major A-6.<br /><span>Casa court ensemble.</span></h1>
      <p className="hero-description">{clubSite.bio}</p>
      <div className="next-run-card"><div className="next-run-heading"><span>NEXT UP · {nextRun?.run.category.toUpperCase() ?? "CLUB RUN"}</span><Clock3 size={14} /></div>
        <strong>{nextRun?.run.title ?? "Finding your next run…"}</strong>
        {nextRun && <div className="next-run-location"><MapPin size={13} />{nextRun.run.meetingPoint}</div>}
        {countdown && <div className="countdown" aria-label={`${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes until the next run`}>
          {([[countdown.days, "DAYS"], [countdown.hours, "HRS"], [countdown.minutes, "MIN"], [countdown.seconds, "SEC"]] as const).map(([value, label]) => <span className="countdown-unit" key={label}><b>{String(value).padStart(2, "0")}</b><small>{label}</small></span>)}
        </div>}
        <a className="next-run-map" href={nextRun?.run.mapsUrl ?? "#schedule"} target={nextRun ? "_blank" : undefined} rel={nextRun ? "noreferrer" : undefined}>Meeting point <ArrowRight size={14} /></a>
      </div>
      <div className="hero-actions"><a href={clubSite.whatsappUrl} target="_blank" rel="noreferrer" className="button button-primary">Join WhatsApp Group <ArrowRight size={17} /></a><a href={clubSite.instagramUrl} target="_blank" rel="noreferrer" className="text-link">Follow {clubSite.instagramHandle} <ArrowRight size={15} /></a></div>
      <div className="hero-proof"><div className="avatar-stack"><span>M</span><span>A</span><span>6</span><span>+</span></div><span><strong>{clubSite.communityRunners}</strong> runners · Casablanca</span></div>
    </div>
    <div className="hero-visual"><Image src="/images/hero-casablanca-group.jpeg" alt="Club Major A-6 runners together in Casablanca" fill priority sizes="(max-width: 700px) 100vw, 53vw" className="hero-image object-cover object-top" /><div className="hero-photo-credit">CASABLANCA · CORNICHE AIN DIAB</div><div className="sun-stamp"><span>MAJOR<br />A-6</span></div><div className="hero-caption"><span>MAJOR A-6 / CASA</span><span>CHAQUE ALLURE A SA PLACE</span><span>↗</span></div></div>
  </section>;
}

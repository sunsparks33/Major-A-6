"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock3, Footprints, MapPin, Users } from "lucide-react";
import { weeklyRuns } from "@/data/runs";
import { rsvpRepository } from "@/data/rsvpRepository";
import type { NewRunRsvp, RunCategory, RunEvent, RunRsvp } from "@/types/club";
import RsvpDialog from "@/components/RsvpDialog";

const filters: Array<RunCategory | "All runs"> = ["All runs", "Easy", "Tempo", "Long Run"];

function nextDate(weekday: number, hour: number, minute: number) {
  const date = new Date();
  const daysUntil = (weekday - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + daysUntil);
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 7);
  return date;
}

export default function WeeklySchedule() {
  const [filter, setFilter] = useState<RunCategory | "All runs">("All runs");
  const [rsvps, setRsvps] = useState<RunRsvp[]>([]);
  const [selectedRun, setSelectedRun] = useState<RunEvent | null>(null);
  const filteredRuns = useMemo(() => filter === "All runs" ? weeklyRuns : weeklyRuns.filter((run) => run.category === filter), [filter]);

  useEffect(() => {
    let active = true;
    void rsvpRepository.list().then((items) => { if (active) setRsvps(items); });
    return () => { active = false; };
  }, []);

  async function submitRsvp(input: NewRunRsvp) {
    const saved = await rsvpRepository.create(input);
    setRsvps((current) => [...current, saved]);
  }

  return <section className="schedule-section content-section" id="schedule">
    <div className="section-heading"><div><p className="section-label">SORTIES HEBDOMADAIRES · CASABLANCA</p><h2>On court <em>ensemble.</em></h2></div><span className="schedule-note">{weeklyRuns.length} sessions · all paces welcome</span></div>
    <div className="schedule-filters" role="group" aria-label="Filter runs by type">{filters.map((item) => <button key={item} className={`filter-chip ${filter === item ? "filter-active" : ""}`} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
    <div className="schedule-grid"><div className="run-list">{filteredRuns.map((run) => {
      const date = nextDate(run.weekday, run.hour, run.minute);
      const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(date).toUpperCase();
      const day = new Intl.DateTimeFormat("en", { day: "2-digit" }).format(date);
      const month = new Intl.DateTimeFormat("en", { month: "short" }).format(date).toUpperCase();
      const attendeeCount = run.attendees + rsvps.filter((rsvp) => rsvp.runId === run.id).length;
      return <article className="run-card" key={run.id}><div className="run-date"><span>{weekday}</span><strong>{day}</strong><small>{month}</small></div>
        <div className="run-main"><div className="run-kicker"><span className={`kind-dot ${run.category.toLowerCase().replace(" ", "-")}`} />{run.category.toUpperCase()}</div><h3>{run.title}</h3><p className="run-description">{run.description}</p><div className="run-meta"><span><Clock3 size={14} />{run.time}</span><span><Footprints size={14} />{run.distance}</span></div><div className="run-pace"><strong>{run.pace}</strong><span> · conversational groups</span></div><a className="meeting-link" href={run.mapsUrl} target="_blank" rel="noreferrer"><MapPin size={14} />{run.meetingPoint}<span>OPEN MAP ↗</span></a></div>
        <div className="run-action"><span><Users size={14} />{attendeeCount} going</span><button className="rsvp-button" onClick={() => setSelectedRun(run)}>RSVP</button></div>
      </article>;
    })}{filteredRuns.length === 0 && <p className="empty-runs">No runs match this filter yet. Check back soon.</p>}</div>
      <aside className="schedule-aside"><span className="aside-icon">✳</span><p className="section-label">L’ESPRIT MAJOR</p><h3>Chaque allure a sa place.</h3><p>Coaching, sorties loisirs et points de regroupement. On progresse ensemble, personne ne reste derrière.</p><div className="aside-sign"><span className="note-avatar">A-6</span><span><strong>Club Major A-6</strong><br />Casablanca Running</span></div><div className="aside-footer">ENSEMBLE À CHAQUE KM</div></aside>
    </div><a className="calendar-link" href="#about">First time? Here’s what to expect <ArrowRight size={16} /></a>
    {selectedRun && <RsvpDialog key={selectedRun.id} run={selectedRun} onClose={() => setSelectedRun(null)} onSubmit={submitRsvp} />}
  </section>;
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Clock3, MapPin, X } from "lucide-react";
import type { NewRunRsvp, RunEvent } from "@/types/club";

interface RsvpDialogProps {
  run: RunEvent;
  onClose: () => void;
  onSubmit: (rsvp: NewRunRsvp) => Promise<void>;
}

export default function RsvpDialog({ run, onClose, onSubmit }: RsvpDialogProps) {
  const [name, setName] = useState("");
  const [paceGroupId, setPaceGroupId] = useState(run.paceGroups[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedPace = run.paceGroups.find((group) => group.id === paceGroupId);
    if (!selectedPace || !name.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      await onSubmit({ runId: run.id, name: name.trim(), paceGroupId: selectedPace.id, paceGroupLabel: `${selectedPace.label} · ${selectedPace.pace}` });
      onClose();
    } catch {
      setError("We couldn’t save your RSVP. Please try again.");
      setSubmitting(false);
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
    <section className="rsvp-modal rsvp-drawer" role="dialog" aria-modal="true" aria-labelledby="rsvp-title" aria-describedby="rsvp-description">
      <button className="modal-close" onClick={onClose} aria-label="Close RSVP" disabled={submitting}><X size={19} /></button>
      <span className="modal-icon">RUN</span>
      <p className="section-label">SAVE YOUR SPOT</p>
      <h2 id="rsvp-title">Join the run.</h2>
      <p id="rsvp-description" className="rsvp-run-name">{run.title} <span>·</span> {run.category}</p>
      <div className="modal-details"><span><Clock3 size={15} />{run.time} · {run.distance}</span><a href={run.mapsUrl} target="_blank" rel="noreferrer"><MapPin size={15} />{run.meetingPoint}<span>OPEN MAP ↗</span></a></div>
      <form onSubmit={handleSubmit}>
        <label className="pace-select-label" htmlFor="rsvp-name">Your name</label>
        <input id="rsvp-name" name="name" type="text" autoComplete="name" maxLength={60} placeholder="How should we say hello?" value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
        <label className="pace-select-label" htmlFor="rsvp-pace">Choose your pace group</label>
        <select id="rsvp-pace" value={paceGroupId} onChange={(event) => setPaceGroupId(event.target.value)} required>{run.paceGroups.map((group) => <option key={group.id} value={group.id}>{group.label} · {group.pace}</option>)}</select>
        {error && <p className="rsvp-error" role="alert">{error}</p>}
        <button className="button button-primary modal-submit" type="submit" disabled={submitting}>{submitting ? "Saving your spot…" : "Count me in"}<ArrowRight size={16} /></button>
      </form>
      <p className="modal-footnote">Aucune pression. Choisissez votre allure et retrouvons-nous.</p>
    </section>
  </div>;
}

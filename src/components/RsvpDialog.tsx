"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, Clock3, MapPin, ShieldCheck, X } from "lucide-react";
import type { NewRunRsvp, RunEvent } from "@/types/club";

interface RsvpDialogProps {
  run: RunEvent;
  onClose: () => void;
  onSubmit: (rsvp: NewRunRsvp) => Promise<{ persisted: boolean }>;
}

interface Confirmation {
  name: string;
  paceGroup: string;
  persisted: boolean;
}

export default function RsvpDialog({ run, onClose, onSubmit }: RsvpDialogProps) {
  const [name, setName] = useState("");
  const [paceGroupId, setPaceGroupId] = useState(run.paceGroups[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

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
    if (!name.trim()) {
      setError("Indiquez votre nom pour confirmer votre place.");
      document.getElementById("rsvp-name")?.focus();
      return;
    }
    if (!selectedPace) {
      setError("Choisissez un groupe d’allure pour continuer.");
      document.getElementById("rsvp-pace")?.focus();
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await onSubmit({ runId: run.id, name: name.trim(), paceGroupId: selectedPace.id, paceGroup: `${selectedPace.label} · ${selectedPace.pace}` });
      setConfirmation({ name: name.trim(), paceGroup: `${selectedPace.label} · ${selectedPace.pace}`, persisted: result.persisted });
    } catch {
      setError("Impossible d’enregistrer votre RSVP pour le moment. Vérifiez votre connexion et réessayez.");
      setSubmitting(false);
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
    <section className="rsvp-modal rsvp-drawer" role="dialog" aria-modal="true" aria-labelledby="rsvp-title" aria-describedby="rsvp-description">
      <button className="modal-close" onClick={onClose} aria-label="Close RSVP" disabled={submitting}><X size={19} /></button>
      {confirmation ? <div className="rsvp-confirmation" aria-labelledby="rsvp-title">
        <span className="confirmation-mark"><Check size={28} strokeWidth={3} /></span>
        <p className="section-label">CLUB MAJOR A-6 · CASABLANCA</p>
        <h2 id="rsvp-title">Place réservée.</h2>
        <p className="confirmation-lead">{confirmation.name}, on se retrouve au départ.</p>
        <div className="confirmation-run"><span className="confirmation-kicker">VOTRE SORTIE</span><strong>{run.title}</strong><span>{run.category} · {run.distance} · {run.time}</span><span className="confirmation-pace"><ShieldCheck size={15} />{confirmation.paceGroup}</span><span className="confirmation-location"><MapPin size={15} />{run.meetingPoint}</span></div>
        {!confirmation.persisted && <p className="confirmation-offline" role="status">Votre RSVP est visible dans cette session, mais n’a pas encore été synchronisé avec Supabase.</p>}
        <button className="button button-primary confirmation-close" type="button" onClick={onClose}>Fermer <Check size={16} /></button>
      </div> : <>
        <span className="modal-icon">A-6</span>
        <p className="section-label">SAVE YOUR SPOT</p>
        <h2 id="rsvp-title">Je participe.</h2>
        <p id="rsvp-description" className="rsvp-run-name">{run.title} <span>·</span> {run.category}</p>
        <div className="modal-details"><span><Clock3 size={15} />{run.time} · {run.distance}</span><a href={run.mapsUrl} target="_blank" rel="noreferrer"><MapPin size={15} />{run.meetingPoint}<span>OPEN MAP ↗</span></a></div>
        <form onSubmit={handleSubmit} noValidate>
          <label className="pace-select-label" htmlFor="rsvp-name">Votre nom</label>
          <input id="rsvp-name" name="name" type="text" autoComplete="name" maxLength={60} placeholder="Comment vous appeler ?" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} aria-invalid={Boolean(error) && !name.trim()} aria-describedby={error ? "rsvp-error" : undefined} autoFocus />
          <label className="pace-select-label" htmlFor="rsvp-pace">Groupe d’allure</label>
          <select id="rsvp-pace" value={paceGroupId} onChange={(event) => { setPaceGroupId(event.target.value); setError(""); }} aria-invalid={Boolean(error) && !paceGroupId} aria-describedby={error ? "rsvp-error" : undefined}>{run.paceGroups.map((group) => <option key={group.id} value={group.id}>{group.label} · {group.pace}</option>)}</select>
          {error && <p className="rsvp-error" id="rsvp-error" role="alert">{error}</p>}
          <button className="button button-primary modal-submit" type="submit" disabled={submitting}>{submitting ? "Enregistrement…" : "Je participe / RSVP"}<ArrowRight size={16} /></button>
        </form>
        <p className="modal-footnote">Aucune pression. Choisissez votre allure et retrouvons-nous.</p>
      </>}
    </section>
  </div>;
}

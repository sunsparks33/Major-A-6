"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Copy, ExternalLink, ImagePlus, Images, LoaderCircle, MapPin, Megaphone, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type DbRow = Record<string, unknown>;
type AdminPage = "overview" | "runs" | "announcements" | "gallery" | "settings";
type RunForm = { title: string; category: string; eventDate: string; location: string; distance: string; pace: string; description: string };
type AdminRun = { id: string; title: string; category: string; eventDate: string; location: string; distance: string; pace: string; description: string; rsvpCount: number };
type Attendee = { id: string; name: string; paceGroup: string; createdAt: string };
type AdminAnnouncement = { id: string; title: string; message: string; category: string; pinned: boolean; pinColumn: "pinned" | "is_pinned"; contentColumn: "message" | "body" | "content"; date: string };
type AdminGalleryImage = { id: string; title: string; caption: string; imageUrl: string; storagePath: string; createdAt: string };
type ConfirmAction = { kind: "run" | "announcement" | "gallery"; id: string; title: string } | null;

const emptyRun: RunForm = { title: "", category: "Easy", eventDate: "", location: "", distance: "", pace: "", description: "" };
const asString = (value: unknown) => typeof value === "string" ? value : "";
function errorInfo(value: unknown) {
  if (!value || typeof value !== "object") return String(value ?? "Unknown Supabase error");
  const error = value as { message?: string; code?: string; status?: number | string; statusCode?: number | string; details?: string; hint?: string };
  const identifiers = [error.status ?? error.statusCode ? `HTTP ${error.status ?? error.statusCode}` : "", error.code ? `code ${error.code}` : ""].filter(Boolean).join(" · ");
  return [identifiers, error.message || "Unknown Supabase error", error.details ? `Details: ${error.details}` : "", error.hint ? `Hint: ${error.hint}` : ""].filter(Boolean).join(" — ");
}
function isUnauthorized(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const error = value as { code?: string; status?: number | string; statusCode?: number | string; message?: string };
  return Number(error.status ?? error.statusCode) === 401 || error.code === "401" || error.code === "PGRST301" || /\b401\b|jwt (?:has )?expired|invalid jwt/i.test(error.message ?? "");
}
const isMissingColumn = (error: { code?: string; message?: string } | null, column: string) => Boolean(error && /does not exist|schema cache/i.test(error.message ?? "") && new RegExp(`(?:column|find).*['\"]?${column}['\"]?.*(?:does not exist|schema cache)|(?:does not exist|schema cache).*['\"]?${column}['\"]?`, "i").test(error.message ?? ""));
const formatDate = (value: string, options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat("fr-MA", options).format(date) : "Date à définir";
};
const toDateInput = (value: string) => {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function AdminDashboard({ page }: { page: AdminPage }) {
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [runs, setRuns] = useState<AdminRun[]>([]);
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [gallery, setGallery] = useState<AdminGalleryImage[]>([]);
  const [recentRsvps, setRecentRsvps] = useState<Array<Attendee & { runId: string }>>([]);
  const [selectedRun, setSelectedRun] = useState<AdminRun | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [attendeesBusy, setAttendeesBusy] = useState(false);
  const [filter, setFilter] = useState<"upcoming" | "past">("upcoming");
  const [runFormOpen, setRunFormOpen] = useState(false);
  const [editingRunId, setEditingRunId] = useState("");
  const [runForm, setRunForm] = useState<RunForm>(emptyRun);
  const [savingRun, setSavingRun] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementMessage, setAnnouncementMessage] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryCaption, setGalleryCaption] = useState("");
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmAction>(null);

  const loadData = useCallback(async () => {
    if (!supabase) { setBusy(false); return; }
    const client = supabase;
    setBusy(true); setError("");
    const fetchRows = () => Promise.all([
      client.from("runs").select("*"),
      client.from("rsvps").select("id,run_id,name,pace_group,created_at").order("created_at", { ascending: false }),
      client.from("announcements").select("*"),
      client.from("gallery_images").select("id,title,caption,image_url,storage_path,created_at").order("created_at", { ascending: false }),
    ]);
    let [runResult, rsvpResult, announcementResult, galleryResult] = await fetchRows();
    const requestErrors = [runResult.error, rsvpResult.error, announcementResult.error, galleryResult.error].filter(Boolean);
    const unauthorized = requestErrors.find(isUnauthorized);
    if (unauthorized) {
      const { data: refreshData, error: refreshError } = await client.auth.refreshSession();
      if (!refreshError && refreshData.session) {
        [runResult, rsvpResult, announcementResult, galleryResult] = await fetchRows();
      } else {
        const message = refreshError ? `Session refresh failed: ${errorInfo(refreshError)}` : "No active Supabase session is available.";
        setError(`Supabase returned an unauthorized response. ${message} Please sign in again. Original error: ${errorInfo(unauthorized)}`);
        await client.auth.signOut();
        setBusy(false);
        return;
      }
    }
    const finalUnauthorized = [runResult.error, rsvpResult.error, announcementResult.error, galleryResult.error].find(isUnauthorized);
    if (finalUnauthorized) {
      const { data: sessionData } = await client.auth.getSession();
      const userCheck = sessionData.session ? await client.auth.getUser(sessionData.session.access_token) : { data: { user: null }, error: new Error("No active Supabase session") };
      if (userCheck.error || !userCheck.data.user) {
        setError(`The Supabase session is invalid. ${errorInfo(userCheck.error ?? finalUnauthorized)} Please sign in again.`);
        await client.auth.signOut();
        setBusy(false);
        return;
      }
    }
    if (runResult.error || rsvpResult.error) {
      setError(`${runResult.error ? "runs" : "rsvps"}: ${errorInfo(runResult.error ?? rsvpResult.error)}`); setBusy(false); return;
    }
    const rsvpRows = (rsvpResult.data ?? []) as DbRow[];
    const counts: Record<string, number> = {};
    for (const row of rsvpRows) { const id = asString(row.run_id); counts[id] = (counts[id] ?? 0) + 1; }
    const mappedRuns = ((runResult.data ?? []) as DbRow[]).map((row): AdminRun => ({
      id: asString(row.id), title: asString(row.title ?? row.name) || "Sortie club",
      category: asString(row.category) || "Easy",
      eventDate: asString(row.event_date ?? row.starts_at ?? row.start_at ?? row.run_date),
      location: asString(row.location_name ?? row.meeting_point ?? row.meetingPoint) || "Casablanca",
      distance: String(row.distance ?? row.distance_km ?? ""),
      pace: asString(row.pace) || (Array.isArray(row.pace_groups) ? row.pace_groups.map((group) => asString((group as DbRow).pace)).filter(Boolean).join(" · ") : ""),
      description: asString(row.description), rsvpCount: counts[asString(row.id)] ?? 0,
    })).sort((a, b) => new Date(b.eventDate || 0).getTime() - new Date(a.eventDate || 0).getTime());
    setRuns(mappedRuns);
    setRecentRsvps(rsvpRows.map((row, index) => ({ id: asString(row.id) || `rsvp-${index}`, runId: asString(row.run_id), name: asString(row.name) || "Runner", paceGroup: asString(row.pace_group) || "Allure à confirmer", createdAt: asString(row.created_at) })).slice(0, 8));
    if (announcementResult.error) setError(`announcements: ${errorInfo(announcementResult.error)}`);
    else setAnnouncements(((announcementResult.data ?? []) as DbRow[]).map((row) => ({ id: asString(row.id), title: asString(row.title) || "Annonce", message: asString(row.message ?? row.body ?? row.content), category: asString(row.category) || "CLUB NEWS", pinned: Boolean(row.pinned ?? row.is_pinned ?? false), pinColumn: Object.prototype.hasOwnProperty.call(row, "pinned") ? "pinned" : "is_pinned", contentColumn: Object.prototype.hasOwnProperty.call(row, "message") ? "message" : Object.prototype.hasOwnProperty.call(row, "body") ? "body" : "content", date: asString(row.date ?? row.published_at ?? row.created_at) })));
    if (galleryResult.error) setError((current) => current ? `${current} · gallery_images: ${errorInfo(galleryResult.error)}` : `gallery_images: ${errorInfo(galleryResult.error)}`);
    else setGallery(((galleryResult.data ?? []) as DbRow[]).map((row) => ({ id: asString(row.id), title: asString(row.title), caption: asString(row.caption), imageUrl: asString(row.image_url), storagePath: asString(row.storage_path), createdAt: asString(row.created_at) })));
    setBusy(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const now = Date.now();
  const upcomingRuns = useMemo(() => runs.filter((run) => !run.eventDate || new Date(run.eventDate).getTime() >= now).sort((a, b) => new Date(a.eventDate || 0).getTime() - new Date(b.eventDate || 0).getTime()), [runs, now]);
  const nextRun = upcomingRuns[0];
  const totalRsvps = runs.reduce((sum, run) => sum + run.rsvpCount, 0);
  const shownRuns = runs.filter((run) => {
    const runTime = new Date(run.eventDate || 0).getTime();
    return filter === "upcoming" ? !run.eventDate || runTime >= now : Boolean(run.eventDate) && runTime < now;
  }).sort((a, b) => new Date(a.eventDate || 0).getTime() - new Date(b.eventDate || 0).getTime());

  function openCreateRun() { setEditingRunId(""); setRunForm(emptyRun); setRunFormOpen(true); setError(""); }
  function editRun(run: AdminRun) { setEditingRunId(run.id); setRunForm({ title: run.title, category: run.category, eventDate: toDateInput(run.eventDate), location: run.location, distance: run.distance.replace(/\s*km$/i, ""), pace: run.pace, description: run.description }); setRunFormOpen(true); setError(""); }

  async function saveRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    setSavingRun(true); setError(""); setNotice("");
    const payload = { title: runForm.title.trim(), category: runForm.category, description: runForm.description.trim(), distance: `${runForm.distance.trim()} km`, meeting_point: runForm.location.trim(), location_name: runForm.location.trim(), pace: runForm.pace.trim(), event_date: new Date(runForm.eventDate).toISOString() };
    const result = editingRunId ? await supabase.from("runs").update(payload).eq("id", editingRunId).select("id") : await supabase.from("runs").insert(payload).select("id");
    if (result.error) setError(result.error.message);
    else if (!result.data?.length) setError("Aucune sortie n’a été modifiée. Vérifiez les droits d’accès Supabase.");
    else { setNotice(editingRunId ? "Sortie mise à jour." : "Nouvelle sortie créée."); setRunFormOpen(false); await loadData(); }
    setSavingRun(false);
  }

  async function showAttendees(run: AdminRun) {
    if (!supabase) return;
    setSelectedRun(run); setAttendeesBusy(true);
    const { data, error: attendeeError } = await supabase.from("rsvps").select("id,name,pace_group,created_at").eq("run_id", run.id).order("created_at", { ascending: true });
    if (attendeeError) setError(attendeeError.message);
    setAttendees(((data ?? []) as DbRow[]).map((row, index) => ({ id: asString(row.id) || `${run.id}-${index}`, name: asString(row.name) || "Runner", paceGroup: asString(row.pace_group) || "Allure à confirmer", createdAt: asString(row.created_at) })));
    setAttendeesBusy(false);
  }

  async function copyAttendees() {
    if (!selectedRun) return;
    const text = [`${selectedRun.title} · ${formatDate(selectedRun.eventDate)}`, `${selectedRun.location} · ${selectedRun.distance}`, "", ...attendees.map((person, index) => `${index + 1}. ${person.name} — ${person.paceGroup}`)].join("\n");
    try { await navigator.clipboard.writeText(text); setNotice("Liste copiée. Vous pouvez la partager sur WhatsApp."); }
    catch { setError("Copie impossible depuis ce navigateur."); }
  }

  async function deleteRun(id: string) {
    if (!supabase) return;
    const { data, error: deleteError } = await supabase.from("runs").delete().eq("id", id).select("id");
    if (deleteError) setError(deleteError.message); else if (!data?.length) setError("La sortie n’a pas été supprimée. Vérifiez les droits d’accès Supabase."); else { setConfirm(null); setSelectedRun(null); setNotice("Sortie supprimée."); await loadData(); }
  }

  async function createAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    const preferredPin = announcements[0]?.pinColumn ?? "pinned";
    const preferredContent = announcements[0]?.contentColumn ?? "message";
    const pinColumns = [preferredPin, preferredPin === "pinned" ? "is_pinned" : "pinned"] as const;
    const contentColumns = [...new Set([preferredContent, "message", "body", "content"])] as Array<"message" | "body" | "content">;
    let createError: { code?: string; message: string } | null = null;
    let saved = false;
    for (const contentColumn of contentColumns) {
      for (const pinColumn of pinColumns) {
        const { data, error: insertError } = await supabase.from("announcements").insert({ title: announcementTitle.trim(), [contentColumn]: announcementMessage.trim(), category: "CLUB NEWS", [pinColumn]: false }).select("id");
        if (!insertError && data?.length) { saved = true; createError = null; break; }
        if (!insertError) { createError = { message: "Annonce non créée. Vérifiez les droits d’accès Supabase." }; break; }
        createError = insertError;
        if (!isMissingColumn(insertError, contentColumn) && !isMissingColumn(insertError, pinColumn)) break;
      }
      if (saved || (createError && !isMissingColumn(createError, contentColumns[0]) && !isMissingColumn(createError, contentColumns[1]) && !isMissingColumn(createError, pinColumns[0]) && !isMissingColumn(createError, pinColumns[1]))) break;
    }
    if (createError) setError(createError.message); else if (saved) { setAnnouncementTitle(""); setAnnouncementMessage(""); setNotice("Annonce publiée."); await loadData(); }
  }

  async function togglePinned(item: AdminAnnouncement) {
    if (!supabase) return;
    const { data, error: updateError } = await supabase.from("announcements").update({ [item.pinColumn]: !item.pinned }).eq("id", item.id).select("id");
    if (updateError) setError(updateError.message); else if (!data?.length) setError("L’annonce n’a pas été modifiée. Vérifiez les droits d’accès Supabase."); else { setNotice(item.pinned ? "Annonce désépinglée." : "Annonce épinglée."); await loadData(); }
  }

  async function deleteAnnouncement(id: string) {
    if (!supabase) return;
    const { data, error: deleteError } = await supabase.from("announcements").delete().eq("id", id).select("id");
    if (deleteError) setError(deleteError.message); else if (!data?.length) setError("L’annonce n’a pas été supprimée. Vérifiez les droits d’accès Supabase."); else { setConfirm(null); setNotice("Annonce supprimée."); await loadData(); }
  }

  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || !galleryFile) return;
    setGalleryBusy(true); setError(""); setNotice("");
    const ext = galleryFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { data: uploaded, error: uploadError } = await supabase.storage.from("gallery").upload(path, galleryFile, { contentType: galleryFile.type || undefined });
    if (uploadError) { setError(uploadError.message); setGalleryBusy(false); return; }
    const storagePath = uploaded.path || path;
    const { data: url } = supabase.storage.from("gallery").getPublicUrl(storagePath);
    const { error: insertError } = await supabase.from("gallery_images").insert({ title: galleryTitle.trim(), caption: galleryCaption.trim(), image_url: url.publicUrl, storage_path: storagePath }).select("id").single();
    if (insertError) {
      const { error: cleanupError } = await supabase.storage.from("gallery").remove([storagePath]);
      setError(cleanupError ? `${insertError.message} Le fichier Storage n’a pas pu être nettoyé : ${cleanupError.message}` : insertError.message);
    } else { setGalleryFile(null); setGalleryTitle(""); setGalleryCaption(""); setNotice("Photo ajoutée à la galerie."); await loadData(); }
    setGalleryBusy(false);
  }

  async function deleteGalleryPhoto(image: AdminGalleryImage) {
    if (!supabase) return;
    const { data: deletedRows, error: rowError } = await supabase.from("gallery_images").delete().eq("id", image.id).select("id");
    if (rowError) { setError(rowError.message); return; }
    if (!deletedRows?.length) { setError("La photo n’a pas été supprimée. Vérifiez les droits d’accès Supabase."); return; }
    let storageError = "";
    if (image.storagePath) { const result = await supabase.storage.from("gallery").remove([image.storagePath]); storageError = result.error?.message ?? ""; }
    setConfirm(null); await loadData();
    if (storageError) setError(`Photo retirée de la galerie, mais la suppression Storage a échoué : ${storageError}`);
    else setNotice("Photo supprimée.");
  }

  const pageTitles: Record<AdminPage, { kicker: string; title: string; subtitle: string }> = {
    overview: { kicker: "TABLEAU DE BORD · CASABLANCA", title: "Club en mouvement.", subtitle: "La semaine du club, en un coup d’œil." },
    runs: { kicker: "CALENDRIER DU CLUB", title: "Sorties & RSVPs.", subtitle: "Organisez les prochaines sessions et accueillez les coureurs." },
    announcements: { kicker: "VIE DU CLUB", title: "Annonces.", subtitle: "Les nouvelles du club, réunies au même endroit." },
    gallery: { kicker: "PHOTOS DU CLUB", title: "Galerie Photos.", subtitle: "Les moments forts des sorties, courses et entraînements." },
    settings: { kicker: "ESPACE ORGANISATEUR", title: "Club Info.", subtitle: "État des connexions et raccourcis utiles." },
  };
  const heading = pageTitles[page];

  return <div className="admin-content admin-page-content">
    <div className="admin-title-row"><div><p className="admin-eyebrow">{heading.kicker}</p><h1>{heading.title.split(" ").slice(0, -1).join(" ")} <em>{heading.title.split(" ").at(-1)}</em></h1><p className="admin-intro">{heading.subtitle}</p></div><span className="admin-km-stamp">A-6<br /><small>RUN CLUB</small></span></div>
    {error && <div className="admin-alert" role="alert"><X size={16} />{error}<button onClick={() => setError("")} aria-label="Fermer"><X size={14} /></button></div>}{notice && <div className="admin-notice" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Fermer"><X size={14} /></button></div>}
    {busy ? <div className="admin-loading"><LoaderCircle className="admin-spin" size={20} /> Chargement des données du club…</div> : <>
      {page === "overview" && <Overview runs={runs} upcomingRuns={upcomingRuns} totalRsvps={totalRsvps} announcements={announcements} gallery={gallery} activity={recentRsvps} onCreateRun={openCreateRun} />}
      {page === "runs" && <RunsPage runs={shownRuns} filter={filter} setFilter={setFilter} onCreate={openCreateRun} onEdit={editRun} onAttendees={(run) => void showAttendees(run)} onDelete={(run) => setConfirm({ kind: "run", id: run.id, title: run.title })} />}
      {page === "announcements" && <AnnouncementsPage items={announcements} title={announcementTitle} message={announcementMessage} setTitle={setAnnouncementTitle} setMessage={setAnnouncementMessage} onCreate={(event) => void createAnnouncement(event)} onPin={(item) => void togglePinned(item)} onDelete={(item) => setConfirm({ kind: "announcement", id: item.id, title: item.title })} />}
      {page === "gallery" && <GalleryPage items={gallery} file={galleryFile} title={galleryTitle} caption={galleryCaption} busy={galleryBusy} setFile={setGalleryFile} setTitle={setGalleryTitle} setCaption={setGalleryCaption} onUpload={(event) => void uploadPhoto(event)} onDelete={(image) => setConfirm({ kind: "gallery", id: image.id, title: image.title || "Photo du club" })} />}
      {page === "settings" && <SettingsPage runs={runs.length} announcements={announcements.length} gallery={gallery.length} />}
    </>}

    {runFormOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRunFormOpen(false); }}><section className="admin-side-modal" role="dialog" aria-modal="true" aria-labelledby="run-form-title"><div className="admin-modal-heading"><div><p className="admin-eyebrow">{editingRunId ? "MODIFIER" : "NOUVELLE SESSION"}</p><h2 id="run-form-title">{editingRunId ? "Ajuster la sortie" : "Créer une sortie"}</h2></div><button className="admin-icon-button" onClick={() => setRunFormOpen(false)} aria-label="Fermer"><X size={18} /></button></div><form className="admin-form" onSubmit={(event) => void saveRun(event)}><label>Titre de la sortie<input required value={runForm.title} onChange={(event) => setRunForm({ ...runForm, title: event.target.value })} placeholder="Tempo Corniche Ain Diab" /></label><div className="admin-form-grid"><label>Catégorie<select value={runForm.category} onChange={(event) => setRunForm({ ...runForm, category: event.target.value })}><option>Easy</option><option>Tempo</option><option>Long Run</option></select></label><label>Date & heure<input type="datetime-local" required value={runForm.eventDate} onChange={(event) => setRunForm({ ...runForm, eventDate: event.target.value })} /></label></div><label>Lieu de rendez-vous<input required value={runForm.location} onChange={(event) => setRunForm({ ...runForm, location: event.target.value })} placeholder="Corniche Ain Diab" /></label><div className="admin-form-grid"><label>Distance (km)<input type="number" min="1" step="0.5" required value={runForm.distance} onChange={(event) => setRunForm({ ...runForm, distance: event.target.value })} placeholder="8" /></label><label>Allures / pace groups<input required value={runForm.pace} onChange={(event) => setRunForm({ ...runForm, pace: event.target.value })} placeholder="4:45/km · 5:15/km" /></label></div><label>Description<textarea rows={3} value={runForm.description} onChange={(event) => setRunForm({ ...runForm, description: event.target.value })} /></label><button className="admin-primary" disabled={savingRun}>{savingRun && <LoaderCircle className="admin-spin" size={16} />}{editingRunId ? "Enregistrer les modifications" : "Créer la sortie"}<ArrowRight size={16} /></button></form></section></div>}
    {selectedRun && <div className="admin-modal-backdrop admin-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRun(null); }}><aside className="admin-side-modal admin-rsvp-drawer" role="dialog" aria-modal="true" aria-labelledby="rsvp-panel-title"><div className="admin-modal-heading"><div><p className="admin-eyebrow">COUREURS INSCRITS</p><h2 id="rsvp-panel-title">{selectedRun.title}</h2><p>{formatDate(selectedRun.eventDate)} · {selectedRun.location}</p></div><button className="admin-icon-button" onClick={() => setSelectedRun(null)} aria-label="Fermer"><X size={18} /></button></div><button className="admin-primary admin-copy-button" onClick={() => void copyAttendees()}><Copy size={15} /> Copier pour WhatsApp</button><div className="admin-attendee-list">{attendeesBusy ? <div className="admin-loading"><LoaderCircle className="admin-spin" size={18} /> Chargement…</div> : attendees.length ? attendees.map((person, index) => <div className="admin-attendee" key={person.id}><span className="admin-runner-avatar">{person.name.slice(0, 1).toUpperCase()}</span><span className="admin-attendee-name"><b>{index + 1}. {person.name}</b><small>{formatDate(person.createdAt)}</small></span><span className="admin-attendee-pace">{person.paceGroup}</span></div>) : <p className="admin-empty">Pas encore d’inscrits pour cette sortie.</p>}</div></aside></div>}
    {confirm && <div className="admin-modal-backdrop" role="presentation"><section className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><span className="admin-confirm-icon"><Trash2 size={20} /></span><p className="admin-eyebrow">CONFIRMATION</p><h2 id="confirm-title">Supprimer cet élément ?</h2><p><strong>{confirm.title}</strong> sera retiré définitivement{confirm.kind === "gallery" ? " de la galerie et du stockage photo" : ""}.</p><div><button className="admin-secondary" onClick={() => setConfirm(null)}>Garder</button><button className="admin-confirm-danger" onClick={() => { if (confirm.kind === "run") void deleteRun(confirm.id); else if (confirm.kind === "announcement") void deleteAnnouncement(confirm.id); else { const image = gallery.find((item) => item.id === confirm.id); if (image) void deleteGalleryPhoto(image); } }}>Supprimer</button></div></section></div>}
  </div>;
}

function Overview({ runs, upcomingRuns, totalRsvps, announcements, gallery, activity, onCreateRun }: { runs: AdminRun[]; upcomingRuns: AdminRun[]; totalRsvps: number; announcements: AdminAnnouncement[]; gallery: AdminGalleryImage[]; activity: Array<Attendee & { runId: string }>; onCreateRun: () => void }) {
  const nextRun = upcomingRuns[0];
  const kpis = [
    { label: "SORTIES À VENIR", value: upcomingRuns.length, note: "Au calendrier", icon: CalendarDays, delta: "Cette saison" },
    { label: "RSVPS COUREURS", value: totalRsvps, note: "Toutes les sorties", icon: Users, delta: "Communauté A-6" },
    { label: "ANNONCES ACTIVES", value: announcements.length, note: "Visible sur le site", icon: Megaphone, delta: "À jour" },
    { label: "PHOTOS GALERIE", value: gallery.length, note: "Moments du club", icon: Images, delta: "Casablanca" },
  ];
  return <>
    <div className="admin-kpi-grid">{kpis.map(({ label, value, note, icon: Icon, delta }, index) => <article className="admin-kpi-card admin-enter" style={{ animationDelay: `${index * 70}ms` }} key={label}><div className="admin-kpi-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><div className="admin-kpi-bottom"><small>{note}</small><span>{delta}</span></div></article>)}</div>
    <div className="admin-overview-grid"><section className="admin-next-run-card"><div className="admin-next-run-top"><p className="admin-eyebrow">PROCHAINE SORTIE</p><span className="admin-live-tag"><i /> AU PROGRAMME</span></div>{nextRun ? <><h2>{nextRun.title}</h2><p className="admin-next-description">{nextRun.description || "Une nouvelle sortie ensemble à Casablanca."}</p><div className="admin-next-facts"><span><CalendarDays size={15} />{formatDate(nextRun.eventDate)}</span><span><MapPin size={15} />{nextRun.location}</span><span><Activity size={15} />{nextRun.distance} · {nextRun.pace}</span></div><div className="admin-next-footer"><span><Users size={15} /> {nextRun.rsvpCount} inscrits</span><Link href="/admin/runs">Voir la sortie <ArrowRight size={15} /></Link></div></> : <><h2>La prochaine sortie se prépare.</h2><p className="admin-next-description">Ajoutez une session au calendrier pour la partager avec la communauté.</p><button className="admin-primary" onClick={onCreateRun}><Plus size={15} /> Ajouter une sortie</button></>}</section>
      <section className="admin-activity-card"><div className="admin-panel-heading"><div><p className="admin-eyebrow">DERNIÈRE ACTIVITÉ</p><h2>RSVP récents</h2></div><Link href="/admin/runs">Tout voir <ArrowRight size={14} /></Link></div>{activity.length ? <div className="admin-activity-list">{activity.map((entry) => { const run = runs.find((item) => item.id === entry.runId); return <article className="admin-activity-item" key={entry.id}><span className="admin-activity-avatar">{entry.name.slice(0, 1).toUpperCase()}</span><span className="admin-activity-copy"><b>{entry.name}</b><small>{run?.title || "Sortie club"} · {entry.paceGroup}</small></span><span className="admin-activity-time">{formatDate(entry.createdAt, { dateStyle: "short" })}</span></article>; })}</div> : <p className="admin-empty">Les nouvelles inscriptions apparaîtront ici.</p>}</section></div>
    <section className="admin-quick-actions"><div><p className="admin-eyebrow">ACCÈS RAPIDE</p><h2>Prochaines actions</h2></div><button onClick={onCreateRun}><span className="admin-quick-icon"><Plus size={17} /></span><span><b>Créer une sortie</b><small>Ajouter une session au calendrier</small></span><ArrowRight size={16} /></button><Link href="/admin/announcements"><span className="admin-quick-icon"><Megaphone size={17} /></span><span><b>Publier une annonce</b><small>Partager une nouvelle du club</small></span><ArrowRight size={16} /></Link><Link href="/admin/gallery"><span className="admin-quick-icon"><ImagePlus size={17} /></span><span><b>Ajouter des photos</b><small>Faire vivre la galerie A-6</small></span><ArrowRight size={16} /></Link></section>
  </>;
}

function RunsPage({ runs, filter, setFilter, onCreate, onEdit, onAttendees, onDelete }: { runs: AdminRun[]; filter: "upcoming" | "past"; setFilter: (value: "upcoming" | "past") => void; onCreate: () => void; onEdit: (run: AdminRun) => void; onAttendees: (run: AdminRun) => void; onDelete: (run: AdminRun) => void }) {
  return <section className="admin-section admin-route-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">CALENDRIER · CASABLANCA</p><h2>Sorties <em>running</em></h2></div><button className="admin-primary" onClick={onCreate}><Plus size={16} /> Nouvelle sortie</button></div><div className="admin-run-toolbar"><div className="admin-filter-tabs" role="group" aria-label="Filtrer les sorties">{(["upcoming", "past"] as const).map((value) => <button className={filter === value ? "is-active" : ""} aria-pressed={filter === value} key={value} onClick={() => setFilter(value)}>{value === "upcoming" ? "À venir" : "Passées"}</button>)}</div><span>{runs.length} sortie{runs.length === 1 ? "" : "s"}</span></div>{runs.length ? <div className="admin-run-list">{runs.map((run, index) => <article className="admin-run-card admin-enter" style={{ animationDelay: `${index * 45}ms` }} key={run.id}><div className="admin-run-date"><CalendarDays size={16} /><span>{formatDate(run.eventDate)}</span></div><div className="admin-run-info"><div className="admin-run-top"><span className="admin-run-category">{run.category}</span><h3>{run.title}</h3></div><p className="admin-run-description">{run.description}</p><div className="admin-run-facts"><span><MapPin size={14} />{run.location}</span><span><Activity size={14} />{run.distance} {run.pace && `· ${run.pace}`}</span></div></div><div className="admin-run-actions"><button className="admin-attendee-button" onClick={() => onAttendees(run)}><Users size={15} /><b>{run.rsvpCount}</b><span>RSVP</span><ChevronDown size={14} /></button><button className="admin-icon-button" aria-label={`Modifier ${run.title}`} onClick={() => onEdit(run)}><Pencil size={15} /></button><button className="admin-icon-button admin-danger-icon" aria-label={`Supprimer ${run.title}`} onClick={() => onDelete(run)}><Trash2 size={15} /></button></div></article>)}</div> : <div className="admin-empty-state"><CalendarDays size={25} /><b>Aucune sortie {filter === "upcoming" ? "à venir" : "passée"}</b><span>Les sorties ajoutées apparaîtront ici.</span></div>}</section>;
}

function AnnouncementsPage({ items, title, message, setTitle, setMessage, onCreate, onPin, onDelete }: { items: AdminAnnouncement[]; title: string; message: string; setTitle: (value: string) => void; setMessage: (value: string) => void; onCreate: (event: FormEvent<HTMLFormElement>) => void; onPin: (item: AdminAnnouncement) => void; onDelete: (item: AdminAnnouncement) => void }) {
  return <div className="admin-announcement-layout"><form className="admin-form admin-announcement-form admin-route-section" onSubmit={onCreate}><div><p className="admin-eyebrow">NOUVELLE ANNONCE</p><h2>Partager une <em>nouvelle.</em></h2></div><label>Titre<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Prochaine course à Casablanca" /></label><label>Message<textarea required rows={5} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Partagez les informations importantes avec le club…" /></label><button className="admin-primary"><Plus size={16} /> Publier l’annonce</button><div className="admin-live-preview"><p className="admin-eyebrow">APERÇU EN DIRECT</p><span className="admin-run-category">CLUB NEWS</span><h3>{title || "Votre titre apparaîtra ici"}</h3><p>{message || "Votre message apparaîtra ici sur la carte d’annonce."}</p></div></form><section className="admin-section admin-route-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">JOURNAL DU CLUB</p><h2>Annonces <em>publiées</em></h2></div><Megaphone size={21} color="var(--forest)" /></div><div className="admin-announcement-list">{items.map((item) => <article className="admin-announcement" key={item.id}><div className="admin-announcement-copy"><div className="admin-run-top"><span className="admin-run-category">{item.category}</span>{item.pinned && <span className="admin-pinned">ÉPINGLÉE</span>}</div><h3>{item.title}</h3><p>{item.message}</p><small>{formatDate(item.date)}</small></div><div className="admin-announcement-actions"><button className={`admin-secondary ${item.pinned ? "is-pinned" : ""}`} onClick={() => onPin(item)}>{item.pinned ? "Désépingler" : "Épingler"}</button><button className="admin-icon-button admin-danger-icon" onClick={() => onDelete(item)} aria-label={`Supprimer ${item.title}`}><Trash2 size={15} /></button></div></article>)}{!items.length && <p className="admin-empty">Pas encore d’annonce. Les nouvelles du club apparaîtront ici.</p>}</div></section></div>;
}

function GalleryPage({ items, file, title, caption, busy, setFile, setTitle, setCaption, onUpload, onDelete }: { items: AdminGalleryImage[]; file: File | null; title: string; caption: string; busy: boolean; setFile: (value: File | null) => void; setTitle: (value: string) => void; setCaption: (value: string) => void; onUpload: (event: FormEvent<HTMLFormElement>) => void; onDelete: (image: AdminGalleryImage) => void }) {
  return <><section className="admin-gallery-upload admin-route-section"><div><p className="admin-eyebrow">AJOUTER UN MOMENT</p><h2>Une photo, une <em>histoire.</em></h2><p>Sélectionnez une image depuis votre téléphone ou ordinateur. Elle sera ajoutée à la galerie publique.</p></div><form className="admin-form" onSubmit={onUpload}><label>Image<input type="file" accept="image/*" required={!file} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />{file && <small>{file.name}</small>}</label><div className="admin-form-grid"><label>Titre <small>Facultatif</small><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Sortie Corniche" /></label><label>Légende <small>Facultatif</small><input value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Un matin avec le club" /></label></div><button className="admin-primary" disabled={busy || !file}>{busy ? <LoaderCircle className="admin-spin" size={16} /> : <ImagePlus size={16} />} Ajouter à la galerie</button></form></section><section className="admin-gallery-route-grid">{items.map((image) => <article className="admin-gallery-route-card admin-enter" key={image.id}><div className="admin-gallery-route-image"><Image src={image.imageUrl} alt={image.title || image.caption || "Club Major A-6 à Casablanca"} fill sizes="(max-width: 700px) 100vw, 33vw" className="object-cover" /></div><div><small>{formatDate(image.createdAt, { dateStyle: "medium" })}</small><h3>{image.title || "Photo du club"}</h3>{image.caption && <p>{image.caption}</p>}<button className="admin-gallery-delete" onClick={() => onDelete(image)}><Trash2 size={14} /> Supprimer la photo</button></div></article>)}{!items.length && <div className="admin-empty-state"><ImagePlus size={25} /><b>La galerie attend ses prochains moments.</b><span>Ajoutez une photo depuis le formulaire.</span></div>}</section></>;
}

function SettingsPage({ runs, announcements, gallery }: { runs: number; announcements: number; gallery: number }) {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "Non configuré";
  return <div className="admin-settings-grid"><section className="admin-section admin-route-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">ÉTAT DES SERVICES</p><h2>Connexion <em>Supabase</em></h2></div><span className="admin-connection-dot"><i /> EN LIGNE</span></div><div className="admin-settings-row"><span>Projet</span><b>{projectUrl.replace(/^https:\/\//, "")}</b></div><div className="admin-settings-row"><span>Authentification</span><b><Check size={14} /> Session active</b></div><div className="admin-settings-row"><span>Runs</span><b>{runs} enregistrements</b></div><div className="admin-settings-row"><span>Annonces</span><b>{announcements} enregistrements</b></div><div className="admin-settings-row"><span>Photos</span><b>{gallery} enregistrements · bucket gallery</b></div></section><section className="admin-section admin-route-section"><p className="admin-eyebrow">RACCOURCIS UTILES</p><h2>Gérer le <em>projet.</em></h2><div className="admin-shortcut-list"><a href="https://supabase.com/dashboard/project/qiuyeapodzvrefmxwent" target="_blank" rel="noreferrer"><span>Supabase Dashboard</span><ExternalLink size={15} /></a><a href="https://supabase.com/dashboard/project/qiuyeapodzvrefmxwent/auth/users" target="_blank" rel="noreferrer"><span>Utilisateurs & accès</span><ExternalLink size={15} /></a><a href="https://supabase.com/dashboard/project/qiuyeapodzvrefmxwent/storage/buckets" target="_blank" rel="noreferrer"><span>Storage · galerie</span><ExternalLink size={15} /></a><Link href="/"><span>Site public Club Major A-6</span><ArrowRight size={15} /></Link></div></section></div>;
}

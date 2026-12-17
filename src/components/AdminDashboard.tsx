"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Check, ChevronDown, Clock3, ExternalLink, ImagePlus, LoaderCircle, LogOut, MapPin, Megaphone, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type DbRow = Record<string, unknown>;
type RunForm = { title: string; category: string; startsAt: string; location: string; distance: string; mapsUrl: string; paceGroups: string; description: string };
type AdminRun = { id: string; title: string; category: string; startsAt: string; location: string; distance: string; mapsUrl: string; paceGroups: string[]; description: string; rsvpCount: number };
type Attendee = { id: string; name: string; paceGroup: string; createdAt: string };
type AdminAnnouncement = { id: string; title: string; message: string; category: string; pinned: boolean; date: string };
type AdminGalleryImage = { id: string; title: string; caption: string; imageUrl: string; storagePath: string; createdAt: string };

const blankRun: RunForm = { title: "", category: "Easy", startsAt: "", location: "", distance: "", mapsUrl: "", paceGroups: "", description: "" };
const prettyError = (error: unknown) => error instanceof Error ? error.message : "Une erreur est survenue. Réessayez.";
const stringValue = (value: unknown) => typeof value === "string" ? value : "";
const dateLabel = (value: string) => value ? new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Date à définir";

export default function AdminDashboard() {
  const [sessionReady, setSessionReady] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [pageBusy, setPageBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [runs, setRuns] = useState<AdminRun[]>([]);
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [galleryImages, setGalleryImages] = useState<AdminGalleryImage[]>([]);
  const [galleryError, setGalleryError] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [galleryCaption, setGalleryCaption] = useState("");
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [attendeesBusy, setAttendeesBusy] = useState(false);
  const [runForm, setRunForm] = useState<RunForm>(blankRun);
  const [editingRunId, setEditingRunId] = useState("");
  const [runFormOpen, setRunFormOpen] = useState(false);
  const [savingRun, setSavingRun] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementMessage, setAnnouncementMessage] = useState("");
  const [announcementBusy, setAnnouncementBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ type: "run" | "announcement" | "gallery"; id: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!supabase) return;
    setPageBusy(true);
    setError("");
    const [runResult, rsvpResult, announcementResult, galleryResult] = await Promise.all([
      supabase.from("runs").select("*"),
      supabase.from("rsvps").select("id,run_id,name,pace_group,created_at"),
      supabase.from("announcements").select("*"),
      supabase.from("gallery_images").select("id,title,caption,image_url,storage_path,created_at").order("created_at", { ascending: false }),
    ]);
    if (runResult.error || rsvpResult.error || announcementResult.error) {
      setError(prettyError(runResult.error ?? rsvpResult.error ?? announcementResult.error));
      setPageBusy(false);
      return;
    }
    const counts: Record<string, number> = {};
    for (const row of (rsvpResult.data ?? []) as DbRow[]) {
      const id = stringValue(row.run_id);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    const mappedRuns = ((runResult.data ?? []) as DbRow[]).map((row): AdminRun => {
      const groups = row.pace_groups ?? row.paceGroups;
      const paceGroups = Array.isArray(groups) ? groups.map((group) => typeof group === "string" ? group : stringValue((group as DbRow).label) || stringValue((group as DbRow).pace)).filter(Boolean) : [];
      const start = stringValue(row.starts_at ?? row.start_at ?? row.run_date);
      return {
        id: stringValue(row.id), title: stringValue(row.title ?? row.name) || "Sortie club",
        category: stringValue(row.category) || "Easy", startsAt: start,
        location: stringValue(row.meeting_point ?? row.meetingPoint) || "Casablanca",
        distance: String(row.distance ?? row.distance_km ?? ""),
        mapsUrl: stringValue(row.maps_url ?? row.map_url ?? row.mapsUrl), paceGroups,
        description: stringValue(row.description), rsvpCount: counts[stringValue(row.id)] ?? 0,
      };
    }).sort((a, b) => new Date(b.startsAt || 0).getTime() - new Date(a.startsAt || 0).getTime());
    const mappedAnnouncements = ((announcementResult.data ?? []) as DbRow[]).map((row): AdminAnnouncement => ({
      id: stringValue(row.id), title: stringValue(row.title) || "Annonce",
      message: stringValue(row.message ?? row.body ?? row.content), category: stringValue(row.category) || "CLUB NEWS",
      pinned: Boolean(row.pinned), date: stringValue(row.date ?? row.created_at),
    }));
    setRuns(mappedRuns);
    setAnnouncements(mappedAnnouncements);
    if (galleryResult.error) setGalleryError(galleryResult.error.message);
    else {
      setGalleryError("");
      setGalleryImages(((galleryResult.data ?? []) as DbRow[]).map((row) => ({
        id: stringValue(row.id), title: stringValue(row.title), caption: stringValue(row.caption),
        imageUrl: stringValue(row.image_url), storagePath: stringValue(row.storage_path), createdAt: stringValue(row.created_at),
      })));
    }
    setPageBusy(false);
  }, []);

  useEffect(() => {
    if (!supabase) { setSessionReady(true); return; }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setUserEmail(nextSession?.user.email ?? "");
      setSessionReady(true);
      if (!nextSession) { setRuns([]); setAnnouncements([]); setSelectedRunId(""); }
    });
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setUserEmail(data.session?.user.email ?? "");
      setSessionReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { if (userEmail) void loadDashboard(); }, [userEmail, loadDashboard]);

  const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId), [runs, selectedRunId]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true); setError("");
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (loginError) setError(loginError.message);
    setAuthBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }

  async function showAttendees(run: AdminRun) {
    if (!supabase) return;
    setSelectedRunId(run.id); setAttendeesBusy(true); setError("");
    const { data, error: attendeeError } = await supabase.from("rsvps").select("id,name,pace_group,created_at").eq("run_id", run.id).order("created_at", { ascending: true });
    if (attendeeError) setError(attendeeError.message);
    setAttendees(((data ?? []) as DbRow[]).map((row, index) => ({ id: stringValue(row.id) || `${run.id}-${index}`, name: stringValue(row.name) || "Runner", paceGroup: stringValue(row.pace_group) || "Allure à confirmer", createdAt: stringValue(row.created_at) })));
    setAttendeesBusy(false);
  }

  function startEdit(run: AdminRun) {
    const paceGroups = run.paceGroups.join("\n");
    setEditingRunId(run.id);
    setRunForm({ title: run.title, category: run.category, startsAt: run.startsAt ? new Date(new Date(run.startsAt).getTime() - new Date(run.startsAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "", location: run.location, distance: run.distance.replace(/\s*km$/i, ""), mapsUrl: run.mapsUrl, paceGroups, description: run.description });
    setRunFormOpen(true); setNotice(""); setError("");
  }

  async function saveRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSavingRun(true); setError(""); setNotice("");
    const groups = runForm.paceGroups.split(/\n|,/).map((value) => value.trim()).filter(Boolean).map((pace, index) => ({ id: `pace-${index + 1}`, label: pace, pace }));
    const row = { title: runForm.title.trim(), category: runForm.category, starts_at: new Date(runForm.startsAt).toISOString(), meeting_point: runForm.location.trim(), distance: `${runForm.distance.trim()} km`, maps_url: runForm.mapsUrl.trim(), pace_groups: groups, pace: groups.map((group) => group.pace).join(" · "), description: runForm.description.trim() };
    const result = editingRunId ? await supabase.from("runs").update(row).eq("id", editingRunId) : await supabase.from("runs").insert(row);
    if (result.error) setError(result.error.message);
    else { setNotice(editingRunId ? "Sortie mise à jour." : "Nouvelle sortie créée."); setRunForm(blankRun); setEditingRunId(""); setRunFormOpen(false); await loadDashboard(); }
    setSavingRun(false);
  }

  async function deleteRun(run: AdminRun) {
    if (!supabase) return;
    setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("runs").delete().eq("id", run.id);
    if (deleteError) setError(deleteError.message);
    else { if (selectedRunId === run.id) { setSelectedRunId(""); setAttendees([]); } setConfirmDelete(null); setNotice("Sortie supprimée."); await loadDashboard(); }
  }

  async function createAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAnnouncementBusy(true); setError(""); setNotice("");
    const { error: insertError } = await supabase.from("announcements").insert({ title: announcementTitle.trim(), message: announcementMessage.trim(), category: "CLUB NEWS", pinned: false });
    if (insertError) setError(insertError.message);
    else { setAnnouncementTitle(""); setAnnouncementMessage(""); setNotice("Annonce publiée."); await loadDashboard(); }
    setAnnouncementBusy(false);
  }

  async function togglePinned(item: AdminAnnouncement) {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("announcements").update({ pinned: !item.pinned }).eq("id", item.id);
    if (updateError) setError(updateError.message); else await loadDashboard();
  }

  async function deleteAnnouncement(item: AdminAnnouncement) {
    if (!supabase) return;
    const { error: deleteError } = await supabase.from("announcements").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message); else { setConfirmDelete(null); setNotice("Annonce supprimée."); await loadDashboard(); }
  }

  async function uploadGalleryImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !galleryFile) return;
    setGalleryBusy(true); setGalleryError(""); setNotice("");
    const extension = galleryFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const storagePath = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const { data: uploadData, error: uploadError } = await supabase.storage.from("gallery").upload(storagePath, galleryFile, { contentType: galleryFile.type || undefined, upsert: false });
    if (uploadError) {
      setGalleryError(uploadError.message); setGalleryBusy(false); return;
    }
    const path = uploadData.path || storagePath;
    const { data: publicUrlData } = supabase.storage.from("gallery").getPublicUrl(path);
    const { error: insertError } = await supabase.from("gallery_images").insert({
      title: galleryTitle.trim(), caption: galleryCaption.trim(), image_url: publicUrlData.publicUrl, storage_path: path,
    });
    if (insertError) {
      const { error: cleanupError } = await supabase.storage.from("gallery").remove([path]);
      setGalleryError(cleanupError ? `${insertError.message} Le fichier reste dans Storage (${cleanupError.message}).` : insertError.message);
    } else {
      setGalleryFile(null); setGalleryTitle(""); setGalleryCaption(""); setNotice("Photo ajoutée à la galerie.");
      await loadDashboard();
    }
    setGalleryBusy(false);
  }

  async function deleteGalleryImage(image: AdminGalleryImage) {
    if (!supabase) return;
    setGalleryError(""); setNotice("");
    const { error: rowError } = await supabase.from("gallery_images").delete().eq("id", image.id);
    if (rowError) { setGalleryError(rowError.message); return; }
    let storageRemovalError = "";
    if (image.storagePath) {
      const { error: storageError } = await supabase.storage.from("gallery").remove([image.storagePath]);
      if (storageError) storageRemovalError = storageError.message;
    }
    setConfirmDelete(null);
    await loadDashboard();
    if (storageRemovalError) setGalleryError(`La photo a été retirée de la galerie, mais le fichier Storage n’a pas pu être supprimé : ${storageRemovalError}`);
    else setNotice("Photo supprimée de la galerie.");
  }

  if (!sessionReady) return <main className="admin-shell admin-center"><div className="admin-loading"><LoaderCircle className="admin-spin" size={22} /> Vérification de la session…</div></main>;

  if (!supabase) return <main className="admin-shell admin-center"><section className="admin-auth-card"><Brand /><h1>Admin Club</h1><p>Ajoutez les clés publiques Supabase pour ouvrir le tableau de bord.</p></section></main>;

  if (!userEmail) return <main className="admin-shell admin-center"><section className="admin-auth-card"><Brand /><p className="admin-eyebrow">ESPACE ORGANISATEUR · CASABLANCA</p><h1>Bon retour.</h1><p className="admin-intro">Connectez-vous pour gérer les sorties, les coureurs et les annonces du club.</p>
    {error && <div className="admin-alert" role="alert">{error}</div>}
    <form className="admin-form" onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="admin-primary" disabled={authBusy}>{authBusy ? <LoaderCircle className="admin-spin" size={16} /> : null} Se connecter <span>→</span></button></form>
    </section></main>;

  return <main className="admin-shell"><header className="admin-header"><Link href="/" className="admin-brand"><Brand /><span><b>MAJOR A-6</b><small>CASABLANCA RUNNING CLUB</small></span></Link><div className="admin-header-actions"><Link className="admin-back-link" href="/">Voir le site <ExternalLink size={14} /></Link><span className="admin-user">{userEmail}</span><button className="admin-signout" onClick={() => void signOut()}><LogOut size={15} /><span>Déconnexion</span></button></div></header>
    <div className="admin-content"><div className="admin-title-row"><div><p className="admin-eyebrow">TABLEAU DE BORD · CASABLANCA</p><h1>Club <em>en mouvement.</em></h1><p className="admin-intro">Gérez les prochaines sorties et gardez l’équipe au courant.</p></div><span className="admin-km-stamp">A-6<br /><small>RUN CLUB</small></span></div>
    {error && <div className="admin-alert" role="alert"><X size={16} />{error}</div>}{notice && <div className="admin-notice" role="status"><Check size={16} />{notice}</div>}
    <section className="admin-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">CALENDRIER DU CLUB</p><h2>Sorties <em>running</em></h2></div><button className="admin-primary admin-add" onClick={() => { setEditingRunId(""); setRunForm(blankRun); setRunFormOpen((open) => !open); }}><Plus size={16} /> Nouvelle sortie</button></div>
      {runFormOpen && <form className="admin-form admin-run-form" onSubmit={saveRun}><div className="admin-form-title"><strong>{editingRunId ? "Modifier la sortie" : "Créer une sortie"}</strong><button type="button" aria-label="Fermer" className="admin-icon-button" onClick={() => setRunFormOpen(false)}><X size={17} /></button></div><label>Titre<input required value={runForm.title} onChange={(e) => setRunForm({ ...runForm, title: e.target.value })} placeholder="Tempo Corniche Ain Diab" /></label><div className="admin-form-grid"><label>Type<select value={runForm.category} onChange={(e) => setRunForm({ ...runForm, category: e.target.value })}><option>Easy</option><option>Tempo</option><option>Long Run</option></select></label><label>Date et heure<input required type="datetime-local" value={runForm.startsAt} onChange={(e) => setRunForm({ ...runForm, startsAt: e.target.value })} /></label><label>Lieu de rendez-vous<input required value={runForm.location} onChange={(e) => setRunForm({ ...runForm, location: e.target.value })} placeholder="Corniche Ain Diab" /></label><label>Distance (km)<input required type="number" min="1" step="0.5" value={runForm.distance} onChange={(e) => setRunForm({ ...runForm, distance: e.target.value })} placeholder="8" /></label></div><label>Lien Google Maps<input type="url" value={runForm.mapsUrl} onChange={(e) => setRunForm({ ...runForm, mapsUrl: e.target.value })} placeholder="https://maps.google.com/..." /></label><label>Groupes d’allure <small>(un groupe par ligne)</small><textarea rows={3} value={runForm.paceGroups} onChange={(e) => setRunForm({ ...runForm, paceGroups: e.target.value })} placeholder={'4:45/km\n5:15/km\nAllure loisir'} /></label><label>Description<textarea rows={2} value={runForm.description} onChange={(e) => setRunForm({ ...runForm, description: e.target.value })} /></label><button className="admin-primary" disabled={savingRun}>{savingRun ? <LoaderCircle className="admin-spin" size={16} /> : <Check size={16} />} {editingRunId ? "Enregistrer" : "Créer la sortie"}</button></form>}
      {pageBusy ? <div className="admin-loading"><LoaderCircle className="admin-spin" size={20} /> Chargement…</div> : runs.length ? <div className="admin-run-list">{runs.map((run) => <article className={`admin-run-card ${selectedRunId === run.id ? "admin-run-selected" : ""}`} key={run.id}><div className="admin-run-date"><CalendarDays size={16} /><span>{dateLabel(run.startsAt)}</span></div><div className="admin-run-info"><div className="admin-run-top"><span className="admin-run-category">{run.category}</span><h3>{run.title}</h3></div><div className="admin-run-facts"><span><MapPin size={14} />{run.location}</span><span><Clock3 size={14} />{run.distance}{/\d/.test(run.distance) && !/km/i.test(run.distance) ? " km" : ""}</span></div>{run.paceGroups.length > 0 && <div className="admin-pace-list">{run.paceGroups.map((pace) => <span key={pace}>{pace}</span>)}</div>}</div><div className="admin-run-actions"><button className="admin-attendee-button" onClick={() => void showAttendees(run)}><Users size={15} /><b>{run.rsvpCount}</b><span>inscrits</span><ChevronDown size={14} /></button><button className="admin-icon-button" aria-label={`Modifier ${run.title}`} onClick={() => startEdit(run)}><Pencil size={15} /></button><button className="admin-icon-button admin-danger-icon" aria-label={`Supprimer ${run.title}`} onClick={() => setConfirmDelete({ type: "run", id: run.id })}><Trash2 size={15} /></button></div>{confirmDelete?.type === "run" && confirmDelete.id === run.id && <div className="admin-confirm-delete"><span>Supprimer cette sortie ?</span><button onClick={() => setConfirmDelete(null)}>Annuler</button><button className="admin-confirm-danger" onClick={() => void deleteRun(run)}>Supprimer</button></div>}</article>)}</div> : <p className="admin-empty">Aucune sortie enregistrée. Créez la prochaine sortie du club.</p>}
      {selectedRun && <div className="admin-attendees"><div className="admin-attendee-heading"><div><p className="admin-eyebrow">LISTE DES COUREURS</p><h3>{selectedRun.title}</h3></div><button className="admin-icon-button" aria-label="Fermer la liste" onClick={() => setSelectedRunId("")}><X size={17} /></button></div>{attendeesBusy ? <div className="admin-loading"><LoaderCircle className="admin-spin" size={18} /> Chargement des inscrits…</div> : attendees.length ? <div className="admin-attendee-list">{attendees.map((person) => <div className="admin-attendee" key={person.id}><span className="admin-runner-avatar">{person.name.slice(0, 1).toUpperCase()}</span><span className="admin-attendee-name"><b>{person.name}</b><small>{dateLabel(person.createdAt)}</small></span><span className="admin-attendee-pace">{person.paceGroup}</span></div>)}</div> : <p className="admin-empty">Aucun coureur inscrit pour le moment.</p>}</div>}
    </section>
    <section className="admin-section admin-announcements-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">VIE DU CLUB</p><h2><em>Announcements</em></h2></div><Megaphone className="admin-section-icon" size={23} /></div><form className="admin-form admin-announcement-form" onSubmit={createAnnouncement}><label>Titre<input required value={announcementTitle} onChange={(e) => setAnnouncementTitle(e.target.value)} placeholder="Prochaine course à Casablanca" /></label><label>Message<textarea required rows={3} value={announcementMessage} onChange={(e) => setAnnouncementMessage(e.target.value)} placeholder="Partagez une actualité avec le club…" /></label><button className="admin-primary" disabled={announcementBusy}>{announcementBusy ? <LoaderCircle className="admin-spin" size={16} /> : <Plus size={16} />} Publier l’annonce</button></form><div className="admin-announcement-list">{announcements.map((item) => <article className="admin-announcement" key={item.id}><div className="admin-announcement-copy"><div className="admin-run-top"><span className="admin-run-category">{item.category}</span>{item.pinned && <span className="admin-pinned">ÉPINGLÉE</span>}</div><h3>{item.title}</h3><p>{item.message}</p><small>{dateLabel(item.date)}</small></div><div className="admin-announcement-actions"><button className={`admin-secondary ${item.pinned ? "is-pinned" : ""}`} onClick={() => void togglePinned(item)}>{item.pinned ? "Désépingler" : "Épingler"}</button><button className="admin-icon-button admin-danger-icon" aria-label={`Supprimer ${item.title}`} onClick={() => setConfirmDelete({ type: "announcement", id: item.id })}><Trash2 size={15} /></button></div>{confirmDelete?.type === "announcement" && confirmDelete.id === item.id && <div className="admin-confirm-delete"><span>Supprimer cette annonce ?</span><button onClick={() => setConfirmDelete(null)}>Annuler</button><button className="admin-confirm-danger" onClick={() => void deleteAnnouncement(item)}>Supprimer</button></div>}</article>)}{!announcements.length && <p className="admin-empty">Pas encore d’annonce. Ajoutez les nouvelles du club ici.</p>}</div></section>
    <section className="admin-section admin-gallery-section"><div className="admin-section-heading"><div><p className="admin-eyebrow">PHOTOS DU CLUB</p><h2>Galerie <em>Photos</em></h2></div><ImagePlus className="admin-section-icon" size={24} /></div><p className="admin-intro">Ajoutez les moments forts des sorties, courses et entraînements du club.</p>{galleryError && <div className="admin-alert" role="alert"><X size={16} />{galleryError}</div>}<form className="admin-form admin-gallery-form" onSubmit={(event) => void uploadGalleryImage(event)}><label>Photo<input type="file" accept="image/*" required={!galleryFile} onChange={(event) => setGalleryFile(event.target.files?.[0] ?? null)} />{galleryFile && <small>Fichier sélectionné : {galleryFile.name}</small>}</label><div className="admin-form-grid"><label>Titre <small>(facultatif)</small><input value={galleryTitle} onChange={(event) => setGalleryTitle(event.target.value)} placeholder="Sortie à la Corniche" /></label><label>Légende <small>(facultatif)</small><input value={galleryCaption} onChange={(event) => setGalleryCaption(event.target.value)} placeholder="Un samedi matin ensemble" /></label></div><button className="admin-primary" disabled={galleryBusy || !galleryFile}>{galleryBusy ? <LoaderCircle className="admin-spin" size={16} /> : <ImagePlus size={16} />} Ajouter à la galerie</button></form>{pageBusy ? <div className="admin-loading"><LoaderCircle className="admin-spin" size={18} /> Chargement des photos…</div> : galleryImages.length ? <div className="admin-gallery-grid">{galleryImages.map((image) => <article className="admin-gallery-card" key={image.id}><div className="admin-gallery-thumb"><Image src={image.imageUrl} alt={image.title || image.caption || "Photo du Club Major A-6"} fill sizes="(max-width: 650px) 50vw, 240px" className="object-cover" /></div><div className="admin-gallery-meta"><strong>{image.title || "Photo du club"}</strong>{image.caption && <p>{image.caption}</p>}<small>{dateLabel(image.createdAt)}</small><button className="admin-icon-button admin-danger-icon" aria-label={`Supprimer la photo ${image.title || "du club"}`} onClick={() => setConfirmDelete({ type: "gallery", id: image.id })}><Trash2 size={15} /> Supprimer</button></div>{confirmDelete?.type === "gallery" && confirmDelete.id === image.id && <div className="admin-confirm-delete"><span>Supprimer la photo et son fichier ?</span><button onClick={() => setConfirmDelete(null)}>Annuler</button><button className="admin-confirm-danger" onClick={() => void deleteGalleryImage(image)}>Supprimer</button></div>}</article>)}</div> : <p className="admin-empty">Aucune photo publiée. Ajoutez les premiers moments du club.</p>}</section>
    <footer className="admin-footer"><span>MAJOR A-6 · CASABLANCA RUNNING CLUB</span><a href="https://www.instagram.com/major.a6/" target="_blank" rel="noreferrer">@major.a6 <ExternalLink size={12} /></a></footer></div></main>;
}

function Brand() { return <span className="admin-logo"><span>A</span><b>6</b></span>; }

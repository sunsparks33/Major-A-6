"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CalendarDays, ChevronRight, Images, LoaderCircle, LogOut, Megaphone, Menu, Settings2, X } from "lucide-react";
import { supabase, supabaseConfigIssue } from "@/lib/supabase";

const navigation = [
  { href: "/admin", label: "Overview", icon: Activity, exact: true },
  { href: "/admin/runs", label: "Sorties & RSVPs", icon: CalendarDays },
  { href: "/admin/announcements", label: "Annonces", icon: Megaphone },
  { href: "/admin/gallery", label: "Galerie", icon: Images },
  { href: "/admin/settings", label: "Club Info", icon: Settings2 },
];

export default function AdminAuthShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [inputEmail, setInputEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hadSession = useRef(false);
  const manualSignOut = useRef(false);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setEmail(session?.user.email ?? "");
      if (event === "SIGNED_OUT" && hadSession.current && !manualSignOut.current) {
        setError("Votre session Supabase a expiré ou n’est plus valide. Reconnectez-vous pour continuer.");
      }
      if (event === "SIGNED_OUT" && manualSignOut.current) setError("");
      manualSignOut.current = false;
      hadSession.current = Boolean(session);
    });
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setEmail(data.session?.user.email ?? "");
      hadSession.current = Boolean(data.session);
      setReady(true);
    }).catch((sessionError: unknown) => {
      setError(sessionError instanceof Error ? sessionError.message : "Impossible de vérifier la session Supabase.");
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: inputEmail.trim(), password });
    if (loginError) setError(loginError.message);
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    manualSignOut.current = true;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }

  if (!ready) return <main className="admin-shell admin-center"><div className="admin-loading"><LoaderCircle className="admin-spin" size={22} /> Vérification de la session…</div></main>;
  if (!supabase || !email) return <main className="admin-shell admin-center"><section className="admin-auth-card"><Image className="admin-auth-logo" src="/images/logo-major-a6.jpeg" alt="Logo Club Major A-6" width={68} height={68} /><p className="admin-eyebrow">ESPACE ORGANISATEUR · CASABLANCA</p><h1>{supabase ? "Bon retour." : "Admin Club"}</h1><p className="admin-intro">{supabase ? "Connectez-vous pour gérer les sorties, les coureurs et la vie du club." : supabaseConfigIssue || "Configurez les clés publiques Supabase pour ouvrir le tableau de bord."}</p>{error && <div className="admin-alert" role="alert">{error}</div>}{supabase && <form className="admin-form" onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={inputEmail} onChange={(event) => setInputEmail(event.target.value)} /></label><label>Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="admin-primary" disabled={busy}>{busy && <LoaderCircle className="admin-spin" size={16} />} Se connecter <span>→</span></button></form>}</section></main>;

  return <div className="admin-app-shell"><header className="admin-mobile-header"><button className="admin-mobile-menu" onClick={() => setDrawerOpen(true)} aria-label="Ouvrir la navigation"><Menu size={21} /></button><Link href="/admin" className="admin-mobile-brand"><Image src="/images/logo-major-a6.jpeg" alt="" width={36} height={36} /><span>MAJOR A-6</span></Link><Link href="/" className="admin-mobile-site" aria-label="Voir le site"><ChevronRight size={18} /></Link></header>{drawerOpen && <button className="admin-drawer-backdrop" aria-label="Fermer la navigation" onClick={() => setDrawerOpen(false)} />}
    <aside className={`admin-sidebar ${drawerOpen ? "admin-sidebar-open" : ""}`}><div className="admin-sidebar-top"><Link href="/admin" className="admin-sidebar-brand"><Image src="/images/logo-major-a6.jpeg" alt="Logo Club Major A-6" width={48} height={48} /><span><b>MAJOR A-6</b><small>CASABLANCA RUNNING CLUB</small></span></Link><button className="admin-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Fermer la navigation"><X size={19} /></button></div><p className="admin-sidebar-label">ESPACE CLUB</p><nav className="admin-sidebar-nav" aria-label="Administration">{navigation.map(({ href, label, icon: Icon, exact }) => { const active = exact ? pathname === href : pathname.startsWith(href); return <Link key={href} href={href} className={`admin-nav-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}><span className="admin-nav-indicator" /><Icon size={17} strokeWidth={1.8} /><span>{label}</span></Link>; })}</nav><div className="admin-sidebar-bottom"><Link href="/" className="admin-site-link"><ChevronRight size={16} className="admin-chevron-back" /> Voir le site</Link><div className="admin-account"><span className="admin-account-avatar">{email.slice(0, 1).toUpperCase()}</span><span className="admin-account-copy"><b>{email}</b><small>Organisateur</small></span><button className="admin-signout admin-sidebar-signout" onClick={() => void signOut()} title="Se déconnecter" aria-label="Se déconnecter"><LogOut size={16} /></button></div></div></aside><main className="admin-main-area">{children}</main></div>;
}

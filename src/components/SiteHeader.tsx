"use client";

import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Image from "next/image";
import { clubSite } from "@/data/runs";

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  function closeMenu() { setMenuOpen(false); }

  return <header className="site-header"><a href="#home" className="brand" aria-label={`${clubSite.clubName} home`}><Image src="/images/logo-major-a6.jpeg" alt="Club Major A-6 logo" width={58} height={58} className="major-logo rounded-full object-cover" priority /><span>{clubSite.clubName}<span className="brand-sub">{clubSite.badgeDescriptor}</span></span></a>
    <button className="mobile-menu" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
    <nav className={`main-nav ${menuOpen ? "nav-open" : ""}`} aria-label="Main navigation"><a href="#schedule" onClick={closeMenu}>Les sorties</a><a href="#routes" onClick={closeMenu}>Routes</a><a href="#rules" onClick={closeMenu}>Le club</a><a href={clubSite.whatsappUrl} target="_blank" rel="noreferrer" className="nav-cta" onClick={closeMenu}>Join WhatsApp Group <ArrowUpRight size={15} /></a></nav>
  </header>;
}

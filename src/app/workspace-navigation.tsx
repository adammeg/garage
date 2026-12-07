"use client";

import Link from "next/link";
import { useState } from "react";
import { BriefcaseBusiness, CalendarDays, CarFront, Gauge, LogOut, ShieldCheck, UsersRound, Wrench } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import styles from "./page.module.css";

const destinations = [
  { label: "Vue d’ensemble", section: "Overview", href: "/", icon: Gauge },
  { label: "Véhicules", section: "Vehicles", href: "/?section=vehicles", icon: CarFront },
  { label: "Journal des interventions", section: "Work log", href: "/?section=work-log", icon: BriefcaseBusiness },
  { label: "Rendez-vous", section: "Rendez-vous", href: "/planning", icon: CalendarDays },
  { label: "Mécaniciens", section: "Mechanics", href: "/?section=mechanics", icon: UsersRound },
];

export function dashboardSection(query: string | null, admin: boolean) {
  return destinations.find(item => item.href === "/?section=" + query && (admin || item.section !== "Mechanics"))?.section ?? "Overview";
}

type Props = { section: string; user: SessionUser | null; jobsToday?: number };

function Logout({ className }: { className: string }) {
  const [error, setError] = useState(false);
  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      window.location.replace("/connexion");
    } catch { setError(true); }
  }
  return <><button className={className} title="Se déconnecter" onClick={logout}><LogOut size={16} /></button>
    {error && <span role="alert">Impossible de se déconnecter.</span>}</>;
}

export function WorkspaceNavigation({ section, user, jobsToday = 0 }: Props) {
  function links(mobile: boolean) {
    return destinations.filter(item => item.section !== "Mechanics" || user?.role === "admin").map(item => {
      const active = section === item.section;
      return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
        className={mobile ? (active ? styles.mobileNavActive : undefined) : [styles.navItem, active && styles.navActive].filter(Boolean).join(" ")}>
        <item.icon size={mobile ? 19 : 18} /><span>{item.label}</span>
        {!mobile && item.section === "Work log" && jobsToday > 0 && <span className={styles.navCount}>{jobsToday}</span>}
      </Link>;
    });
  }
  return <>
    <aside className={styles.sidebar}>
      <Link className={styles.brand} aria-label="Vue d’ensemble" href="/"><span className={styles.brandMark}><Wrench size={19} /></span><span>ATELIER<span className={styles.brandSub}>GESTION DU GARAGE</span></span></Link>
      <div className={styles.branch}><span className={styles.branchDot} /> TUNIS</div><span className={styles.navCaption}>ESPACE DE TRAVAIL</span>
      <nav className={styles.nav} aria-label="Navigation principale">{links(false)}</nav>
      <div className={styles.sideBottom}><div className={styles.userCard}>
        <span className={styles.avatar}>{user?.name.split(" ").map(part => part[0]).join("").slice(0, 2) || "AG"}</span>
        <span className={styles.userInfo}><b>{user?.name || "Atelier Garage"}</b><small>{user?.role === "admin" ? "Administrateur" : "Mécanicien"} · Atelier Garage</small></span>
        <Logout className={styles.iconButton} />
      </div></div>
    </aside>
    <nav className={styles.mobileNav} aria-label="Navigation mobile">{links(true)}</nav>
  </>;
}

export function WorkspaceHeader({ section, user }: Props) {
  const label = destinations.find(item => item.section === section)?.label;
  return <header className={styles.topbar}>
    <div className={styles.mobileBrand}><span className={styles.brandMark}><Wrench size={18} /></span> ATELIER</div>
    <div className={styles.breadcrumb}>Espace de travail <span>/</span> <b>{label}</b></div>
    <div className={styles.topActions}><span className={styles.roleSelect}><ShieldCheck size={15} />{user && (user.role === "admin" ? "Administrateur" : "Mécanicien")}</span>
      <Logout className={styles.mobileLogout} />
    </div>
  </header>;
}

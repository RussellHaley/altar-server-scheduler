"use client";

import { useLayoutEffect, useRef } from "react";
import Image from "next/image";
import coatOfArms from "@/assets/branding/ordinariate-coat-of-arms.png";
import guildMedal from "@/assets/branding/saint-stephen-medal.avif";
import { LoadingLink } from "./loading-link";
import { ExternalResourceLink } from "./external-resource-link";

// Keep the browser fallback bounded if development refresh briefly replaces the stylesheet.
const medalFallbackWidth = 132;

export function GuildHeader({ homeHref }: { homeHref: "/account" | "/signin" }) {
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const probe = document.createElement("div");
    probe.className = "scrollbar-measure";
    probe.setAttribute("aria-hidden", "true");
    document.body.appendChild(probe);
    // Measuring the browser's own scrollbar supports classic and overlay scrollbars without a platform-specific width.
    const syncLayout = () => {
      document.documentElement.style.setProperty("--site-scrollbar-width", `${probe.offsetWidth - probe.clientWidth}px`);
      if (header.current) document.documentElement.style.setProperty("--site-header-height", `${header.current.getBoundingClientRect().height}px`);
    };
    syncLayout();
    const observer = new ResizeObserver(syncLayout);
    observer.observe(probe);
    if (header.current) observer.observe(header.current);
    window.addEventListener("resize", syncLayout);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncLayout);
      probe.remove();
      document.documentElement.style.removeProperty("--site-scrollbar-width");
    };
  }, []);
  return <header ref={header} className="guild-header">
    <div className="guild-header-inner">
      <LoadingLink className="guild-medal" href={homeHref} aria-label={homeHref === "/account" ? "My Schedule" : "Sign In"} pendingLabel="Opening landing page…" keepContentWhilePending><Image src={guildMedal} width={medalFallbackWidth} alt="Guild of Saint Stephen medal" priority unoptimized sizes="(max-width: 700px) 63px, (max-width: 1000px) 106px, 132px" /></LoadingLink>
      <a className="guild-identity" href="/" aria-label="Guild of Saint Stephen home">
        <span className="guild-name">GUILD OF SAINT STEPHEN</span>
        <span className="guild-subtitle">ALTAR SERVER SCHEDULER</span>
      </a>
      <div className="parish-identity">
        <ExternalResourceLink className="parish-arms-link" href="https://sjhn.ordinariate.ca/" label="Saint John Henry Newman parish website" help="Visit the parish website in a new tab"><Image className="parish-arms" src={coatOfArms} alt="Ordinariate coat of arms" priority sizes="(max-width: 700px) 54px, (max-width: 1000px) 96px, 112px" /></ExternalResourceLink>
        <div className="parish-copy"><p className="parish-name">SAINT JOHN<br />HENRY NEWMAN<br />CATHOLIC CHURCH</p>
          <p className="ordinariate-name">The Personal Ordinariate<br />of the Chair of Saint Peter</p></div>
      </div>
    </div>
  </header>;
}

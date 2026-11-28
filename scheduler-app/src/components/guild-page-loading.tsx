import Image from "next/image";
import guildMedal from "@/assets/branding/saint-stephen-medal.avif";

export function GuildPageLoading({ label = "Loading page…", overlay = false }: { label?: string; overlay?: boolean }) {
  return <div className={`guild-page-loading${overlay ? " guild-page-loading-overlay" : ""}`} role={overlay ? undefined : "status"} aria-live={overlay ? undefined : "polite"} aria-hidden={overlay || undefined}>
    <div className="guild-loading-panel">
      <div className="guild-loading-emblem" aria-hidden="true"><Image src={guildMedal} alt="" width={63} unoptimized /></div>
      <p className="guild-loading-identity">Guild of Saint Stephen</p>
      <p className="guild-loading-message">{label}</p>
    </div>
  </div>;
}

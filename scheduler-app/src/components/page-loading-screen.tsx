import { NavigationLoadingFeedback } from "./navigation-loading-feedback";

export function PageLoadingScreen({ label = "Loading page…", className = "" }: { label?: string; className?: string }) {
  return <main className={`shell guild-route-loading ${className}`} aria-busy="true"><NavigationLoadingFeedback label={label} /><span className="visually-hidden" role="status">{label}</span></main>;
}

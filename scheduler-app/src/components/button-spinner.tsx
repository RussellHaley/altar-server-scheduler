import spinner from "@/assets/icons/add-circle-outline.svg";

export function ButtonSpinner({ className = "" }: { className?: string }) {
  return <span className={`button-spinner ${className}`.trim()} aria-hidden="true" style={{ maskImage: `url("${spinner.src}")` }} />;
}

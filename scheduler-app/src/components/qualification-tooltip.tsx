import { qualificationHelp } from "@/lib/qualification-help";

export function QualificationTooltip() {
  return <div className="qualification-help"><p>{qualificationHelp.definition}</p><p>{qualificationHelp.instruction} <strong>{qualificationHelp.saving}</strong></p></div>;
}

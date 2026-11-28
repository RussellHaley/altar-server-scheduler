import { NavigationIcon } from "./navigation-icon";

// Native details state or the enclosing button’s aria-expanded state controls rotation.
export function AccordionIndicator() {
  return <span className="accordion-indicator" aria-hidden="true"><NavigationIcon name="plus" /></span>;
}

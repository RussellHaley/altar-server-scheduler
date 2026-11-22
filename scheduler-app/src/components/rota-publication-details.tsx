export type PublicationOperation = "publish" | "unpublish";

export function RotaPublicationDetails({ operation, massCount, unfilled = 0 }: { operation: PublicationOperation; massCount: number; unfilled?: number }) {
  return operation === "publish" ? <>
    <p>This makes {massCount} Mass{massCount === 1 ? "" : "es"} visible:</p>
    <ul><li><strong>Everyone</strong> can see Mass dates and times on the parish calendar.</li><li><strong>Signed-in parish users</strong> can view serving assignments.</li><li><strong>Assigned servers</strong> see their Masses on My serving schedule.</li></ul>
    {unfilled > 0 && <p className="publish-staffing-note">{unfilled} server position{unfilled === 1 ? " is" : "s are"} still unfilled. Publishing keeps those gaps visible.</p>}
    <p>Future saved edits will be visible immediately. No notifications are sent.</p>
  </> : <>
    <p>This returns the rota to <strong>Under Review</strong>.</p>
    <ul><li>Its {massCount} Mass{massCount === 1 ? "" : "es"} will be hidden from Parish Rota and My Schedule.</li><li>Administrators can still view and edit the rota.</li><li>All Masses, serving assignments and availability records are kept.</li></ul>
    <p>Publish the rota again when it is ready. No notifications are sent.</p>
  </>;
}

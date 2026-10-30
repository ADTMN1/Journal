/**
 * Route-level loading state for the authenticated app. Rendered inside the
 * app shell (sidebar + topbar) while a page segment is loading, so navigation
 * shows immediate feedback.
 */
export default function AppLoading() {
  return (
    <p className="tp-empty" role="status">
      Loading…
    </p>
  );
}

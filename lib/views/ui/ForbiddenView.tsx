import EmptyState from "./EmptyState";
import PageBand from "./PageBand";
import PageContainer from "./PageContainer";
import TextLink from "./TextLink";

// Shared UI: the "no access" page (HTTP 403), shown by app/forbidden.tsx when a logged-in user opens
// a page or sends a form they may not use (403 = we know who you are, and the answer is no).
// The same look as the 404 page (DESIGN.md §9): the band with the title, then the empty state over
// it — the reason in the BRAND.md voice and ONE button home. Markup only.

export default function ForbiddenView() {
  return (
    <PageContainer
      width="narrow"
      overlap
      band={<PageBand width="narrow" overlap eyebrow="No access" title="You don't have access to this page." />}
    >
      <EmptyState
        title="This page is only for some members of IU Alumni."
        action={{ href: "/", label: "Go to the home page" }}
      >
        <p>
          If you think you should have access, <TextLink href="/login">log in with another account</TextLink>.
        </p>
      </EmptyState>
    </PageContainer>
  );
}

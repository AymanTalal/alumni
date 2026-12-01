import PageBand from "../ui/PageBand";
import PageContainer from "../ui/PageContainer";
import AdminNav from "./AdminNav";

// View: the frame of every admin page (DESIGN.md §9): the green band (eyebrow "Admin", the page
// title, one line, at most one primary button) and, over its bottom edge, the admin sub-navigation;
// then the page's content. Markup only.

type Props = {
  title: string;
  description: string;
  count?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
};

export default function AdminShell({ title, description, count, actions, children }: Props) {
  return (
    <PageContainer overlap band={<PageBand overlap eyebrow="Admin" title={title} description={description} count={count} actions={actions} />}>
      <AdminNav />
      {children}
    </PageContainer>
  );
}

import { ME_TABS } from "@/lib/navigation";
import PageBand from "../ui/PageBand";
import PageContainer from "../ui/PageContainer";
import SubNav from "../ui/SubNav";

// View: the frame of every page in the personal area /me (DESIGN.md §9): the green band (eyebrow "Your
// account", the title, one line, at most one primary button) and, over its bottom edge, the /me tabs
// (ME_TABS from lib/navigation.ts); then the page's content. Markup only.

type Props = { title: string; description: string; actions?: React.ReactNode; children: React.ReactNode };

export default function MeShell({ title, description, actions, children }: Props) {
  return (
    <PageContainer overlap band={<PageBand overlap eyebrow="Your account" title={title} description={description} actions={actions} />}>
      <SubNav tabs={ME_TABS} label="Your account" />
      {children}
    </PageContainer>
  );
}

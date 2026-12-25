import { Preview, Sections } from "@/components/landing";
import { Workspace } from "@/components/workspace";

export default function Page() {
  return <Workspace preview={<Preview />} sections={<Sections />} />;
}

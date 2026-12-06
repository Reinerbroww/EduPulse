import type { ReactNode } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";

// Shared shell for every dedicated create/edit route. Keeping title, purpose and
// the back link in one component means list/summary pages no longer need to
// embed forms, and navigation back to the origin stays consistent. The back
// link sits above the title, where people look for it first.
export function FormPage({
  title,
  description,
  backHref,
  backLabel = "Kembali",
  children,
}: {
  title: string;
  description?: string;
  backHref: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader
        title={title}
        description={description}
        back={{ href: backHref, label: backLabel }}
      />
      <Card>
        <CardContent className="pt-5 sm:px-6 sm:pt-6 sm:pb-6">
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

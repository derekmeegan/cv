import React from "react";

import { SiteNav } from "@/components/site-nav";
import { Swarm } from "@/components/swarm/swarm";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <main className="container relative mx-auto scroll-my-12 overflow-auto p-4 md:p-16 print:p-12">
        <section className="mx-auto w-full max-w-column space-y-8 bg-white print:space-y-6">
          <SiteNav />
          {children}
        </section>
      </main>
      {/* Nothing to see here either, until it is sent for (components/swarm). */}
      <Swarm />
    </>
  );
}

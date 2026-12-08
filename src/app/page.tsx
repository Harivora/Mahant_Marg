import React, { Suspense } from "react";
import { connection } from "next/server";
import { loadDataset } from "@/lib/store";
import { UtsavExperience } from "@/components/UtsavExperience";

async function DynamicUtsavLoader() {
  await connection();
  const dataset = await loadDataset();
  const publishedOnly = {
    ...dataset,
    days: dataset.days.filter((d) => d.published),
  };
  return <UtsavExperience initialDataset={publishedOnly} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-amber-200 text-sm font-semibold">
          Loading BAPS Rajkot Utsav Express...
        </div>
      }
    >
      <DynamicUtsavLoader />
    </Suspense>
  );
}

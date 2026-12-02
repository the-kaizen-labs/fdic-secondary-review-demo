"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The demo opens on the staff sign-in, a softer start than dropping straight into the closing. */
export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/sign-in");
  }, [router]);
  return null;
}

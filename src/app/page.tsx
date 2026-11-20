"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { personas } from "@/demo/fixtures";

/** The first persona is who the demo opens as after a reset, so the root goes to their home screen. */
export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(personas[0]!.home);
  }, [router]);
  return null;
}

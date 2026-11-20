import { redirect } from "next/navigation";

import { personas } from "@/demo/fixtures";

/** The first persona is who the demo opens as after a reset, so the root goes to their home screen. */
export default function HomePage() {
  redirect(personas[0]!.home);
}

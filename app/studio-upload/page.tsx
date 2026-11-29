import type { Metadata } from "next";
import { MobilePhotoUpload } from "@/src/tmua-studio/components/MobilePhotoUpload";

export const metadata: Metadata = {
  title: "Send your working | Thriving Scholars",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function StudioUploadPage() { return <MobilePhotoUpload />; }

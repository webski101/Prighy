import { FC, siteImage } from "@/lib/og";

export const dynamic = "force-static";

export function GET() {
  return siteImage(FC);
}

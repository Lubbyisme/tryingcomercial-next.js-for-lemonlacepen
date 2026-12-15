import Link from "next/link";
import { CAMPAIGN } from "@/lib/campaign";

/** 顶部公告条：由 lib/campaign.ts 控制，默认关闭 */
export default function AnnouncementBar() {
  if (!CAMPAIGN.enabled || !CAMPAIGN.announcement) return null;

  return (
    <div className="announce">
      <Link href={CAMPAIGN.href} className="announce__link">
        {CAMPAIGN.announcement}
      </Link>
    </div>
  );
}

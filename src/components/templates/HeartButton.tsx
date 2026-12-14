"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { formatCount } from "@/lib/templates-store";
import { heartUrl, useViewer, type GateTemplate } from "./TemplatesViewer";

/**
 * The heart from profile-page-ui-v5 (`hb`): icon and count, pressed state, pop animation, "You
 * can't heart your own template". Logged out it opens the log in popup; signed in it opens the app,
 * where the heart is counted (see TemplatesViewer).
 */
export function HeartButton({
  template,
  hearts,
  ownedByProfile = false,
  className = "",
}: {
  template: GateTemplate;
  hearts: number;
  /** On a profile page: the template is the profile's own, so its owner can't heart it. */
  ownedByProfile?: boolean;
  className?: string;
}) {
  const { signedIn, hearted, own, data, toast, openGate } = useViewer();
  const [pop, setPop] = useState(false);
  const on = hearted.has(template.id);
  const isOwn = own.has(template.id) || (ownedByProfile && data.ownsProfile);
  const label = isOwn ? "Hearts from other people" : "Heart this template";

  return (
    <button
      type="button"
      className={`hb${on ? " on" : ""}${isOwn ? " own" : ""}${pop ? " pop" : ""}${className ? ` ${className}` : ""}`}
      aria-pressed={on}
      aria-label={label}
      title={isOwn ? "Hearts from other people" : "Heart"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!signedIn) {
          openGate("heart", template);
          return;
        }
        if (isOwn) {
          toast("You can't heart your own template");
          return;
        }
        setPop(true);
        window.location.assign(heartUrl(template.id));
      }}
      onAnimationEnd={() => setPop(false)}
    >
      <Heart className="lucide" aria-hidden="true" />
      <span>{formatCount(hearts)}</span>
    </button>
  );
}

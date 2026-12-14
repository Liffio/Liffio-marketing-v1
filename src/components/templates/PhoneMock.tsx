import type { ReactNode } from "react";
import { displaySteps, previewText, type PublicTemplate } from "@/lib/templates-store";

/**
 * The phone on liffio.com/t/{id} (templates-ui-v6 `wside .phone`): the first four steps as an
 * Instagram DM thread. Template text is rendered as text, never HTML.
 */
export function PhoneMock({ t }: { t: PublicTemplate }) {
  const out: ReactNode[] = [];
  displaySteps(t)
    .slice(0, 4)
    .forEach((s, i) => {
      const body = previewText(s.text || "", t);
      if (s.type === "comment") {
        out.push(<div key={i} className="bub me">💬 {body.replace(/^They comment /, "")}</div>);
      } else if (s.type === "sell") {
        out.push(
          <div key={i} className="pcard">
            <div className="im" />
            <div className="tx">
              <b>Your product</b>
              {body && (
                <>
                  <br />
                  <span style={{ color: "#8e8e8e" }}>{body}</span>
                </>
              )}
            </div>
            <div className="bb">Buy now</div>
          </div>,
        );
      } else if (s.type === "send_file" || s.type === "file") {
        out.push(<div key={i} className="bub them">📄 your-file.pdf</div>);
      } else if (s.type === "audio") {
        out.push(<div key={i} className="bub them">▶ ▮▮▮▮▮ 0:05</div>);
      } else if (s.type === "start_chatbot") {
        out.push(<div key={i} className="qb">{s.title || "Start a chatbot"}</div>);
      } else {
        const line = body || previewText(s.title, t);
        if (line) out.push(<div key={i} className="bub them">{line}</div>);
        s.buttons.slice(0, 2).forEach((b, j) => out.push(<div key={`${i}-${j}`} className="qb">{b}</div>));
      }
    });
  return (
    <div className="phone" aria-hidden="true">
      <div className="scr">
        <div className="ig">
          <div className="av">YO</div>
          <div>
            <b>you</b>
          </div>
        </div>
        <div className="msgs">{out}</div>
      </div>
    </div>
  );
}

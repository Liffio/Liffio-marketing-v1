import Link from "next/link";
import { SearchX } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import "@/components/templates/templates.css";

/** A template that was never public, was hidden, withdrawn or deleted: 404 and noindex. */
export default function TemplateNotFound() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <Navbar />
      <main id="main-content" className="lt lg flex-1">
        <div className="gone">
          <SearchX className="lucide" aria-hidden="true" />
          <b>This template isn&apos;t available</b>
          <p>It may have been hidden or removed.</p>
          <Link className="btn" href="/templates">
            Browse templates
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

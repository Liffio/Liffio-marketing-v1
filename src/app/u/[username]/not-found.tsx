import Link from "next/link";
import { UserX } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import "@/components/templates/templates.css";

/** Hidden, banned, deleted or unknown profiles all look the same (profile-page-ui-v5 "Hidden or banned"). */
export default function ProfileNotFound() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <Navbar />
      <main id="main-content" className="lt lg flex-1">
        <div className="gone">
          <UserX className="lucide" aria-hidden="true" />
          <b>This profile isn&apos;t available</b>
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

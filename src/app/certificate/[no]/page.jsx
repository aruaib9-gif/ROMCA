import Link from "next/link";
import { certificateByNumber } from "../../../server/api.js";
import { Certificate } from "../../../ui/Certificate.jsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Check a certificate | Field ER", robots: { index: false } };
export default async function Page({ params }) {
  const no = (await params).no.toUpperCase();
  let cert = null, failed = false;
  try { cert = await certificateByNumber(no); } catch { failed = true; }
  const expired = cert?.until && cert.until < new Date();
  return <main className="sheet-wrap">{cert ? <div className="cert-page"><p className={expired ? "failure" : "genuine"}>{expired ? "This certificate is real, but it has expired." : "This certificate is real and was issued by Field ER."}</p><Certificate cert={cert} /><div className="row"><Link className="btn" href="/">Go to Field ER</Link></div></div>
    : <div className="sheet"><h1>{failed ? "We could not check this certificate" : "No certificate found"}</h1><p>{failed ? "Something went wrong on our side. Try again in a moment." : "Field ER has not issued a certificate with this number. Check the number and try again."}</p><div className="row"><Link className="btn main" href="/">Go to Field ER</Link></div></div>}</main>;
}

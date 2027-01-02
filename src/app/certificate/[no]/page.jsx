import Link from "next/link";
import { headers } from "next/headers";
import { certificateByNumber } from "../../../server/api.js";
import { Certificate } from "../../../ui/Certificate.jsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Check a certificate | ROMCA Training", robots: { index: false } };
export default async function Page({ params }) {
  const no = (await params).no.toUpperCase();
  if (/^DEMO-[0-9A-F]{8}$/.test(no)) return <main className="sheet-wrap"><div className="sheet"><h1>This is a sample, not a real certificate</h1><p>{no} was made in the ROMCA Training demo. Anyone can make one, so it is not proof of training.</p><div className="row"><Link className="btn main" href="/">Go to ROMCA Training</Link></div></div></main>;
  let cert = null, failed = false;
  try { cert = await certificateByNumber(no); } catch { failed = true; }
  const host = (await headers()).get("host");
  const site = `${/^(localhost|127\.)/.test(host) ? "http" : "https"}://${host}`;
  const expired = cert?.until && cert.until < new Date();
  return <main className="sheet-wrap">{cert ? <div className="cert-page"><p className={expired ? "failure" : "genuine"}>{expired ? "This certificate is real, but it has expired. Check that the name and scores match the copy you were given." : "This certificate is real and was issued by ROMCA Training. Check that the name and scores match the copy you were given."}</p><Certificate cert={cert} site={site} /><div className="row"><Link className="btn" href="/">Go to ROMCA Training</Link></div></div>
    : <div className="sheet"><h1>{failed ? "We could not check this certificate" : "No certificate found"}</h1><p>{failed ? "Something went wrong on our side. Try again in a moment." : "ROMCA Training has not issued a certificate with this number. Check the number and try again."}</p><div className="row"><Link className="btn main" href="/">Go to ROMCA Training</Link></div></div>}</main>;
}

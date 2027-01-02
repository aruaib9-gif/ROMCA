import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/500-italic.css";
import "@fontsource/barlow-condensed/600.css";
import "../styles.css";
import "../acls/acls.css";
import "../ui/account.css";

const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23e8571a'/%3E%3Cpath d='M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z' fill='white'/%3E%3C/svg%3E";
export const metadata = { title: "ROMCA Training", description: "Remote Offshore Medical Competence Assessment Training: ROMCA Field ER and ROMCA ACLS, practised in a 3D emergency room.", icons: { icon } };
export const viewport = { width: "device-width", initialScale: 1 };
export default function Layout({ children }) {
  return <html lang="en"><body><div id="root">{children}</div></body></html>;
}

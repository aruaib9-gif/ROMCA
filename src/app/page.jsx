"use client";
import dynamic from "next/dynamic";

// The game needs the browser (3D, sound, saved progress), so it is not drawn on the server.
const App = dynamic(() => import("../ui/App.jsx"), { ssr: false });
export default function Page() { return <App />; }

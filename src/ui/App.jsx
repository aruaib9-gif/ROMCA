import { Component, Suspense, lazy, useEffect } from "react";
import { step, useGame } from "../store.js";
import { checkAccount, useAccount } from "../account.js";
import { listenForSound } from "../sound.js";
import { keepPage, restorePage } from "../resume.js";
import { Account, CertificateScreen } from "./Account.jsx";
import { Landing } from "../landing/Landing.jsx";
import { Menu, CircuitSetup, Records } from "./Menu.jsx";
import { Briefing, Play } from "./Play.jsx";
import { CircuitResult, Debrief, Results, StationDone } from "./Results.jsx";

const World = lazy(() => import("../three/World.jsx"));
const Acls = lazy(() => import("../acls/ui/Acls.jsx"));
restorePage();
const wait = <main className="sheet-wrap"><p className="nogl">Loading the course...</p></main>;
function AclsScreen() {
  const user = useAccount((g) => g.user);
  useEffect(() => { if (user === null) useAccount.setState({ after: () => useGame.setState({ screen: "acls" }) }); }, [user]);
  return user ? <Suspense fallback={wait}><Acls key={user.id} /></Suspense> : user === null ? <Account /> : wait;
}
const SCREENS = { home: Landing, acls: AclsScreen, menu: Menu, circuitSetup: CircuitSetup, records: Records, briefing: Briefing, play: Play, results: Results, debrief: Debrief, stationDone: StationDone, circuitResult: CircuitResult, account: Account, certificate: CertificateScreen };

// If 3D fails, every scenario can still be played with the buttons.
class Safe extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p className="nogl">3D could not start on this device. The buttons still work.</p> : this.props.children; }
}

export default function App() {
  const screen = useGame((g) => g.screen);
  const hasSim = useGame((g) => Boolean(g.sim));
  const inCircuit = useGame((g) => Boolean(g.circuit) && g.screen !== "circuitResult");
  useEffect(() => { checkAccount(); }, []);
  useEffect(listenForSound, []);
  useEffect(keepPage, []);
  useEffect(() => { const id = setInterval(step, 33); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (!inCircuit) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [inCircuit]);
  const Screen = SCREENS[screen];
  return (
    <>
      {hasSim && <div className="world"><Safe><Suspense fallback={<p className="nogl">Loading the room...</p>}><World /></Suspense></Safe></div>}
      <Screen />
    </>
  );
}

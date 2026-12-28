import { ArrowRight, ChevronLeft, CircleCheck, Monitor, RotateCw, Smartphone } from "lucide-react";
import { useState } from "react";
import type { Checks } from "./probe";
import { Frame } from "./frame";
import { Crew } from "./crew";

export function Welcome({checks,open,busy,message}:{checks:Checks;open:()=>void;busy:boolean;message:string}) {
  const [details,show]=useState(false);
  return <Frame>
    {details || !checks.ok ? <section className="tv-stage">
      <div>
        <h1>{checks.ok ? <>TV <span>check.</span></> : <>Use a <span>laptop.</span></>}</h1>
        <p>{checks.ok ? "The graphics check passed. Game speed depends on this TV’s hardware." :
          "This browser can’t run Arcade’s 3D games. Connect a laptop by HDMI and open this same page on it."}</p>
        <button className="tv-primary" autoFocus data-back onClick={()=>checks.ok?show(false):location.reload()}>
          {checks.ok?<><ChevronLeft/>Back</>:<><RotateCw/>Check again</>}
        </button>
      </div>
      <div className="tv-checks">
        <div><Monitor/> 3D graphics <strong>{checks.graphics?"Passed":"Unavailable"}</strong></div>
        <div>Browser features <strong>{checks.browser?"Ready":"Update needed"}</strong></div>
        <div>Phone support <strong>{checks.rtc?"Direct + relay":checks.socket?"Relay":"HTTP fallback"}</strong></div>
        <div>Resume on reload <strong>{checks.storage?"Available":"Unavailable"}</strong></div>
        <p>{navigator.userAgent}</p>
      </div>
    </section> : <section className="tv-stage">
      <div>
        <h1>Big screen.<br/><span>Tiny remotes.</span></h1>
        <p>Open a room, then scan the code with your phone. Play solo or bring up to three friends.</p>
        <div className="tv-actions">
          <button className="tv-primary" autoFocus disabled={busy} onClick={open}>{busy?"Opening…":"Open TV room"} <ArrowRight/></button>
          <button disabled={busy} onClick={()=>show(true)}>TV check</button>
        </div>
        {message && <p role="alert">{message}</p>}
      </div>
      <Crew/>
    </section>}
    <div className="tv-status">{checks.ok?<><CircleCheck/>Graphics check passed</>:<><Smartphone/>Keep using your phones as controllers with HDMI.</>}</div>
  </Frame>;
}

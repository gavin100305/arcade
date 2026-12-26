import { Pencil } from "lucide-react";
import { useState } from "react";
import { validName } from "../profile/guest";
import "./room-name.css";

export function RoomName({ name, busy, save, cancel }: {
  name:string; busy:boolean; save:(value:string)=>Promise<boolean | undefined>; cancel?:()=>void;
}) {
  const [editing, edit] = useState(!!cancel);
  const [draft, setDraft] = useState(name);
  function close() {
    if (cancel) cancel();
    else edit(false);
  }
  if (!editing) return <button className="rename-open" disabled={busy}
    onClick={() => { setDraft(name); edit(true); }}><Pencil size={14}/>Edit name</button>;
  return <form className="room-name" onSubmit={async event => {
    event.preventDefault();
    if (!busy && validName(draft) && (draft.trim()===name || await save(draft.trim()))) close();
  }}>
    <label>Room name<input autoComplete="nickname" value={draft} maxLength={48} disabled={busy}
      onFocus={e=>e.target.select()} onChange={e=>setDraft(e.target.value)} aria-invalid={!validName(draft)}/></label>
    <p>{validName(draft) ? "Only changes your name in this room." : "Use 1–24 characters on one line."}</p>
    <div><button type="button" disabled={busy} onClick={close}>Cancel</button>
    <button type="submit" disabled={busy || !validName(draft)}>Save name</button></div>
  </form>;
}

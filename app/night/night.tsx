import { Rooms } from "./rooms";
import "./night.css";
import { Pocket } from "./pocket";

export function Night({ phone }: { phone: boolean }) {
  return <div className="night">
    <Pocket phone={phone} />
    <Rooms />
  </div>;
}

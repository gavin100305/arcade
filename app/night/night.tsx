import { Finish } from "./finish";
import { Locker } from "./locker";
import { Reel } from "./reel";
import { Rooms } from "./rooms";
import "./night.css";
import { Pocket } from "./pocket";

export function Night({ phone }: { phone: boolean }) {
  return <div className="night">
    <Pocket phone={phone} />
    <Rooms />
    <Reel phone={phone} />
    <Locker phone={phone} />
    <Finish phone={phone} />
  </div>;
}

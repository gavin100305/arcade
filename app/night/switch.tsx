export function Switch({ label, items, index, select }: {
  label: string;
  items: readonly string[];
  index: number;
  select: (next: number) => void;
}) {
  return <div className="night-switch" role="group" aria-label={label}>
    {items.map((item, i) => <button type="button" key={item} aria-pressed={i === index}
      onClick={() => select(i)}>{item}</button>)}
  </div>;
}

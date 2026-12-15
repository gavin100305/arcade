export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-3xl">
        <h1 className="text-[clamp(3rem,14vw,8rem)] font-black leading-none tracking-[-0.05em] [font-stretch:112%]">
          Arcade<span aria-hidden="true" className="text-primary">.</span>
        </h1>
        <p className="mt-6 max-w-lg text-xl leading-relaxed text-muted-foreground sm:text-2xl">
          Play together on one screen. Use your phone as the controller.
        </p>
        <p className="mt-10 border-t border-border pt-5 text-sm font-medium text-accent">
          First game in development
        </p>
      </div>
    </main>
  );
}

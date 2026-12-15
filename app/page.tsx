export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-3xl">
        <h1 className="text-[clamp(4rem,15vw,10rem)] font-black leading-none tracking-[-0.075em]">
          Arcade<span aria-hidden="true" className="text-lime-300">.</span>
        </h1>
        <p className="mt-6 max-w-lg text-xl leading-relaxed text-neutral-300 sm:text-2xl">
          Play together on one screen. Use your phone as the controller.
        </p>
        <p className="mt-10 border-t border-neutral-700 pt-5 text-sm font-medium text-lime-300">
          First game in development
        </p>
      </div>
    </main>
  );
}

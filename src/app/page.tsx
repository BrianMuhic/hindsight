import { Game } from "@/components/Game";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-9 text-center">
        <h1 className="font-serif text-[2.5rem] leading-none tracking-tight text-ink sm:text-5xl">
          Hindsight
        </h1>
        <p className="smallcaps mt-2.5 text-ink-faint">Guess the year. Bet on yourself.</p>
      </header>

      <div className="flex-1">
        <Game />
      </div>
    </main>
  );
}

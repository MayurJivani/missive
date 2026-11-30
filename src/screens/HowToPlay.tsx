import { CARDS, ORDER, TOKENS_TO_WIN } from '../../shared/cards.ts';
import { Card } from '../ui/Card.tsx';
import { BookPage } from '../ui/chrome.tsx';
import { Flourish } from '../ui/ornaments.tsx';

const H = ({ children }: { children: string }) => <h2 className="font-display text-3xl text-ink mt-10 mb-2">{children}</h2>;

export function HowToPlay() {
  return (
    <BookPage title="How to play" sub="the rules of the court">
      <div className="max-w-[64ch] mx-auto text-ink text-[1.05rem]">
        <p className="first-letter:font-display first-letter:text-6xl first-letter:float-left first-letter:mr-2 first-letter:leading-[.8] first-letter:text-rose-deep">
          The Princess has locked herself away, and you want your love letter in her hands. You cannot walk up to the
          tower yourself, so you pass the letter through the people around her. Whoever holds the letter closest to the
          Princess when the round ends, or is the last suitor still in the round, wins a token of her affection.
        </p>

        <H>Setting up a round</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>The twenty-one cards are shuffled. One is set aside face down without anyone seeing it.</li>
          <li>With two players, three more are set aside face up for everyone to see.</li>
          <li>Each player is dealt one card. Keep it secret.</li>
        </ul>

        <H>On your turn</H>
        <ol className="list-decimal pl-5 space-y-1">
          <li>Draw a card, so you hold two.</li>
          <li>Play one of them face up in front of you, and do what it says.</li>
          <li>Play passes to the next player still in the round.</li>
        </ol>
        <p className="mt-2">Every card you play stays face up, so the whole table can see your history. That history matters at the end.</p>

        <H>Protection and choices</H>
        <p>A player protected by the Handmaid cannot be chosen by anyone until their next turn. If every other player is protected, a card that needs another player is played with no effect. The Prince may always choose you.</p>

        <H>The Countess</H>
        <p>If you hold the Countess together with the King or a Prince, you must play the Countess. You may also play her any other time, which makes her a handy bluff.</p>

        <H>The end of a round</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>If only one player is left in the round, they win it.</li>
          <li>If the deck runs out, everyone still in reveals their card. The highest value wins.</li>
          <li>On a tie, every tied player wins the round.</li>
          <li>If exactly one player still in the round played or discarded a Spy, they gain one extra token, even if they also won.</li>
          <li>Every winner takes a token of affection and the next round begins, with a winner going first.</li>
        </ul>

        <H>Winning the match</H>
        <p>The first player to collect enough tokens wins the Princess's heart: {TOKENS_TO_WIN[2]} with two players, {TOKENS_TO_WIN[3]} with three, {TOKENS_TO_WIN[4]} with four, {TOKENS_TO_WIN[5]} with five or six. Several players can win at once.</p>

        <Flourish className="w-48 mx-auto mt-10 text-lavender-deep" />
        <H>The twenty-one cards</H>
      </div>
      <ul className="mt-4 grid gap-5 max-w-3xl mx-auto">
        {ORDER.map((c) => (
          <li key={c} className="grid grid-cols-[auto_1fr] gap-4 items-center">
            <Card card={c} width={88} />
            <div className="text-ink">
              <p className="font-display text-2xl">{CARDS[c].value} · {CARDS[c].title} <span className="font-label text-sm text-ink/60">×{CARDS[c].count}</span></p>
              <p>{CARDS[c].text}</p>
            </div>
          </li>
        ))}
      </ul>
    </BookPage>
  );
}

import { BookPage } from '../ui/chrome.tsx';

export function Credits() {
  return (
    <BookPage title="Credits" sub="with gratitude">
      <div className="max-w-[60ch] mx-auto text-ink space-y-4 text-[1.05rem]">
        <p>
          <strong>Love Letter</strong> was designed by Seiji Kanai and first published in 2012. This is an unofficial,
          non-commercial fan edition made to play with friends online. The rules, card names and values are the
          original game's. If you enjoy it, buy the printed game: it is better at a real table.
        </p>
        <p>The illustrations, card frames, ornaments and this edition's court (Susannah, Brother Tomas, Baron Talus and the rest) are original to this edition and drawn by hand as vector art.</p>
        <p>Every sound and the music box are synthesised live in your browser. There are no recorded samples.</p>
        <p>Type: IM Fell English (Igino Marini), Alegreya and Alegreya SC (Juan Pablo del Peral, Huerta Tipográfica), Pinyon Script (Nicole Fally). All under the SIL Open Font License.</p>
        <p>Built with React, Motion, Socket.IO and Express by Futile Studio.</p>
      </div>
    </BookPage>
  );
}

/**
 * What Parrot, the EnglishKu mascot, says. Short, warm lines in Indonesian for the bubble, plus an
 * optional short English phrase Parrot speaks aloud only when the child taps it.
 */

export type MascotMood = 'idle' | 'happy' | 'cheer' | 'think';

export type MascotLine = {
  text: string;
  mood: MascotMood;
  /** English phrase spoken (text-to-speech) when the child taps Parrot. */
  say?: string;
};

/** Picks one entry, stable for the same seed so a line does not change on every re-render. */
function choose<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(Math.floor(seed)) % items.length]!;
}

export function greeting(hour: number): { id: string; en: string } {
  if (hour < 11) return { id: 'Selamat pagi', en: 'Good morning!' };
  if (hour < 15) return { id: 'Selamat siang', en: 'Good afternoon!' };
  if (hour < 18) return { id: 'Selamat sore', en: 'Good afternoon!' };
  return { id: 'Selamat malam', en: 'Good evening!' };
}

/** Home screen: greets the child and nudges toward today's goal. */
export function homeLine(p: {
  name: string;
  minutes: number;
  goal: number;
  streak: number;
  limited: boolean;
  hour: number;
}): MascotLine {
  const hi = greeting(p.hour);
  if (p.limited)
    return {
      text: `Kamu sudah belajar banyak hari ini, ${p.name}. Istirahat dulu ya!`,
      mood: 'happy',
      say: 'See you tomorrow!',
    };
  if (p.minutes >= p.goal)
    return {
      text: `Target hari ini tercapai! Aku bangga padamu, ${p.name}!`,
      mood: 'cheer',
      say: 'Great job!',
    };
  if (p.minutes > 0)
    return {
      text: `Sedikit lagi! Tinggal ${Math.max(1, p.goal - p.minutes)} menit untuk target hari ini.`,
      mood: 'happy',
      say: 'Keep going!',
    };
  if (p.streak >= 2)
    return {
      text: `${hi.id}, ${p.name}! Sudah ${p.streak} hari berturut-turut. Yuk lanjutkan!`,
      mood: 'cheer',
      say: hi.en,
    };
  return {
    text: `${hi.id}, ${p.name}! Yuk belajar bareng aku hari ini.`,
    mood: 'happy',
    say: hi.en,
  };
}

/** Word cards: one short tip per card. */
export function cardLine(index: number, total: number): MascotLine {
  if (index === 0)
    return {
      text: 'Ketuk tombol suara untuk mendengar cara bacanya ya!',
      mood: 'happy',
      say: "Let's learn!",
    };
  if (index === total - 1)
    return {
      text: 'Kata terakhir! Setelah ini kita main kuis.',
      mood: 'cheer',
      say: 'Almost there!',
    };
  const left = total - index - 1;
  return choose(
    [
      { text: `Bagus! Tinggal ${left} kata lagi.`, mood: 'happy', say: 'Good job!' },
      { text: 'Coba ucapkan kata ini dengan suara keras.', mood: 'think', say: 'Say it with me!' },
      { text: 'Geser kartu ke kiri untuk kata berikutnya.', mood: 'idle', say: 'Next one!' },
    ] satisfies MascotLine[],
    index,
  );
}

/** Quiz and choice games: reacts to the child's answer. */
export function answerLine(
  result: 'correct' | 'retry-correct' | 'wrong',
  seed: number,
): MascotLine {
  if (result === 'correct')
    return choose(
      [
        { text: 'Great! Jawabanmu benar!', mood: 'cheer', say: 'Great!' },
        { text: 'Hebat! Kamu pintar sekali!', mood: 'cheer', say: 'Awesome!' },
        { text: 'Yes! Benar sekali!', mood: 'cheer', say: 'Well done!' },
      ] satisfies MascotLine[],
      seed,
    );
  if (result === 'retry-correct')
    return { text: 'Bagus, kamu berhasil! Terus berlatih ya.', mood: 'happy', say: 'Nice!' };
  return choose(
    [
      { text: 'Hampir! Coba lagi, kamu pasti bisa.', mood: 'think', say: 'Try again!' },
      { text: 'Tidak apa-apa, ayo coba pilihan lain.', mood: 'think', say: 'You can do it!' },
    ] satisfies MascotLine[],
    seed,
  );
}

/** Result screens: celebrates the effort, whatever the score. */
export function resultLine(stars: number): MascotLine {
  if (stars >= 3) return { text: 'Sempurna! Kamu juara!', mood: 'cheer', say: 'You are a star!' };
  if (stars === 2)
    return { text: 'Keren! Sedikit lagi bintang tiga.', mood: 'cheer', say: 'Well done!' };
  return { text: 'Kamu sudah berusaha, itu yang penting!', mood: 'happy', say: 'Good try!' };
}

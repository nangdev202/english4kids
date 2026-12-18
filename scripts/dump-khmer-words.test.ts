// Writes the Khmer meaning of every word in the course, and the lessons' instructions. Used by make_khmer_words_voxcpm.py.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { UNITS } from '../src/data/course';
import { INSTRUCTIONS } from '../src/data/instructions';

it('dumps Khmer word meanings', () => {
  const words = [...new Set([...INSTRUCTIONS, ...UNITS.flatMap((u) => u.words.map((w) => w.km?.trim()).filter(Boolean))])];
  if (process.env.KM_WORDS_OUT) writeFileSync(process.env.KM_WORDS_OUT, JSON.stringify(words));
});

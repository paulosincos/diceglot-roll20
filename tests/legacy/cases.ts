/**
 * Which cases of the net are of this package (decision DR10). The generators still make the ones of the other notations,
 * because the random numbers of one case follow the ones of the case before it, and so do the recorded answers. A frozen file.
 */
import type { Case } from './compare.ts';

/** The cases of the Roll20 notation. A formula that calls `wild` is left out: what that function gives is for diceglot. */
export const ofRoll20 = (cases: readonly Case[]): Case[] => cases.filter(({ notation, formula }) => notation === 'roll20' && !/\bwild\s*\(/i.test(formula));

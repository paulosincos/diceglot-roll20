# Compromises

The decisions that a limit held back: a file that does not change, a safeguard or the compatibility. They are here to be looked at again, when the limit goes. The ones of the engine are in the [docs of diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/compromises.md).

### CR1. With `!p`, a die that was rolled again is worth 1 less, and it did not explode

- **We wanted:** `1d6r1!p`, with a 1 and then a 4, to be 4: a reroll is not an explosion. With `!!`, it is so.
- **What stopped it:** the parity (S41) and the recorded answers (S11), which have 18 formulas with the other total. Nobody checked what the reference does now.
- **What we did:** the page of the notation says it.
- **To change it:** look at what the reference does. If it gives 4, it is a fix of parity, in the engine and in the recorded answers.
- **Status:** open

### CR2. Dice in a comment have a note, and are not refused

- **We wanted:** `1d8 slashing + 2d6` to be an error. The `2d6` is taken as a comment and is not rolled, so the total is wrong.
- **What stopped it:** such a formula rolls today, and a comment may have dice or a number in it on purpose. To refuse it is a major version. Two of the recorded rolls have such a text too (S11).
- **What we did:** the roll goes on, with a note in `outcome.notes` (DR15). A program has to show it.
- **To change it:** refuse it in the next major version, if the note is not enough.
- **Status:** open

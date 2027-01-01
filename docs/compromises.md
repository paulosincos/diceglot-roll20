# Compromises

The decisions that a limit held back: a file that does not change, a safeguard or the compatibility. They are here to be looked at again, when the limit goes. The ones of the engine are in the [docs of diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/compromises.md).

### CR1. With `!p`, a die that was rolled again is worth 1 less, and it did not explode

- **We wanted:** `1d6r1!p`, with a 1 and then a 4, to be 4: a reroll is not an explosion. With `!!`, it is so.
- **What stopped it:** the parity (S41) and the recorded answers (S11), which have 18 formulas with the other total. Nobody checked what the reference does now.
- **What we did:** the page of the notation says it.
- **To change it:** look at what the reference does. If it gives 4, it is a fix of parity, in the engine and in the recorded answers.
- **Status:** open

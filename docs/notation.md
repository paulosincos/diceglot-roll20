# The Roll20 notation

This notation is compatible with the formulas that the Roll20 tabletop documents in its [Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference) (see [parity](#parity-with-roll20)): every formula the reference documents gives the same total, the same kept dice and the same highlight here. What is only ours is marked **extension**.

You do not need to program to read this page. The first part says what the formulas do, in plain words. The last parts, [Grammar](#grammar-for-developers) and [Parity with Roll20](#parity-with-roll20), are for developers. What the engine does for every notation (limits, highlight, average, breakdown) is on the [notations page of diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/notations/index.md). The "Try it" links open its playground.

This is an independent project, not affiliated with, endorsed by or sponsored by Roll20, or by the owners of Savage Worlds, Call of Cthulhu or Vampire: The Masquerade. These names are trademarks of their respective owners, and are used here only to say which notation this is, and which games a function is for.

## In short, for players

| Formula | What it does | Try it |
| --- | --- | --- |
| `1d20+5` | rolls one 20-sided die and adds 5 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWQyMCs1&n=roll20) |
| `4d6kh3` | rolls four 6-sided dice and keeps the three highest | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ2a2gz&n=roll20) |
| `2d20kl1` | rolls two d20 and keeps the lowest (disadvantage) | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MmQyMGtsMQ&n=roll20) |
| `3d6!` | the highest face gives one more die ("explodes") | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=M2Q2IQ&n=roll20) |
| `6d10>=8` | counts how many dice show 8 or more (successes) | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NmQxMD49OA&n=roll20) |
| `4dF` | four Fate dice, each -1, 0 or +1 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGRG&n=roll20) |
| `{3d6, 2d8}kh1` | rolls both and keeps the group with the higher total | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ezNkNiwgMmQ4fWtoMQ&n=roll20) |
| `1d20+5 to hit` | the text after the formula is a comment; one with a piece of a roll in it, such as `1d8 slashing + 2d6`, gives a note | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWQyMCs1IHRvIGhpdA&n=roll20) |

The rest of the page explains each part in detail.

## Dice

| Written | Meaning | Try it |
| --- | --- | --- |
| `NdX`, `dX` | N dice of X faces; without N, one die | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=M2Q4&n=roll20) |
| `Nd%` | the same as `Nd100` (**extension**) | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MmQl&n=roll20) |
| `NdF` | Fate dice: -1, 0 or 1 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGRG&n=roll20) |
| `(N+Y)dX`, `Nd(X+Y)` | count and faces that are calculated, rounded as `round` does | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=KDErMilkKDQrMik&n=roll20) |

- With a count of 0 or less, no die is rolled and the sum is 0. Roll20 uses `0d0` to turn a fixed number into a roll: `{1d8, 4 + 0d0}kh1`.
- Written directly, the count must be a whole number: `1.5d6` is an error.
- The faces must be 1 or more, unless the count is a written 0, as in `0d0`. With a count that is calculated, `(1-1)d0` is an error.

### The d66 dice in each notation

The names look alike, but the notations read them differently. `Dice Roller` is the notation of the Obsidian plugin, [in diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md).

| Formula | Roll20 | Dice Roller | Try it |
| --- | --- | --- | --- |
| `d66` | a die with 66 faces | a die with 66 faces | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ZDY2&n=roll20) |
| `d66%` | not read: `%` is the remainder of a division and needs a number after it; suggests the Dice Roller | a digit die: one d6 for the tens and one for the units (`[5, 4]` is 54), from 11 to 66 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ZDY2JQ&n=roll20) |
| `d606%` | not read | a digit die with three digits: the 0 is always 0 and draws nothing, so it takes two draws | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ZDYwNiU&n=roll20) |

```ts
import { obsidiandiceroller, rollTotal } from 'diceglot';
import { roll20 } from 'diceglot-roll20';

rollTotal('1d66', { notation: roll20, average: true }); // → 33.5
rollTotal('1d66', { notation: obsidiandiceroller, average: true }); // → 33.5
rollTotal('1d66%', { notation: obsidiandiceroller, average: true }); // → 38.5
```

### Targets on a Fate die

Roll20 uses two numberings, and so do we:

- **In `!`, `!!`, `!p`, `r` and `ro`**, the target is the **number of the face**, from 1 to 3: 1 is the -1, 2 is the 0 and 3 is the +1. So `4dFr1` rerolls the **-1**, `4dFr3` rerolls the +1, and `4dFr0` rerolls nothing. Without a target, the general rule holds: `r` looks at the lowest face (-1) and `!` at the highest (+1).
- **In `>`, `<`, `=`, `f`, `cs`, `cf`, `m` and `mt`**, the target is the **value**, from -1 to 1: `4dF>0` counts the 0 and the +1. A negative target (`4dF>-1`) is an error; Roll20 cuts the formula there.

## Dice modifiers

A modifier is a short code after a die that changes what happens: `4d6kh3`, `3d6!`, `6d10>=8`. It is written **stuck** to the die, with no space.

The order of application is fixed, **no matter the order they were written in**:

1. **Explosion and reroll**, one die at a time, until the end of the chain:
   1. draws a face;
   2. if it explodes, the die stays and an extra one is drawn (back to step 1). **The explosion beats the reroll:** in `3d3!r3`, the 3 explodes and is not rerolled;
   3. if it does not explode but falls on a target of `r` or `ro`, it is replaced by another draw (back to step 1);
   4. otherwise, the die stays and the chain ends.
2. **`cs`/`cf`**, by the final value of the die.
3. **Keep** (`k`, `kh`, `kl`) and, among the kept ones, **drop** (`d`, `dl`, `dh`). `4d6d1kh3` and `4d6kh3d1` are the same: two dice are left.
4. **Successes, failures or `m`/`mt`**, only on the kept dice.
5. **Sorting**, only in the display.

| Modifier | Effect | Default without a target | Try it |
| --- | --- | --- | --- |
| `!` | rolls one more, independent die while the target repeats | highest face | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=M2Q2IQ&n=roll20) |
| `!!` | the same, but adds everything on the same die | highest face | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=M2Q2ISE&n=roll20) |
| `!p` | like `!`, with -1 on every draw of the chain after the first | highest face | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=M2Q2IXA&n=roll20) |
| `r` | rerolls until it leaves the target; it can repeat (`r1r3`) | lowest face | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ2cjE&n=roll20) |
| `ro` | rerolls at most once per written die, counting its whole chain | lowest face | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ2cm8x&n=roll20) |
| `k`/`kh`, `kl` | keeps the N highest or lowest | N = 1 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ2a2wy&n=roll20) |
| `d`/`dl`, `dh` | drops the N lowest or highest | N = 1 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ2ZGwx&n=roll20) |
| `>N`, `<N`, `=N` | counts successes instead of the sum | none | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NmQxMD43&n=roll20) |
| `fN` | each failure takes away one success | target required | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NmQxMD43ZjE&n=roll20) |
| `cs`, `cf` | display critical; does not change the total; can repeat | target required | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWQyMGNzPjE4&n=roll20) |
| `s`/`sa`, `sd` | ascending or descending order | none | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NWQ2c2Q&n=roll20) |
| `mN` | marks the values that appear N times or more; does not change the total | N = 2 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NWQ2bQ&n=roll20) |
| `mtN` | the total becomes the number of **different values** that appear N times or more | N = 2 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NWQ2bXQ&n=roll20) |

- **With `!!`**, the face that decides the reroll is the last one, and the whole die is rolled again: in `1d4!!r1`, a 4 and then a 1 starts again from zero.
- **Explosion and reroll** look at the natural face, without the -1 of `!p`. The next steps look at the final value.
- **With `!p` and a reroll,** the -1 is also on the die that was rolled again: `1d6r1!p` with a 1 and then a 4 is 3 ([compromise CR1](compromises.md)).
- **Explosion, success, sorting and `m`/`mt`** can only appear once per die (`repeatedModifier`). The explosion counts as one among `!`, `!!` and `!p`.
- **Many `k` or many `d`** on the same die (`4d6dh1dl1`) are an **extension**. They apply in the order they were written, and the keep ones always come before the drop ones.
- **A condition on `m` and `mt`** applies to the repeated value. In `5d6mt3>4`, it counts a value that appears 3 times and is 4 or more.
- **Without a condition, `m` and `mt` ignore negative values,** which only exist on the Fate die. `4dFmt` with -1, -1, +1 and +1 gives 1. With a condition, only it counts: `4dFmt2<0` counts the -1.
- **Keeping more dice than there are** keeps all of them, and **dropping more than there are** drops all of them. `kh0` drops all, and `d0` drops none.
- **Decimal targets** (`3d6>2.5`) are an **extension**.
- **`f` far from the success** (`3d6>2dh1f1`) is an **extension**. Without a success before it, `f` is an error.
- **Sorting** includes the dropped dice.
- **A success with `mt`:** the total is the one of `mt`.
- **A die that is a success and a failure** counts in both: the effect is zero.
- **With `!`, each extra die is independent** for keeping, dropping and counting. With `!!`, there is only one die.
- **A tie when keeping or dropping:** the first one from the left is chosen, whether to stay or to leave. In `2d6kh1` with two 4s, the first stays; in `2d6dl1`, the first leaves. Only the mark changes, never the total.
- **A rolled target** is rolled once per written die, and not for each face. The targets of explosion, reroll, `cs` and `cf` are rolled before the dice; those of success, failure and `m`/`mt`, after.

The general rules for a target:

- **`>` and `<` are inclusive**, as in Roll20. `>=` and `<=` are synonyms (**extension**).
- **Without an operator, the target is "equal to":** `!3`, `r1`, `cs20`. In `m`/`mt`, a number without an operator is the number of equal ones.
- **After a target, `d` is always a drop:** `5d6!3d1` explodes on 3 and drops the lowest, and `5d6>1d6` drops 6 dice. A rolled target (**extension**) goes in parentheses: `5d6>(1d6)`.

## Groups

A group joins rolls to keep, drop or count them. Without a modifier, it adds.

| Content | What the modifiers act on |
| --- | --- |
| many expressions, `{3d8+1d6, 2d12+4}` | the total of each expression |
| an expression that produces a list | each result of the list |
| an expression with dice or groups, `{3d8+2d6}k3` | each die, and each inner group as a single piece |
| an expression with no dice of its own, `{max(1d8, 1d6)+2}` | its total, only to count. Keep and drop have no effect: `{5}d1` is 5. |

`{3d8+1d6, 2d12+4}kh1`: [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ezNkOCsxZDYsIDJkMTIrNH1raDE&n=roll20)

In a single expression with dice:

- **Keep and drop** compare the dice of all the terms, by the face, without the calculation around them. Then the calculation is done again with only the ones that stayed: `{2d6+3}kh1`, `{3d6*2}kh1`, `{2d4+1d4*2}k1`.
- **Counting** does the calculation **for each die**, as if it were the only one in the term, and compares the result with the target. `{2d12+4}>15` counts the dice with 11 or more, and `{10-3d6}>5`, the ones with 5 or less. Any calculation works, including `floor`, `ceil`, `round` and `abs`: `{floor(3d6/2)}>2`.
- **Counting needs a single term with dice or groups.** `{3d6+2d4}>4` gives `groupShape`, and Roll20 also refuses it. Separate them with a comma or count on each die.
- **Keep first, count after:** `{3d6+1}k2>4` counts only among the two kept ones.
- **A count inside the group** is redone when keeping (`{3d6>3}kh1`) and replaced by the outer one when counting (`{3d6>3}>1` counts the dice with 1 or more).

**A group inside a group.** In a group of one expression, an inner group is **a single piece**, worth its total:

| Formula | Dice | Result | Try it |
| --- | --- | --- | --- |
| `{{1d6+1d8}}kh1` | 3 and 5 | 8: there is one piece, and it stays | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=e3sxZDYrMWQ4fX1raDE&n=roll20) |
| `{{2d6}k1+2d4}kh2` | 2, 5 and 3, 1 | 8: the pieces are worth 5, 3 and 1 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=e3syZDZ9azErMmQ0fWtoMg&n=roll20) |
| `{{2d6}k1+2d4}d1` | 2, 3 and 4, 4 | 8: the pieces are worth 3, 4 and 4, and the inner group leaves | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=e3syZDZ9azErMmQ0fWQx&n=roll20) |
| `{{1d6,1d6}+3}d1` | 3, 6 | 3: the whole group leaves, and the +3 stays | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=e3sxZDYsMWQ2fSszfWQx&n=roll20) |

- A piece that leaves is worth 0 in the calculation, and all its dice are dropped.
- **Parentheses and `floor`, `ceil`, `round`, `abs` do not make a piece:** in `{(2d6)+2d4}kh2` there are four loose dice.
- **Counting on an inner group** (`{{3d6}k2+1}>4`) is an **extension**, and compares its total. The result is 1 or 0.
- In a group with a **comma** nothing changes: each expression is worth its total.

**Extensions:** mixing a number and a die (`{1d6, 5}kh1`) or a count and a sum (`{3d6>3, 2d8}`), which Roll20 refuses.

## Lists of results

**Extension.** An expression can produce many results. The list stays open for the rest of the formula, and each operation applies to each result. At the end, the roll has N results, unless an aggregator reduces them.

```
wild(3d4!, 1d6!)          →  3, 2, 5
wild(3d4!, 1d6!)+2        →  5, 4, 7       the +2 applies to each one
{wild(3d4!, 1d6!)+2}kh1   →  7             the group reduces it to one
{wild(3d4!, 1d6!)+2}>4    →  3             how many were 4 or more
```

`wild(3d4!, 1d6!)+2`: [Try it](https://paulosincos.github.io/diceglot/#v=1&f=d2lsZCgzZDQhLCAxZDYhKSsy&n=roll20)

1. **A list with a number:** the calculation applies to each result, in both directions.
2. **Each written die is rolled once.** In `repeat(3, 1d6)+1d4`, the same `1d4` is added to the three. To roll one per result, write `repeat(3, 1d6+1d4)`.
3. **A list with a list:** of the same size, they combine pair by pair; of different sizes, `listSizes`.
4. **`floor`, `ceil`, `round`, `abs` and the sign `-`** apply to each result.
5. **Aggregators:** any group `{...}`, `max` and `min`. A group with many elements opens the lists it gets and treats each result as an element.
6. **There is no list inside a list.** `repeat(2, each(2d6))` gives four results.
7. **A list of a single result is a number.** So the same formula works for one attack or many.
8. **Where only a number fits** (count, faces, target), a list gives `listHere`.
9. **Limit:** 100 results.

## Tables

**Extension.** `[[Note#Section]]` draws a row from a table of a note, and is worth the drawn cell. Which tables exist is up to the program that uses diceglot (see the [names and tables guide](https://github.com/paulosincos/diceglot/blob/main/docs/guides/names-and-tables.md)).

| Formula | Result | Try it |
| --- | --- | --- |
| `1d6+[[Weapons#Damage]]` | adds the drawn value | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWQ2K1tbV2VhcG9ucyNEYW1hZ2VdXQ&n=roll20) |
| `[[Weapons#Damage\|2]]*2` | uses the second column | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1tXZWFwb25zI0RhbWFnZXwyXV0qMg&n=roll20) |
| `repeat(3, [[Treasure]])` | three drawn rows, each one a result | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=cmVwZWF0KDMsIFtbVHJlYXN1cmVdXSk&n=roll20) |
| `[[#Encounters]]+1` | without the note: the program decides where to look | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1sjRW5jb3VudGVyc11dKzE&n=roll20) |

### How it is read

- **A table is only** a `[[...]]` closed with `]]`, with text without brackets that [is not an inline roll](#inline-rolls), in the place of a value. Before reading a label, the parser checks if there is a table or a roll there, before and after a value. A label can come before or after it: `[[A]][Name]` and `[Name][[A]]`.
- **`[[fire] 1d6` and `1d6 [[fire]` are still labels,** as in Roll20, because the second `]` is missing.
- **After a value** (`1d6 [[Weapons]]`, `1d6[[Weapons]]`, `1d6 [[2d6]]`), it is `unexpected` at the position of the `[`: an operator is missing. Roll20 ignores the table silently.
- **The column** comes after the `|`, inside the link, and is a whole number from 1 up. Anything else (`0`, `x`, empty, `1.5`, `2|3`) or a link with no note and no section (`[[#]]`, `[[|2]]`) gives `tableShape`, with the text inside the brackets. The spaces around the link and the column do not count.

### What a cell is worth

1. **A number** (`5`, `-2`, `1.5`): the number. A number with more than 9 integer digits, or with a unit (`5 gp`), is text.
2. **A code that rolls,** when the program gives its formula in `formula`, with the notation: it is worth that formula. It is the only case where the cell may be of another notation.
3. **A Roll20 formula:** the whole cell is read with no text left over, has at least one die, one table or one function, and all its names are known. `2d6+3` is a formula. `Sword`, `attack`, `2d6 goblins` and `2d6+strength` (with `strength` unknown) are not.
4. **Anything else is text.** It is worth itself alone, in `repeat` and in a saved formula used alone. In a calculation, in a group, in `max` or in `min`, it gives `notNumber`.

- **A formula in the cell** behaves like a saved formula: its dice go into the formula, it counts in the limit of names inside names and in the one of saved formulas used in a roll, and it shows in parentheses if it is a calculation. The highlight is the one of its dice.
- **An error inside it** comes as `tableCell`, with the name of the table and the error. When the cell leads to another, the table where the error happened is the one that counts.
- **A cell that mentions an unknown name is text,** and so is a formula of only a name (`attack`).
- **The names and the links of the cell** are looked up like the ones of the formula: by the same `resolve` and the same `table`.
- **Breakdown:** the `[[...]]` is replaced by the number, by the breakdown of the formula or by the text.
- **Drawing the row** uses a `random`, and counts as a die of the limit of 10,000.
- **With `average`,** it gives `averageTable`.

## Inline rolls

`[[2d6]]` rolls the formula inside and is worth the total, as a ready number. It is the embedded roll of the Roll20 reference, which can also be the count of the dice: `[[1d4]]d8`.

| Formula | Dice | Result | Try it |
| --- | --- | --- | --- |
| `[[3d6]]` | 3, 4, 5 | 12, breakdown `([3, 4, 5])` | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1szZDZdXQ&n=roll20) |
| `[[5+3]]` | | 8, breakdown `(5+3)` | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1s1KzNdXQ&n=roll20) |
| `[[2d6]]+3` | 3, 4 | 10, breakdown `([3, 4])+3` | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1syZDZdXSsz&n=roll20) |
| `[[1d4]]d8` | 3 on the 1d4, then three d8 | the count is 3 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1sxZDRdXWQ4&n=roll20) |
| `[[5]]d6` | 1, 2, 3, 4, 5 | 15: the count is 5 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1s1XV1kNg&n=roll20) |
| `1d[[2d4]]` | 2 and 3 on the d4s | a die of 5 faces | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWRbWzJkNF1d&n=roll20) |
| `4d8>[[2+3]]` | 2, 4, 5, 8 | 2: the target is 5 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=NGQ4PltbMiszXV0&n=roll20) |
| `[[ 4d8>[[2+3]] ]]` | 2, 4, 5, 8 | 2, one inside the other | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=W1sgNGQ4PltbMiszXV0gXV0&n=roll20) |
| `{[[1d8]], 6}kh1` | 3 | 6: the group compares two numbers | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=e1tbMWQ4XV0sIDZ9a2gx&n=roll20) |

### When it is a roll and when it is a table

A closed `[[...]]` is a **roll** when the text inside:

1. has another `[[` inside; or
2. has no `|` and no `#`, is read **whole** as a Roll20 formula, with no text left, and has a die or a function, or is a calculation of only numbers with `+`, `*`, `%` or `**` and at least one operator.

It is also a roll when it is **where no table can be**, and has only numbers and operators: before a `d` (`[[5]]d6`, `[[10/2]]d6`), after it (`1d[[6]]`) and as a target (`3d6>[[5]]`). A program that writes numbers in the place of names makes formulas like these.

All the rest is still a [table](#tables): `[[Weapons]]`, `[[2026-12-16]]`, `[[5]]`, `[[dex]]`, `[[Weapons + Shields]]`, and also `[[-5]]`, `[[1-3]]`, `[[10/12]]`, `[[{1,2}kh1]]` and `[[1d6 fire]]`, where the text inside is not a roll. A `|` or a `#` inside makes it a table: `[[1d6|1]]` is column 1 of the note `1d6`, and that is how a note with that name is read.

- **It is a roll** also when there is a note whose name is already a formula with a die, or a calculation of `+ * % **`: `[[d20]]`, `[[1d6]]`, `[[2d6+3]]`, `[[5+3]]`, `[[2*3]]`, `[[3%2]]`, `[[max(1,2)]]`.
- **The rule is only one.** The package exports `isInlineRoll(text)`, which decides for the text inside, with nothing around it, and `findLinks(text)`, which finds the closed `[[...]]` and says if each one is a roll or a table. A program that passes `functions` or `modifiers` in the options decides with its own.
- **Brackets** are counted until they close: `[[1d6[fire]]]` and `[[ 4d8>[[2+3]] ]]` close at the end. `[[fire] 1d6` and `1d6 [[fire]` are still labels, because they do not close.

### What it is worth

- **The total.** The dice inside are drawn in the order they appear (`[[1d4]]+[[1d6]]` draws the d4 first), and they are **not pieces** of what is around: in `{[[1d8]], 6}kh1` the group compares two numbers.
- **Where it fits:** in the place of a value, of the count, of the faces and of a success target, one inside another. A success target is drawn after the dice, like any other. A list of results inside it gives `listHere`. It does not fit in the `N` of `k` and `d` (`2d6kh[[1d2]]`) nor inside labels.
- **Breakdown:** as a value, the roll shows in parentheses, with the breakdown inside and its labels: `([3, 4])`, `([4][fire])`. As a count, faces or target, the inner one does not show.
- **Highlight:** the dice inside **color** the outer result, as in Roll20: `[[1d20]]+1` with a 20 on the d20 is colored. A dropped die does not count, nor a roll that the outer group or function dropped: `{[[1d20]], 5}kh1` with a 1 on the d20 has no highlight. As a count, faces or target, the inner one does not color.
- **With `average`,** the average inside counts. `[[2d6]]` gives 7, with breakdown `([3.5, 3.5])`.

## Functions

| Function | Origin | Effect | Try it |
| --- | --- | --- | --- |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Roll20 | for each result. `round(2.5)` is 3 and `round(-2.5)` is -2. | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=Zmxvb3IoNy8yKQ&n=roll20) |
| `max(x, ...)`, `min(x, ...)` | extension | the highest or lowest result among all the arguments; on a tie, the first | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=bWF4KDFkOCwgMWQ2KQ&n=roll20) |
| `each(x)` | extension | opens `x` into many results | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=ZWFjaCh7MWQyMCwgMWQxMiwgMWQ4fWtoMik&n=roll20) |
| `repeat(n, x)` | extension | rolls `x` again `n` times (1 to 100), one result at a time | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=cmVwZWF0KDMsIDFkNik&n=roll20) |
| `wild(trait, wild)` | extension | a Savage Worlds test | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=d2lsZCgxZDghLCAxZDYhKSsy&n=roll20) |
| `bonus(n)`, `penalty(n)` | extension | a Call of Cthulhu test, with `n` bonus or penalty dice (1 to 10); since diceglot 2.1.0 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=Ym9udXMoMSk&n=roll20) |
| `hunger(normal, hunger, difficulty)` | extension | a test of Vampire, fifth edition; the difficulty can be left out; since diceglot 2.3.0 | [Try it](https://paulosincos.github.io/diceglot/#v=1&f=aHVuZ2VyKDRkMTA-PTYsIDJkMTA-PTYp&n=roll20) |

### `each(x)`: open into many results

It is the opposite of the group. What counts as a part of `x`:

| `x` | Parts |
| --- | --- |
| a list | the results themselves |
| a group with many elements, with no success count | each **kept** element: `each({1d20, 1d12, 1d8}kh2)` |
| dice, with or without a group, with no bonus | each kept die. A die with `!` or `!p` and its extras are a single part, worth the sum of the kept ones; it only disappears if all were dropped. |
| a value with no dice of its own (number, function, count) | the value itself |
| dice with a bonus, in another calculation or inside `floor`, `ceil`, `round` and `abs`: `each(3d6+2)` | error `notParts`: the bonus goes outside, `each(3d6)+2` |

### `wild(trait, wild)`: Savage Worlds

`wild(3d8!, 1d6!)+2` is an attack with Rate of Fire 3 and a bonus of 2, with three results. `wild(1d8!, 1d6!)+2` is a normal test, with one result.

- **Parts:** each argument is split as in `each`. Each trait die is an attack, and the wild die must be a single die (`oneWildDie`).
- **Result:** with N trait dice, the N highest among the trait dice and the wild die stay. The lowest leaves; on a tie, the first. The order is the one of the dice, with the wild die at the end.
- **Critical failure:** the wild die with a natural 1 **and** more than half of all the dice with one, the wild die included. In `wild(2d8!, 1d6!)`, a 1 on the wild die and on one of the d8 is enough. Exactly half is not. Before diceglot 2.3.0, the half was only of the trait dice. All the results get a failure highlight, and the text gets the note "Critical failure" (`criticalFailure`). The extra dice of explosions do not count.
- **The note shows only once,** even with many tests in the formula (`repeat(3, wild(1d8!, 1d6!))`), and it still shows if the result is dropped later.
- **Wild Card and bonuses go outside the function:** `wild(1d8!, 1d6!)+1d6!+2`. This way, the Wild Card die does not count for the critical failure.
- **Without a critical failure,** the test has no highlight.

### `bonus(n)` and `penalty(n)`: Call of Cthulhu

`bonus(1)` is a d100 with one more die for the tens, and the lowest total stays. In `penalty(1)`, the highest one stays. They need diceglot 2.1.0 or later.

- **100:** it is 00 on the tens and 0 on the units, so `bonus` leaves a 00 out when the units show 0.
- **The breakdown** has the tens, the ones that were dropped too, and the units at the end: `bonus(1)[70d, 40, 3]` is 43.
- **Highlight:** as in `1d100`, only for 100 and 1.
- **`bonus` with no parentheses** is still a name: `1d20+bonus`.

### `hunger(normal, hunger, difficulty)`: Vampire

`hunger(4d10>=6, 2d10>=6)` is a test with four normal dice and two Hunger dice, and `hunger(4d10>=6, 2d10>=6, 3)` is the same with a difficulty of 3. It needs diceglot 2.3.0 or later.

- **Successes:** each die of 6 or more is one. `hunger(4d10, 2d10)` gives the same result, and the `>=6` marks them in the breakdown. It takes only d10 (`onlyD10`), and one of the two can have no dice: `hunger(5d10, 0d10)`.
- **Critical:** each pair of 10, of any of the dice, is worth 4 successes and not 2. The text gets the note "Critical success" (`criticalSuccess`), or "Messy critical" (`messyCritical`) when one of the 10 is on a Hunger die.
- **Failure:** with a 1 on a Hunger die, the text gets the note "Bestial failure" (`bestialFailure`). It fails with fewer successes than the difficulty. With no difficulty, only a roll with no success is known to fail.
- **Highlight:** the one of a success in a critical, the one of a failure in a bestial failure, and the two in a messy critical. Any other test has none.
- **A bonus goes outside the function:** `hunger(4d10, 2d10)+1`.
- **With `average`** it is an error (`noAverage`), as in any success count.
- **`hunger` with no parentheses** is still a name: `1d20+hunger`.

## Free text

After the formula there can be a text, as in Roll20: `1d20+5 Initiative`. It does not change the result and it shows in the breakdown.

`1d20+5 Initiative`: [Try it](https://paulosincos.github.io/diceglot/#v=1&f=MWQyMCs1IEluaXRpYXRpdmU&n=roll20)

- **Where it starts:** after a space, after `,`, `;`, `:` or `.` followed by a space, or after a backslash. The backslash ends the formula even before a sign: `1d20+5 \ +5 bonus`.
- **A name after the formula is also text:** `1d20 dex` is worth `1d20`. To add, write `1d20+dex`.
- **Text that looks like notation is an error** (`textLooksLikeDice`), unless it comes after the backslash. Roll20 silently ignores the `kh3` of `4d6 kh3` and adds the four dice; here the message tells you what to do. The text is refused when it starts, ignoring case, with:
  - `+ - * / % ^ < > = ! { } ] )`, or `(` followed by a number;
  - a number that is not part of a word: `10` is refused, and `2nd` is not;
  - a die (`d4`, `2d6`, `d%`, `dF`);
  - a modifier with a number (`kh3`, `r<2`), or `kh`, `kl`, `dh`, `dl`, `ro` and `mt` alone.
- **In a saved formula,** the text is discarded when it is used by name.

As a regular expression, with the flags `iu`:

```
^(?:[-+*\/%^<>=!{}\])]|\(\s*[\d.]|\.\d|\d+(?:[.,]\d+)?(?![\p{L}\w])|\d*d(?:\d|%|f\b|\()|(?:kh|kl|k|dh|dl|ro|r|cs|cf|f|mt|m)[<>=]*\d|(?:kh|kl|dh|dl|ro|mt)\b)
```

## Grammar, for developers

```
formula     := expr [separator text] END
expr        := term (('+' | '-') term)*
term        := unary (('*' | '/' | '%') unary)*
unary       := ('+' | '-') unary | power
power       := labeled ('**' unary)?                    right associative; -2**2 = -4
labeled     := label* primary label*
label       := '[' [text] ']'
separator   := spaces | [spaces] '\' | (',' | ';' | ':' | '.') spaces
primary     := die | group | call | name | number | table | roll | '(' expr ')'
call        := function '(' [arg (',' arg)*] ')'
group       := '{' arg (',' arg)* '}' groupMod*
arg         := expr
die         := [count] 'd' faces dieMod*
count       := integer | '(' expr ')' | roll
faces       := integer | '%' | 'F' | '(' expr ')' | roll
name        := [A-Za-z_][A-Za-z0-9_]*
function    := name ('.' name)*
number      := digits ['.' digits] | '.' digits
table       := '[[' link ['|' integer] ']]'
link        := [note] ['#' ['^'] section]               without '[', ']' or '|'; the note or the section is required
roll        := '[[' expr ']]'                           which `[[...]]` is a roll and which is a table: see "Inline rolls"

dieMod      := '!' [cp] | '!!' [cp] | '!p' [cp]
             | 'r' [cp] | 'ro' [cp]
             | 'cs' cp | 'cf' cp
             | 's' | 'sa' | 'sd'
             | 'm' [integer] [cpOp] | 'mt' [integer] [cpOp]
             | groupMod
groupMod    := ('k' | 'kh' | 'kl' | 'd' | 'dh' | 'dl') [integer]
             | cpOp                                     success
             | 'f' cp                                   failure, only after a success
cp          := [op] target
cpOp        := op target
op          := '=' | '>' | '<' | '>=' | '<='
target      := number | '(' expr ')' | roll
```

Rules of reading:

- **Spaces** are free between numbers, operators, parentheses, commas and labels. A modifier is **stuck** to the die or the group: `2d6kh1`. Inside a die (`2 d6`), inside a number, or between the modifier and its argument there is no space either.
- **Upper and lower case** make no difference in the `d`, the `F` and the modifiers (`2D6KH1`, `4df`). They do in names and functions.
- **A `d` at the start** is a die when it is followed by a digit, `%`, `(`, an `F` with no letter, digit or `_` after it, or nothing that makes a word. Otherwise it is a name: `dex` is a name and `d20` is a die. A lone `d` gives `missingFaces`.
- **A name followed by `(`** is a function. A saved formula called `max` lives together with `max(...)`.
- **Modifiers** are read longest first: `!!` and `!p` before `!`, `ro` before `r`, `mt` before `m`, `kh` before `k`, `sa`/`sd` before `s`.
- **No modifier beyond the listed ones.** In a group only the ones of `groupMod` work: `{2d6}!` and `{2d6}s` give an error.
- **An `s` followed by `d` is always `sd`:** in `4d6sdl1`, `l1` is left over, which is an error. Write `4d6dl1s`.

## Parity with Roll20

### The rule

1. **Every formula documented by Roll20** works here, with the same total, the same kept dice and the same highlight.
2. **Never a different value, outside the extensions.** If Roll20 gives a value and we do not give the same one, the result here is a clear error, and the written form is in the table of [refusals](#what-roll20-accepts-and-here-is-an-error).
3. **An extension only where Roll20 does not understand the written form:** it refuses the formula or cuts it in the middle and ignores the rest. No extension changes the meaning of something that works there.

Before adding syntax, read what the [reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference) says about the written form, and add an example of our own to [parity-roll20.json](https://github.com/paulosincos/diceglot-roll20/blob/main/tests/fixtures/parity-roll20.json). Every example and every roll here is our own.

### Extensions and why they do not conflict

| Extension | What Roll20 does with the same written form |
| --- | --- |
| `each`, `repeat`, `wild`, `bonus`, `penalty`, `hunger`, `min`, `max` and the future functions | refuses; in the middle of a calculation, cuts before the name |
| names: `dex`, `1d20+dex` | refuses at the start; `1d20+dex` becomes `1d20` |
| `d%`, `1d%` | refuses; cuts at `1` |
| `>=`, `<=` | cuts: `3d6>=3` is worth 3 |
| a table of a note: `[[Weapons]]`, `[[Weapons#Damage\|2]]+1d6`, `repeat(3, [[Treasure]])`, `{[[Weapons]], 1d6}kh1` | refuses |
| a table in the middle of a calculation: `1d6+[[Weapons#Damage]]`, `2d6*[[Weapons]]` | cuts: rolls only the dice at the start |
| an inline roll as faces or target: `1d[[2d4]]`, `4d8>[[2+3]]` | the reference shows only the count, as in `[[1d4]]d8` |
| a rolled target, count or faces: `5d6>(1d6)`, `(1d4)d6` | cuts |
| a decimal target: `3d6>2.5`, `1d20cs>19.5` | cuts |
| a sign at the start: `-1d6`, `+1d6` | cuts: `-1d6` is worth -1 |
| `r` and `ro` on the same die: `4d6r1ro2` | cuts |
| `f` far from the success: `3d6>2dh1f1` | cuts |
| `!!` on a Fate die: `4dF!!` | refuses |
| counting on an inner group: `{{3d6}k2}>4` | refuses |
| an optional N: `4d6kh` | cuts: it is worth 4 |
| many `k` or `d`: `4d6dh1dl1` | refuses |
| many `f`: `3d6>3f1f2` | cuts |
| mixed types: `{1d6, 5}kh1`, `4d6>3+1d6`, `{5}>3` | refuses |
| a sign before parentheses or another sign, a space before `(`: `-(1d6)`, `--1`, `floor (5.5)` | refuses |

"Cuts" means that it rolls only the beginning and silently throws away the rest. That is not a documented feature; it is what happens with an invalid written form.

A name **after a space** is the case that could conflict, because Roll20 documents text there. So `1d20+5 dex` is text here too.

### What Roll20 accepts and here is an error

None of this is documented syntax. These are written forms that Roll20 silently cuts, and the result is almost always a surprise.

| Written | Roll20 | Here |
| --- | --- | --- |
| `1d6 [[Weapons]]`, `1d6[[Weapons]]` | cuts: rolls `1d6` | `unexpected`, at the position of the `[` |
| `4d6 kh3`, `4d6 >3`, `1d20 d4`, `1d20+5 > 10` | ignores what comes after the space | `textLooksLikeDice` |
| `2d6+`, `2d6)`, `2(3)`, `1,5+2`, `2d6u`, `1.5d6`, `3d` | cuts at the point where it stops understanding | the error of each case |
| `1d20 + fire`, with `fire` unknown | rolls only `1d20` | `unknownName` |
| `1d6,a`, `1d6a`, `1d6 {hi}`, `1d6 [x`, `2d6[Fire]kh1` | cuts or ignores the rest | the error of each case |
| `4d6sd1` | sorts and counts the dice equal to 1 | `unknownModifier` |
| `4d6sdl1`, `5d3mt2f1`, `3d6k1.5` | cuts | the error of each case |
| `1d20cs`, with no target | ignores the `cs` | `conditionNumber` |
| a negative target on a Fate die: `4dF>-1`, `4dFr=-1` | cuts | `conditionNumber` |
| `6d4!!3!` (two explosions) | accepts | `repeatedModifier` |
| `1e3` | 1000 | `unexpected` |
| `1d0` | 0 | `noFaces`; the reference itself asks for 1 face or more |
| `1/0`, `5%0`, `(0-1)**0.5`, even in the middle of a calculation: `{1d6/(0*1)}>3` | `Infinity` or `NaN`, and the calculation goes on | `divZero`, `notFinite` |
| an explosion or reroll with no end | stops by itself | `tooManyDice` |

**Two Roll20 defects were not copied,** and they are the only exception to rule 2: `5--2` gives 0 there and 7 here, and `-2**2` gives 0 there and -4 here.

### Out of scope

Features of the virtual tabletop, not of the notation: `?{...}`, `@{...}`, `%{...}`, `#macro`, `&{...}`, `/roll`, `/gmroll` and roll templates.

The `[[...]]` of Roll20 is the inline roll, read here as an [inline roll](#inline-rolls) when the text inside is a formula, and as a [table](#tables) in the other cases. The written form that Roll20 accepts (`[[fire] 1d6`, a label that does not close) still works as in Roll20.

### The color of a dropped die

The rule of the colors comes from the text of the reference, which does not say if a **dropped** die counts. Here it does not: in `2d20kh1` with 17 and 1, there is no highlight.

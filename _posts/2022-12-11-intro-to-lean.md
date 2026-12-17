---
title:  "Introduction to Lean"
description: "A first walk through Lean 3, from checking a function’s type to proving there are infinitely many primes."
date:   2022-12-11
categories: blog
plate: primes
---

Pick a number. Can you find a prime at least that large? Euclid’s argument gives us a way to answer yes, no matter how high you start. I wanted to see how much of that argument I’d have to spell out for a computer.

[Lean](https://leanprover.github.io/theorem_proving_in_lean/) is an open-source proof assistant that started at Microsoft Research. I’m using **Lean 3** here. The short snippets are independent, so try each in a fresh file. The full proof at the end uses mathlib. You can follow along in [my repository](https://github.com/ujjwal-9/theorems).

## What does the computer check?

When we write a proof, we mix words with symbols like $\int$ and $e$. We also skip steps we expect the reader to fill in. A proof assistant needs a way to check every step against its [rules of inference](https://en.wikipedia.org/wiki/List_of_rules_of_inference).

The idea that made Lean click for me is that it can check a proof in much the same way it checks a function. A proposition is a type. A proof is a term of that type.

Lean’s foundation is a form of *dependent type theory* called the Calculus of Constructions, with inductive types and a hierarchy of non-cumulative universes. [The Lean 3 introduction to type theory](https://leanprover.github.io/theorem_proving_in_lean/dependent_type_theory.html) covers the machinery. For now, let’s ask Lean about a few ordinary expressions.

### Start with a name and a type

```lean
constant m : nat        -- m is a natural number
constants b1 b2 : bool  -- declare two constants at once

#check m                -- output: nat
#check b1               -- bool
#check b1 && b2         -- "&&" is boolean and
#check b1 || b2         -- boolean or
```

The commands `constant` and `constants` introduce names. We haven’t said which natural number `m` is, yet Lean already knows enough to answer `#check m`.

### What if we leave out an argument?

```lean
constants m n : nat
constant g : nat → nat → nat
constant g': nat → (nat → nat)   -- has the same type as g!
constant f : nat → nat           -- type the arrow as "\to" or "\r"
constant F : (nat → nat) → nat   -- a "functional"

#check g                         -- ℕ → ℕ → ℕ
#check g m                       -- ℕ → ℕ
#check F f                       -- ℕ
#check g m n                     -- ℕ
```

Compare `#check g m n` with `#check g m`. One gives us a number. The other gives us a function waiting for another number.

That works because Lean reads `nat → nat → nat` as `nat → (nat → nat)`. The arrow groups to the right. Applying the function works in the opposite direction, so `g m n` means `(g m) n`.

Writing a function of several arguments as a chain of single-argument functions is called *currying*. Supplying just the first argument, as in `g m`, is *partial application*.

Try it with addition. What should Lean print for each of these lines?

```lean
def addThree : nat → nat := nat.add 3
#check addThree      -- nat → nat
#eval addThree 4     -- 7
#eval addThree 10    -- 13
```

The first argument stays fixed at 3. Each time we call `addThree`, we supply the second one. The distinction between `#check` and `#eval` matters here. One asks what kind of answer we’ll get. The other computes it.

<figure>
  <img src="/diagrams/essays/partial.svg" width="600" height="292" loading="lazy" alt="The first input, 3, turns nat.add into a function from natural numbers to natural numbers. The second input, 4, gives the number 7.">
  <figcaption>Read down the left to follow the calculation. On the right, each input removes one arrow from the type.</figcaption>
</figure>

### Types can be arguments too

```lean
constants α β : Type
constant F : Type → Type
constant G : Type → Type → Type

#check nat               -- Type
#check bool              -- Type
#check nat → bool        -- Type
#check nat × bool        -- Type
#check α                 -- Type
#check F α               -- Type
#check F nat             -- Type
#check G α               -- Type → Type
#check G α β             -- Type
#check G α nat           -- Type
```

The interesting line here is `#check G α`. We’ve just done partial application again, this time with a type. A practical example is `list`. Give it the type of the elements and you get the type of the whole list.

```lean
constant α : Type

#check list α    -- Type
#check list nat  -- Type
```

What type does `Type` have? Try going up a few levels.

```lean
#check Type     -- Type 1
#check Type 1   -- Type 2
#check Type 2   -- Type 3
```

### Write a function

So far we’ve declared functions without saying what they do. *Lambda abstraction* lets us give a rule for computing the result. For example, $f(x) = x + 5$ becomes `λ x : nat, x + 5`.

Lean 3 accepts both `fun x : α, t` and `λ x : α, t`. If the expression `t` has type `β`, the function has type `α → β`.

```lean
constants α β  : Type
constants a1 a2 : α
constants b1 b2 : β

constant f : α → α
constant g : α → β
constant h : α → β → α
constant p : α → α → bool

#check fun x : α, f x                      -- α → α
#check λ x : α, f x                        -- α → α
#check λ x : α, f (f x)                    -- α → α
#check λ x : α, h x b1                     -- α → α
#check λ y : β, h a1 y                     -- β → α
#check λ x : α, p (f (f x)) (h (f a1) b2)  -- α → bool
#check λ x : α, λ y : β, h (f x) y         -- α → β → α
#check λ (x : α) (y : β), h (f x) y        -- α → β → α
#check λ x y, h (f x) y                    -- α → β → α
```

The simplest example is `λ x : α, x`, the identity function. Sometimes Lean can infer the input type from the body, as in `λ x, g (f x)`. Compare the last two lines above to see what we can leave out.

## Back to the primes

In [Book IX, Proposition 20](https://mathcs.clarku.edu/~djoyce/java/elements/bookIX/propIX20.html), Euclid illustrates the argument with three primes. Take 2, 3 and 5. Their [least common multiple](https://mathcs.clarku.edu/~djoyce/java/elements/bookIX/propIX14.html) is 30. Add one and you get 31, another prime.

<figure>
  <img src="/diagrams/essays/remainder.svg" width="600" height="270" loading="lazy" alt="Each row has 31 dots. There are 15 pairs, 10 triples or 6 groups of five, always with one dot left over.">
  <figcaption>Each of our three primes divides 30 evenly. The extra dot shows why none of them divides 31.</figcaption>
</figure>

What if we get a composite number instead? That’s the part worth pausing over.

Start with any finite list of primes and let $m$ be their least common multiple. Each prime on the list leaves a remainder of one when we divide $m+1$ by it. If $m+1$ is composite, it still [has a prime divisor](https://mathcs.clarku.edu/~djoyce/java/elements/bookVII/propVII31.html). That divisor has to be new.

### A small change for Lean

Instead of carrying a list around, we can start with a bound $N$. Every prime up to $N$ divides $N!$. Take the smallest prime factor $p$ of $N!+1$. If $p$ were below the bound, it would divide both $N!$ and $N!+1$, so it would divide their difference, one. That’s impossible for a prime.

Try $N=5$. This time $5!+1=121$, which is $11 \times 11$. The construction gave us a composite number, but its smallest prime factor, 11, is already past our bound. That’s why I want Lean to look for a factor.

Here’s how the pieces show up in the code. The line `use p` supplies a candidate. The next command, `split`, leaves two things to check. Is it big enough? Is it prime?

```lean
-- Definitions about natural numbers and primes
import data.nat.prime

-- Library on linear arithmatic
import tactic.linarith

-- Define namespace, which is natural numbers in this case
open nat


-- Define theorem or goal to prove
theorem infinitude_of_primes: ∀ N, ∃ p >= N, prime p :=
-- between begin-end block we write tactics
begin
  -- define N to be a natural number as a part of our local hypothesis
  intro N,

  -- Continue with proof as mentioned in link provided in header
  -- let M to be N! + 1 : local definition
  let M := factorial N + 1,

  -- let p be smallest prime factor of M which is not 1
  let p := min_fac M,


  -- define supporting hypothesis pp, p is prime
  have pp : prime p :=
  -- begin proof for supporting p being prime
  begin
    -- minimum factor of a number is prime, but what about if M = 1
    refine min_fac_prime _,
    -- so here we prove M != 1 (or M > 1)
    have : factorial N > 0 := factorial_pos N,
    -- this just automatically takes care of linear arithmatic required for proof
    linarith,
  end,

  -- before this we had existenial statement but now we have condition in p
  use p,

  -- split our goal in  2 subgoals
  split,

  -- proof by contradiction so it should output False
  {by_contradiction,

   /- hypothesis h1, p divides N! + 1 proved by
   min_fac_dvd : ∀ (n : ℕ), n.min_fac ∣ n
   -/
   have h₁ : p ∣ factorial N + 1 := min_fac_dvd M,

   -- hypothesis h2, p divides N!
   have h₂ : p ∣  factorial N :=
   begin
     refine pp.dvd_factorial.mpr _,
     -- proved p <= N, using hypothsis h
     exact le_of_not_ge h,
   end,
   /-
   proved using dvd_add_right with support from local hypothesis h₂ and h₁
   -/
   have h : p ∣ 1 := (nat.dvd_add_right h₂).mp h₁,
   -- prime not dividing one using local hypothesis pp and h
   exact prime.not_dvd_one pp h, },
   -- second part of proof is just our hypothesis pp that we already proved
  {exact pp, },
end
```

I like the last line, `exact pp`. We already proved that $p$ is prime on the way to showing it’s large enough, so Lean lets us use that proof again.

## References

- [Theorem Proving in Lean 3.23.0](https://leanprover.github.io/theorem_proving_in_lean/)
- [Logical Verification 2020–2021](https://lean-forward.github.io/logical-verification/2020/)
- [The Natural Number Game](https://www.ma.imperial.ac.uk/~buzzard/xena/natural_number_game/)
- [Formalizing 100 Theorems, Mario Carneiro](https://www.cs.ru.nl/~freek/100/index.html)
- [Xena | Mathematicians learning Lean by doing.](https://xenaproject.wordpress.com/)
- [The Future of Mathematics? - YouTube](https://www.youtube.com/watch?v=Dp-mQ3HxgDE)

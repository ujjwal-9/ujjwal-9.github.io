---
title:  "Markov decision processes and the limits of what we can see"
date:   2018-12-22
categories: blog
plate: chain
description: "Chess and poker show how much of the past a decision-maker needs to remember."
---

Imagine walking up to a chess game halfway through. Someone gives you the board position, whose turn it is, and the extra details the rules require, like castling rights and repetition history. You have what you need to choose a move.

Now sit down in the middle of a poker hand. You can see your cards, the community cards and the pot. Would you want to know who raised on the previous round?

That’s the question I use to think about **observability**. How much does the latest observation leave out?

## What counts as a state?

A Markov decision process (MDP) describes an agent choosing an action, earning a reward and moving to a new state. The agent can influence the outcome, and chance can play a role too.

You can describe a game in several ways. Is the information complete? Are players competing or cooperating? Can things change while you think? Are outcomes deterministic or random? Observability asks a separate question about what the agent can see right now.

In a fully observable setting, the observation $o_t$ is enough to recover the state $s_t$ at time $t$.

$$
s_t = f(o_t)
$$

In the chess example, each possible game state is an element of a set

$$
S = \{s_1, s_2, \ldots, s_n\}.
$$

To model the game from one player’s perspective, suppose the opponent follows a fixed strategy. If we know the expected return from choosing action $a$ in state $s$ and playing optimally afterward, we can pick the action with the highest value.

$$
\pi^*(s) = \arg\max_a Q^*(s,a)
$$

Here $\pi^*$ is an optimal policy, a rule for choosing a move. The function $Q^*$ scores the choices.

## What the past can still tell us

The **Markov property** says that once we know the current state and action, earlier states add nothing to our prediction of the next state.

$$
P(s_{t+1} \mid s_t,a_t,\ldots,s_1) = P(s_{t+1} \mid s_t,a_t)
$$

The same needn’t hold for observations. Two poker hands might look alike now, yet an earlier bet could change what we think the other player is holding.

$$
P(s_{t+1} \mid o_t,a_t,\ldots,o_1) \ne P(s_{t+1} \mid o_t,a_t)
$$

<figure>
  <img src="/diagrams/essays/hidden-cards.svg" width="600" height="275" loading="lazy" alt="A pair of aces and a seven and a two both appear as the same two face-down cards.">
  <figcaption>Two possible states, one observation. A betting history could help us tell them apart.</figcaption>
</figure>

One way to keep track of that uncertainty is a **belief state**. In a partially observable MDP (POMDP), it assigns a probability to each possible state given the observations and actions so far.

$$
b_t(s) = P(s_t=s \mid o_1,a_1,\ldots,a_{t-1},o_t)
$$

### What does a raise tell us?

Let’s rig the deck for a moment. The dealer flips a fair coin and gives our opponent either two aces or a seven and a two. Before anyone bets, I’d give each hand a 50% chance.

Suppose this player raises three quarters of the time with aces and one quarter of the time with seven and two. How should I change my guess if they raise?

<figure>
  <img src="/diagrams/essays/belief.svg" width="600" height="238" loading="lazy" alt="Of four deals with aces, three are raises. Of four with seven and two, one is a raise. Three of the four raises come from aces.">
  <figcaption>Eight equally weighted possibilities in our toy game. Once we see a raise, only the four orange dots count.</figcaption>
</figure>

I’d now give aces a 75% chance. I can carry that number into the next decision even if the last bet drops off the screen. If the player raised equally often with both hands, I’d still be at 50%. The value of remembering a bet depends on how the opponent plays.

### Is averaging enough?

One tempting rule is to score each action as if we could see the hidden cards, then average those scores using our beliefs.

$$
\pi(b_t) = \arg\max_a \sum_{s \in S} b_t(s) Q^*(s,a)
$$

There’s a catch. The fully observable scores assume we’ll know the state on the next move. If we’ll still be guessing, that shortcut can miss the value of an action that helps us learn something. An [optimal policy for a POMDP](https://people.csail.mit.edu/lpk/papers/aij98-pomdp.pdf) accounts for how our beliefs can change after each observation.

## Looking one move ahead

For a fully observed MDP, the Bellman optimality equation ties the reward we get now to the value of where we might end up.

$$
V^*(s) = \max_a \left[R(s,a) + \gamma \sum_{s'} P(s' \mid s,a)V^*(s')\right]
$$

Here $R(s,a)$ is the expected immediate reward. The sum weights each possible next state’s value by its transition probability, and the discount factor $\gamma$ determines how much future rewards count. With partial observations, we can apply the same idea to transitions between beliefs.

<figure>
  <img src="/diagrams/essays/bellman.svg" width="600" height="304" loading="lazy" alt="One action earns a point now. The next state has value eight with probability 75% and zero otherwise. With a discount of 0.9 the action is worth 6.4 points.">
  <figcaption>The average next value is six. Discount it by 0.9 and add the point we earn now. We’d repeat this calculation for each available move and take the largest result.</figcaption>
</figure>

Imagine a car approaching a crossing in fog. A pedestrian was visible a moment ago and has just disappeared from view. In an idealized system with perfect sensors, the current state would tell us where that person is. In fog, the previous glimpse still matters.

That’s a useful test for any proposed state. Can two histories lead to the same snapshot and still call for different decisions? If so, look for what the snapshot left out.

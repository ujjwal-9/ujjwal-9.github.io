---
title: "True Intelligence, Part 1"
description: "What would convince us that a model can use familiar ideas in an unfamiliar setting?"
date:   2024-12-01
categories: blog
plate: knot
---

Imagine teaching a robot to pick up a cup and, separately, to reach around an obstacle. Now put the cup behind the obstacle. Has the robot learned enough to get you a drink?

That’s the kind of test I have in mind when I talk about intelligence. I’m interested in the gap between learning two skills and knowing when and how to put them together.

## What changed between training and the test?

A model can do well on familiar examples for several reasons. Maybe it learned how to locate the cup. Maybe the cup was always in the same corner. As long as the test set keeps putting it there, the scores won’t tell us which explanation is right.

Here’s the notation I use to keep track of that distinction. Let $X$ be the space of inputs and $T$ the space of tasks. A model $M$ trains on pairs drawn from $P(X,T)$. In a new setting, those pairs come from a different distribution, $P'(X,T)$.

I want to know what the model can carry across that change. Call its reusable ideas $A$. If the model gets a chance to adapt to the new setting, I’ll sketch that as

$$
f: A \times P'(X,T) \to M'
$$

Here $M'$ is the adapted model. This is shorthand for a research question. In an experiment, we’d have to say exactly what evidence the model gets from the new setting. Picking up the cup on the first try and learning to do it after a hundred demonstrations are very different results.

## How much can we build from a few parts?

Think of recognizing an object in a drawing. You might pick out individual shapes, then use their arrangement to decide what you’re looking at. The same idea shows up in language. You can understand a sentence you’ve never read because you already know its words and something about how they fit together.

One simple model of that process is

$$
M(x) = f\Big(\sum_{i=1}^{n} g_i(x)\Big)
$$

Each $g_i$ picks out a feature. The function $f$ combines the evidence into a decision. Even this little sketch raises a problem. A sum ignores order. If all I keep is a count of the shapes, how will I tell a cup *behind* an obstacle from a cup *in front of* it?

Suppose the gripper, cup and barrier all lie along a straight line. I’ll measure distance from the gripper along that line.

<figure>
  <img src="/diagrams/essays/distances.svg" width="600" height="298" loading="lazy" alt="The gripper can reach the cup at 10 cm directly when the barrier is at 30 cm. Swap them and it has to go around the barrier.">
  <figcaption>Measure from the gripper to the cup and subtract the distance to the barrier. A negative result puts the cup closer. A positive result puts the barrier in the way.</figcaption>
</figure>

Both scenes give me a count of one cup and one barrier. Even adding up the distances gives me 40 cm twice. But if one feature records the distance to the cup and another records the *negative* distance to the barrier, their sum changes from $-20$ to $+20$ cm. The sign alone tells me which object comes first.

I like this example because we kept the sum. What changed was the information we gave it. Move the barrier off to one side and we’d need another feature to tell us whether it still blocks the path.

That’s why the choice of abstractions matters. Say we have a collection

$$
A = \{a_1, a_2, \dots, a_k\}.
$$

I’d split the work into two questions.

1. **What belongs in the collection?** Clustering or other forms of unsupervised learning might uncover recurring patterns. A symbolic representation could give us a way to express relations like *behind*.
2. **Which pieces belong together for this task?** A system needs to select and combine a few useful pieces. Searching every possible combination gets expensive quickly, much like trying every possible program until one solves a problem.

In shorthand, I’ve been writing the synthesis step as

$$
S(x,T) = f(A,T).
$$

Here the input $x$ is implicit in the choice of abstractions we apply. The hard part is deciding which combination to try.

## What would count as evidence?

Consider a model trained to recognize patterns associated with stroke. It might pick up features such as gaze deviation or a region of ischemia. I’d be curious to see how it handles a rare combination of features it has seen individually.

A wrong answer could mean the combination was unfamiliar. A right answer could still come from an accidental correlation in the training data. Either way, I’d want to see which regions of the scan contributed to the prediction, what the model called them, and how it connected those observations.

One way to record that chain is a directed acyclic graph, with observations linked to intermediate conclusions. Then we can test the explanation. If we change a feature the model claims to rely on, does its answer change in the way we expect?

## The experiment I’d start with

I’d go back to the cup. Keep the objects and individual skills familiar. Hold out particular arrangements during training, then measure success on those arrangements before and after giving the robot feedback. Compare a learned model with one that also has explicit rules for combining skills.

<figure>
  <img src="/diagrams/essays/reaching.svg" width="600" height="323" loading="lazy" alt="A robot learns to grasp an exposed cup and to reach around a barrier separately. The test puts the cup behind the barrier.">
  <figcaption>Viewed from above, the dashed path is one way the robot could solve the new task.</figcaption>
</figure>

I’d run the test in pairs. Keep the cup fixed and slide the barrier out of the way. Does the robot take the shorter path? Then fix the barrier and move the cup. Does the gripper follow the cup? I’d record whether the robot cleared the barrier, reached the cup and lifted it on each attempt. A single success rate would hide where the plan broke down.

The most interesting result might be a failure. If the robot reaches around the obstacle and then closes its gripper where the cup *used* to be, we know a little more about which parts of the problem it managed to put together.

## Further reading

- [On the Measure of Intelligence](https://arxiv.org/abs/1911.01547) by François Chollet
- [Generalization without systematicity](https://arxiv.org/abs/1711.00350) by Brenden Lake and Marco Baroni

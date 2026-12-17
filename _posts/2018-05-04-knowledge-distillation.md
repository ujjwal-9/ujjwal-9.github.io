---
title:  "Knowledge Distillation"
date:   2018-05-04
categories: blog
description: "A small neural network can learn from the answers a larger model nearly chose."
image_url: "https://cdn-images-1.medium.com/max/2000/1*6G6HHityX_zBgrFfR_z-UQ.png"
---

Show a classifier a photo of a car. It gets the answer right. What came second?

A truck would make sense. A cat would be surprising. Both answers are wrong, but the difference between their probabilities tells us something about what the model has learned. A training label that just says *car* leaves that out.

That gap is what interested me in [*Distilling the Knowledge in a Neural Network*](https://arxiv.org/abs/1503.02531v1), a 2015 paper by Geoffrey Hinton, Oriol Vinyals and Jeff Dean. It suggests a practical way to put a classifier on a phone.

## A large model at training time

A phone can send each photo to a server for classification. That works until you lose your connection. If you want predictions offline, the whole model has to fit within the phone’s memory and compute budget.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*vCILduBp-gylqOp7WUme0Q.png" alt="Deep learning models in production" loading="lazy">
  <figcaption>Deep learning models in production</figcaption>
</figure>

You could train a small model from scratch. The catch is that a larger network, or an ensemble of several networks, may pick up patterns that the small one misses. Consider how much computation goes into a single pass through GoogLeNet.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2456/1*r_eguFXxHkAzDRu8tM-95g.jpeg" alt="GoogLeNet" loading="lazy">
  <figcaption>GoogLeNet</figcaption>
</figure>

**Knowledge distillation** is a form of model compression. We use the large network as a *teacher* and train a smaller *student* to approximate its predictions. Only the student has to run on the phone.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*6G6HHityX_zBgrFfR_z-UQ.png" alt="The teacher and student networks." loading="lazy">
  <figcaption>The teacher and student networks.</figcaption>
</figure>

## What the student sees

In ordinary classification, we train a model to maximize the average log probability it gives the correct class. We can use the very same images for distillation, or pick a separate *transfer set*. For each image we save the teacher’s probabilities across all classes. These are the **soft targets**.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2964/1*WxFiH3XDY1-28tbyi4BGDA.png" alt="How the teacher supplies targets for the student." loading="lazy">
  <figcaption>How the teacher supplies targets for the student.</figcaption>
</figure>

If the teacher is an ensemble, we can average its predictions, using an arithmetic mean or a normalized geometric mean. The student sees each input paired with a whole distribution. That distribution can give a more consistent gradient across training cases, which sometimes lets us use fewer examples or a higher learning rate.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*ekrPR2eYbD2Y9HWTV5YGxw.jpeg" alt="Soft predictions capture similarities between classes." loading="lazy">
  <figcaption>Soft predictions capture similarities between classes.</figcaption>
</figure>

Think of two handwritten 2s. One has a rounded bottom that resembles a 3. The other has a sharp diagonal that looks like a 7. A confident teacher might still give both alternatives probabilities close to zero. Those tiny values barely affect the usual cross-entropy loss. How do we give them a louder voice?

## Turn up the temperature

The scores that go into the final softmax are called *logits*. For a given input, let $q_t(a)$ be the score for class $a$. Divide every score by a temperature $\tau$ before taking the softmax.

$$
P_t(a) = \frac{\exp(q_t(a)/\tau)}{\sum_{i=1}^n\exp(q_t(i)/\tau)}
$$

As $\tau$ approaches zero, a single highest-scoring class takes nearly all the probability. Raising the temperature spreads the mass across more classes. In the limit the distribution becomes uniform, so we want a middle ground where the alternatives matter and the teacher can still tell them apart.

We can also train the student to minimize the squared difference between its logits and the teacher’s. The paper shows how this falls out of distillation at high temperatures when we center each model’s logits for each example.

### Two losses, one set of scores

When labels are available, we combine two cross-entropy losses.

1. **Match the teacher.** Apply the same elevated temperature to both networks and compare their distributions.
2. **Predict the label.** Take the student’s same logits, set the temperature to 1 and compare with the correct label.

For predictions on new images, the student goes back to temperature 1. The test I care about is how well it classifies images neither network saw during training.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*rbi3dpUQaQjI-ezbyDzhug.png" alt="Generalization to unseen images." loading="lazy">
  <figcaption>Generalization to unseen images.</figcaption>
</figure>

## What if the teacher is a team of specialists?

An ensemble is easy to train in parallel and expensive to run for every prediction. The paper also explores an ensemble in which one *generalist* learns all the classes and each *specialist* learns to tell apart a smaller set of easily confused classes.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*aIBLpCWRF5J1kbXE_s9KcQ.png" alt="Using large models to train small and simpler models." loading="lazy">
  <figcaption>Using large models to train small and simpler models.</figcaption>
</figure>

### Find the hard cases

Start with the generalist’s predictions across many examples. Compute their covariance matrix and run k-means on its columns. Classes that often get high scores together can end up in the same cluster. Each cluster gives one specialist $m$ its set of classes $S_m$.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*Coch85xMgRVk6UbS5zjzVg.png" alt="Assign a score to an ordered covariance matrix. High correlations within a cluster improve the score. High correlations between clusters decrease the score." loading="lazy">
  <figcaption>Assign a score to an ordered covariance matrix. High correlations within a cluster improve the score. High correlations between clusters decrease the score.</figcaption>
</figure>

### Give each specialist a head start

Small training sets make it easy to overfit. Initializing every specialist with the generalist’s weights lets them share the low-level features it already learned.

Half of each specialist’s training examples come from its own subset and half from the remaining classes. The specialist groups those remaining classes into one catch-all, or *dustbin*, class. To account for oversampling its subset, we add the log of the oversampling factor to the dustbin logit after training.

<figure>
  <img src="https://cdn-images-1.medium.com/max/2000/1*TDMCC6ZHzxQo-pn6Y-ZZWA.png" alt="Reducing overfitting in a specialist network." loading="lazy">
  <figcaption>Reducing overfitting in a specialist network.</figcaption>
</figure>

### Combine their predictions

For a new image, take the generalist’s top $n$ classes and call that set $k$. A specialist gets a vote if its subset overlaps with $k$. Let $A_k$ be the set of those specialists. It can be empty.

We want a distribution $q$ that agrees as closely as possible with the generalist’s prediction $p^g$ and each active specialist’s prediction $p^m$. We find it by minimizing

$$
 \mathrm{KL}(p^g \parallel q) + \sum_{m \in A_k} \mathrm{KL}(p^m \parallel q^{(m)})
$$

where the Kullback–Leibler divergence is

$$
 \mathrm{KL}(p \parallel q) = \sum_{i} p_i \log \frac{p_i}{q_i}.
$$

There’s one bookkeeping detail. To get $q^{(m)}$, sum the probabilities for all classes outside $S_m$ into a single dustbin entry. Now the two distributions in each specialist’s term have matching categories.

## What I’d check in the student

Say the teacher sees a German Shepherd and gives a Belgian Shepherd the second-highest score. Even after the student gets the breed right, that second choice still carries information. Encouraging the student to preserve it can act as a regularizer. Whether that improves accuracy is something to check on held-out images.

For the phone, I’d compare two copies of the same small architecture, one trained on labels alone and the other with the teacher’s help. That keeps the cost of a prediction fixed and lets us ask what those second choices bought us.

My [Keras implementation is on GitHub](https://github.com/Ujjwal-9/Knowledge-Distillation). This article first appeared on [Intel Devpost](https://software.intel.com/content/www/us/en/develop/articles/knowledge-distillation-with-keras.html). For more approaches, see [Neptune’s guide to knowledge distillation](https://neptune.ai/blog/knowledge-distillation).

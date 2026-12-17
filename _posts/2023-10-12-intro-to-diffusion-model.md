---
title:  "Introduction to Diffusion Models"
description: "A closer look at the small decisions that turn random noise into a picture."
date:   2023-10-12
categories: blog
plate: diffusion
---

Start with a photograph. Add a little Gaussian noise, then a little more, until you can barely make out the subject. Now imagine I hand you only the noisy result. Which pixel would you change first? And by how much?

The part of diffusion models I find most interesting is how little we need to ask at each step. We can learn a direction to move in, take a small step, then ask the same question again.

## Which way looks more like the data?

Think of a whole image as one point $x$, with a coordinate for each pixel value. Some neighborhoods of that space contain lots of plausible images. Others are mostly static.

In generative modeling, we want a model $p_\theta(x)$ that approximates the data distribution $q_{\text{data}}(x)$. One way in is to ask how the log density changes when we nudge the image. Its gradient is called the *score*.

$$
s(x) = \nabla_x \log q_{\text{data}}(x)
$$

The subscript on $\nabla_x$ matters. We’re changing the image here. The score points in the direction of steepest increase in log density at that particular image.

## Why put noise back in?

Following the score uphill sounds like a good idea until you think about where you’d end up. You could settle at a peak and stay there. A sampler should also explore the space around that peak.

*Langevin dynamics* gives us a useful example from statistical physics. Here’s a discrete update.

$$
x_{t+1} = x_t + \frac{\epsilon}{2} s(x_t) + \sqrt{\epsilon}\,z_t
$$

The step size is $\epsilon$. The middle term follows the score, and the last term adds a fresh draw of Gaussian noise, $z_t \sim \mathcal{N}(0,I)$, scaled by $\sqrt{\epsilon}$.

<figure>
  <img src="/diagrams/essays/langevin.svg" width="600" height="302" loading="lazy" alt="A black arrow points toward the center of circular density contours. An orange arrow adds a random offset to reach the next sample.">
  <figcaption>One Langevin update in two dimensions. The score pulls the sample toward the peak, and a draw of noise changes where it lands.</figcaption>
</figure>

That equation follows one sample. Imagine running many copies of the experiment and watching the whole cloud of points move. The Fokker–Planck equation describes how the density of that cloud evolves in continuous time. Under suitable conditions, the target distribution is stationary for the Langevin process. A finite step size introduces some error.

## What happens to the photograph?

Now let the noise level change over time. A **forward process** gradually turns our training images into something close to a simple distribution, typically a Gaussian. We can describe it with a stochastic differential equation.

$$
dx = f(x,t)\,dt + g(t)\,dW_t
$$

The drift $f$ describes the predictable part of the motion. The coefficient $g$ controls the size of the random fluctuations, and $W_t$ is a Wiener process.

To generate a picture, we start at the noisy end. The [reverse-time equation](https://arxiv.org/abs/2011.13456) needs an extra ingredient in its drift, the score of the image distribution **at the current noise level**. A sensible change to a nearly clean photograph could be useless when the picture is still mostly static.

### Same pixel, opposite directions

Shrink the picture to a single pixel that’s equally likely to be $-1$ or $+1$. Add Gaussian noise with standard deviation $\sigma$. Now imagine seeing a value of $0.5$. Which way would you nudge it to make it more likely?

<figure>
  <img src="/diagrams/essays/noise-level.svg" width="600" height="414" loading="lazy" alt="At a pixel value of 0.5, the density slopes up to the right with noise level 0.4. With noise level 1.25 it slopes up to the left.">
  <figcaption>Height shows probability density. The dots mark the same pixel value, 0.5. Follow each curve uphill from its dot. The arrows show direction only.</figcaption>
</figure>

With a little noise, the right peak is close by. With more noise, the peaks merge and the uphill direction flips. If we gave the network just the noisy pixel, we’d be asking it for two different answers to the same question. We give it the noise level too.

## How can we learn a score we don’t know?

Let $q_\sigma$ be the distribution of images after adding noise with standard deviation $\sigma$. At a fixed noise level, here’s the error we’d like to minimize.

$$
\mathbb{E}_{q_{\sigma}(x)}
\left[\frac{1}{2}\left\|s_\theta(x)-\nabla_x\log q_\sigma(x)\right\|^2\right]
$$

There’s a catch. We have samples from $q_\sigma$, but we don’t know its log density. How do we get a training target?

We added the noise ourselves. Given a clean image, we know exactly how we generated its noisy partner. *Denoising score matching* uses the score of that known corruption process as the target. Averaged over the possible clean images behind a noisy one, it gives the score we were after. [Yang Song’s explanation](https://yang-song.net/blog/2021/score/) goes into the details.

Here’s the training target for our single pixel. Call the clean value $x_0$ and the noisy value $x$. For additive Gaussian noise, the conditional score is

$$
\nabla_x \log q_\sigma(x \mid x_0) = \frac{x_0 - x}{\sigma^2}.
$$

If $x_0=1$, $x=0.5$ and $\sigma=0.4$, the target is $0.5/0.16=3.125$. A different training pair could start at $-1$ and land at the same $0.5$. That pair would give us a negative target. Squared error favors the average of those targets, weighted by how likely each starting value is given what we observed.

## From one step to a picture

During training, we choose a noise schedule, draw a noise level, corrupt an image and train a network to estimate the score at that level. We repeat this across the schedule.

At sampling time, we start with random noise and use those estimates to work back toward the clean end. That changes the question I started with. There’s no original photograph waiting to be recovered. Each run can produce a different picture.

[Find me on Twitter](https://twitter.com/theujjwal9)

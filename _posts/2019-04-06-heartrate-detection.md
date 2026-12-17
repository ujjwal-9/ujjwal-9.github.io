---
title:  "Can a camera pick up a heartbeat?"
date:   2019-04-06
categories: blog
plate: pulse
description: "The color of a forehead changes with each heartbeat, and a camera can pick up the rhythm."
---

Watch a video of someone sitting still. You can spot a blink easily enough. Can you count their pulse?

Each beat changes how much blood is flowing through the skin, and with it the amount of light the skin reflects. The color shift in any one frame is tiny. The interesting part is how often it repeats.

I wanted to see which color channels carried that signal. I paired the video frames with a reference heart rate and looked for a repeating pattern in a small patch of forehead. The inspiration came from MIT CSAIL’s [Eulerian Video Magnification project](https://people.csail.mit.edu/mrub/evm/).

## Turn a patch of skin into a signal

You can feel a pulse at the wrist, along the radial artery, or at the neck, along the carotid artery. The [brachial artery](https://www.healthline.com/human-body-maps/brachial-artery) in the arm is another familiar example. A camera gives us a different way to look for the same rhythm.

For each frame, average the red, green and blue values across the forehead patch. Plot each average against time. I focused on red and green because the blue channel looked noisier in this setup.

<figure>
  <img src="/diagrams/pulse/trace.svg" width="600" height="308" loading="lazy" alt="Both synthetic traces repeat nine times in ten seconds. The dashed red trace has 40% of the amplitude of the solid green one.">
  <figcaption>Figure 1. A synthetic example in arbitrary units. Subtracting each channel’s mean lets us compare how much its intensity changes over ten seconds.</figcaption>
</figure>

To see which rhythms stand out, take a **Fourier transform** of each trace.

<figure>
  <img src="/diagrams/pulse/spectrum.svg" width="600" height="308" loading="lazy" alt="The green signal has amplitude 1 at 0.9 Hz and 0.2 at 1.8 Hz.">
  <figcaption>Figure 2. The green trace repeats at 0.9 Hz, or 54 cycles a minute. The smaller peak at twice that frequency helps give each cycle its asymmetric shape.</figcaption>
</figure>

A Fourier transform breaks a [function of time](https://en.wikipedia.org/wiki/Function_(mathematics)) into frequencies. Each frequency gets a [complex number](https://en.wikipedia.org/wiki/Complex_number). Its magnitude tells us how strong that component is, and its [argument](https://en.wikipedia.org/wiki/Complex_argument) gives the [phase offset](https://en.wikipedia.org/wiki/Phase_offset).

What would the peak in Figure 2 look like back in the video? At 30 frames per second, 300 frames give us ten seconds to watch. A 0.9 Hz signal completes nine cycles in that time. Multiply by six to get 54 cycles per minute. At 1.2 Hz we’d count twelve cycles in the same clip, or 72 per minute.

<figure>
  <img src="/diagrams/examples/cycles.svg" width="600" height="234" loading="lazy" alt="Two synthetic waves over ten seconds. The 0.9 Hz wave has nine peaks and the 1.2 Hz wave has twelve.">
  <figcaption>Two idealized signals. Each dot marks a peak. The time window stays the same.</figcaption>
</figure>

This gives me a quick check on the units. If I played those same 300 frames at half speed, I’d still count nine cycles in the first trace. Dividing by the twenty seconds of playback would halve my estimate. I need the time stamps from the camera to compare the result with the reference.

<iframe title="Related video" loading="lazy" src="https://www.youtube-nocookie.com/embed/spUNpyF58BY" allowfullscreen></iframe>

## Follow a boat or sit on the bank?

Finding a peak gives us a number. To see the color change in the original video, we need to amplify it. There are two ways to think about what we’re amplifying.

Imagine studying a river from a boat drifting downstream. Record the boat’s position over time and you have a trajectory. That’s the **Lagrangian** view.

<figure>
  <img src="/diagrams/pulse/lagrangian.svg" width="600" height="236" loading="lazy" alt="Three successive positions of the same boat along a winding river.">
  <figcaption>The Lagrangian view follows the boat as it moves.</figcaption>
</figure>

In a video, this means tracking features across frames. It takes computation to estimate each path, especially when objects move in and out of view. Exaggerating the motion also leaves gaps where an object used to be. We have to work out how to fill them.

Now sit on the bank and watch the water pass a fixed point. You might see ripples, reflections and the occasional leaf. They all change what you see at that spot, each at its own pace. That’s the **Eulerian** view.

<figure>
  <img src="/diagrams/pulse/eulerian.svg" width="600" height="236" loading="lazy" alt="One square in a grid stays fixed as the boat moves downstream.">
  <figcaption>The Eulerian view records what passes through a single pixel.</figcaption>
</figure>

With the camera fixed, we can watch each pixel over time and amplify changes in a chosen frequency band. The trade-off is that anything moving at a similar rate can get amplified too.

## How Eulerian video magnification works

The [original paper by Wu and colleagues](https://people.csail.mit.edu/mrub/papers/vidmag.pdf) breaks the problem into four steps.

1. Split each frame into spatial scales to separate fine details from broader changes.
2. Filter each pixel’s time series at each scale to isolate the frequency band of interest.
3. Amplify the filtered signal, allowing different gains at different scales.
4. Add it back and reconstruct the video.

<figure>
  <img src="/diagrams/pulse/magnification.svg" width="600" height="325" loading="lazy" alt="At each spatial scale, the signal splits into two paths. The filtered and amplified signal rejoins the original before reconstruction.">
  <figcaption>Figure 3. Each scale has its own gain, α. Adapted from <a href="https://people.csail.mit.edu/mrub/papers/vidmag.pdf">Wu and colleagues</a>.</figcaption>
</figure>

### Choose a spatial scale

Averaging neighboring pixels can make a weak signal easier to see. The idea behind an image pyramid is to do this at several resolutions. We can then give more weight to scales with a better signal-to-noise ratio.

Start with a **Gaussian pyramid**. Blur the frame with a Gaussian kernel and downsample it. The standard deviation $\sigma$ controls the amount of blur. Repeat on successively smaller copies, halving the resolution along each axis at every step.

<figure>
  <img src="/diagrams/pulse/gaussian.svg" width="600" height="226" loading="lazy" alt="A pattern of concentric circles at three resolutions, from 16 by 16 pixels down to 4 by 4.">
  <figcaption>Figure 4. Each step of the Gaussian pyramid blurs the image and halves its width and height.</figcaption>
</figure>

To build a **Laplacian pyramid**, expand the next coarser image back to the current size and subtract it. The difference captures the band of detail lost in that step. Keep these differences and the coarsest image so you can reconstruct the frame later.

<figure>
  <img src="/diagrams/pulse/laplacian.svg" width="600" height="221" loading="lazy" alt="Subtracting a blurred copy of a pattern of circles from the original reveals the edges of the rings.">
  <figcaption>Figure 5. A Laplacian layer captures the detail lost between two Gaussian levels.</figcaption>
</figure>

### Choose a time scale

I used a band of 0.4–4 Hz, equivalent to 24–240 cycles per minute, to look for a possible pulse. Each pixel at each spatial scale passes through the same temporal filter.

For visualizing a rhythm we already know, a narrower band can cut down on noise. The distinction matters here. If we only allow 50–60 cycles per minute through a filter, a video that pulses in that range tells us very little about the original heart rate.

## What amplification does to motion

The math is easiest to see in one dimension. Suppose a pattern of intensities $f(x)$ shifts by a small distance $\delta(t)$. The observed intensity is $I(x,t) = f(x+\delta(t))$. We want to see the same pattern with a larger displacement.

$$
\hat I(x,t) = f(x+(1+\alpha)\delta(t))
$$

The gain is $\alpha$. For a small shift, a first-order Taylor approximation lets us relate displacement to the change in intensity.

$$
f(x) \approx f(a) + f'(a)(x-a)
$$

Applied to the image, that gives

$$
 I(x,t) \approx f(x) + \delta(t) \frac{\partial f(x)}{\partial x}
$$

If the displacement falls within the temporal filter’s passband, the filter removes the static part and leaves approximately

$$
 B(x,t) \approx \delta(t) \frac{\partial f(x)}{\partial x}.
$$

Add $\alpha B(x,t)$ to the original frame and the displacement term grows by a factor of $1+\alpha$. That’s how a change in intensity can make motion appear larger without explicitly tracking it.

### Picking a filter and a gain

<figure>
  <img src="/diagrams/pulse/filters.svg" width="600" height="438" loading="lazy" alt="Two ideal filters with rectangular passbands, a Butterworth response and a second-order IIR response with a broad tail.">
  <figcaption>Figure 6. Approximate filter responses from <a href="https://people.csail.mit.edu/mrub/papers/vidmag.pdf">Wu and colleagues</a> for a face (a), a guitar (b), a subway (c) and pulse detection (d). The horizontal scale changes between panels. The first panel zooms in on the narrow band around 0.9 Hz.</figcaption>
</figure>

The two ideal filters use a discrete cosine transform and have sharp cutoffs. For real-time processing, we used a second-order Butterworth infinite impulse response (IIR) filter, whose response is broader.

In the paper’s face example, the authors set the gain to zero at the two finest spatial levels to suppress noise. They passed the remaining signal through an ideal 0.83–1 Hz filter, roughly 50–60 beats per minute, and applied a large gain of $\alpha \approx 100$. A spatial wavelength cutoff of $\lambda_c \approx 1000$ let them attenuate or suppress amplification of finer detail. They then added the result back to the video.

<iframe title="Related video" loading="lazy" src="https://www.youtube-nocookie.com/embed/3rWycBEHn3s" allowfullscreen></iframe>

Watch the face in the demonstration for the periodic shift between green and red. A higher gain also amplifies noise and can push colors outside the displayable range. One workaround is to process the frames in YIQ color space and reduce the chrominance components, I and Q, before converting back.

## What would count as evidence?

A camera is appealing because it can watch the face without a fingertip probe. But a moving head can bring a different patch of skin into view, and changing light can produce its own peaks. An amplified video alone can’t tell us which signal we found.

I’d judge the estimate by how closely it follows an independent pulse reading as the rate changes. That’s a harder test than making a face flash in time with a filter, and the one that matters if we want to use the estimate.

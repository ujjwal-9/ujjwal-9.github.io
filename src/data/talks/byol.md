Look at the two crops of the dog below. One has the tail, the other has the face. If I gave you just the tail, how much could you tell me about the face?

That’s the part of [*Bootstrap Your Own Latent*](https://arxiv.org/abs/2006.07733) that caught my attention. Jean-Bastien Grill and colleagues train a network to predict something about the other crop, and they let the network itself decide what’s worth predicting.

<figure>
  <img src="/talk-art/byol/3-2.png" width="660" alt="A yellow dog in ten versions of one photo, including two crops that show opposite ends of the dog." loading="lazy">
  <figcaption>Look at crops (b) and (c). These examples come from the <a href="https://arxiv.org/pdf/2002.05709#page=4">SimCLR paper, Figure 4</a>. Photograph by Von.grzanka (CC BY).</figcaption>
</figure>

Buried in Table 5 is an intriguing failure. Change one line so that the network predicts its own *current* output on the other view and recognition accuracy drops almost to chance. The second paper in this presentation, SimSiam, makes that very idea work. To see how both results can be true, we’ll need to follow the updates as closely as the images.

## What should two crops have in common?

Imagine predicting every pixel in the second crop. Even if I recognized the dog, I’d still have to guess where its nose landed after the flip. A generative model can learn a distribution over plausible images, and its internal code might be useful for recognition. But how much effort should we spend modeling the exact arrangement of grass behind the dog?

There are other ways to turn an unlabeled photograph into a prediction task. Hide a patch and ask the model to fill it in. Remove the color and ask for a plausible colorization. Cut out two patches and ask which one came from farther left. Each game rewards a different kind of knowledge about the image.

[DeepCluster](https://arxiv.org/abs/1807.05520) takes this one step further. An encoder maps images to vectors, lists of numbers called *representations*. Cluster those vectors and use the cluster assignments as labels for the next round of training. The encoder’s earlier work now supplies its own supervision.

BYOL also generates its own targets. Instead of assigning a cluster, it predicts a vector for another view. This creates an obvious shortcut. The encoder could give every photo the very same vector. The predictor could memorize it. Every pair would match perfectly and a classifier would have no way to separate dogs from bicycles. This is **collapse**.

## Why earlier methods kept other images around

Take four photographs and make two views of each. Start at the dog’s tail. Among the seven remaining views there’s one positive, the dog’s face, and six negatives from the other three photos.

[SimCLR](https://arxiv.org/abs/2002.05709) asks the tail to find the matching face in that set. With $N$ original photographs the number of negatives per view is $2N-2$. A batch of 4,096 photos gives each view 8,190 alternatives. Some of them might even be other dogs.

### Where the denominator comes from

I find it useful to read the contrastive loss as a small classification problem. Let $i$ be the starting crop, $j$ its partner, and $s_{ik}$ the cosine similarity between the starting crop and candidate $k$. The model assigns a score to every candidate. Divide by a positive temperature $T$ and exponentiate to give higher similarities more weight.

$$
P(j\mid i)=\frac{\exp(s_{ij}/T)}
{\sum_{k\ne i}\exp(s_{ik}/T)}
$$

The loss for this view is $-\log P(j\mid i)$. With four photographs and identical scores the probability is $1/7$. Increasing every similarity equally changes nothing. To do better the partner has to stand out. A lower temperature makes small differences in similarity matter more.

This is the form of [InfoNCE](https://arxiv.org/abs/1807.03748) used for the SimCLR comparison. The name refers back to [noise-contrastive estimation](https://proceedings.mlr.press/v9/gutmann10a), which learns by distinguishing data from generated noise. A related idea helped [train word embeddings](https://proceedings.neurips.cc/paper/2013/hash/db2b4182156b2f1f817860ac9f409ad7-Abstract.html) without scoring the entire vocabulary for every word.

### A batch, a memory bank or a queue?

A large batch gives us many freshly encoded alternatives, at a cost in memory. A memory bank can store an older vector for each image and refresh it when that image appears again. Now some comparisons involve features produced by much earlier versions of the encoder.

[MoCo](https://arxiv.org/abs/1911.05722) keeps a queue. New vectors enter as old ones leave, so the number of candidates can exceed the batch size. A slowly updated encoder produces the stored vectors, keeping their meanings more consistent across steps. [MoCo v2](https://arxiv.org/abs/2003.04297) retained the queue and added a nonlinear projection head and stronger augmentation.

You can also *mine* negatives by selecting unusually similar candidates. A second yellow dog makes the choice harder. It also highlights an awkward feature of the task. Two pictures we’d like to classify together can be negatives simply because they came from different photographs.

BYOL keeps a slowly updated encoder but drops the whole candidate search. The only comparison the tail makes is with its own partner.

## Follow one pair through BYOL

Start with two views, A and B. The [training recipe](https://arxiv.org/pdf/2006.07733#page=5) samples crops, resizes them to 224 by 224 pixels and varies their appearance with transformations including flips, color distortion, blur and solarization. Each branch has a different job.

<figure>
  <img src="/diagrams/presentations/byol.svg" width="600" alt="Gradients update the online branch. A moving average of its weights updates the target network." loading="lazy">
  <figcaption>Only the online branch makes a prediction. The target network follows a moving average of the online weights.</figcaption>
</figure>

The **online encoder** turns A into 2,048 features in the standard ResNet-50 setup. A projector takes those features through a hidden layer of width 4,096 and returns 256 numbers. A predictor takes the 256 numbers through another hidden layer and produces a prediction of the same size.

The **target encoder** and its own projector process B. Their 256 numbers provide the answer. The model’s final destination is actually much earlier in this chain. After training we keep the online encoder and can discard both projection heads and the predictor.

### Measuring the distance between two directions

Call the online prediction $p$ and the target projection $z$. Scale each to unit length. The one-way prediction loss is

$$
\ell(p,z)=\left\|\frac{p}{\|p\|_2}-\frac{z}{\|z\|_2}\right\|_2^2
=2-2\cos(p,z).
$$

<figure>
  <img src="/talk-art/byol/unit-distance.svg" width="540" loading="lazy" alt="Two unit vectors end at (0.6, 0.8) and (1, 0). The dashed segment connects their tips.">
  <figcaption>Square the length of the dashed segment to get the loss for this direction.</figcaption>
</figure>

For a prediction of $(3,4)$ and a target of $(1,0)$, the normalized difference is $(-0.4,0.8)$. Squaring and adding gives $0.16+0.64=0.8$. Doubling the prediction to $(6,8)$ leaves the loss unchanged.

### What runs during one update?

We predict B from A, swap their roles and add the two losses. The targets stay fixed during the backward pass. Here’s a shortened version of [Algorithm 1](https://arxiv.org/pdf/2006.07733#page=16). Each call to `online` or `target` includes the encoder and projector. The optimizer updates the online network and predictor.

```python
a, b = two_random_views(images)
pa = predictor(online(a))
pb = predictor(online(b))

with torch.no_grad():
    za, zb = target(a), target(b)

loss = (distance(pa, zb) + distance(pb, za)).mean()
optimizer.zero_grad()
loss.backward()
optimizer.step()

with torch.no_grad():
    for slow, fast in zip(target.parameters(),
                          online.parameters()):
        slow.lerp_(fast, 1 - tau)
```

Here `distance` returns the squared distance between unit vectors for each image. The last two lines make the order important. The target gets a small share of the **updated** online weights. The predictor has no counterpart on the target side.

## How quickly should the target move?

Write one target weight as $\xi$ and its online counterpart as $\theta$. The update keeps a fraction $\tau$ of the old value.

$$
\xi \leftarrow \tau\xi + (1-\tau)\theta
$$

Suppose the target starts at 2, the online weight jumps to 3 and then stays there. For easy arithmetic take $\tau=0.9$. The first step closes a tenth of the gap and reaches 2.1. The next step adds just 0.09. After ten steps the remaining gap is $0.9^{10}$, so the target is about 2.65.

<figure>
  <img src="/talk-art/byol/target-lag.svg" width="580" loading="lazy" alt="The target approaches the constant online value of three in progressively smaller steps, reaching 2.65 after ten updates.">
  <figcaption>The same fraction of a smaller gap produces a smaller update. In the paper the online weights also move, and the fraction retained increases during training.</figcaption>
</figure>

Why give the predictor a slower target? Imagine trying to predict the dog’s appearance from its tail while the meaning of every coordinate changes between guesses. The authors [propose](https://arxiv.org/pdf/2006.07733#page=5) that a slower target helps the predictor stay close to the best prediction it can make. In their simplified analysis of one direction, they set normalization aside. Under squared error, the ideal prediction is the conditional average of the possible target vectors given the input. A useful feature like fur color can narrow the range of plausible answers. Throwing that information away makes prediction harder as long as the targets still vary.

That argument relies on the predictor keeping up. We can check the idea by making its job easier or harder.

<figure>
  <img src="/talk-art/byol/23-1.png" width="390" height="161" alt="On ImageNet the moving average starting at 0.99 scored 72.5 percent. A fixed random target scored 18.8 percent." loading="lazy">
  <figcaption>Compare ImageNet accuracy as the target changes speed. In the last row (†), the target copies the online weights at every step. <a href="https://arxiv.org/pdf/2006.07733#page=9">Grill et al., Table 5a</a>.</figcaption>
</figure>

The authors pretrained for 300 epochs, froze the encoder and fitted a linear classifier to its features. Starting the moving average at 0.99 gave 72.5% top-1 accuracy on ImageNet. A slower start at 0.999 cost 2.7 percentage points. A permanently random target scored just 18.8%. At the other extreme, copying the online weights at each step gave 0.3%.

<figure>
  <img src="/talk-art/byol/23-2.png" width="432" height="219" loading="lazy" alt="BYOL reaches 72.5% top-1 accuracy. With β set to zero, removing the predictor or the target network drops accuracy below 1%.">
  <figcaption>Compare the rows with β set to zero. Accuracy drops below 1% when the predictor or the moving target is missing. <a href="https://arxiv.org/pdf/2006.07733#page=9">Grill et al., Table 5b</a>.</figcaption>
</figure>

Look back at the InfoNCE denominator. Here, $\beta$ controls how much its log contributes. With $\beta=0$ the comparison with other candidates disappears. Only the configuration with both a predictor and a moving target worked well among those runs. Adding negatives back changed the result again, and the choice of temperature mattered.

There’s one more result tucked away in [Appendix I](https://arxiv.org/pdf/2006.07733#page=31). Even with immediate copying, giving the predictor ten times the usual learning rate produced 66.6% in a separate run. The speed of the target is only half the story. How quickly the predictor can follow matters too.

## Which training choices matter?

The paper uses two schedules that are easy to mix up. Its main ImageNet run lasted 1,000 epochs. The authors used the LARS optimizer, ten epochs of warm-up, a cosine learning-rate schedule and a target decay that rose from 0.996 toward one. The shorter experiments below change one part of a 300-epoch reference run. I compare them with the 72.5% reference, keeping the longer run separate.

### Depth, width and regularization

<div class="comparison">
  <figure>
    <img src="/talk-art/byol/15-1.png" width="320" height="277" loading="lazy" alt="With a two-layer predictor, increasing projector depth from one layer to two raises top-1 accuracy from 65.0% to 72.5%.">
    <figcaption>Hold the predictor at two layers and compare the three projector depths. <a href="https://arxiv.org/pdf/2006.07733#page=25">Grill et al., Table 14a</a>.</figcaption>
  </figure>
  <figure>
    <img src="/talk-art/byol/15-2.png" width="320" height="198" loading="lazy" alt="Doubling the projection dimension from 256 to 512 changes top-1 accuracy from 72.5% to 72.6%.">
    <figcaption>Follow top-1 accuracy as the projection gets wider. The gains taper off around 128 dimensions. <a href="https://arxiv.org/pdf/2006.07733#page=25">Grill et al., Table 14b</a>.</figcaption>
  </figure>
</div>

With a two-layer predictor, a single linear projection scored 65.0%. Giving the projector a hidden layer brought the score to 72.5%. Doubling the output dimension from 256 to 512 bought only another tenth of a point in the width experiment. Where the model adds a nonlinearity seems more interesting here than how many coordinates we save.

The [optimizer experiments](https://arxiv.org/pdf/2006.07733#page=26) tell a similar story about the useful range of settings. A base learning rate of 0.3 gave 72.5% and 0.4 gave 72.3%. At 0.1 the score fell to 65.0%. Increasing weight decay from $10^{-6}$ to $10^{-5}$ reduced accuracy from 72.5% to 69.6%. These values depend on the batch size and schedule.

### Batch size and image transformations

<figure>
  <img src="/talk-art/byol/22-1.png" width="680" height="273" alt="BYOL loses less accuracy than the SimCLR reproduction as batch size shrinks. Both lose accuracy as transformations are removed." loading="lazy">
  <figcaption>Read from left to right as batches shrink in the first plot and transformations disappear in the second. Each curve starts from its own baseline. <a href="https://arxiv.org/pdf/2006.07733#page=8">Grill et al., Figure 3</a>.</figcaption>
</figure>

Reducing the batch from 4,096 to 256 cost BYOL 0.7 points and the SimCLR reproduction 3.6 points. There’s an important detail in [Appendix F](https://arxiv.org/pdf/2006.07733#page=25). With smaller batches the authors accumulated gradients across steps and updated the target less often. The result describes that particular experiment. At 64, even BYOL fell to 59.7%.

On the right, keeping only the crop cost BYOL 13.1 points. Cropping with color transformations restored most of the loss, reaching 70.7%. Think back to the dog. Yellow fur and green grass make two crops easy to match. If the colors change independently, the model needs another clue.

### What happens to the scale of the vectors?

Dividing by vector length is one way to make a comparison insensitive to scale. Layer normalization centers and scales coordinates within an example. Batch normalization estimates statistics for each coordinate across examples. The authors [changed the normalization in the loss](https://arxiv.org/pdf/2006.07733#page=29), keeping this question separate from normalization inside the network.

Unit-length and layer normalization both gave 72.5% top-1 accuracy. Batch normalization gave 65.3%. With no normalization the projections grew to a length of roughly three million, yet the model still reached 67.4%. If I were debugging this run I’d track the vector lengths as well as the final score. That change in scale would be easy to miss.

## What did the encoder actually learn?

### Can a simple classifier use the features?

Freeze the pretrained encoder. Fit a linear layer with labels and count how often the correct class is its first guess, *top-1*, or appears among its five best guesses, *top-5*. Freezing matters because we want to know how much information the encoder already makes accessible.

<figure>
  <img src="/talk-art/byol/18-1.png" width="680" height="174" loading="lazy" alt="With standard ResNet-50, BYOL reaches 74.3 percent top-1 and 91.6 percent top-5 accuracy. Larger encoders appear in a separate comparison.">
  <figcaption>Compare ImageNet accuracy with the same ResNet-50 encoder on the left. For the larger encoders on the right, match the parameter counts first. <a href="https://arxiv.org/pdf/2006.07733#page=6">Grill et al., Table 1</a>.</figcaption>
</figure>

On the standard ResNet-50, BYOL scored 74.3% top-1, compared with 69.3% for SimCLR and 71.1% for MoCo v2. With a double-width ResNet-50, both BYOL and SimCLR used about 94 million encoder parameters. They scored 77.4% and 74.2% respectively. Comparing the widest BYOL model against the smallest SimCLR model would mix up two effects.

### How many labels do we need?

Now let the encoder change during supervised training. With just 1% of ImageNet labels, the standard BYOL model reached 53.2% top-1 accuracy, compared with 48.3% for SimCLR. With 10% of labels those scores rose to 68.8% and 65.6%. The gap narrowed from 4.9 to 3.2 points. [Table 2](https://arxiv.org/pdf/2006.07733#page=6) uses the same labeled splits for the comparison.

### Can the encoder handle a different task?

Take the pretrained features to a new dataset. On the Cars dataset, frozen BYOL features gave 67.8% compared with 49.3% for the authors’ SimCLR reproduction. After fine-tuning, the two scored 91.6% and 91.4%. On the DTD texture dataset their frozen scores were already close, 75.5% and 75.7%. I’d want to know whether I could afford fine-tuning before choosing an encoder from [that table](https://arxiv.org/pdf/2006.07733#page=7).

<figure>
  <img src="/talk-art/byol/21-1.png" width="680" height="108" loading="lazy" alt="Object detection and segmentation results on VOC alongside depth estimation scores on NYU v2. Lower errors indicate better depth estimates.">
  <figcaption>The left table compares detection and segmentation. For depth estimation on the right, look for higher fractions of accurate pixels and lower errors. <a href="https://arxiv.org/pdf/2006.07733#page=7">Grill et al., Table 4</a>.</figcaption>
</figure>

For detection we want a box around the dog. For semantic segmentation we want the pixels that belong to it. On VOC, BYOL reached 77.5 average precision at a 50% overlap threshold for detection and 76.3% mean intersection over union for segmentation. The two metrics reward different kinds of localization.

Depth estimation asks how far away each point is. On NYU v2, take the larger of predicted depth divided by actual depth and its reciprocal. BYOL kept this ratio below 1.25 on 84.6% of pixels. The SimCLR reproduction reached 83.3%. That’s a useful test of whether features learned from photographs preserve some sense of geometry.

## SimSiam asks whether the second encoder is necessary

The immediate-copy experiment still bothers me. A momentum encoder does two things at once. It changes slowly, and its output receives no gradient from the prediction loss. What if we keep just that second property?

[Xinlei Chen and Kaiming He](https://arxiv.org/abs/2011.10566) trained a shared encoder with a predictor. There’s no queue of negatives as in MoCo, no need to find the partner in a large SimCLR batch and no online cluster assignment as in [SwAV](https://arxiv.org/abs/2006.09882). The second crop goes through the same encoder as the first.

<figure>
  <img src="/diagrams/presentations/simsiam.svg" width="600" loading="lazy" alt="Both views use the same encoder. A predictor transforms the first output. A stop-gradient blocks updates through the second output.">
  <figcaption>The lower path supplies a value for this comparison. On the return trip the two crops swap roles.</figcaption>
</figure>

Call the two projections $z_A$ and $z_B$. Predict $z_B$ from $z_A$ and stop the gradient through $z_B$. Then do the reverse. Both crops train the encoder through their turns as predictor inputs. In SimSiam the score for each direction is negative cosine similarity. Our earlier example with cosine 0.6 would contribute $-0.6$. The BYOL squared distance of 0.8 and this score reward exactly the same alignment.

Training both directions gave 68.1% linear accuracy after 100 epochs. Training a single direction gave 64.8%, rising to 67.3% with two independently sampled pairs per image. The second prediction was useful, though the one-way version still learned.

### When a lower loss means less information

<figure>
  <img src="/talk-art/simsiam/8-1.png" width="680" loading="lazy" alt="Removing stop-gradient reduces the loss to minus one while variation across images and recognition accuracy disappear.">
  <figcaption>Read the middle curve alongside the left one. <a href="https://arxiv.org/pdf/2011.10566#page=3">Chen and He, Figure 2</a>.</figcaption>
</figure>

The authors removed stop-gradient and observed the lowest possible loss, $-1$. The normalized projections also became almost identical across images. A linear classifier scored 0.1% on ImageNet. Restoring stop-gradient brought it back to 67.7% in this controlled comparison.

The predictor matters here too. Without it, the two halves of the symmetric loss pass complementary pieces of the same gradient. Together they give half the ordinary gradient, pointing in the same direction. The model collapsed. Keeping a trainable predictor at a constant learning rate while the encoder’s rate decayed yielded 68.1%. The model could train with just 64 images per batch, scoring [66.1%](https://arxiv.org/pdf/2011.10566#page=4).

### A target for every photograph

Imagine writing down a vector $\eta_x$ for each photograph $x$. The shared encoder $F_\theta$ sees a random transformation $T(x)$. In the authors’ [simplified model](https://arxiv.org/pdf/2011.10566#page=5), we try to minimize the average squared distance between the encoded crop and the photograph’s stored vector.

$$
\mathbb E_{x,T}\big[\|F_\theta(T(x))-\eta_x\|_2^2\big]
$$

This suggests an alternating procedure like *k*-means. There are shared parameters, like cluster centers, and individual entries, like assignments. Hold the entries fixed while updating the encoder by stochastic gradient descent. A fixed entry receives no gradient. Then freeze the encoder and choose the best entry for each image independently.

For squared error that entry is the mean of the encoded views. If three equally likely crops produce 1, 2 and 6 in one coordinate, their best shared target is 3. A single crop gives a noisy estimate of that target. The predictor might learn to approximate the mean over repeated visits to the image.

SimSiam never actually builds this store of vectors. The authors [tested a variant](https://arxiv.org/pdf/2011.10566#page=6) that cached targets for multiple steps. Updating every 100 steps worked, reaching 68.9% compared with 68.1% for one step. That supports the analogy. Why training avoids the constant solution remains a separate question.

### Which method would I train?

In the [head-to-head ResNet-50 comparison](https://arxiv.org/pdf/2011.10566#page=7), SimSiam led the authors’ reproduction of BYOL at 100 epochs, 68.1% to 66.5%. At 800 epochs BYOL led 74.3% to 71.3%. The two methods used different batch sizes. I’d compare the costs under my own training budget, then test the feature I actually care about. The [SimSiam article](/presentations/simsiam) follows that comparison through to detection and segmentation.

I’d still start with the dog. Before launching a long training run, I’d look at a dozen pairs of crops side by side. What’s the easiest clue they share? If it’s the grass, would I be happy with an encoder that recognized the lawn?

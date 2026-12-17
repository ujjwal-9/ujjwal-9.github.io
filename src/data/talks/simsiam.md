Suppose two training runs start from the same weights and see the same images. They make identical predictions and report the same loss. Then you call `backward()`, and the updates are different.

That’s the experiment I’d use to introduce [*Exploring Simple Siamese Representation Learning*](https://arxiv.org/abs/2011.10566) by Xinlei Chen and Kaiming He. The difference fits in one line of PyTorch. It’s also why I’d be suspicious of a run that reached the lowest possible loss almost immediately.

## How much of the network can we remove?

Take one photograph of a bicycle. Crop it twice, once around the handlebars and once around the front wheel. A *Siamese network* runs both pictures through an encoder with shared weights. It turns each crop into a vector, a list of numbers that describes the view. We’d like to recognize the bicycle from either crop.

During training all we know about these two pictures is that they came from the same photograph. We can use one to set a prediction task for the other. There are several ways to do this, and it helps to ask what answer would count as correct.

<figure>
  <img src="/talk-art/simsiam/4-1.png" width="600" alt="SimCLR compares different images, BYOL maintains a momentum encoder, SwAV uses assignments and SimSiam keeps a predictor and a shared encoder." loading="lazy">
  <figcaption>Follow the dashed arrows to see where gradients flow. The components in red are absent from SimSiam. <a href="https://arxiv.org/pdf/2011.10566#page=8">Chen and He, Figure 3</a>.</figcaption>
</figure>

In [SimCLR](https://arxiv.org/abs/2002.05709) the handlebars have to pick their own wheel out of a batch of crops. A larger batch gives the model more alternatives. [MoCo](https://arxiv.org/abs/1911.05722) keeps a queue of earlier examples for the same purpose. In [SwAV](https://arxiv.org/abs/2006.09882), the handlebars predict how the wheel is assigned to a set of learned prototypes. Those assignments are computed during training.

[BYOL](/presentations/byol) takes a different route. It asks the handlebars to predict the wheel’s feature vector directly. A second encoder supplies the target, and its weights follow a moving average of the first encoder’s weights. There are no negative pairs to pick from.

SimSiam keeps that last prediction task and uses the **same current encoder** on both sides. That leaves a puzzle. If the same weights produce both vectors, how can we adjust one side of the comparison while keeping the other still?

## Freeze a value for one comparison

In the paper’s baseline, a ResNet-50 extracts features from each picture. A three-layer projection network turns them into a 2,048-dimensional vector. The authors group these operations together and call the result the encoder. Its two outputs are $z_1$ and $z_2$.

A small predictor takes $z_1$, compresses it to 512 numbers and expands it back to 2,048. Call the prediction $p_1$. The goal is to point $p_1$ in the same direction as $z_2$. The predictor gives one side of the comparison an extra transformation it can learn.

<figure>
  <img src="/diagrams/presentations/simsiam.svg" width="600" alt="A predictor learns from view A using view B as a fixed target. The same network swaps the two views for the other half of the loss." loading="lazy">
  <figcaption>The handlebars supply the prediction and the wheel supplies the target. Trace the backward path until it stops, then swap the views for the second half of the loss.</figcaption>
</figure>

We measure agreement with cosine similarity. Dividing each vector by its length leaves just its direction. Their dot product equals one for identical directions and zero for perpendicular ones. Negating that number gives us a loss to minimize.

$$
D(p,z)=-\frac{p\cdot z}{\|p\|_2\,\|z\|_2}
$$

Suppose the predictor returns $(3,4)$ and the target is $(1,0)$. The prediction has length five. Its unit vector is $(0.6,0.8)$, so the loss is $-0.6$. Swap the views and suppose the second prediction matches perfectly. The two directions together give $(-0.6-1)/2=-0.8$.

Here’s the whole loss calculation once the encoder has produced a batch of vectors for each view.

```python
import torch.nn.functional as F

def match(prediction, target):
    return -F.cosine_similarity(
        prediction, target.detach(), dim=1
    ).mean()

loss = (match(predictor(z1), z2)
      + match(predictor(z2), z1)) / 2
```

In the first term, `z2.detach()` has exactly the same numbers as `z2`. The difference appears when PyTorch traces the loss back to the weights. That path ends at the detached tensor. This is **stop-gradient**.

In the second term, `z2` goes through the predictor and can pass gradients back to the encoder. Both crops get a turn. The two terms contribute to a single update of the shared weights. The next time we encode the wheel, its features can change.

## Is it worth predicting both ways?

Computing the reverse prediction uses the two representations we already have. Could we spend that effort on a fresh pair of crops instead? Chen and He compared these strategies after 100 epochs of pretraining. They froze the learned features and trained a linear classifier on labeled ImageNet images. Accuracy measures how often its first guess was correct.

| Training per image | Top-1 accuracy |
| --- | ---: |
| One pair, one direction | 64.8% |
| Two pairs, one direction each | 67.3% |
| One pair, both directions | 68.1% |

The second row closes much of the gap. Predicting both ways gave the best result here, but even a single prediction produced useful features. That distinction matters when we try to explain why the network works. [The symmetrization experiment is in Section 4.6](https://arxiv.org/pdf/2011.10566#page=5).

## The training curve I’d worry about

Imagine the encoder returns the same vector for every image and the predictor returns that vector too. Every pair has cosine similarity one. A bicycle and a violin look identical to the network. The loss is a perfect $-1$. This is **representation collapse**.

A useful encoder could also score $-1$ if it matched every pair perfectly while giving different images different answers. To tell the two situations apart, look across photographs.

<figure>
  <img src="/talk-art/simsiam/collapse.svg" width="600" alt="One coordinate takes the values minus one, zero, zero and one for four images. A collapsed encoder gives all four images the value one." loading="lazy">
  <figcaption>In this example both encoders match every crop to its partner. Only the left column shows any spread in this coordinate.</figcaption>
</figure>

The four values on the left average to zero. Their squared deviations sum to two. Divide by four and take the square root to get a standard deviation of about 0.71. On the right the spread is zero. A single constant coordinate would be harmless. If *every* coordinate is constant, the representation contains no clue about which image went in.

<figure>
  <img src="/talk-art/simsiam/8-1.png" width="680" alt="Without stop-gradient, loss drops to minus one and feature variation falls to zero. With stop-gradient, variation persists and nearest-neighbor accuracy improves." loading="lazy">
  <figcaption>The orange run wins on training loss and loses on recognition. <a href="https://arxiv.org/pdf/2011.10566#page=3">Chen and He, Figure 2</a>.</figcaption>
</figure>

The middle plot measures this spread for each coordinate of the normalized projection, averaged over coordinates. The right plot asks whether nearby images in feature space tend to have the same label. That nearest-neighbor check gives a quick indication of progress during training.

Removing `detach()` made the spread practically vanish. The linear classifier trained after pretraining scored 0.1% on ImageNet, chance level across 1,000 classes. With stop-gradient it scored 67.7%. Poor classification on its own could mean training went wrong in any number of ways. The combination of a near-perfect training loss and vanishing variation is what makes this case so clear.

## Why the predictor matters

What if we remove the extra network and compare $z_1$ and $z_2$ directly? Each term now measures exactly the same symmetric function of the two vectors. One term lets gradients through the first vector, the other through the second. Averaging them gives half the gradient of an ordinary two-sided comparison. Its direction is unchanged.

That’s a problem for the idea that adding `detach()` anywhere will fix collapse. The authors observed collapse with this identity predictor. Freezing a randomly initialized predictor failed differently. Its loss stayed high. A trainable predictor could keep adapting as the encoder changed.

The [next experiments](https://arxiv.org/pdf/2011.10566#page=4) are useful if you’re implementing the method.

- **Learning rate.** Decaying the encoder’s learning rate while keeping the predictor’s rate constant raised top-1 accuracy from 67.7% to 68.1%. The later experiments use this setting.
- **Batch size.** With stochastic gradient descent and a learning rate scaled with batch size, 64 images gave 66.1% and 256 gave 68.1%. The largest batch tested, 4,096, scored 64.0%. There’s no pool of negatives here that grows with the batch.
- **Normalization.** Removing batch normalization from the projection and prediction networks yielded 34.6%. Restoring it in the hidden layers and at the projector output brought accuracy back to 68.1%. Adding it to the predictor output made the loss oscillate.
- **Similarity measure.** Interpreting the coordinates as scores for artificial categories and comparing their softmax distributions with cross-entropy also worked, reaching [63.2%](https://arxiv.org/pdf/2011.10566#page=5). Cosine similarity was the better choice in this setup.

## What might the predictor be estimating?

The authors offer a hypothesis. Imagine keeping a notebook with one target vector per photograph. Each time we see the bicycle, we train its crop to predict the entry for that bicycle.

Call the encoder $F_\theta$, a random transformation $T$ and the entry for photo $x$ the vector $\eta_x$. For a simpler version of the problem, use squared distance and average over photographs and transformations.

$$
L(\theta,\eta)=\mathbb E_{x,T}\big[\|F_\theta(T(x))-\eta_x\|_2^2\big]
$$

There are two sets of unknowns. The analogy to *k*-means clustering is helpful here. In *k*-means we hold cluster centers fixed and assign examples to them, then hold assignments fixed and move the centers. Here the encoder parameters are shared across the dataset and each image has its own adjustable vector. The vector can take continuous values, so we never have to choose a discrete cluster.

**Hold the notebook fixed.** Update the encoder with stochastic gradient descent. During this step the target is constant. That gives us a reason to stop the gradient on that path.

**Hold the encoder fixed.** Now each photograph can update its entry independently. Which single target gives the smallest average squared error across all its possible crops?

<figure>
  <img src="/talk-art/simsiam/crop-mean.svg" width="600" alt="The average squared error for observations 1, 2 and 6 reaches its minimum at a target value of 3." loading="lazy">
  <figcaption>A target of two has an average squared error of 5.67. Moving to three lowers it to 4.67.</figcaption>
</figure>

Take one feature and three equally likely crops with values 1, 2 and 6. Predicting two gives squared errors of 1, 0 and 16. Predicting three gives 4, 1 and 9. We’ve made the two easier crops slightly harder to fit, but the gain on the third more than compensates. The minimum occurs at their mean, $(1+2+6)/3=3$. The same argument applies to each coordinate.

SimSiam never stores that notebook. A second random crop gives one noisy sample of what the encoder produces for this image. Over many visits to the bicycle, the predictor might learn to estimate the average across views.

The authors [tested this interpretation](https://arxiv.org/pdf/2011.10566#page=6) by computing targets in advance and reusing them for several updates. Refreshing after one, ten or one hundred steps gave 68.1%, 68.7% and 68.9% respectively. Even a full epoch between refreshes gave 67.0%. Another variant kept a running average of each image’s features and reached 55.0% without a predictor.

Those results make the alternating procedure plausible. The constant-vector solution still minimizes the simplified objective. Explaining why the optimizer avoids it is a separate question.

## How far do the features travel?

<figure>
  <img src="/talk-art/simsiam/12-1.png" width="555" height="134" loading="lazy" alt="ImageNet top-1 accuracy after 100 to 800 epochs. SimSiam leads at 100 epochs and BYOL leads at 800.">
  <figcaption>Read down one column to compare ImageNet accuracy after the same number of epochs. Each method uses a ResNet-50 encoder. A plus sign marks an improved reproduction. <a href="https://arxiv.org/pdf/2011.10566#page=7">Chen and He, Table 4</a>.</figcaption>
</figure>

I’d start with the 100-epoch column. Across these ResNet-50 runs, SimSiam scored 68.1% and the authors’ reproduction of BYOL scored 66.5%. At 800 epochs the order reversed. BYOL reached 74.3% and SimSiam reached 71.3%. Even with the same backbone and two views per image, the methods used different batch sizes and training recipes. Matching the number of epochs answers only part of the comparison.

<figure>
  <img src="/talk-art/simsiam/12-2.png" width="680" height="184" loading="lazy" alt="Detection and instance segmentation scores on VOC and COCO. The base SimSiam run improves on supervised pretraining for VOC detection but scores similarly on COCO masks.">
  <figcaption>Compare the detection and mask scores after 200 epochs of self-supervised pretraining on ImageNet. Bold scores fall within 0.5 points of the best in each column. <a href="https://arxiv.org/pdf/2011.10566#page=7">Chen and He, Table 5</a>.</figcaption>
</figure>

Now look at object detection. Recognizing a bicycle is useful, but can a detector draw a box around it? The authors fine-tuned a detector on VOC 2007 using features pretrained for 200 epochs. The base SimSiam run reached 47.0 average precision, compared with 42.4 from supervised ImageNet pretraining. On COCO instance segmentation, where each object needs a pixel mask, those same initializations gave almost identical mask scores, 33.2 and 33.3.

If I had one afternoon to debug a new run, I’d log the spread of the normalized projections, save the nearest neighbors of a few familiar photos and watch the training loss alongside them. The wheel and handlebars should come closer together. I’d also like to know what happened to the violin.

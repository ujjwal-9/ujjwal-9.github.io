Push a chair up against a wall. Pick a point on the back of the chair. Which is closer to it, the wall or the seat?

With a ruler, I’d pick the wall. Running my finger along the chair, I can get to the seat without ever touching the wall. A model labeling the room could use both answers.

[VMNet](https://arxiv.org/abs/2107.13824) explores that idea in 3D scans. In the second half of this talk, I switch to a different experiment. Can deliberately removing some of a network’s weights help it learn from rare photographs? Both papers made me want to look more closely at the examples hidden inside an average score.

## Two ways to be a neighbor

Start with a **point cloud**, a collection of samples with 3D positions and perhaps a color at each position. A **mesh** connects vertices with edges to form faces, usually triangles. Those connections tell us which parts of a surface touch. The task here is *semantic segmentation*. We want to give each vertex a category such as chair, floor or wall.

I find it easiest to see the problem with a strip of paper. Cut it 20 cm long, fold it in half and hold the two ends 2 cm apart.

<figure>
  <img src="/diagrams/presentations/vmnet.svg" width="600" height="262" alt="Two points on a folded surface are close across a gap. Following the surface takes a longer route down into the fold and back up.">
  <figcaption>Follow the dashed line through the air, then trace the longer path across the crease. Folding the paper changes only the first distance.</figcaption>
</figure>

The straight line between the midpoints of the ends measures **2 cm** in Euclidean space. The shortest route along the paper, the **geodesic distance**, is still **20 cm**. A search within 3 cm includes the other end in the first case and misses it by 17 cm in the second.

On a mesh, passing messages along edges gives the model a neighborhood tied to the surface. VMNet can use this local evidence without calculating the shortest path between every pair of vertices in a room.

## Following a chair through the network

A **voxel** is a cell in a 3D grid. Put a grid over the room and average the colors of all the vertices in each occupied cell. VMNet uses 2 cm cells at the input. Two vertices near the seat can easily end up in one cell. The average color survives. The edge that connected them disappears from the grid.

Why take that risk? A grid gives the network a consistent way to ask what lies above, beside or behind a point. And a sparse convolution works with occupied locations, saving the cost of storing a dense block of empty air above the chair.

<figure>
  <img src="/talk-art/vmnet/11-1.png" width="690" height="182" loading="lazy" alt="The upper branch coarsens and restores a voxel grid. Downward arrows send spatial features to a mesh decoder at several scales.">
  <figcaption>Follow the voxel grid across the top. At each downward arrow, features from the grid pass to the mesh vertices below. This simplified view omits skip connections. <a href="https://arxiv.org/pdf/2107.13824v1#page=3">Hu et al., Figure 3</a>.</figcaption>
</figure>

The **voxel branch** follows a U-Net layout. Downsampling lets a feature gather information from a wider area. Upsampling brings the features back to finer locations. Skip connections let the decoder reuse details from the encoder at the same scale. A feature here is a list of numbers that might eventually help distinguish a broad flat wall from a thin chair back.

The **mesh branch** needs a surface at each corresponding scale. To see why, follow a vertex near the top of the chair as the mesh gets simpler.

## How to remove vertices and find them again

The first two mesh levels use **vertex clustering**. Group the vertices in each grid cell and replace them with a representative. The authors use 2 cm cells and then 4 cm cells. This step reduces small fluctuations in noisy scans, but a cell can also contain parts of two separate surfaces.

At coarser levels the authors switch to **quadric error metrics**, or QEM. Now the question is which edge to collapse next. Imagine merging the endpoints of an edge in the middle of a flat wall. A new point anywhere on that plane stays flush with the wall. At a corner, moving away from the intersection can distort two faces at once.

For a face with unit normal $(a,b,c)$, the squared distance from a proposed position $(x,y,z)$ to its plane is

$$
(ax+by+cz+d)^2.
$$

Write the plane as $p=(a,b,c,d)^T$ and the candidate as $v=(x,y,z,1)^T$. Each incident plane contributes a small matrix $pp^T$. Add those matrices at each endpoint to get $Q_1$ and $Q_2$. The cost of the merge is $v^T(Q_1+Q_2)v$.

Here’s how I’d implement the [classic contraction procedure](https://www.cs.cmu.edu/~garland/Papers/quadrics.pdf).

1. For each eligible pair, minimize that cost. Setting the three spatial derivatives to zero gives a linear system. On a flat patch it may have no unique solution, so compare alternatives such as the endpoints and midpoint.
2. Put the candidates in a priority queue with the cheapest one first.
3. Collapse that pair, update the adjacent faces and recompute the affected costs. Repeat until the mesh reaches the desired size.

VMNet keeps about 30% of the previous level’s vertices at each QEM step. Using QEM directly on the noisy original scan can spend too much of the available detail on small, accidental bumps.

<figure>
  <img src="/talk-art/vmnet/13-1.png" width="680" loading="lazy" alt="The room mesh loses vertices in successive simplification steps. The decoder restores finer meshes and produces a colored segmentation.">
  <figcaption>The two simplification steps at left prepare the return paths at right. Detail from <a href="https://arxiv.org/pdf/2107.13824v1#page=3">VMNet, Figure 3</a>.</figcaption>
</figure>

A **trace map** records the destination of each fine vertex. Suppose vertices 8, 12 and 19 all become vertex 3. During unpooling, all three can look up the feature at 3. Their order in a file doesn’t matter as long as the correspondence stays intact. That lookup gives them a common starting point. The finer mesh and the next grid projection can distinguish them again.

## How a grid value reaches a vertex

Pair each grid $S_l$ with its mesh $M_l$. A vertex rarely lands exactly on a grid sample. Rounding to the nearest sample would make its feature jump as it crossed a boundary.

VMNet uses **trilinear interpolation**. I like to work it out on one face of the cube first. Take one feature channel with values 2 and 6 along the top edge and 4 and 8 along the bottom.

<figure>
  <img src="/diagrams/presentations/interpolation.svg" width="540" height="288" loading="lazy" alt="At a quarter of the width, the top and bottom edges interpolate to 3 and 5. The point halfway between them has value 4.">
  <figcaption>The orange point is one quarter of the way across the square. The left corners carry three times the weight of the right ones.</figcaption>
</figure>

The top edge gives $0.75(2)+0.25(6)=3$. The same calculation on the bottom gives 5. Halfway down, the value is 4. Repeat on the opposite face of the cube. If that face gives 8 and our vertex sits a quarter of the way toward it, the final value is $0.75(4)+0.25(8)=5$.

All eight corners contribute. Two vertices can share those eight neighbors and still receive different features.

## Which neighbors get a vote?

At the coarsest level, VMNet projects the grid features onto the mesh and refines them along its edges. The first ring of neighbors of vertex $i$, written $N_i$, consists of the vertices connected to it by one edge.

<figure>
  <img src="/talk-art/vmnet/18-1.png" width="640" loading="lazy" alt="Neighboring vertices send information along mesh edges to a central vertex. Two attention layers with skip connections update the central feature.">
  <figcaption>The edges determine who can contribute. Attention determines how much each neighbor contributes. <a href="https://arxiv.org/pdf/2107.13824v1#page=4">VMNet, Figure 5</a>.</figcaption>
</figure>

For **intra-domain attention**, small neural networks transform the center’s feature into a query and each neighbor’s feature into a key and a value. Compare the query with each key by a dot product, scale by the square root of the channel count and apply softmax across the neighbors. This produces weights that sum to one.

Suppose two neighbors offer values 2 and 8 in one channel. Equal weights give 5. With weights 0.8 and 0.2, the message becomes 3.2. The layer adds that message to a learned transformation of the center’s own feature. A second layer can now draw on information that traveled two edges.

<figure>
  <img src="/talk-art/vmnet/19-1.png" width="640" loading="lazy" alt="A feature projected from the voxel grid at the center attends to features from surrounding mesh vertices.">
  <figcaption>In the fusion step, the blue input comes from the grid. Its neighbors supply surface features. <a href="https://arxiv.org/pdf/2107.13824v1#page=5">VMNet, Figure 6</a>.</figcaption>
</figure>

At the next finer level, **inter-domain attention** changes the source of the query. The projected voxel feature now asks which nearby *surface* features to use. VMNet fuses those inputs, refines the result within the mesh and unpools again. The final fine features support a class prediction at each vertex.

An earlier model, [DualConvMesh-Net](https://arxiv.org/abs/2004.01002), also considers both kinds of proximity. It uses graph neighborhoods for both and concatenates the resulting features. VMNet changes the spatial operator to sparse voxel convolution and learns how to combine the branches. A direct comparison between the two models changes several things at once.

## What did the extra geometry buy?

Suppose an annotator labels ten vertices as chair. The model labels eight, six of them correctly.

<figure>
  <img src="/diagrams/presentations/chair-iou.svg" width="540" loading="lazy" alt="Four chair vertices were missed, six were correctly labeled and two extra vertices were labeled chair.">
  <figcaption>The overlap counts six vertices. Counting each vertex only once gives twelve in the union.</figcaption>
</figure>

Intersection over union, or IoU, is $6/(10+8-6)=50\%$. Averaging this fraction over the 20 valid ScanNet classes gives each class equal weight. VMNet reports **74.6% mean IoU on the ScanNet test set**. Its [validation experiments](https://arxiv.org/pdf/2107.13824#page=7) answer more focused questions.

| What changes? | Mean IoU on ScanNet validation |
| --- | --- |
| Branches at comparable model sizes | Mesh 58.1%, grid 71.0%, both 73.3% |
| Adding components to the original baseline | Grid 70.2%, with mesh aggregation 72.1%, with fusion too 73.3% |
| Neighbor weighting | Vector attention 72.3%, EdgeConv 72.6%, scalar attention 73.3% |
| Simplification | Clustering 72.3%, QEM 72.9%, both in sequence 73.3% |

The two grid scores puzzled me at first. For the first comparison, the authors widen the single-branch models to bring their parameter counts closer to the full model. The second starts from the actual voxel branch. Subtracting 71.0 from 73.3 answers a different question from subtracting 70.2.

I’d still like to measure just the points where chairs almost touch walls. A higher mean can tell us the combination helped overall. It can’t tell us how much of that gain came from those particular boundaries.

## A second experiment with a misleading average

Imagine training two image encoders on the same number of photographs. One collection is balanced. In the other, a few classes appear hundreds of times and some appear only five times. Neither encoder sees labels during pretraining. Which one will recognize the rare classes?

[Jiang and colleagues](https://proceedings.mlr.press/v139/jiang21a.html) ran [this experiment on CIFAR-100](https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=6). After pretraining, they froze each encoder and trained a linear classifier on its features. Overall accuracy went **up** from 46.69% to 47.11% with the imbalanced collection. For the least frequent group it went **down** from 46.32% to 43.36%.

That reversal is the reason I included the second paper in this talk. It suggests a difficult problem. If you have no labels during pretraining, how can you discover which images need extra attention?

## What does a smaller network forget?

[Hooker and colleagues](https://arxiv.org/abs/1911.05248) compared the predictions of compressed and uncompressed networks. A small change in top-1 or top-5 accuracy can hide many images on which the models disagree. The authors called images particularly sensitive to pruning *pruning identified exemplars*, or PIEs.

People also found many of these examples challenging. The study found sensitivity to image corruptions and naturally occurring difficult examples increased with compression. A pruning-sensitive image could be unusual even in a common class. That distinction matters when we use pruning as a clue to rarity.

**Self-Damaging Contrastive Learning**, or SDCLR, turns the clue into a training signal. Start with [SimCLR](https://arxiv.org/abs/2002.05709). Two crops of the same photograph pass through a shared encoder and projection head. Training rewards representations that match each other more closely than they match views of other photographs.

<figure>
  <img src="/talk-art/vmnet/35-1.png" width="670" loading="lazy" alt="Two crops of a husky pass through a full network and a pruned version. The two branches learn to agree on the image.">
  <figcaption>Follow the lower crop. Some weights that helped encode the upper crop are missing on this path. <a href="https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=2">Jiang et al., Figure 1</a>.</figcaption>
</figure>

SDCLR masks small-magnitude weights on one branch. The remaining weights are shared, while each branch keeps its own batch normalization. The authors refresh the pruning mask at the start of each epoch. The mask stays fixed for that epoch, but training continues to change the shared weights. In [the paper’s default settings](https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=5), the sparse branch masks 90% of the weights on CIFAR and 30% on ImageNet.

## How disagreement affects the loss

Take one crop $i$ and its matching view $j$. Let $s_{ik}$ be the cosine similarity of two projected features. With temperature $\tau$, one direction of the normalized temperature-scaled cross-entropy loss is

$$
-\log\frac{\exp(s_{ij}/\tau)}
{\sum_{k\ne i}\exp(s_{ik}/\tau)}.
$$

The denominator includes the match and every other view except the anchor itself. For a tiny example, set the temperature to 1 and give two negatives similarity zero. If the match scores 1, its share of the denominator is about 0.576 and the loss is about 0.55. If pruning drops the match to zero while everything else stays fixed, its share falls to a third and the loss rises to about 1.10.

The objective has no explicit rare-class weight. The hope is that pruning disturbs some overlooked examples more than familiar ones. The extra disagreement makes those pairs harder to match. Which photographs create that signal can change as the model learns.

## Testing the long tail

The authors use **Many**, **Medium** and **Few** to group classes by their frequency during pretraining. For the CIFAR subsets they use roughly thirds. In the CIFAR-100 example the groups have 106–500, 20–105 and 5–19 images per class respectively. For ImageNet they use more than 100, 20–100 and fewer than 20.

To check the learned features, freeze the encoder and train a linear classifier with labels from the balanced parent dataset. Repeat using only 1% of that dataset for the classifier. This second test asks how much a small number of labels can recover.

<figure>
  <img src="/diagrams/presentations/long-tail.svg" width="600" height="320" loading="lazy" alt="With full labels, SDCLR scores above SimCLR in all three CIFAR-100 frequency groups. Few improves from 43.36 to 52.10 percent.">
  <figcaption>Each line compares two methods within one group. Values from <a href="https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=7">Jiang et al., Table 4</a>.</figcaption>
</figure>

With the full labeled dataset, the least frequent group gains **8.74 percentage points**. The most frequent group gains 8.44 points too. The gap between the two groups only shrinks from 6.74 to 6.44 points. A useful improvement in rare-class accuracy and a more balanced representation are different claims.

<figure>
  <img src="/talk-art/vmnet/45-1.png" width="680" height="158" loading="lazy" alt="Few-shot results comparing SimCLR and SDCLR on CIFAR-10, CIFAR-100 and ImageNet-100-LT. On CIFAR-100, Few improves while Many drops by one point.">
  <figcaption>Compare the two CIFAR-100 rows with only 1% of labels available. Higher accuracy is better. A lower Std means the three groups scored more evenly. <a href="https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=8">Jiang et al., Table 5</a>.</figcaption>
</figure>

With 1% of the labels, CIFAR-100 accuracy in Few rises from 15.99% to 20.55%, while Many drops from 30.72% to 29.72%. The reported spread across groups falls from 6.27 to 3.98 points. On CIFAR-10, both groups improve, but Few gains 8.58 points while Many gains just 0.50. I’d want both columns before deciding whether this trade is worthwhile.

The data distribution matters too. In [the ImageNet experiments](https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=7), the authors compare long tails shaped by Pareto and exponential distributions with equally sized balanced samples. With the exponential split, the few-shot score in Few falls from 32.17% to 28.02%. With the Pareto split it barely changes, from 27.82% to 27.21%.

## Are these the images pruning actually finds?

<figure>
  <img src="/talk-art/vmnet/46-1.png" width="520" height="284" loading="lazy" alt="Across training epochs, the frequency groups contribute different shares of the one percent of CIFAR-100 test images most affected by pruning.">
  <figcaption>Pick one epoch. Each color shows one group’s share of the 1% of CIFAR-100 images most affected by pruning. <a href="https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=8">Jiang et al., Figure 2</a>.</figcaption>
</figure>

The authors compare features before and after pruning and select the 1% of test images whose features change most by cosine similarity. The medium and rare groups often account for more of that set than the frequent group. These percentages measure **who gets selected**. The earlier tables measure **who gets classified correctly**.

<figure>
  <img src="/talk-art/vmnet/47-1.png" width="510" height="281" loading="lazy" alt="Paired Grad-CAM heatmaps for four rare-class photographs, with SimCLR above and SDCLR below.">
  <figcaption>Compare each column vertically. The highlighted areas show where the activation maps differ for one example. <a href="https://proceedings.mlr.press/v139/jiang21a/jiang21a.pdf#page=9">Jiang et al., Figure 5</a>.</figcaption>
</figure>

The heatmaps give me a reason to inspect a photograph more closely. To find out whether the change helped, I’d go back to the label and check the prediction. That’s the same check I wanted for the chair against the wall. Choose the difficult cases first, then measure what happened to them.

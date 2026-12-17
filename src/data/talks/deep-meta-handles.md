Take a dining chair and make the back a little taller. I’d probably grab the two top corners and pull them up. What should happen to the slats between them? And how do I keep the seat where it is?

That familiar gesture hides two decisions. We choose which points to move together, then decide how far to move them. [DeepMetaHandles](https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf) learns both from collections of 3D shapes.

What I like about this paper is that I can test its central idea with one slider. If I raise the backrest, do the legs stay planted?

## Moving a surface with a few points

A mesh connects vertices into faces, usually triangles. Generating a new chair from scratch would require choosing where the vertices go and how to connect them. Two perfectly good meshes of the same chair could have different numbers of triangles, making a vertex-by-vertex comparison difficult.

Here we already have a chair. We can keep its triangles connected and change the positions of the vertices. That choice gives us a way to track each patch of material during an edit. It also puts a limit on the result. Stretching the legs can change their shape, but creating a new gap through a solid seat would require changing the connectivity.

<figure>
  <img src="/diagrams/presentations/deep-meta-handles.svg" width="600" height="274" alt="Two points at the top of a chair back move upward together. The triangles stretch between the seat and the new top edge.">
  <figcaption>The dotted line marks the old height. Follow a triangle halfway up the backrest and watch which of its edges stretch.</figcaption>
</figure>

To move thousands of vertices at once, pick a few **control points** from the mesh. Each can translate along three axes. The authors spread them out by repeatedly choosing the vertex farthest from its nearest existing control, measuring distance along the surface. Two points on opposite sides of a thin armrest may be only a centimeter apart through the wood and much farther apart along the surface. [VMNet](/presentations/vmnet) uses that distinction for a different task.

## How much does each vertex move?

Imagine a triangle with two corners on a movable rail and one on the fixed seat. A point inside it has **barycentric coordinates**, three weights that add to one. If those weights are 0.25, 0.25 and 0.5, the point sits halfway between the midpoint of the rail and the seat corner.

Lift both rail corners by 4 cm. The point rises by

$$
0.25(4)+0.25(4)+0.5(0)=2\text{ cm}.
$$

That calculation also works for a mesh vertex influenced by three controls, provided its weights have those values. The hard part is finding a sensible set of weights across a whole chair.

Put the $n$ vertex positions in an $n \times 3$ matrix $V$ and the $c$ controls in a $c \times 3$ matrix $C$. In the paper’s notation,

$$
V = WC.
$$

The $n \times c$ matrix $W$ gives each vertex one row of weights. For an edit I find it useful to read the same relationship as $\Delta V = W\Delta C$. The row for our example point gives the 2 cm rise. A row dominated by the fixed seat might barely move.

## How smooth should the motion be?

A control’s influence can change sharply across a small patch of triangles. Pull a control and that change may show up as a crease. We’d like nearby points to respond smoothly while still respecting the motion at the controls.

To compute **biharmonic coordinates**, we solve a smooth interpolation problem subject to handle constraints. One way to picture it is to give a single control weight one and the others zero, then find a smoothly varying influence across the shape. Repeat for the remaining controls to build the columns of $W$.

There’s a subtlety in the grid illustrations in the presentation. In a [two-dimensional example by Weber and colleagues](https://roipo.github.io/publication/2012-weber-biharmonic/Biharmonic.pdf#page=6), you can fix where the boundary goes and still change the interior. Imagine drawing short lines perpendicular to the edge. Their new directions and lengths describe how quickly the map changes as you move inward. Force that change to be too large and parts of the grid can fold over one another.

The chair model has a different setup. Its handles are individual points. The authors prepare a watertight mesh, fill its volume with tetrahedra and precompute the biharmonic weights. Once the weights are available, evaluating a new edit is a matrix multiplication. The expensive numerical work happens during preparation.

<figure>
  <img src="/talk-art/deep-meta-handles/2-1.png" width="620" loading="lazy" alt="Moving the red control upward shortens one chair leg. Moving it sideways bends the leg outward.">
  <figcaption>Compare the red foot with the other three. Even a smooth deformation can leave a chair standing on three legs. <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=3">Liu et al., Figure 2</a>.</figcaption>
</figure>

## One number for four legs

The paper uses 50 control points per shape. Each can move along three axes, giving us 150 numbers to choose. I’d much rather adjust the length of all four legs with one number.

A **meta-handle** is a pattern of offsets across the controls. A single pattern $M_i$ has 50 rows, each containing the movement of one control along the three axes. One pattern might move all four feet down together. Another might spread them apart. A coefficient $a_i$ sets the strength of each pattern.

$$
V' = W\left(C_0 + \sum_{i=1}^{m} a_i M_i\right).
$$

Start at the original positions $C_0$. Multiply each pattern by its coefficient, add up the movements, then let $W$ carry the changes to the surface. Set all coefficients to zero to recover the rest configuration in this model.

The authors allow up to **15 coefficients**. The model can give an unneeded control a range of zero. I’d expect a control for bending an armrest to be much less useful on a stool.

## What goes into MetaHandleNet?

The model has to discover which controls belong together. The same control index could land on a leg in one chair and the seat of another. To understand the network, follow a sample from the seat and a control on the backrest.

<figure>
  <img src="/talk-art/deep-meta-handles/10-1.png" width="690" height="142" loading="lazy" alt="PointNet features, control positions and biharmonic weights enter a shared network. Pooling over surface points produces a feature for each control and the network predicts movements and ranges.">
  <figcaption>The central block pairs each surface point with each control. The network uses those pairs to predict how the controls can move and how far each edit can go. <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=4">Liu et al., Figure 3</a>.</figcaption>
</figure>

1. Sample 4,096 points uniformly on the surface. For a sample inside a triangle, interpolate the three corner rows of $W$ using barycentric coordinates. The sample now has a weight for every control.
2. PointNet encodes each sample with 64 numbers. Add the influence of the chosen control and its three original coordinates. This gives $64+1+3=68$ numbers for the pair.
3. A small shared network processes the pairs. For each control, take the maximum in each feature channel over the sampled points. Reordering the samples leaves that maximum unchanged.
4. Use each control’s pooled features and position to predict three offsets per meta-handle. The model normalizes each complete pattern and predicts a lower and upper bound for its coefficient.

For this chair there are $4{,}096 \times 50$ point-control pairs. The person editing the chair sees at most 15 settings.

## How does the network learn the ranges?

Give the model two different chairs. **MetaHandleNet** sees the source chair and proposes the controls and their ranges. **DeformNet** also sees the target chair and chooses settings within those ranges to bring the source closer to the target.

<figure>
  <img src="/talk-art/deep-meta-handles/14-1.png" width="600" loading="lazy" alt="One branch samples a random deformation within predicted ranges. A second branch feeds the target shape to DeformNet to predict settings that match it.">
  <figcaption>Trace the target chair’s path. It helps choose the settings for this particular edit. The source chair supplies the available controls. <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=4">Liu et al., Figure 4</a>.</figcaption>
</figure>

The authors train both networks together. The fitting loss rewards settings that can reach a range of target chairs. Two other losses check what happens when we pick settings at random. Finally, a disentanglement loss encourages controls with distinct jobs.

$$
L=L_{\mathrm{fit}}+L_{\mathrm{geo}}+L_{\mathrm{adv}}+L_{\mathrm{disen}}.
$$

This is how the ranges get supervision. Make them too narrow and the model struggles to fit a tall target. Make them too wide and a random sample might pull the backrest through the seat. Nobody has to supply a label saying how tall a chair should be.

## Why measure the fit twice?

A target chair might have a different number of slats. We can still sample points from both surfaces and ask how far each point lies from its closest counterpart. **Chamfer distance** combines the two directions of that search.

<figure>
  <img src="/diagrams/presentations/chamfer.svg" width="550" loading="lazy" alt="The edited set contains points at zero and five. The target adds a point at one, whose nearest edited point is zero.">
  <figcaption>The rows are separated so you can see the matches. Only the horizontal coordinate counts in this example.</figcaption>
</figure>

Every edited point has an exact match in the target. The first pass gives zero. Reverse the search and the extra point at 1 has a nearest neighbor at 0. Its squared distance is 1. Summing the squared distances in both directions gives 1 in this example. Implementations that average over each set give the terms a different scale.

Now imagine fitting a four-legged chair to a swivel chair with a central post. Pulling all four legs toward the center might reduce the distance. What would stop the model from producing a tangle of legs?

## What smoothing teaches us about distortion

Take a noisy profile through a scanned surface. Replace each interior height with a blend of its current value and the average of its neighbors. Rapid up-and-down changes fade. A long, gentle slope changes less. That’s the idea behind smoothing as a low-pass filter.

<figure>
  <img src="/diagrams/presentations/smoothing.svg" width="550" loading="lazy" alt="A middle vertex at height seven moves halfway toward the average height of its two neighbors at two and four. Its new height is five.">
  <figcaption>The neighbors stay fixed. Their average is 3. Move halfway from 7 toward 3 and the peak drops to 5. One more step takes it to 4.</figcaption>
</figure>

The difference between a vertex and its neighborhood average is a simple **discrete Laplacian**, up to the sign convention. Repeat the smoothing step on a closed curve and it can shrink dramatically. On a chair, the top edge of a squared-off backrest might round over. A filter can remove a deliberate ridge just as readily as a scanning artifact.

One approach in [Laplacian mesh optimization](https://igl.ethz.ch/projects/Laplacian-mesh-processing/Laplacian-mesh-optimization/lmo.pdf) is to hold high-curvature vertices closer to their original positions. Another is to reduce how strongly the smoothing constraint acts there.

On a triangle mesh, equal weights also ignore the spacing and angles of the triangles. The **cotangent Laplacian** weights an interior edge using the cotangents of the two angles opposite it. For a flat interior patch these weighted differences cancel, even with uneven sampling. On a curved surface the operator approximates a curvature vector along the normal.

DeepMetaHandles compares the Laplacian of the source with the Laplacian after deformation. The loss penalizes how much this local shape description changes. That distinction is important. The original chair may have a sharp ridge worth preserving.

## What the geometry and the silhouette each catch

The geometry loss adds three checks on a random edit.

- **Symmetry.** Compare the deformed point cloud with its reflection across the plane $x=0$ using Chamfer distance. This prior makes sense for many aligned chairs, tables and cars. I’d reconsider it for a desk with drawers on only one side.
- **Face normals.** Measure the angle between each original triangle’s normal and its new normal. A patch that twists sharply can incur a penalty even if its points lie close to the target.
- **Local shape.** Sum the absolute differences between cotangent Laplacians. This is the distortion check from the smoothing example.

A chair can satisfy local constraints and still look strange in profile. The authors add an adversarial test.

<figure>
  <img src="/talk-art/deep-meta-handles/26-1.png" width="600" loading="lazy" alt="A differentiable renderer turns edited and unedited chairs into silhouettes. A discriminator tries to identify which shapes were edited.">
  <figcaption>The silhouette hides the triangles but can still reveal a bent leg. <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=5">Liu et al., Figure 5</a>.</figcaption>
</figure>

A soft renderer makes a silhouette from a random viewpoint. A 2D classifier learns to distinguish random edits from original shapes. Because the renderer is differentiable, a change in the classifier’s output can send a training signal back to the predicted geometry. A single view can hide a defect, which is one reason to vary the viewpoint.

## How independent are the sliders?

Suppose two sliders both lengthen the legs, but the second also widens the seat. The model can still fit a target by carefully combining them. I’d have a hard time using those sliders on my own.

The paper’s disentanglement loss addresses four different ways controls can interfere.

1. **Sparsity** penalizes the absolute magnitudes of offsets and coefficients, encouraging an edit to use fewer movements.
2. **Covariance** discourages coefficients from changing together across a training batch.
3. **Orthogonality** penalizes overlap measured by dot products between offset patterns.
4. **A singular-value penalty** encourages the control points within one pattern to move along a common direction.

None of those terms tells the model what a leg is. A pair of orthogonal motions might still be awkward for a person to use. I’d test each coefficient separately and watch what else moves.

## Which chair model would you choose?

The [experiments](https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=5) cover 15,522 chairs, tables and cars from ShapeNet. The authors train a separate model for each category, hold out 10% of the shapes for testing and evaluate 3,000 source-target pairs per category.

<figure>
  <img src="/talk-art/deep-meta-handles/28-1.png" width="570" height="150" loading="lazy" alt="With the adversarial term enabled, the chair model with 15 meta-handles scores 6.28 for scaled Chamfer distance and 5.75 for scaled Laplacian distortion. Independent controls score 7.98 and 7.69.">
  <figcaption>Compare rows with the same adversarial setting. Lower scores mean a closer fit (CD, scaled by 100) or less distortion (CotLap, scaled by 10). DoF counts degrees of freedom. <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=8">Liu et al., Table 2</a>.</figcaption>
</figure>

The bottom two rows favor the 15 learned patterns. The top two rows, with the adversarial term removed, favor independent handles on both reported measures. The answer depends on how the model was trained and which properties we measure.

There’s a second question. If I explore the controls freely, how many different kinds of chair can I reach? For each category the authors start from 500 shapes, sample 20 deformations per source and use the remaining shapes as references. Now the unit of comparison is an entire shape.

- **Coverage** matches each generated shape to its closest reference and counts the fraction of distinct references reached. Generating the same chair repeatedly does little for coverage.
- **Minimum matching distance** goes the other way. For each reference, find the closest generated shape and average those distances. A match can count toward coverage even when the distance is large.

<figure>
  <img src="/diagrams/presentations/chair-coverage.svg" width="570" loading="lazy" alt="The full model reaches 64.6 percent coverage and a scaled matching distance of 4.28. Without the disentanglement loss these are 64.1 percent and 4.14.">
  <figcaption>Moving right improves coverage. Moving down improves the nearest match. Chair results from <a href="https://openaccess.thecvf.com/content/CVPR2021/papers/Liu_DeepMetaHandles_Learning_Deformation_Meta-Handles_of_3D_Meshes_With_Biharmonic_Coordinates_CVPR_2021_paper.pdf#page=8">Liu et al., Table 3</a>.</figcaption>
</figure>

Adding the disentanglement loss gains half a percentage point of coverage while the average nearest match gets slightly worse. These [two measures](https://proceedings.mlr.press/v80/achlioptas18a/achlioptas18a.pdf#page=3) reward different things.

For the chair on my screen, I’d come back to the original edit. Raise the backrest a little, then a lot. Check the slats, the seat and the four feet. The most useful control is one whose effect I can predict before I move it.

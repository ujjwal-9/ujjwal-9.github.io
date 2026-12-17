Two readers look at the same head CT. Both give it an eight out of ten. How closely did they agree?

I’d like to show you how they could agree on the score while sharing just one of the regions they marked. It’s a small example of a problem I care about in medical imaging. If a model gets the right number, how do I know it found the right tissue?

To work that out, we need to see what a reader actually counts. We’ll follow the same landmarks across slices, change how the CT is displayed and look at what happens when a scan is repeated several hours later.

*The images here are teaching examples. Interpreting an individual scan requires the full study and clinical context.*

## What can a head CT tell us?

An [ischemic stroke](https://www.cdc.gov/stroke/about/) occurs when a blockage cuts down blood flow to part of the brain. In a hemorrhagic stroke, a vessel leaks or ruptures. Symptoms can look similar. On an early **noncontrast CT**, acquired without injecting contrast material, a reader can look for bleeding, a mass or other explanations for those symptoms. Ischemic injury can still be hard to see.

One clue might be an unusually bright segment of an artery. A clot can produce this [hyperdense vessel sign](https://www.ncbi.nlm.nih.gov/books/NBK546635/). Farther downstream, the brain tissue that artery supplies might look a little darker than its counterpart on the opposite side.

Those are two different observations. Keep them separate. The **Alberta Stroke Program Early CT Score**, or [ASPECTS](https://pubmed.ncbi.nlm.nih.gov/28277460/), records where early ischemic changes are visible in the tissue supplied by the middle cerebral artery (MCA). A bright artery on its own costs no points.

## Finding the right part of the brain

Before looking for a difference between sides, I want to know whose left we’re talking about. Picture yourself at a patient’s feet looking toward their head. That’s the [usual convention for an axial CT](https://pmc.ncbi.nlm.nih.gov/articles/PMC7808021/).

<figure>
  <img src="/diagrams/dicom/orientation.svg" width="540" height="229" alt="An axial view with a dot on the left of the screen, toward the front of the patient’s right side." loading="lazy">
  <figcaption>Cover the side labels and name the patient’s side under the orange dot. Then check the labels.</figcaption>
</figure>

The dot is on the patient’s **right**. On an actual study, check the orientation markers. Some teaching images have been cropped or turned, so I use screen directions when describing an image without markers.

Now imagine following an artery from the center of the brain out to its branches. The MCA supplies much of the outer side of each hemisphere. Smaller branches also reach deep structures. The anterior cerebral artery (ACA) supplies much of the surface near the midline, and the posterior cerebral artery (PCA) supplies much of the back of the brain. The [territories meet](https://www.ncbi.nlm.nih.gov/books/NBK556132/), and their precise boundaries vary.

<figure>
  <img src="/talk-art/aspects/artery-map.png" width="520" alt="Axial anatomy drawing with deep structures labeled on one half. The opposite half shows the lateral and deep MCA branches and adjacent ACA and PCA territories." loading="lazy">
  <figcaption>Follow the gold area from the side of the brain toward the deep branches. Compare it with the blue area near the midline. Illustration from the presentation, © 2002 Sinauer Associates.</figcaption>
</figure>

That boundary matters. A conspicuous finding confined to another arterial territory can be important and still fall outside the ten regions of the original MCA score.

## Ten regions across two levels

The easiest way to learn the map is to pause at two heights. In the first section below you can see the basal ganglia, a group of deep gray matter structures. The second section passes above them. Both show parts of the same hemisphere.

<figure>
  <img src="/talk-art/aspects/4-1.png" width="640" alt="At the basal ganglia level the map labels C, IC, L, I and M1 through M3. At the higher level it labels M4 through M6." loading="lazy">
  <figcaption>The colors identify territories. They carry no information about injury. Map by Osamah Alwalid, Radiopaedia, CC BY-NC-SA.</figcaption>
</figure>

### A route through the deep structures

Find the dark, fluid-filled spaces near the center. These are the lateral ventricles. Start at the front tip of one ventricle, called the frontal horn, and move toward the outer surface.

- The head of the **caudate nucleus (C)** hugs the outer edge of the frontal horn.
- The **internal capsule (IC)** is a band of white matter. Its front portion lies between the caudate head and the lentiform nucleus.
- The **lentiform nucleus (L)** is the wedge of gray matter just beyond that band. It includes the putamen and the globus pallidus.
- Farther out, the **insula (I)** forms a thin ribbon of cortex tucked into the lateral fissure, the deep cleft on the side of the brain.

Try retracing that path on the unlabeled half of the first image. If the band is hard to see, the [sectional anatomy reference](https://pmc.ncbi.nlm.nih.gov/articles/PMC9205844/) and my [head CT anatomy notes](/articles/21/ct-brain-anatomy) show the landmarks in context.

### Why M2 becomes M5

The six remaining regions cover the outer MCA territory. At the lower level, work from front to back through **M1, M2 and M3**. M2 lies lateral to the insula. At the upper level, the corresponding front, middle and back regions are **M4, M5 and M6**.

<figure>
  <img src="/talk-art/aspects/14-1.png" width="640" alt="Two CT sections with region labels printed over the tissue on both sides. M2 is at the outer edge on the left scan and M5 occupies a similar position on the right scan." loading="lazy">
  <figcaption>Find M2, then look at the same screen position on the higher section. The change in the shape of the ventricles helps explain why that point now falls in M5.</figcaption>
</figure>

The two pictures are landmarks in a stack. A reader follows the tissue through adjacent slices. A tilted head can put the two sides at slightly different heights in a single section. I’d check where the ventricles and deep nuclei line up before deciding how much weight to give an asymmetry.

## How edema changes the image

CT measures how strongly tissue weakens an X-ray beam. This is **attenuation**. With ordinary brain display settings, gray matter appears slightly lighter than neighboring white matter. That small difference draws the outline of the insula and helps us see the lentiform nucleus.

When cells lose the energy they need to maintain ion concentrations, water moves into them and they swell. This is **cytotoxic edema**. Initially that movement redistributes water already in the tissue. In **vasogenic edema**, a more permeable blood–brain barrier lets fluid and proteins escape into the space between cells.

<figure>
  <img src="/diagrams/presentations/edema.svg" width="650" alt="Three groups of cells show baseline spacing, water accumulating inside swollen cells and fluid accumulating between cells." loading="lazy">
  <figcaption>Look at the space between neighboring cells. It shrinks as cells swell and widens when fluid collects outside them. Simplified from <a href="https://pubmed.ncbi.nlm.nih.gov/28817088/">Sorby-Adams et al., Figure 1</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</figcaption>
</figure>

These processes can overlap. As more water enters ischemic tissue, [attenuation can fall](https://pmc.ncbi.nlm.nih.gov/articles/PMC8128810/). The gray matter may begin to blend into the white matter. On CT, that can make the insular ribbon look interrupted or the edge of the lentiform nucleus seem to disappear. The structure is still there. We’ve lost the contrast that outlined it.

<figure>
  <img src="/talk-art/aspects/edema-patterns.png" width="640" alt="Two head CTs labeled cytotoxic and vasogenic edema. Yellow arrows point to dark areas reaching the cortex on the left example and concentrated deeper on the right." loading="lazy">
  <figcaption>Follow the darker tissue toward the surface. In the left example it involves gray and white matter. In the right example the outer gray matter is relatively spared. These selected patterns can coexist in a single study.</figcaption>
</figure>

Swelling also changes the shape of the spaces around the tissue. The grooves between folds of cortex are called **sulci**. As the folds swell, these dark grooves narrow or disappear. That’s *sulcal effacement*. More extensive swelling can compress a ventricle or push structures away from the midline. This pressure on nearby structures is called **mass effect**. In large infarcts it [often peaks around days three to five](https://pmc.ncbi.nlm.nih.gov/articles/PMC10607145/), with considerable variation.

## Did the tissue change, or did the display change?

Imagine two points in the same scan, one measuring 30 Hounsfield units (HU) and the other 40 HU. The difference is 10 HU. How far apart will their shades of gray look?

<figure>
  <img src="/diagrams/dicom/window.svg" width="560" alt="A gray scale centered on 40 HU. The 80 HU display window extends approximately from zero to 80 HU." loading="lazy">
  <figcaption>Find 40 HU in the center and imagine a second marker 10 HU to the left. How much of the available gray scale separates the two?</figcaption>
</figure>

A **window** assigns a range of attenuation values to the available shades. The level sets the center. The width determines how much of the range must fit between black and white.

With a linear window 80 HU wide, the gap occupies roughly one eighth of the gray scale. Widen the window to 160 HU and it takes up about one sixteenth. The tissue values are identical in both views. The boundary looks fainter in the second.

That’s why I want comparable [window settings](/articles/20/dicom-intro) before judging a change across scans. The [DICOM standard](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.11.2.html) describes how those values map to the display.

## Following a change across time

The first hours are difficult. Around three to six hours, a boundary in the basal ganglia may already look less distinct. By half a day, the affected tissue can be easier to distinguish. These [observed time ranges](https://pmc.ncbi.nlm.nih.gov/articles/PMC8128810/) overlap, and an early CT can appear normal.

<figure>
  <img src="/talk-art/aspects/four-and-twenty-four-hours.png" width="310" alt="Two CTs labeled A and B. In B the tissue on the left of the screen is darker and the adjacent frontal horn is much narrower." loading="lazy">
  <figcaption>The presentation places A at four hours and B at twenty-four hours. Find the two frontal horns in A first. How much of each horn can you still trace in B?</figcaption>
</figure>

I see two differences on the left of the screen in B. The tissue looks darker, and the dark space inside the ventricle has narrowed. One observation concerns attenuation. The other concerns shape. Recording them separately gives me two things I can check on the slices above and below.

### When a later scan looks more normal

A darker area can become temporarily difficult to see in the following days or weeks. This is the **fogging effect**. The injured tissue approaches the attenuation of its surroundings, so less contrast remains to reveal its outline.

<figure>
  <img src="/talk-art/aspects/fogging.png" width="610" alt="Two arrows on CT A point to darker areas at the back of the brain. Those areas blend into adjacent tissue in CT B." loading="lazy">
  <figcaption>The arrows mark two occipital findings. The authors describe the scans at 36 hours and 18 days after surgery. <a href="https://link.springer.com/book/10.1007/3-540-30810-5">Camargo et al., Figure 3.3</a>.</figcaption>
</figure>

This example is deliberately outside the usual MCA map. It shows why it would be risky to equate a less visible finding with recovery. A [case series on fogging](https://pmc.ncbi.nlm.nih.gov/articles/PMC6522841/) describes the effect as early as six to ten days after the initial finding.

Contrast administration adds another variable. On a contrast-enhanced examination, tissue can take up contrast as the blood–brain barrier changes. Enhancement can appear during the [subacute period](https://pubmed.ncbi.nlm.nih.gov/3975965/). When comparing two images, I’d first check whether both came from noncontrast studies.

### Holding one variable still

<figure>
  <img src="/talk-art/aspects/19-1.png" width="660" alt="A day-one CT with an arrow, day-ten CT and day-ten MRI. A bright focus is visible near the back of the brain on MRI." loading="lazy">
  <figcaption>From left to right, CT on day one, CT on day ten and MRI on day ten. Which pair keeps the imaging method fixed? Which keeps the day fixed?</figcaption>
</figure>

The first two images let us compare CT across time. The last two show how the same day looks through different imaging methods. The first and last images change both variables. If I compared only those two, I couldn’t tell which change accounted for the difference in appearance.

<figure>
  <img src="/talk-art/aspects/ct-diffusion.png" width="610" alt="A black arrow on CT and a white arrow on diffusion-weighted MRI point toward the same region. It appears darker on CT and brighter on the MRI." loading="lazy">
  <figcaption>Follow the arrows. The MRI on the right was obtained an hour before the CT on the left. <a href="https://link.springer.com/book/10.1007/3-540-30810-5">Camargo et al., Figure 3.4</a>.</figcaption>
</figure>

The bright region on this diffusion-weighted MRI comes from a sequence sensitive to water motion. CT brightness reflects X-ray attenuation. Matching the anatomical location across the pair tells us more than matching shades of gray.

## Try describing the image before scoring it

Here are two sections from the practice set. Start with the midline and the shape of the ventricles. Then choose the same landmark on both sides. Try writing one sentence about what you see without naming a disease.

<div class="comparison">
  <figure>
    <img src="/talk-art/aspects/compare-sides.png" width="330" alt="Axial CT at the level of the basal ganglia with the lateral ventricles and folds of the cortex visible." loading="lazy">
    <figcaption>A. Where can you most easily trace the boundary between gray and white matter?</figcaption>
  </figure>
  <figure>
    <img src="/talk-art/aspects/mixed-density.png" width="330" alt="Axial CT with a bright focus in a darker area on the right of the screen and asymmetric sulci." loading="lazy">
    <figcaption>B. Describe the brightest focus and the tissue around it separately.</figcaption>
  </figure>
</div>

<details>
  <summary>Compare your observations with mine</summary>
  <p>In A, I can trace the dark grooves at the outer surface more easily on the left of the screen. I’d check the insular ribbon and the outline of each lentiform nucleus on neighboring slices before marking a region.</p>
  <p>In B, there’s a bright focus inside a broader dark area on the right of the screen. The grooves on that side also look narrower. I’d keep all three observations separate. A single screenshot gives me too little information to explain the bright focus or score the whole territory.</p>
</details>

Now go back to the arterial map. Does the area you described lie entirely within the MCA territory? Are you looking at the level of the basal ganglia or above it? If the difference is hard to reproduce, I’d record the uncertainty and check the slice angle, display window and image quality.

## From ten regions to one number

Start with ten points for one hemisphere. Subtract one for each distinct region showing early ischemic change. Suppose you see a change in the insula on three consecutive slices. The middle slice also shows a change in M2.

<figure>
  <img src="/diagrams/presentations/aspects.svg" width="600" height="201" alt="The insula and M2 are highlighted. Two affected regions leave eight points." loading="lazy">
  <figcaption>Subtract one point per affected region. Even if the insula appears on three slices, it counts once. With M2 also affected, the score is eight.</figcaption>
</figure>

We’ve counted regions. Have we measured how much tissue was affected? The internal capsule and a large cortical region each cost one point, despite their very different sizes. A [review of the score’s limitations](https://pmc.ncbi.nlm.nih.gov/articles/PMC5226934/) describes how the relationship between score and lesion volume depends on location. An eight doesn’t mean that 20% of the territory was injured.

The advantage is that the score travels well. Two sites using a widely available examination can summarize their observations with the same map. The difficulty comes when we ask that summary to do too much.

### Why the score alone can’t choose a treatment

Older studies used an estimate of whether changes involved more than [one third of the MCA territory](https://pmc.ncbi.nlm.nih.gov/articles/PMC11135800/). Later teaching materials sometimes paired score bands with particular treatments or expected outcomes. A regional count and a fraction of tissue are different measures, and a fixed conversion between them would be misleading.

The historical notes in the deck mention rtPA, short for recombinant tissue plasminogen activator, a clot-dissolving drug. They also mention endovascular thrombectomy, a procedure to remove a clot through a blood vessel. The [2026 AHA/ASA guideline](https://pubmed.ncbi.nlm.nih.gov/41582814/) considers clinical and imaging factors together, including timing, severity and the location of an occlusion. A score of ten can occur early in a stroke. A low score alone can’t establish a person’s prognosis or treatment eligibility.

## What did the two readers agree on?

Back to our original pair. Give the first reader **I and M2** and the second reader **I and M5**. Both report eight. Now keep the individual decisions.

| Regions | Reader A | Reader B |
| --- | --- | --- |
| Insula | Marked | Marked |
| M2 | Marked | Unmarked |
| M5 | Unmarked | Marked |
| Other seven | Unmarked | Unmarked |

Across all ten decisions, the readers agree on eight. Seven of those agreements come from regions neither reader marked. If we focus on the three regions that at least one reader marked, they share just **one out of three**. The difference between their total scores is zero. Each calculation answers a different question.

The location of a disagreement can be informative in its own right. In a [TENSION study exercise](https://pubmed.ncbi.nlm.nih.gov/33502563/), 100 investigators independently assessed 20 selected CT scans. The authors reported 96% agreement on the insula and 68% on M3. Those figures describe the selected cases. Another [regional agreement study](https://pubmed.ncbi.nlm.nih.gov/32024784/) looks at how readers vary across the map in a clinical cohort.

If I were testing a model, I’d save the side, the ten decisions, the time and imaging method, and the slices that led to each mark. Then I could go back to M2 and M5 and ask whether the readers saw different tissue changes or drew the boundary at different heights. That’s the question I’d want to answer before calling those two eights a match.

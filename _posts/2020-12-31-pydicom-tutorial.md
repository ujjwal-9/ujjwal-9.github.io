---
title:  "Viewing CT slices with pydicom"
date:   2020-12-31
categories: blog
plate: planes
description: "Use pydicom and NumPy to load a CT series, inspect slice spacing and compare three views of the same volume."
---

If we stack a folder of CT slices into a NumPy array, can we turn the stack on its side and see a sensible image?

We can, with a little help from the metadata. The pixels tell us how bright each point is. We also need to know where each slice sits and how much physical distance separates two neighboring pixels.

I’ve put the examples in `dicom-viewer.ipynb` in [my GitHub repository](https://github.com/Ujjwal-9/medical-training/tree/master/dicom-demo). The companion piece on [how DICOM organizes a CT scan](/articles/20/dicom-intro) covers the file format.

## Get a sample series

[pydicom](https://pydicom.github.io/) is a Python library for reading, modifying and writing DICOM files. You can install it with pip.

```bash
$ pip install pydicom
```

If you use Conda, install from conda-forge.

```bash
$ conda install -c conda-forge pydicom
```

The examples use NumPy and Matplotlib too. You can explore pydicom’s sample files or use the download script in the repository to list the available datasets and choose an output directory.

```bash
$ python get_datasets.py --show
$ python get_datasets.py --output {path}
```

## Read the slices in order

For this notebook, assume a folder containing one axial CT series with parallel, evenly spaced slices. The example relies on `SliceLocation` being present and on `InstanceNumber` following the spatial order. Those are shortcuts specific to the example.

```python
import os

import matplotlib.pyplot as plt
import numpy as np
import pydicom


def load_scan(path):
    slices = [pydicom.dcmread(os.path.join(path, name))
              for name in os.listdir(path)]
    slices = [s for s in slices if 'SliceLocation' in s]
    slices.sort(key=lambda s: int(s.InstanceNumber))
    if len(slices) < 2:
        raise ValueError("Expected at least two slices with SliceLocation")
    try:
        spacing = abs(slices[0].ImagePositionPatient[2] -
                      slices[1].ImagePositionPatient[2])
    except AttributeError:
        spacing = abs(slices[0].SliceLocation - slices[1].SliceLocation)
    return slices, float(spacing)


patient_dicom, slice_spacing = load_scan("path/to/series")
```

The difference between the first two positions estimates **spacing**, the distance from one slice center to the next. I keep it separate from **thickness**, the depth each reconstructed slice represents.

<figure>
  <img src="/diagrams/dicom/spacing.svg" width="600" height="245" loading="lazy" alt="Two 2 mm slices touch at 2 mm spacing, overlap by 1 mm at 1 mm spacing and leave a 2 mm gap at 4 mm spacing.">
  <figcaption>Each slice is 2 mm thick. The orange line measures the distance between centers.</figcaption>
</figure>

If thickness exceeds spacing, the slices overlap. If spacing exceeds thickness, there’s a gap. Replacing one value with the other would hide that distinction.

For a more general loader, `SliceLocation` is optional and `InstanceNumber` doesn’t establish spatial order. Use [Image Position and Image Orientation](https://dicom.nema.org/medical/Dicom/2024c/output/chtml/part03/sect_C.7.6.2.html) to determine the geometry, and check the distances across the full series before assuming uniform spacing.

## Convert stored values to Hounsfield units

For these CT images, the conversion is linear. Multiply each stored pixel by the slice’s `RescaleSlope` and add its `RescaleIntercept`. Doing this per slice avoids assuming that every file has the same parameters.

```python
def get_pixels_hu(scans):
    return np.stack([
        s.pixel_array.astype(np.float64) * float(s.RescaleSlope)
        + float(s.RescaleIntercept)
        for s in scans
    ])


volume_hu = get_pixels_hu(patient_dicom)
```

The dimensions are now slices, rows and columns. Keeping the result in floating point preserves fractional values during rescaling.

One quick check is to do a single pixel by hand. If its stored value is 1,064, the slope is 1 and the intercept is −1,024, the array should contain **40 HU** at that location. Finding 1,064 instead would tell me I’d skipped the conversion.

## Look at the volume from three directions

[Multiplanar reconstruction](https://radiopaedia.org/articles/multiplanar-reformation-mpr?lang=us) lets us take a cross-section through the stack. For the axial view, hold the slice index fixed. For the sagittal and coronal views, hold a column or row fixed instead.

<figure>
  <img src="/diagrams/dicom/planes.svg" width="600" height="262" loading="lazy" alt="Fixing the first array index gives a horizontal plane. Fixing the last or middle index gives two perpendicular vertical planes.">
  <figcaption>Each colon keeps an entire axis. The index without a colon selects the plane.</figcaption>
</figure>

Suppose the volume has shape `(60, 512, 512)`. Fixing one slice gives a 512 × 512 image. Fixing one column gives a 60 × 512 image. If the slice centers are 2 mm apart and each pixel in a slice covers 0.5 mm per side, a step down that second image represents **four times** the distance of a step across it.

That’s why I use an aspect ratio of 2 / 0.5 = 4 for this second view. DICOM’s `PixelSpacing` gives the row and column distances in millimeters. The distance between slices comes from the positions we measured earlier.

```python
row_spacing, col_spacing = map(float, patient_dicom[0].PixelSpacing)
n_slices, n_rows, n_cols = volume_hu.shape

views = [
    ("Axial", volume_hu[n_slices // 2, :, :], row_spacing / col_spacing),
    ("Sagittal", volume_hu[:, :, n_cols // 2], slice_spacing / row_spacing),
    ("Coronal", volume_hu[:, n_rows // 2, :], slice_spacing / col_spacing),
]

fig, axes = plt.subplots(1, 3)
for ax, (name, section, aspect) in zip(axes, views):
    ax.imshow(section, cmap="gray", aspect=aspect)
    ax.set_title(name)
    ax.axis("off")
plt.show()
```

Try the same indexing on a second example. The University of North Carolina’s public-domain [CThead volume](https://graphics.stanford.edu/data/voldata/) has 113 slices of 256 × 256 pixels. The slices are twice as far apart as the pixels within each slice. Here the two vertical views need an aspect ratio of 2. The crosshairs mark the same array element, `[56, 128, 128]`, in each view.

<div class="comparison">
  <figure>
    <img src="/assets/img/pydicom-tutorial/axial.png" width="512" height="512" loading="lazy" alt="Horizontal CT section through the head at slice index 56. The crosshairs meet at row 128 and column 128.">
    <figcaption>Axial · <code>[56, :, :]</code></figcaption>
  </figure>
  <figure>
    <img src="/assets/img/pydicom-tutorial/sagittal.png" width="512" height="512" loading="lazy" alt="Side section at column 128. The horizontal line marks slice 56 and the vertical line marks row 128.">
    <figcaption>Sagittal · <code>[:, :, 128]</code></figcaption>
  </figure>
  <figure>
    <img src="/assets/img/pydicom-tutorial/coronal.png" width="512" height="512" loading="lazy" alt="Frontal section at row 128. The horizontal line marks slice 56 and the vertical line marks column 128.">
    <figcaption>Coronal · <code>[:, 128, :]</code></figcaption>
  </figure>
</div>

The archive supplies raw values, so this example illustrates geometry only. In a DICOM series, the array follows the stored order. A viewer that labels patient directions needs to account for the image orientation as well.

## Change the contrast without touching the data

Back in our DICOM series, pick the middle slice again. We’ll use its window center and width to set the grayscale limits in Matplotlib. This example assumes a single pair of window values.

```python
middle = n_slices // 2
dicom_file = patient_dicom[middle]
hu_pixels = volume_hu[middle]
level = float(dicom_file.WindowCenter)
width = float(dicom_file.WindowWidth)
vmin = level - width/2
vmax = level + width/2
plt.imshow(hu_pixels, cmap='gray', vmin=vmin, vmax=vmax)
plt.show()
```

<div class="comparison">
  <figure>
    <img src="/assets/img/pydicom-tutorial/windowing-org.png" width="463" height="463" alt="The skull stands out against a nearly uniform gray interior when the full range is displayed." loading="lazy">
    <figcaption>Full range. The skull stands out.</figcaption>
  </figure>
  <figure>
    <img src="/assets/img/pydicom-tutorial/windowing-new.png" width="461" height="460" alt="The same slice with a narrower window reveals dark central ventricles and differences in the surrounding tissue." loading="lazy">
    <figcaption>Narrow window. Find the dark ventricles.</figcaption>
  </figure>
</div>

Try changing only `width`. A narrower window makes small differences near the center easier to see, while more distant values become black or white. Take two points at 30 and 40 HU. In the brain preset below they span 10/70 of the display range, about 14%. In the bone preset the same gap takes up just 10/2,000, or 0.5%. That helps explain why a small tissue difference can disappear when you switch windows.

Here are the [example viewer presets](https://www.stepwards.com/wp-content/uploads/2019/12/Screen-Shot-2019-10-06-at-8.45.17-PM-e1577078248771.jpg) from the original tutorial. The last column uses the same simplified limits as the code above. Actual presets vary by viewer and protocol.

| Preset | Width (HU) | Center (HU) | Display range (HU) |
| --- | ---: | ---: | ---: |
| Brain | 70 | 30 | −5 to 65 |
| Bone | 2,000 | 500 | −500 to 1,500 |
| Lung | 1,600 | −600 | −1,400 to 200 |
| Abdomen | 400 | 40 | −160 to 240 |
| Soft tissue | 350 | 50 | −125 to 225 |
| Liver | 160 | 60 | −20 to 140 |
| Mediastinum | 500 | 50 | −200 to 300 |
| Stroke | 30 | 30 | 15 to 45 |
| CT angiography | 600 | 170 | −130 to 470 |

If an image looks wrong, I’d start by asking what changed. A stretched side view points to the spacing or aspect ratio. If the shape looks right but the contrast is flat, check the rescaling and window values. Both issues can survive a perfectly successful file read.

## Further reading

- [Martin J. Murphy on CT slice thickness and patient positioning](https://doi.org/10.1118/1.598500)
- [What is the difference between slice thickness and slice increment?](https://www.materialise.com/en/faq/what-difference-between-slice-thickness-and-slice-increment#:~:text=Slice%20thickness%20and%20slice%20increment%20are%20central%20concepts%20that%20surround,4%20mm%20in%20the%20illustration)
- [Hounsfield scale](https://www.sciencedirect.com/topics/medicine-and-dentistry/hounsfield-scale)
- [Usefulness of Hounsfield units and density in the assessment and treatment of urinary stones](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4220362/)
- [Daniel J Bell, Francis Fortin and colleagues on multiplanar reformation](https://radiopaedia.org/articles/multiplanar-reformation-mpr?lang=us)

---
title:  "How DICOM organizes a CT scan"
date:   2020-12-28
categories: blog
plate: slices
description: "Follow a CT scan from the scanner to the archive, then see how a viewer puts the slices back together."
---

A folder of CT images arrives on your machine. Which files belong to the same scan? Which slice comes first? And why does the image look so different when you open it in another viewer?

These questions take us through three parts of [DICOM](https://www.dicomstandard.org/), short for *Digital Imaging and Communications in Medicine*. It describes how systems exchange medical images, how they organize the data and how they record the information a viewer needs to display it.

## From scanner to archive

As computed tomography (CT) spread, so did the need to share digital images between machines from different manufacturers. The image had to travel with enough context for the next system to use it.

In a radiology department, two systems handle much of that context. A **radiology information system** (RIS) manages patient and exam information. A **picture archiving and communication system** (PACS) stores and retrieves images from different scanners, also called *modalities*.

<figure>
  <img src="/diagrams/dicom/exchange.svg" width="600" height="216" loading="lazy" alt="A scanner sends images to the PACS archive. A viewer retrieves them from the archive.">
  <figcaption>How a CT scan reaches a workstation. See the wider workflow at <a href="https://www.softneta.com/solutions/dicom-anonymization-for-medical-education-and-research/">Softneta</a>.</figcaption>
</figure>

HL7 messages can carry updates about admissions, discharges, transfers and exam orders between systems. DICOM network services let a scanner retrieve its worklist, send the resulting images to an archive and make them available to viewers.

<figure>
  <img src="/diagrams/dicom/services.svg" width="600" height="346" loading="lazy" alt="An HL7 exam order goes to the RIS. The scanner queries its worklist, stores images in PACS and a viewer requests them using DICOM.">
  <figcaption>One example of the messages exchanged during an exam, read from top to bottom. See <a href="https://www.extrahop.com/company/blog/2016/introduction-to-dicom-protocol/">ExtraHop</a> for the broader workflow.</figcaption>
</figure>

### What can one device ask another to do?

DICOM applications can communicate as clients and servers over TCP/IP. A scanner might request the day’s scheduled exams through the **Modality Worklist** service. A viewer can query an archive by patient, date or modality and retrieve selected images. There’s even a print service for producing hard copies.

For removable media, DICOM defines *application profiles*. These specify the medium, the types of images it can carry and the allowed encodings, such as uncompressed data or lossless JPEG. A directory file called `DICOMDIR` indexes the contents using patient, modality and identifier information.

When connecting two devices, it helps to compare their **conformance statements**. These list the services, options and vendor extensions each one supports.

## How many scans are in the folder?

An archive can answer that question several ways. The patient-root model has four levels.

<figure>
  <img src="/diagrams/dicom/hierarchy.svg" width="600" height="258" loading="lazy" alt="One patient has two studies, each with two series of three instances. A line traces one instance back to its patient.">
  <figcaption>The four levels of the patient-root model. Follow the highlighted path to a single instance.</figcaption>
</figure>

A **patient** can have many **studies**, each representing an exam. A study might include several **series**, such as different reconstructions from one CT acquisition. Each series contains **instances**. With conventional single-frame CT, one image instance often corresponds to one slice.

A query at the patient level might ask for the total number of studies, series or instances for that person. At the study level we can count series and instances for one exam. At the series level we can count its instances. An instance-level query takes us down to individual objects.

The table lists the corresponding [query attributes](https://www.medicalconnections.co.uk/kb/counting-studies-series-and-instances/). Each pair of hexadecimal numbers is a *tag*, a way to identify an attribute independent of the wording a viewer uses for it.

<div class="table-wrapper">
<table class="booktabs">
<thead>
<tr>
<th>Attribute Name</th>
<th>Tag</th>
<th>Attribute Description</th>
</tr>
</thead>

<tbody>
<tr>
<td>Number of Patient Related Studies</td>
<td>(0020,1200)</td>
<td>The number of studies that match the Patient level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>Number of Patient Related Series</td>
<td>(0020,1202)</td>
<td>The number of series that match the Patient level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>Number of Patient Related Instances</td>
<td>(0020,1204)</td>
<td>The number of composite object instances that match the Patient level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>Number of Study Related Series</td>
<td>(0020,1206)</td>
<td>The number of series that match the Study level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>Number of Study Related Instances</td>
<td>(0020,1208)</td>
<td>The number of composite object instances that match the Study level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>Number of Series Related Instances</td>
<td>(0020,1209)</td>
<td>The number of composite object instances in a Series that match the Series level Query/Retrieve search criteria</td>
</tr>

<tr>
<td>SOP Classes in Study</td>
<td>(0008,0062)</td>
<td>The SOP Classes contained in the Study.</td>
</tr>
</tbody>
</table>

</div>

## Inside one DICOM file

A [DICOM Part 10 file](https://dicom.nema.org/medical/dicom/current/output/chtml/part10/chapter_7.html) starts with a 128-byte preamble and the four-character prefix `DICM`. File meta information describes how the following data set is encoded.

<figure>
  <img src="/diagrams/dicom/file.svg" width="600" height="292" loading="lazy" alt="A 128-byte preamble and four-byte DICM prefix precede the file meta information. The data set includes patient details and pixel data.">
  <figcaption>Reading a DICOM image file from the first byte down. Block sizes are schematic.</figcaption>
</figure>

The data set holds individual data elements. Alongside the pixel values, you might find patient details, device settings, calibration, radiation dose, contrast information, image resolution and display settings.

A blank value and a missing element can mean different things. DICOM defines five requirements for elements.

- **Type 1** requires the element and a valid value.
- **Type 1C** applies the same requirement when a specified condition holds.
- **Type 2** requires the element, but its value can be empty if unknown.
- **Type 2C** applies the Type 2 requirement conditionally.
- **Type 3** makes the element optional.

Even a populated field can be wrong. Two that deserve a closer look when loading CT images are the slice position and the display range.

## Which slice comes first?

*Slice thickness* describes the nominal thickness of one reconstructed slice. *Spacing* describes the distance between neighboring slice centers. The two can differ. Neither value by itself tells us the order.

It’s tempting to sort by Instance Number `(0020,0013)`. That number doesn’t tell us where the slice sits in space. Slice Location `(0020,1041)` is optional, and Patient Position `(0018,5100)` describes how the patient lay on the table.

For the geometry, look at [Image Position and Image Orientation](https://dicom.nema.org/medical/Dicom/2024c/output/chtml/part03/sect_C.7.6.2.html). Image Position (Patient) `(0020,0032)` locates the center of the first pixel. Image Orientation (Patient) `(0020,0037)` gives the directions of the rows and columns. Together they let us [order parallel slices in space](https://stackoverflow.com/questions/6597843/dicom-slice-ordering).

Here’s a small test for a loader. Suppose three parallel images arrive as A, B and C. Their positions along the axis perpendicular to the slices are 4, 0 and 2 mm. If we stack the files as they arrive, we jump back 4 mm and then forward 2 mm. Sorting by position gives us a consistent step.

<figure>
  <img src="/diagrams/dicom/order.svg" width="600" height="254" loading="lazy" alt="File A moves from first to last. In spatial order the slices are B at 0 mm, C at 2 mm and A at 4 mm.">
  <figcaption>Follow file A in orange. The file stays the same. Only its place in the stack changes.</figcaption>
</figure>

If another file arrives at 2 mm, I’d check the series and acquisition metadata before stacking it. Two images can occupy the same position.

## What does a gray pixel mean?

CT uses the Hounsfield scale to express how strongly a material attenuates X-rays relative to water and air. If $\mu$ is the [linear attenuation coefficient](https://radiopaedia.org/articles/linear-attenuation-coefficient?lang=us), the definition is

$$
\mathrm{HU} = 1000 \times \frac{\mu - \mu_{\mathrm{water}}}{\mu_{\mathrm{water}} - \mu_{\mathrm{air}}}
$$

That places water at 0 HU and air at −1000 HU. These [example ranges](https://en.wikipedia.org/wiki/Hounsfield_scale) give a sense of the scale.

<div class="table-wrapper">
<table class="booktabs">
<tbody><tr>
<th colspan="2">Substance</th>
<th>HU
</th></tr>
<tr>
<td colspan="2"><a href="https://en.wikipedia.org/wiki/Air" class="mw-redirect" title="Air">Air</a>
</td>
<td>−1000
</td></tr>
<tr>
<td colspan="2"><a href="https://en.wikipedia.org/wiki/Fat" title="Fat">Fat</a>
</td>
<td>−120 to −90
</td></tr>
<tr>
<td colspan="2">Soft tissue on <a href="https://en.wikipedia.org/wiki/Contrast_CT" title="Contrast CT">contrast CT</a>
</td>
<td>+100 to +300
</td></tr>
<tr>
<td rowspan="2"><a href="https://en.wikipedia.org/wiki/Bone" title="Bone">Bone</a></td>
<td>Cancellous</td>
<td>+300 to +400
</td></tr>
<tr>
<td>Cortical</td>
<td>+1800 to +1900
</td></tr>
</tbody></table>
</div>

### Why the same scan can look different

A CT scan can contain thousands of distinct intensity values. Mapping all of them to the display at once makes small differences hard to see. **Windowing** assigns a selected range to the available shades of gray.

The *window level* is the center of the range and the *window width* is its span. At a level of 40 HU and a width of 80 HU, roughly 0 to 80 HU fills the grayscale. Values outside the range appear black or white in a standard grayscale view. Narrowing the window makes differences inside it more visible.

<figure>
  <img src="/diagrams/dicom/window.svg" width="600" height="215" loading="lazy" alt="An 80 HU window centered at 40 HU maps values from about 0 to 80 HU onto a scale from black to white.">
  <figcaption>Changing the display range leaves the underlying CT values intact.</figcaption>
</figure>

Try narrowing the window below. The five samples stay fixed at 20, 30, 40, 50 and 60 HU. At a width of 40 HU, the outer two reach black and white. Narrow it further and the first two samples start to look identical. That’s the trade-off. A narrow window reveals more contrast near the center but can hide differences at the edges.

<figure data-window hidden>
  <div class="samples"></div>
  <label>Window width <input type="range" min="20" max="200" step="10" value="80"> <output>80 HU</output></label>
  <figcaption>A linear display window centered at 40 HU. These are sample values from a calculation.</figcaption>
</figure>

This example uses the linear exact mapping in [DICOM’s windowing definition](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.11.2.html). See also [Keval Nagda’s visual explanation](https://kevalnagda.github.io/ct-windowing).

## A walk through the OHIF viewer

In the version of OHIF I used, the **+** button in the study list opens a choice between files and a folder. Once the study appears, open it and select a series. The controls vary across installations, but the hierarchy should look familiar.

<figure>
  <img src="/diagrams/dicom/study-list.svg" width="600" height="338" loading="lazy" alt="Select the plus sign to import files or a folder. Open the study, then choose one of its two series.">
  <figcaption>A simplified view of the upload workflow. Opening the first series gives us 75 slices to scroll through. The other 34 belong to a separate stack.</figcaption>
</figure>

Before scrolling, look at the small numbers around the image. A display of **58/75** means we’re on image 58 of the 75 in this stack. **512 × 512** describes the pixel grid within a single image. **W 120 L 40** describes how we’re displaying those pixels.

### Change the window, then the slice

With the [windowing tool](https://docs.ohif.org/user-guide/viewer/toolbar/) selected, drag across the image. In my viewer, vertical movement changes the level and horizontal movement changes the width. Watch the two window numbers change while the image counter stays at 58.

Now leave the window alone and scroll. The image counter moves, and the anatomy changes as we pass through the stack. Try pausing the animation below when the line reaches the eyes. Where do they appear in the axial view?

<figure>
  <video controls playsinline preload="none" width="700" height="420" style="max-width:100%;height:auto" poster="/assets/img/dicom-intro/stack.png" aria-label="An orange line descends through a side view of a head while the matching axial CT slice changes from the top of the skull to the neck." src="/assets/img/dicom-intro/stack.mp4">
    <a href="/assets/img/dicom-intro/stack.mp4">Download the silent CT walkthrough</a>
  </video>
  <figcaption>Follow the orange line on the left to locate the slice on the right. This separate example uses all 113 slices of the University of North Carolina’s public-domain <a href="https://graphics.stanford.edu/data/voldata/">CThead volume</a>.</figcaption>
</figure>

### Look across the stack

Multiplanar reconstruction (MPR) uses the spatial relationship between slices to show the volume from a different angle. Starting with axial images, we can reconstruct coronal, sagittal or oblique views.

<figure>
  <img src="/assets/img/dicom-intro/ohif-2d-mpr.png" width="700" height="384" loading="lazy" alt="OHIF displays axial, sagittal and coronal CT views side by side, each with a pair of intersecting reference lines.">
  <figcaption>One point seen three ways in OHIF. The crosshairs mark the same location in each view. The <a href="/articles/20/pydicom-tutorial">pydicom walkthrough</a> shows how to extract the three planes from an array.</figcaption>
</figure>

The report view displays documents such as a PDF alongside the study.


Those three questions from the folder now have distinct answers. The hierarchy tells us what belongs together. The geometry tells us how the slices fit. Windowing explains why two views of the same pixels can look so different.

## Further reading

[Significance of digital imaging and communication in medicine in digital imaging. digitmedicine.com](https://www.digitmedicine.com/article.asp?issn=2226-8561;year=2015;volume=1;issue=2;spage=63;epage=66;aulast=Gupta)

[Picture archiving and communication system. medico-eng.com](http://www.medico-eng.com/en/products.php?id=71)

[The case for RIS/PACS integration. PUBMED NCBI](https://pubmed.ncbi.nlm.nih.gov/12080929/)

[Counting Studies, Series and Instances. medicalconnections.co.uk](https://www.medicalconnections.co.uk/kb/counting-studies-series-and-instances/)

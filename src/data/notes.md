## Making training more efficient

When a training run gets slow, I start with a question about one batch. Is the GPU waiting for its inputs, running out of space, or spending its time moving numbers between operations? Each answer suggests a different experiment.

### How much space does one batch take?

Take 32 images with three channels and 224 × 224 pixels each. That’s 4,816,896 values. At four bytes per value, the input occupies 18.375 MiB. A 16-bit copy takes half that space. The model still needs room for its weights, intermediate activations, gradients and optimizer state.

<figure data-memory hidden>
  <div class="samples" aria-live="polite"></div>
  <label>Batch size <input type="range" min="8" max="128" step="8" value="32"> <output>32 images</output></label>
  <figcaption>Try 64 images. The 16-bit batch now takes as much space as 32 images at 32 bits.</figcaption>
</figure>

<figure>
  <img src="/diagrams/notes/precision.svg" alt="Float16 uses one sign bit, five exponent bits and ten fraction bits. Bfloat16 uses one, eight and seven respectively." width="600" height="268" loading="lazy">
  <figcaption>Both formats use 16 bits. Giving three more bits to the exponent lets bfloat16 cover a wider range, with less precision between nearby values.</figcaption>
</figure>

I find it easier to see the tradeoff close to 1. The next larger number in float16 is 1 + 1/1024. In bfloat16 it’s 1 + 1/128. Try adding 0.001 to 1 in each format.

```python
import torch

for dtype in (torch.float32, torch.float16, torch.bfloat16):
    value = torch.tensor(1.0, dtype=dtype)
    print(dtype, (value + 0.001).item())
```

The float16 result is 1.0009765625. Bfloat16 rounds back to 1. This is one reason to ask which operations need extra precision. I’d compare validation loss and examples per second on the same hardware before choosing a format.

### Why combine operations?

Suppose I’m rescaling a tensor with `y = 2 * x + 1`. Two separate GPU kernels can leave a temporary tensor `t = 2 * x` in device memory. The next kernel reads it back just to add one.

<figure>
  <img src="/diagrams/notes/fusion.svg" alt="Two kernels write and then read an intermediate tensor. One fused kernel reads the input, performs both operations and writes the result." width="600" height="260" loading="lazy">
  <figcaption>Fusion can save one write and one read of the intermediate tensor.</figcaption>
</figure>

For a 16 MiB tensor that’s 32 MiB of intermediate traffic per call, before accounting for caches. [PyTorch’s performance guide](https://docs.pytorch.org/tutorials/recipes/recipes/tuning_guide.html) explains when `torch.compile` can combine operations like these. I’d warm up the compiled function before timing it so compilation doesn’t dominate the result.

### What else would I measure?

- **A long sequence.** Doubling sequence length quadruples the number of pairwise attention scores. [FlashAttention](https://arxiv.org/abs/2205.14135) processes blocks so the entire score matrix needn’t sit in GPU memory at once.
- **A deep model.** With [activation checkpointing](https://docs.pytorch.org/docs/stable/checkpoint.html), I can recompute some activations during the backward pass. I’d record both peak memory and time per step to see what the extra computation costs.
- **An idle GPU.** I’d run a few steps with the same batch already on the device. A big improvement would send me back to the data loader.

## Loading PyTorch weights with less memory

Suppose a model has 100 million float32 parameters. The weights alone take roughly 381 MiB. If I allocate the model on the GPU and load a second copy of the weights onto the same device, I can briefly need 763 MiB before the first prediction.

<figure>
  <img src="/diagrams/notes/loading.svg" alt="A checkpoint stays in CPU memory while its third tensor is copied into the model on the GPU. Two tensors have already been copied and two are waiting." width="600" height="298" loading="lazy">
  <figcaption>In this example, I keep the checkpoint in CPU memory and copy one tensor at a time into the model on the GPU.</figcaption>
</figure>

### A small checkpoint I can inspect

Here’s the same problem with only 178 parameters. The first layer has 8 × 16 weights and 16 biases. The second has 16 × 2 weights and 2 biases. The raw float32 values should take 712 bytes, even though the saved file also contains metadata.

```python
import torch
from torch import nn

def make_model():
    return nn.Sequential(nn.Linear(8, 16), nn.ReLU(), nn.Linear(16, 2))

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
reference = make_model().float()
x = torch.randn(4, 8)
with torch.no_grad():
    expected = reference(x)

print(sum(p.numel() * p.element_size() for p in reference.parameters()))
torch.save(reference.state_dict(), "example-weights.pt")
del reference
```

If there’s enough CPU memory, my first choice is to read the checkpoint with `map_location="cpu"` and call `model.load_state_dict(state)` on an initialized model. This also checks the keys and copies persistent buffers, which a loop over named parameters can miss.

### When CPU memory is tight too

I can avoid allocating random weights that I’m about to overwrite. The [PyTorch loading recipe](https://docs.pytorch.org/tutorials/recipes/recipes/module_load_state_dict_tips.html) combines three ideas.

1. **Memory mapping** lets the operating system read pieces of the checkpoint as the program accesses them.
2. **The meta device** lets me build the network with shapes and data types but no storage for the parameter values.
3. **Assignment** gives the module the tensors from the checkpoint. Copying values into an empty meta tensor would leave it empty.

```python
state = torch.load("example-weights.pt", map_location="cpu",
                   weights_only=True, mmap=True)
with torch.device("meta"):
    model = make_model()

model.load_state_dict(state, assign=True)
del state
model = model.to(device).eval()

with torch.no_grad():
    actual = model(x.to(device)).cpu()
torch.testing.assert_close(actual, expected)
```

I compare the predictions because matching shapes alone won’t tell me whether I loaded the right values. If I’m going to train, I create the optimizer **after** assigning the weights and moving the model. That way it holds references to the parameters I’ll actually update.

For a checkpoint already split into files, loading one shard at a time is another option. Splitting a giant file by first loading all of it into RAM would bring back the very peak I wanted to avoid.

### Measuring the peak

To compare two loading methods I run each in a fresh process. On CUDA, I put these counters around the load itself. A measurement taken only after the function returns can miss a temporary copy that has already been freed.

```python
def peak_extra_mib(load):
    torch.cuda.synchronize()
    baseline = torch.cuda.memory_allocated()
    torch.cuda.reset_peak_memory_stats()
    model = load()
    torch.cuda.synchronize()
    extra = torch.cuda.max_memory_allocated() - baseline
    return model, extra / 2**20
```

Here `load` is a function that returns the loaded model on the current GPU. This measures memory allocated by PyTorch for tensors on that device. I track the process’s CPU memory separately when I’m comparing memory mapping with an ordinary file read.

## PyTorch training snippets

I use these as separate recipes. The first one runs with the small model from the previous section. The rest show where a change belongs in a training loop.

### 1. Accumulate gradients over smaller batches

Say I want one update per 32 examples but can only fit eight at a time. I can process four batches before calling the optimizer.

<figure>
  <img src="/diagrams/notes/accumulation.svg" alt="The gradients from four equal batches each contribute one quarter of their value to a single optimizer step." width="600" height="304" loading="lazy">
  <figcaption>With equal batches, each mean gradient contributes a quarter of the update.</figcaption>
</figure>

What happens if the last batch is short? For 43 examples, the second update sees eight examples and then three. I sum the losses and divide the accumulated gradients by 11 for that update. This example uses one class label per example and no class weights.

```python
from torch.utils.data import DataLoader, TensorDataset

dataset = TensorDataset(torch.randn(43, 8), torch.randint(2, (43,)))
loader = DataLoader(dataset, batch_size=8)
model.train()
optimizer = torch.optim.SGD(model.parameters(), lr=0.01)
loss_fn = nn.CrossEntropyLoss(reduction="sum")
optimizer.zero_grad(set_to_none=True)
seen = 0

for step, (inputs, labels) in enumerate(loader, 1):
    loss = loss_fn(model(inputs.to(device)), labels.to(device))
    loss.backward()
    seen += len(labels)
    if step % 4 == 0 or step == len(loader):
        for p in model.parameters():
            if p.grad is not None:
                p.grad.div_(seen)
        print("Examples in this update", seen)  # 32, then 11
        optimizer.step()
        optimizer.zero_grad(set_to_none=True)
        seen = 0
```

A layer like BatchNorm still sees each small batch separately. Accumulating gradients doesn’t change the statistics it computed on the forward pass.

### 2. Try mixed precision

For CUDA float16 training, autocast chooses a precision for each operation. Scaling the loss before backpropagation helps small gradients survive rounding. Here I use a fresh mean loss and update on every batch.

```python
scaler = torch.amp.GradScaler("cuda")
for inputs, labels in loader:
    optimizer.zero_grad(set_to_none=True)
    with torch.autocast("cuda", dtype=torch.float16):
        scores = model(inputs.cuda())
        loss = nn.functional.cross_entropy(scores, labels.cuda())
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
```

### 3. Save enough to resume

When I save at the end of an epoch, I store the next epoch number. The optimizer may also hold momentum or running averages that affect the next update.

```python
torch.save({
    "next_epoch": epoch + 1,
    "model": model.state_dict(),
    "optimizer": optimizer.state_dict(),
}, "resume.pt")

# Recreate the same model and optimizer before restoring.
checkpoint = torch.load("resume.pt", map_location="cpu", weights_only=True)
model.load_state_dict(checkpoint["model"])
optimizer.load_state_dict(checkpoint["optimizer"])
start_epoch = checkpoint["next_epoch"]
```

For a closer replay I’d also save any scheduler, loss scaler, sampler position and random number generator states.

### 4. Check the learning rate at the boundaries

The easiest place to catch an off-by-one error is the last epoch before the change and the first one after it. With zero-based epochs this schedule drops the rate at 10 and 20.

<figure>
  <img src="/diagrams/notes/schedule.svg" width="600" height="318" loading="lazy" alt="The learning rate is 0.001 through epoch 9, 0.0001 from 10 through 19 and 0.00001 from epoch 20 onward.">
  <figcaption>Each step down divides the rate by ten. At a boundary, the filled dot shows the rate to use for that epoch.</figcaption>
</figure>

```python
def learning_rate(epoch):
    return 1e-3 if epoch < 10 else 1e-4 if epoch < 20 else 1e-5

for boundary in (9, 10, 19, 20):
    print(boundary, learning_rate(boundary))

# At the start of each training epoch
for group in optimizer.param_groups:
    group["lr"] = learning_rate(epoch)
```

### 5. Give each GPU its own examples

[DistributedDataParallel](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html) synchronizes gradients. The sampler decides which examples each process sees. With two processes and 16 examples per process, one synchronized update covers 32 examples.

```python
# Inside a script launched with torchrun, one process per GPU
import os
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel
from torch.utils.data.distributed import DistributedSampler

rank = int(os.environ["LOCAL_RANK"])
torch.cuda.set_device(rank)
dist.init_process_group("nccl")
model = DistributedDataParallel(make_model().cuda(), device_ids=[rank])
sampler = DistributedSampler(dataset)
loader = DataLoader(dataset, batch_size=16, sampler=sampler)

for epoch in range(num_epochs):
    sampler.set_epoch(epoch)
    # Run the training loop for this epoch.
dist.destroy_process_group()
```

### 6. Clip a gradient without changing its direction

A gradient with components 3 and 4 has length 5. Limiting its norm to 1 scales both components by the same factor. A shorter gradient can pass through unchanged.

<figure>
  <img src="/diagrams/notes/clipping.svg" alt="The vector from the origin to (3, 4) is shortened along the same line to (0.6, 0.8), on the circle of radius one." width="600" height="308" loading="lazy">
  <figcaption>Clipping the norm preserves the ratio between the two components.</figcaption>
</figure>

```python
p = nn.Parameter(torch.zeros(2))
p.grad = torch.tensor([3.0, 4.0])
before = nn.utils.clip_grad_norm_([p], max_norm=1.0)
print(before.item(), p.grad)  # 5.0, approximately [0.6, 0.8]
```

During training, I clip after `backward()` and before the optimizer step. If I use a loss scaler, I [unscale the gradients](https://docs.pytorch.org/docs/stable/notes/amp_examples.html) first with `scaler.unscale_(optimizer)`.

### 7. Give a rare class more weight

Suppose my training set has 90 examples of class zero and 10 of class one. A weight of nine for each rare example gives both groups the same total weight across the dataset. I’d check recall and false positives separately on a held-out set.

<figure>
  <img src="/diagrams/notes/weighting.svg" width="600" height="282" loading="lazy" alt="There are nine times as many examples of class zero. Giving each class-one example a weight of nine makes both class weights sum to 90.">
  <figcaption>Each block represents ten examples on the left or ten units of weight on the right. The two classes can still contribute different amounts to the loss because predictions vary.</figcaption>
</figure>

```python
weights = torch.tensor([1.0, 9.0], device=device)
loss_fn = nn.CrossEntropyLoss(weight=weights)
```

### 8. Locate a nonfinite gradient

I run this check immediately after backpropagation. It tells me where to start looking, though the operation that caused the problem may be elsewhere.

```python
for name, p in model.named_parameters():
    if p.grad is not None and not torch.isfinite(p.grad).all():
        print("Check this parameter", name)
```

### 9. Count prefetched batches

With four workers and two batches prefetched per worker, the [data loader](https://docs.pytorch.org/docs/stable/data.html) can have eight batches in flight. If one batch occupies 16 MiB, that’s about 128 MiB of batch data when the queue is full. I’d check host memory as well as throughput when increasing either setting.

```python
loader = DataLoader(dataset, batch_size=32, shuffle=True,
                    num_workers=4, prefetch_factor=2, persistent_workers=True)
```

### 10. Inspect an intermediate layer

I expect four input examples to become four rows of 16 features before the final classifier. A forward hook lets me check that assumption without changing the model.

<figure>
  <img src="/diagrams/notes/hooks.svg" alt="Four examples enter with eight features each. A hook sees the first layer’s four by sixteen output while the classifier produces four pairs of scores." width="600" height="290" loading="lazy">
  <figcaption>The highlighted row holds the first example’s 16 features. The hook sees all four rows, and the classifier produces two scores for each.</figcaption>
</figure>

```python
model = make_model()

def show_shape(module, inputs, output):
    print(tuple(output.shape))

handle = model[0].register_forward_hook(show_shape)
try:
    scores = model(torch.randn(4, 8))  # Hook prints (4, 16)
    print(tuple(scores.shape))          # (4, 2)
finally:
    handle.remove()
```

The cleanup matters in a notebook. Registering a new hook every time I rerun a cell can make a single forward pass look like several.

// coder2: coder's editor and its every rule (coder.mjs), but the file being written is a language model: attention,
// a tokenizer, the training loop, the sampler. The log is a training run, the cells an attention map, the scope the
// activations; and one window is the Ai2 mark in extruded ASCII, turning once in 3D through every section's first
// bar and every fourth bar after, a quarter turn snapped onto each beat, at rest between.
import { coderWorld } from './coder.mjs';

const FILES = [
  ['attention', 'py', `import math
import torch
import torch.nn as nn
import torch.nn.functional as F

D_MODEL = 4096
N_HEADS = 32
ROPE_THETA = 500000.0
DROPOUT = 0.0


class Attention(nn.Module):
    def __init__(self, d_model=D_MODEL, n_heads=N_HEADS):
        super().__init__()
        self.n_heads = n_heads
        self.head_dim = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model, bias=False)
        self.out = nn.Linear(d_model, d_model, bias=False)

    def forward(self, x, mask=None, cache=None):
        b, t, d = x.shape
        q, k, v = self.qkv(x).split(d, dim=-1)
        q = q.view(b, t, self.n_heads, self.head_dim).transpose(1, 2)
        k = k.view(b, t, self.n_heads, self.head_dim).transpose(1, 2)
        v = v.view(b, t, self.n_heads, self.head_dim).transpose(1, 2)
        q, k = apply_rope(q, k, theta=ROPE_THETA)
        if cache is not None:
            k, v = cache.append(k, v)
        scores = q @ k.transpose(-2, -1) / math.sqrt(self.head_dim)
        if mask is not None:
            scores = scores.masked_fill(mask == 0, float("-inf"))
        weights = F.softmax(scores, dim=-1)
        y = (weights @ v).transpose(1, 2).reshape(b, t, d)
        return self.out(y)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1 = nn.RMSNorm(D_MODEL)
        self.attn = Attention()
        self.norm2 = nn.RMSNorm(D_MODEL)
        self.mlp = SwiGLU(D_MODEL, hidden=11008)

    def forward(self, x, mask=None):
        x = x + self.attn(self.norm1(x), mask)
        return x + self.mlp(self.norm2(x))`],
  ['tokenizer', 'rs', `use std::collections::HashMap;

const VOCAB_SIZE: usize = 100_278;
const MAX_MERGES: usize = 99_999;

pub struct Tokenizer {
    vocab: HashMap<Vec<u8>, u32>,
    merges: Vec<(u32, u32)>,
    special: HashMap<String, u32>,
}

impl Tokenizer {
    pub fn train(corpus: &[u8], target: usize) -> Self {
        let mut ids: Vec<u32> = corpus.iter().map(|&b| b as u32).collect();
        let mut merges = Vec::new();
        for step in 0..target.min(MAX_MERGES) {
            let pairs = count_pairs(&ids);
            let Some((&pair, _)) = pairs.iter().max_by_key(|(_, &n)| n) else { break };
            let new_id = 256 + step as u32;
            ids = merge(&ids, pair, new_id);
            merges.push(pair);
        }
        Tokenizer::from_merges(merges)
    }

    pub fn encode(&self, text: &str) -> Vec<u32> {
        let mut ids: Vec<u32> = text.bytes().map(|b| b as u32).collect();
        for (rank, &pair) in self.merges.iter().enumerate() {
            ids = merge(&ids, pair, 256 + rank as u32);
        }
        ids
    }

    pub fn decode(&self, ids: &[u32]) -> String {
        let bytes: Vec<u8> = ids.iter().flat_map(|id| self.bytes_of(*id)).collect();
        String::from_utf8_lossy(&bytes).into_owned()
    }
}`],
  ['train', 'py', `from dataclasses import dataclass
import torch
from olmo import Model, DataLoader, cosine_schedule

@dataclass
class Config:
    lr: float = 3e-4
    warmup: int = 2000
    steps: int = 500_000
    batch_tokens: int = 4_194_304
    grad_clip: float = 1.0
    weight_decay: float = 0.1


def train(cfg: Config):
    model = Model.from_config("7b").cuda()
    opt = torch.optim.AdamW(model.parameters(), lr=cfg.lr, betas=(0.9, 0.95), weight_decay=cfg.weight_decay)
    data = DataLoader("dolma", batch_tokens=cfg.batch_tokens)
    for step, batch in enumerate(data):
        lr = cosine_schedule(step, cfg.lr, cfg.warmup, cfg.steps)
        for group in opt.param_groups:
            group["lr"] = lr
        logits = model(batch.input_ids)
        loss = torch.nn.functional.cross_entropy(logits.flatten(0, 1), batch.labels.flatten())
        loss.backward()
        norm = torch.nn.utils.clip_grad_norm_(model.parameters(), cfg.grad_clip)
        opt.step()
        opt.zero_grad(set_to_none=True)
        if step % 100 == 0:
            print(f"step {step} loss {loss.item():.3f} lr {lr:.2e} grad {norm:.2f}")
        if step % 1000 == 0:
            model.save(f"checkpoints/step{step}")
        if step >= cfg.steps:
            break`],
  ['sample', 'js', `import { load } from './model.js';

const TEMPERATURE = 0.7;
const TOP_P = 0.9;
const MAX_NEW = 512;

export async function* generate(prompt, opts = {}) {
  const model = await load('molmo-7b');
  const ids = model.tokenizer.encode(prompt);
  const cache = model.newCache();
  let logits = model.forward(ids, cache);
  for (let i = 0; i < (opts.maxNew ?? MAX_NEW); i++) {
    const next = sample(logits.at(-1), opts.temperature ?? TEMPERATURE, opts.topP ?? TOP_P);
    if (next === model.tokenizer.eos) break;
    ids.push(next);
    yield model.tokenizer.decode([next]);
    logits = model.forward([next], cache);
  }
}

function sample(logits, temperature, topP) {
  const probs = softmax(logits.map((l) => l / temperature));
  const order = probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]);
  let total = 0;
  const keep = [];
  for (const [p, i] of order) {
    keep.push([p, i]);
    total += p;
    if (total >= topP) break;
  }
  let r = Math.random() * total;
  for (const [p, i] of keep) if ((r -= p) <= 0) return i;
  return keep[0][1];
}`],
];
const LOG = ['step %n loss 2.%n%n', 'eval ppl %n.%n', 'checkpoint step%n%n saved', 'grad norm 0.%n%n', 'tokens/s %n%n%n%n', 'lr warmup %n/2000', 'kv cache %n MB', 'head %n attends to <bos>', 'loss spike at step %n, skipped', 'eval mmlu %n.%n'];

// the Ai2 mark (four rounded corner pins) extruded and z-buffered into ASCII: '@' the front face, '#' the back, '+' the
// sides. At rest it sits turned a little (yaw -25, pitch 20); a spin adds a full yaw turn with a pitch nod.
// ponytail: a frame per 3 degrees cached, ~120 grids at most, recomputed only for an angle not seen yet
const W = 64, H = 32, DEPTH = 4, STEP = 0.17, cache = new Map();
const inside = (x, y) => {
  x = Math.abs(x); y = Math.abs(y);
  const c = (v) => Math.max(2.6, Math.min(6.3, v));
  return Math.min(Math.hypot(x - c(x), y - 6.3), Math.hypot(x - 6.3, y - c(y))) < 2.05;
};
export function ai2(turn) {
  const key = Math.round((turn * 180) / Math.PI / 3);
  if (cache.has(key)) return cache.get(key);
  const t = (key * 3 * Math.PI) / 180, a = (-25 * Math.PI) / 180 + t, b = ((20 + 15 * Math.sin(t)) * Math.PI) / 180;
  const grid = Array.from({ length: H }, () => Array(W).fill(' ')), zb = Array.from({ length: H }, () => Array(W).fill(-Infinity));
  const plot = (x, y, z, ch) => {
    const X = x * Math.cos(a) + z * Math.sin(a), Z0 = -x * Math.sin(a) + z * Math.cos(a);
    const Y = y * Math.cos(b) - Z0 * Math.sin(b), Z = y * Math.sin(b) + Z0 * Math.cos(b);
    const col = Math.round(W / 2 + X * 2.65), row = Math.round(H / 2 + Y * 1.35);
    if (col < 0 || col >= W || row < 0 || row >= H || Z < zb[row][col]) return;
    zb[row][col] = Z; grid[row][col] = ch;
  };
  for (let y = -9; y <= 9; y += STEP) for (let x = -9; x <= 9; x += STEP) {
    if (!inside(x, y)) continue;
    plot(x, y, DEPTH / 2, '@'); plot(x, y, -DEPTH / 2, '#');
    if (!inside(x + STEP, y) || !inside(x - STEP, y) || !inside(x, y + STEP) || !inside(x, y - STEP)) for (let z = -DEPTH / 2; z <= DEPTH / 2; z += STEP) plot(x, y, z, '+');
  }
  const rows = grid.map((r) => r.join(''));
  cache.set(key, rows);
  return rows;
}

export default coderWorld({
  name: 'coder2', files: FILES, log: LOG, logo: ai2, logoHue: 330, logoEvery: 4,
  titles: { log: 'train.log', scope: 'activations', pop: 'tokens/s', cells: 'attention', logo: 'ai2' },
});

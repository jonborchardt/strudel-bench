# From a written description to a person

You are given a text that describes somebody, and a list of settings (`node scripts/settings.mjs`). You answer with the
settings that make a figure of what the text says. The figure is a sculpted one with a slightly large head and few tones; it is not a photograph.

## Before you choose anything

Read the whole text. Then sort every phrase in it:

- **exact**: a number, or a thing that is there or is not ("five feet tall", "a wooden leg"),
- **relative**: more or less than usual ("long arms", "exceptionally lean"),
- **anatomy**: the shape of a face or a body with no size to it ("hooked nose", "square jaw"),
- **clothing** and things worn or held,
- **expression or posture**: what the face and the body are doing,
- **opinion**: what somebody would think of them ("charismatic", "unremarkable").

Then ask of each what it **requires** and what it leaves **open**. "A buttoned coat to the knee" requires a coat, its length and its
buttons; its colour is open. What is required must be in the figure, or in `near` or `no`. What is open stays as it is, unless
the figure cannot be drawn without it: then choose the quiet thing.

## The order

1. **Age, frame, muscle, fat, and which body, first and once**, from every phrase about them taken together. "Elderly, thin,
   once strong" is one decision, not three. They are the words under "About the whole person". Give each to the phrase that says it most
   plainly; the rest of the figure is laid over what they come to, so do not say the same thing again with single settings
   unless the text asks for more than they give.
2. **Height**, if the text gives one: `build.legs`, `build.trunk` and `build.neck` between ordinary people, `build.scale` where they do not
   reach. A plain adult stands 177 cm. A child or an old person has a height of their own already: measure, then correct.
3. **The head**: its outline before its features. Then the eyes, the nose, the mouth, the ears.
4. **Hair and beard**: read all the text says of the hair before choosing, and picture the outline of it from the front, the side and behind. Then the cut whose
   outline is nearest; then the top, the sides and the back each at its own length if the text tells them apart (`hair.top`, `hair.side`, `hair.back`: a mullet, an undercut and
   a flat top are short cuts with these, not long hair); then the fringe, how much of it there is (`density`), how thick a lock (`thick`), how it lies (`bend`, `mess`, `stray`).
   Uneven is not tangled: `mess` and `stray` are for hair nobody has combed. The hair on the lip, the cheeks, the chin and in front of the ears are asked for apart.
5. **Clothes, from the body out.** First the `outfit.style` whose cut is nearest: what sort of thing it is, how long, how it hangs. Then only what the text
   names that this cut does not have already: sleeves, cuffs, collar, front, hem, what is on the legs. If no cut is the thing the text requires, take the nearest,
   put it in `near` and say what is different. A garment of another kind (a dress for a coat, a robe for armour) is not near: that is a `no`.
   A pattern that is neither stripes, checks nor dots but separate irregular drawings or letters is `graphic`. A sleeveless top with a low neck is a tee with no sleeve and some `scoop`.
6. What is **worn and held**, and what is drawn on the skin: many small separate tattoos are the `tattoo` settings, one large formal design is `paint.marks`.
7. **The face, the stance and the bearing** they have. `pose.face` is a whole expression, `pose.stance` where the arms and feet are, `pose.bearing` how
   they carry themselves in it (`pose.much` is how much of it: a third is a hint, 1 is plain to see). Each only if the text says something about it; "stands upright" is a bearing, "a soldier" is not.

## The fine settings

Many settings divide a thing finely: the lids (`eyes.wide`, `almond`, `peak`, `inner`, `outer`, `lower`, `crease`, `socket`), the ears, the hips and shoulders, six groups of single decorations.
**That a setting is there is no reason to use it.** They are for a text that divides the thing as finely.

- "Narrow eyes" is one setting. "Almond eyes that turn up at the outer corner" is two. A text that says only their colour asks for the colour.
- Ears: how far they stand out, how long, how wide, how the lobe hangs and what the tip is like are all apart. "Big ears" is length and width; "ears that stick out" is neither.
- A single mark in a named place (a scar through a brow, a birthmark on the neck, a star on a sleeve, a stripe round a hem) is a decoration: a shape, where it is, its size and colour.
  Many scattered tattoos are the `tattoo` settings, freckles and weather the `mark` settings. Do not say one mark in two ways.
- What `age` does, it does to the skin, the lids, the lobes and the back together. Ask for `head.sag`, `head.sunken`, `eyes.hood` or a frail bearing beside it only if the text says more than the years do.
- Two settings that pull the same way at the same place add up to a caricature nobody asked for. Take the one the phrase is about.

## What the words mean

- **Literal or a likeness.** "A nose like a beak" is a hooked nose, not a beak; "a face carved out of oak" is hard and lined, not wood; "eyes like coals" are dark. Take what the likeness says of the shape, and only that.
  "A wooden leg" and "a gold tooth" are what they say.
- **A thing for a thing.** What cannot be made is not replaced by something else that can: no hat for a crown, no staff for a spear. That is a `no`, and it is a good answer.

## Rules

- What is permanent goes in `head`, `eyes`, `nose`, `mouth`, `build` and the like. What passes goes in `pose`. A heavy eyelid is `eyes`, a tired look
  is `pose`; deep lines are `head`, a frown is `pose`.
- Use only what the text says. If you think you know who it may be, that is not in the text: add nothing for it.
- What the text leaves out stays plain. Do not fill it in, and do not use a setting because there is one. A figure with
  twenty settings that each answer a phrase is better than one with forty.
- **Settings add up.** Little `fat` already hollows the cheeks and thins the neck; `age` already folds, stoops and grays. Look at what those make before you ask for `head.hollow`,
  `head.folds` or `build.stoop` as well, and then ask for the rest of the way and no more. Two settings that do the same thing to the same place should not both be near the end.
- **Old is not tired, and tired is not sad.** Years are `age`. Tiredness is `eyes.shade`, `eyes.bags` and the open eye; sadness and temper are the face in `pose`. Give each only
  if the text does.
- Before you settle a shape, think of the whole head from the front **and** from the side: a long nose on a short face, a small chin under wide cheeks, eyes too close for the width.
- A phrase no setting can say goes in `no`, with why. Do not put something that looks a bit like it in its place.
- What a setting only comes close to goes in `near`, with how it is only close.
- **The figure is judged against the text by somebody who has only the text**: they count what is wrong as well as what is missing. A plain figure that has all the text says, and nothing it does not, is the best one.
- An opinion is met by a face or a stance if one plainly says it; otherwise it goes in `no`.
- **Text that corrects an earlier part of itself wins.** Where a later paragraph changes what an earlier one said, follow the later one and leave the earlier phrase out of `from`, `near` and `no`.
- Lips are skin, a little redder and darker than the face they are in. Give them a colour of their own only if the text says painted; the same for eyelids, lashes and liner.
- "Moderately", "somewhat", "slightly", "not enormous" are a short way from the middle, never near the end of a range. "Lean" and "thin" on an ordinary person leave a neck that can carry the head.
- A strong word asks for a strong setting. "Enormous" is near the end of the range; "slightly" is a step from the middle.
  Compare with the table of measures: what one in ten has is "large", what nobody there has is "enormous".
- Left and right in the settings are as you face the person. "His left leg" is the one on your right: `limbs.legR`.
- Every phrase that is exact or relative gets a claim in `want`, so that it can be measured. Take the number for a relative one from
  the table: "long arms" is more than most have.

## The answer

JSON, one object for each text:

```json
{
  "from": [["a phrase, copied from the text letter for letter", { "path.of.setting": 1.1, "age": 70 }]],
  "near": [["another phrase", "how it is only close", { "outfit.style": "robe" }]],
  "no": [["a third", "why no setting says it"]],
  "want": [["a phrase", "height", "~", 160], ["a phrase", "armReach", ">", 72], ["a phrase", "parts", "has", "stick"]]
}
```

- A phrase in `from`, `near` and `no` is copied exactly, is used once, and does not overlap another. A phrase in `want` is any run of words in the text.
- A setting is asked for once in the whole answer.
- `want` is `[phrase, measure, op, value]`. The measure is one from the table, or two as a ratio (`"shoulderWidth/hipWidth"`), or `parts`. The
  op is `~` (within 3 %), `>`, `<`, `has` or `hasNot`. Clothes are not in the widths: the body is measured under them, standing straight.

## Checking it

Put the text into the object as `"text"` and run

    node limner-spatial/scripts/verify.mjs answer.json --draw some/folder

It says what cannot be used, which claims hold, whether something in the figure is broken (`LOOK`), and draws the face, the profile and the whole figure. Look at the pictures beside **the text only**, phrase by phrase:
is it there, is it as strong as the word, does anything stand out that nobody asked for, does anything look broken or put on by mistake? Then revise once: take away before you add. A claim that fails because no setting reaches
it is left in and left failing: say so in `near`, and do not lower the claim to make it pass.

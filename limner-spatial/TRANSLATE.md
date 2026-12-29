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

## The order

1. **Age, frame, muscle, fat, and which body, first and once**, from every phrase about them taken together. "Elderly, thin,
   once strong" is one decision, not three. They are the words under "About the whole person". Give each to the phrase that says it most
   plainly; the rest of the figure is laid over what they come to, so do not say the same thing again with single settings
   unless the text asks for more than they give.
2. **Height**, if the text gives one: `build.legs`, `build.trunk` and `build.neck` between ordinary people, `build.scale` where they do not
   reach. A plain adult stands 177 cm. A child or an old person has a height of their own already: measure, then correct.
3. **The head**: its outline before its features. Then the eyes, the nose, the mouth, the ears.
4. **Hair, beard, clothes**, then what is worn and held.
5. **The face and the stance** they have.

## Rules

- What is permanent goes in `head`, `eyes`, `nose`, `mouth`, `build` and the like. What passes goes in `pose`. A heavy eyelid is `eyes`, a tired look
  is `pose`; deep lines are `head`, a frown is `pose`.
- Use only what the text says. If you think you know who it may be, that is not in the text: add nothing for it.
- What the text leaves out stays plain. Do not fill it in.
- A phrase no setting can say goes in `no`, with why. Do not put something that looks a bit like it in its place.
- What a setting only comes close to goes in `near`, with how it is only close.
- An opinion is met by a face or a stance if one plainly says it; otherwise it goes in `no`.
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

It says what cannot be used, which claims hold, and draws the face and the whole figure. Look at the pictures beside **the text only**, phrase by phrase:
is it there, is it as strong as the word, does anything stand out that nobody asked for? Then revise once. A claim that fails because no setting reaches
it is left in and left failing: say so in `near`, and do not lower the claim to make it pass.

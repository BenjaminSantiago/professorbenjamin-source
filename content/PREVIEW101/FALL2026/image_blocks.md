---
title         : Lightboxes, Galleries & Carousels
titleSHORT    : Image Blocks
semester      : Fall 2026
class         : Interface Preview
classCode     : PREVIEW101
type          : tutorials
associatedWeek: 1
badges        : [new]
visible       : yes
---

## One image in a lightbox

Click or tap the image to open it. Close with the Close button, Escape, or the area outside the viewer. Keyboard focus returns to the image you opened.

[lightbox width=520px]

![Rectangular composition from the Sato reference book](/img/VIS1080/SATO__book/OS__AoCD__RECT__00.jpg "Sato reference book — rectangular composition")

[/lightbox]

```markdown
[lightbox width=520px]
![Description](/img/example.jpg "Optional caption")
[/lightbox]
```

## Gallery with defaults

Every image in a gallery opens the same lightbox group. Use the previous/next buttons, left/right arrow keys, or swipe horizontally on a phone. Vertical gestures keep their normal scrolling behavior.

[gallery]

![Rectangular composition, first example](/img/VIS1080/SATO__book/OS__AoCD__RECT__00.jpg)
![Rectangular composition, second example](/img/VIS1080/SATO__book/OS__AoCD__RECT__01.jpg)
![Rectangular composition, third example](/img/VIS1080/SATO__book/OS__AoCD__RECT__02.jpg)

[/gallery]

```markdown
[gallery]
![First image](/img/first.jpg)
![Second image](/img/second.jpg)
![Third image](/img/third.jpg)
[/gallery]
```

## Customized gallery

This gallery has two columns, a smaller gap, uncropped images, and navigation that stops at the first and last image. On small phones it becomes one column.

[gallery columns=2 gap=8 width=760px height=260px fit=contain transition=400 loop=false label="Two-column composition studies"]

![Rectangular composition, second example](/img/VIS1080/SATO__book/OS__AoCD__RECT__01.jpg)
![Rectangular composition, third example](/img/VIS1080/SATO__book/OS__AoCD__RECT__02.jpg)

[/gallery]

```markdown
[gallery columns=2 gap=8 width=760px height=260px fit=contain transition=400 loop=false]
![First image](/img/first.jpg)
![Second image](/img/second.jpg)
[/gallery]
```

## Sliding carousel

Use the arrows or swipe to slide between images. Tapping the current image opens a lightbox with the same group. The default is manual playback; Play starts the slideshow and Pause stops it. Automatic playback pauses while hovered, focused, outside the viewport, or while a lightbox is open. Reduced-motion preferences disable automatic playback and animation.

[carousel width=900px height=360px transition=450 interval=4000 label="Composition slideshow"]

![Rectangular composition, first example](/img/VIS1080/SATO__book/OS__AoCD__RECT__00.jpg)
![Rectangular composition, second example](/img/VIS1080/SATO__book/OS__AoCD__RECT__01.jpg)
![Rectangular composition, third example](/img/VIS1080/SATO__book/OS__AoCD__RECT__02.jpg)

[/carousel]

```markdown
[carousel height=360px transition=450 interval=4000 autoplay=false]
![First image](/img/first.jpg)
![Second image](/img/second.jpg)
[/carousel]
```

## Available settings

Opening and closing tags surround ordinary Markdown images, separated by newlines or blank lines. One image can also be written inline: `[lightbox]![Description](/img/example.jpg)[/lightbox]`. Keep groups separate rather than nesting them. Images outside these tags keep their ordinary behavior.

| Setting | Default | Meaning |
|---|---|---|
| `width` | `100%` | Width of the gallery, carousel, or inline lightbox preview; always capped to the page width. |
| `height` | Gallery: `220px`; carousel: `420px`; lightbox preview: `auto` | Image height. Use `auto` for natural proportions. The open lightbox always fits the viewport. |
| `columns` | `3` | Gallery columns, from 1–6; adapts down on smaller screens. |
| `gap` | `12` | Gallery spacing in pixels, from 0–48. |
| `fit` | Gallery: `cover`; others: `contain` | `cover` crops thumbnails; `contain` shows the whole image. Full-size lightboxes always show the whole image. |
| `transition` | `250` | Slide/fade duration in milliseconds; `0` switches instantly. |
| `interval` | `5000` | Carousel time between slides in milliseconds, when playing. |
| `autoplay` | `false` | Start carousel playback automatically with `true`. A pause button is always provided. |
| `loop` | `true` | Wrap around after the last image; `false` stops at either end. |
| `label` | Image gallery / Image carousel / Images | Accessible group name. Put multiword values in quotes. |

Widths and heights accept pixels, percentages, `rem`, `em`, `vw`, `vh`, `dvh`, or `ch`. A number without a unit means pixels. Image alt text is used as the lightbox caption unless a quoted image title is supplied. For a small thumbnail linking to a full-size file, use `[![Description](/img/thumb.jpg)](/img/full.jpg)` inside the group.

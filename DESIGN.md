# EMDP Lab design system

The homepage opens with three linked images from the lab: a published journal cover, the transistor measurement bench, and the most recent conference report. On wide screens an image expands on hover or keyboard focus. On small screens each destination has a stationary tap target. Research topic disclosures connect to the relevant paper, instrument, or study guide.

## Source of truth

- Design tokens and shared layout: `site/styles/base.css`
- Reusable page components: `site/styles/components.css`
- Home composition: `site/styles/home.css`
- Study hub composition: `site/styles/study.css`
- Generated deploy stylesheet: `assets/css/style.css`

Edit source styles and run `npm run build`; never edit the generated stylesheet.

## Foundations

- Use the self-hosted Archivo variable font for page titles, body text, and navigation. The lab wordmark enters once in a short baseline reveal. Navigation labels roll only on pointer hover or keyboard focus. Reduced-motion preferences keep the type stationary. Use Georgia for research and publication titles. Korean text uses the system Korean fonts.
- The main colors are off-white (`#faf9f5`), navy (`#182e37`), and dark teal (`#17655e`). Keep form errors and confirmation states distinct.
- On wide screens, pair an introduction with a photograph or a short explanation. Stack them on narrow screens. Preserve group photographs in their original proportions.
- Use rules and whitespace to divide sections. Research links, paper titles, and captions identify their subjects directly.
- Place images of a published result alongside its paper or the relevant research topic. Identify conceptual illustrations in the caption.
- Preserve form labels, visible keyboard focus, reduced-motion support, and the distinction between a queued request and a confirmed submission.

## Performance rules

- Shared content is generated at build time; the public site remains static.
- Team, instrument, and publication JSON are canonical inputs, not client-side fetches.
- Keep the generated CSS below 60KB and common JavaScript below 12KB.
- Do not add trackers, visitor-location lookups, duplicate exports, source snapshots,
  or original media once an optimized deploy asset exists.
- `npm test` validates data, links, generated output, bundle budgets, and key workflows.

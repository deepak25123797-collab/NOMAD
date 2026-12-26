# Size finder

[All documentation](README.md) · Drawing to edit in draw.io: [09-size-finder.drawio](flow-09-size-finder.drawio)

Everything happens in the shopper's browser. Body details never reach the server.

```mermaid
sequenceDiagram
  actor S as Shopper
  participant P as Product page
  participant F as Size finder panel (TryOn, loaded when opened)
  participant L as localStorage (nomad-size-finder)
  participant Fit as src/lib/fit.ts
  participant Img as src/lib/garmentPhoto.ts

  P->>Fit: Clothing with chart sizes? (bags and accessories: no)
  P->>L: Details saved earlier?
  opt Yes
    P->>Fit: recommend(sizes, body)
    P-->>S: "Our pick for you: M"
  end
  S->>P: Presses Find your size
  P->>F: Opens over the page
  S->>F: Height, weight, body shape, fit liked,<br/>optional measurements (cm or inches)
  F->>L: Saved for every clothing page
  F->>Fit: Estimate chest, waist, hips, shoulders.<br/>Your own numbers win.<br/>Compare with each size's chart and ease
  Fit-->>F: Recommended size, fit words, why not the next sizes
  opt This colour has a flat try-on photo (Studio)
    F->>Img: Cut out the background, find armpits, shoulders, hem, sleeves
    Img-->>F: Body and sleeve pieces
  end
  F-->>S: Figure wearing the size, explanation
  S->>F: Presses Choose size M
  F->>P: Size M picked (not if sold out in that colour)
  Note over L: Cleared on sign-out
```

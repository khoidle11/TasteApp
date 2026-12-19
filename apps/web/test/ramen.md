# TST-52 RestaurantDish detail comparison

Launch the [local preview server](showcase.md) and open `/test/ramen.html`. The four options share a single placeholder. Source artwork is original inline SVG authored for this TasteApp review in `ramen.tsx`, with no imported artwork, textures or photos. Use for internal evaluation only pending art review and licensing approval. No restaurant photo was supplied. Existing generated PNG fixtures remain separate.

The prototype projects rotating toppings and moving rim markings onto a fixed bowl. It simulates azimuth with an elliptical projection. It cannot measure mesh loading, depth occlusion or GPU cost for production 3D. The still option keeps the same SVG for comparison. If JavaScript fails, the HTML keeps the dish name, restaurant and a sample review visible.

| Treatment | Interaction                                                  | Cost to evaluate                                                     |
| --------- | ------------------------------------------------------------ | -------------------------------------------------------------------- |
| Still     | No motion                                                    | Simplest asset review and caching                                    |
| Drag      | Horizontal movement turns the bowl. Buttons turn 30 degrees. | Gesture arbitration, redraws, accessible controls and angle coverage |
| Scroll    | Page movement shifts the illustration at most 14 px          | Passive scroll updates and motion sensitivity                        |
| Combined  | Both inputs independently                                    | Combined frame cost and interference with reading                    |

## Participant protocol

Use the same build for all options. Counterbalance their order across real iPhone and Android participants. Repeat with a throttled network and cold cache. Ask each person to find a review, rotate the dish if possible and scroll past it. Try vertical and diagonal gestures starting inside the bowl, stop dragging, try the buttons and enable reduced motion. Verify the rendered result stays still when idle. Record failures and whether anyone mistakes the illustration for restaurant photography.

Record device, OS, browser, connection, treatment, transferred bytes, largest contentful paint, input-to-next-paint latency, dropped frames, task time, accidental rotations, task success and participant comments on appeal and usefulness. Use browser performance traces on the connected devices. Development server timing includes test overhead. Repeat with production-equivalent assets before setting budgets.

Expo can display a static image fallback. Test gesture ownership against ScrollView, screen reader actions and system motion preferences on devices before selecting a native renderer. Estimate per-dish art time, retakes, runtime support and recurring delivery cost for finalists. Record results in the [asset handoff](../../../docs/delivery/tst-52-dish-assets.md) before closing ADR 0023. Real-device observations and a final choice are pending.

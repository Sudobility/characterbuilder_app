# Full character sheets, costumes and height lineups

**Status — Implementation in local checkouts.** The decision log records 20 confirmed choices. See characterbuilder_api/STUDIO.md for setup, verification and rollout requirements.

## User workflow

1. Start with a character's front portrait. Generate eight eye-level close-ups of the same head at 45° intervals, starting at the front and proceeding toward front-left. Keep the original and allow selection of a generated view.
2. Build a reusable library of clothing and accessories. Create one item, generate a batch of variations, or use a reference image.
3. Assemble a named outfit by selecting items from optional categories. Review the exact selection before generation.
4. Choose the character, face reference and outfit. Generate a consistent full-body sheet with the same clothing in every view.
5. Select a group and outfit configuration. Verify that each character has a complete eight-view sheet in the selected outfit, then compose a high-resolution comparison image using the matching front views.

## Existing capabilities to reuse

- The shared character model stores human standing height without shoes or animal sitting height in whole centimetres or quarter inches. Older characters may have no height.
- Sheet Studio on web and native supports head, body and clothed stages. The current head sequence is front, front-right, right, back-right, back, back-left, left and front-left.
- The API already has workspace ownership, image storage, generation jobs, credit reservation and refunds, and ShapeShyft image transport. The current clothing stage uses free text. A selected outfit needs explicit item data and visual references.
- The full-body portrait panel already accepts clothing photos. Keep existing sheets and generated images accessible.

## Proposed design

### Costume library

Separate a **piece** (one reusable item), an **outfit** (a named selection of pieces), and a **sheet** (a particular rendered character and outfit). Preserve the selected versions with each render so edits to the library cannot silently change older sheets.

Organize pieces by wearable category. Keep era, region, culture, genre and occasion as independent searchable tags. Support custom names and categories so the following initial catalog can grow.

| Family | Examples |
| --- | --- |
| Footwear and legwear | Shoes, sneakers, boots, sandals, heels, platforms, slippers, clogs, socks, stockings, tights, gaiters, leg wraps |
| Upper body | T-shirts, shirts, blouses, tank tops, tunics, vests, sweaters, cardigans, hoodies, waistcoats |
| Lower body | Pants, jeans, leggings, shorts, skirts, kilts, breeches, hakama, loincloths, wrapped garments |
| One-piece and sets | Dresses, gowns, jumpsuits, overalls, robes, suits, tuxedos, uniforms, swimwear, wetsuits, sleepwear |
| Underlayers | Underwear, bras (female characters only), slips, undershirts, corsets, thermal layers |
| Outerwear | Jackets, coats, parkas, capes, cloaks, shawls, ponchos, mantles |
| Head and face | Hats, crowns, helmets, hoods, veils, turbans, headbands, glasses, goggles, masks, visors |
| Animal clothing and gear | Collars, harnesses, saddles, blankets, protective boots, pet clothing, barding, animal armor |
| Accessories | Belts, sashes, ties, scarves, gloves, jewelry, watches, bags, harnesses, holsters |
| Historical, ceremonial and speculative | Togas, chitons, saris, kimono, hanfu, ceremonial regalia, armor, chain mail, spacesuits, exosuits, powered armor, smart textiles |

Record name, category, description, materials, colors, visual reference, tags, and applicable restrictions. For each pair of shoes, estimate the effective vertical lift from its design or reference image. Label the AI estimate and allow a manual override in whole centimetres or quarter inches. Store the override separately and use it in preference to the estimate. Allow browsing, filtering, renaming, editing, duplicating and archiving. Retain references used by saved outfits.

### Item generation

- **Single** — choose category and describe the design. Generate an isolated item preview.
- **Batch** — choose variations of one design, a diverse collection within one category, or complete themed looks. Set the quantity and control which attributes stay fixed or vary, including cut, pattern, material, color and era. Preview credit cost, review individual results, save selected variants and retry failures independently.
- **Image** — automatically identify and extract every visible garment and accessory from an uploaded reference. Save each as a reusable piece and save the complete outfit with links to those pieces. When several visible pieces share a category, also create a reusable set linking those pieces. Place the set in the imported outfit so the full look is preserved. Keep each member independently reusable.
- Keep a source reference and generation settings for reproducibility. Avoid transferring the source model's face or body to the character.

### Outfit assembly and dressed sheets

- Support natural animal anatomy with species-appropriate gear and upright anthropomorphic animals with human outfits. Keep the chosen posture and anatomy consistent across all eight views.

- Each optional category has one slot. It accepts either one piece or one same-category set. Apply compatibility and coverage checks to every member of a set. Automatically layer the selected pieces, for example a shirt under a sweater under a coat. Leave unselected categories empty. Never auto-complete a look with extra layers, shoes, jewelry or props.
- Show selected items together and allow substitution and removal. When two selections conflict, show both and ask which to keep before generation. Never silently replace an item. Enforce female-only bra selection in both the UI and API.
- Allow saving incomplete outfits and previewing any outfit on a neutral mannequin. Check coverage before full-body character generation. If coverage is insufficient, explain what needs attention and keep the selection unchanged.
- Sneakers, socks, jeans and a jacket should yield only those pieces. Swimwear alone should yield only swimwear. If the selection cannot be rendered as specified, explain the conflict and let the user revise it.
- Generate from a front face or approved close-up view. Use the same identity, proportions, item references, colors and materials across views. Keep body preparation internal if needed so the user can go directly from face and outfit to the dressed sheet.
- Generate eight full-body views in the same order as the close-ups, at 45° intervals from front toward front-left. Export each close-up and full-body sheet as a single high-resolution image with four columns and two rows. Offer selectable export widths of 4K (4,096 px), 8K (8,192 px) and 16K (16,384 px) for both sheet types. Preserve the 4 × 2 layout and view proportions at each size. Generate views at the highest available native resolution. When the selected export requires enlargement, default to AI upscaling and offer standard resizing as an alternative. Skip upscaling when the source already meets the target. Keep the individual views selectable in the app without separate downloads. Allow rerendering one view without replacing approved results.

### Relative height sheet

- Save named groups with their members and order. Each group can have multiple outfit configurations. Assign outfits by character ID so reordering preserves each assignment. When switching configurations, recalculate footwear lift and effective height for each member before preview and export.

- Before previewing or exporting a lineup, check each character and selected outfit against completed full-body sheets. Require all eight distinct views for the matching character and outfit version. If a sheet is missing, incomplete or belongs to another outfit, list the affected members and link to full-sheet generation. Keep the group saved and block rendering until all are ready. Never generate a front view alone as a shortcut. Apply the same check after switching configurations and through MCP.
- Reuse the front view from each matching complete sheet. Show base height, footwear lift and effective height per character. Require a known base height before inclusion. Barefoot adds zero. Use the manual override when present, otherwise the AI estimate. If neither is available for selected footwear, request a lift value before rendering.
- Convert measurements to a common exact scale. One quarter inch equals 0.635 cm. Retain precision until pixel placement.
- Use effective height = base height + footwear lift. Apply one pixels-per-centimetre scale to every subject. Humans and upright anthropomorphic animals stand. Natural animals sit and use their sitting height. Store only standing height without shoes for anthropomorphic animals and only sitting height for natural animals. If the animal type changes, ask for the new measurement before using it in a lineup. Never reinterpret a sitting measurement as standing height or vice versa. Align contact points on a single floor line.
- Use an anatomical crown and ground anchor for each view. Hats, hair, ears and accessories can extend above the measured height. Provide manual correction when automatic placement is unreliable.
- Composite the individual views deterministically into one high-resolution image. Place characters side by side against a clean white background with their ground contact points aligned. Keep names, measurements and guide lines out of the export. Preserve aspect ratios, leave space above headwear, and avoid perspective distortion. Start in selection order. Allow drag-and-drop rearrangement and optional sorting by effective height, including footwear lift. Preserve the preview order in the export.
- **Acceptance example** — 180 cm + 2 cm sneakers = 182 cm. 175 cm + 10 cm heels = 185 cm. The second character's crown must be 3 cm higher on the same scale.

## Platform coverage

Deliver feature parity across web, iOS, Android, macOS and Windows. Provide MCP tools for costume creation and import, batch generation, library management, outfit assembly, mannequin previews, character sheets, named groups, outfit configurations, lineup ordering and high-resolution exports. Apply the same workspace permissions, validation and credit rules across all interfaces. Support explicit ordered character IDs through MCP as the equivalent of drag and drop.

## Implementation sequence after clarification

1. **Contracts and persistence** — define schemas for pieces, same-category sets, outfits, named groups and per-character outfit configurations, plus units, compatibility and versioning in characterbuilder_types. Add workspace-scoped storage, migrations and access controls in characterbuilder_api.
2. **Library and generation** — implement item and outfit management, batch jobs, reference processing, credit accounting and MCP coverage. Verify provider support for multiple clothing references and view consistency.
3. **Shared clients and interface** — add typed requests and cache updates in characterbuilder_client, shared selection and height logic in characterbuilder_lib, and reusable controls in characterbuilder_ui. Connect web and React Native image pickers and downloads.
4. **Sheet Studio** — link the character's front portrait, extend close-up generation and selection, add outfit-based full-body generation and preserve legacy workflows.
5. **Lineup renderer** — implement anchor calibration, scaling, compositing and high-resolution export. Validate sheet completeness and outfit matches before reusing the approved front views. Preserve per-view IDs internally even though exports are combined.
6. **Verification** — test schema validation, ownership, partial batch refunds, same-category set imports and independent member reuse, item edits, exact selection, missing heights, footwear units, mixed animal and human heights, group reloads, rejection of front-only, seven-view and mismatched-outfit sheets, successful reuse of complete eight-view sheets, outfit assignments after reordering, height changes when switching configurations, hat clearance, all three export widths, both upscaling methods and the 182/185 cm example. Check web and native flows and inspect rendered results before release.

## Confirmed decisions

1. **Confirmed — individual pieces and complete looks.** Save and reuse both. A coordinated look such as a tuxedo or uniform can be selected as a whole, then customized by swapping individual pieces.
2. **Confirmed — automatic image import.** Identify and extract every visible garment and accessory as a separate reusable piece. Save the complete outfit as a combination of those pieces.
3. **Confirmed — all three batch modes.** Support variations of one design, diverse pieces within a category, and complete themed collections. Let users set quantities and choose which attributes to fix or vary in every mode.
4. **Confirmed — one item per category with automatic layering.** Each category accepts zero or one selection, including the sets in decision 19. Automatically order the selected pieces, including those in saved looks.
5. **Confirmed — warn before resolving conflicts.** Show the conflicting pieces and let the user choose which to keep. Do not automatically replace or remove either piece.
6. **Confirmed — incomplete outfits and mannequin previews.** Allow saving incomplete outfits and previewing them on a neutral mannequin. Require sufficient clothing coverage before full-body character generation.
7. **Confirmed — eight horizontal close-ups.** Front, front-left, left, back-left, back, back-right, right and front-right, all at eye level.
8. **Confirmed — eight full-body views.** Match the close-up angles and order, with the same outfit in every view.
9. **Confirmed — combined sheets only.** Deliver each close-up or full-body sheet as one high-resolution image in a 4 × 2 grid. Keep views selectable within the app.
10. **Confirmed — AI-estimated footwear lift with manual override.** Estimate the effective height increase from the design or reference image. Allow overrides in whole centimetres or quarter inches.
11. **Confirmed — animal gear and anthropomorphic characters.** Support animal-specific clothing and equipment, plus upright anthropomorphic animals that can wear human outfits.
12. **Confirmed — one height per character.** Store standing height without shoes for anthropomorphic animals and sitting height for natural animals.
13. **Confirmed — clean white lineup.** Place characters side by side on a common ground plane against white. Omit names, height labels and measurement lines from the exported image.
14. **Confirmed — flexible lineup ordering.** Default to selection order. Allow drag-and-drop rearrangement and optional sorting by effective height, including footwear lift.
15. **Confirmed — reusable named groups.** Save group membership and order. Support multiple named outfit configurations per group, each assigning an outfit to every character.
16. **Confirmed — full platform and MCP coverage.** Deliver the same workflows on the web, iOS, Android, macOS and Windows. Expose all workflows through MCP, including programmatic ordering and export.
17. **Confirmed — selectable export resolution.** Offer 4K, 8K and 16K widths for combined close-up and full-body sheets.
18. **Confirmed — native resolution first.** Use the highest available native resolution, then AI upscaling only when needed. Offer standard resizing as an alternative.
19. **Confirmed — same-category imports.** Extract each piece separately and automatically create a reusable set occupying one category slot. For example, two necklaces remain individually available and can also be worn together as a set.
20. **Confirmed — complete sheets before lineups.** Require a complete eight-view full-body sheet for every character in the selected outfit before rendering a group image. Reuse its front view.

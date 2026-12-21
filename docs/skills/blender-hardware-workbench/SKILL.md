---
name: blender-hardware-workbench
description: Build and verify individual PC hardware models in Blender for an interactive assembly workbench. Use for replacing schematic catalog entries, matching retail SKUs to physical reference materials, exporting GLB, checking installation alignment, and reviewing a batch in the browser.
---

# Blender hardware for an assembly workbench

Start with the hardware category and scope the user selected. Read the project's working instructions and identify its catalog, model registry, mounting transforms and preview route. Use the installed Blender through a supported connection or a separate background process. Locate the executable on the host. A GUI session or MCP connection is optional when Blender's background CLI is available.

## Identify the exact hardware

Record the catalog ID, manufacturer SKU or selected board-partner variant, physical dimensions, revision when available, and links to the reference front, sides or rear. Prefer manufacturer manuals, dimension drawings, spec pages and orthographic photos. Resolve material catalog errors against the reference for the exact variant. If a generic entry covers several physical variants, select and name the represented variant where users can see it. Preserve unavailable entries in their current representation and report the uncertain geometry.

## Build, export and integrate

- Give each SKU its own editable meshes and GLB. Common primitives and documented interface dimensions can be used to construct the individual meshes. Lay out and model the SKU's own PCB, components, heatsinks, ports, fasteners, vents and markings. A new label or color on another SKU's mesh does not meet the requirement.
- Establish scale, axis, orientation and mounting datum before adding detail. Record references for critical clearances and mount points. Model the product's visible openings and mechanical interfaces in 3D. Restrict photos to details that behave like surface artwork. Use materials with separate roughness and metallic properties for plastic, metal, plating and laminate. Make the source editable and keep material assignments.
- Validate asset paths, dimensions and orientations in exported GLB. Register the real model by the catalog's stable SKU key only after the asset is present. Preserve other catalog entries and their representation labels. Preserve user saves when adding a review configuration.
- Check isolated views and mounted views under the live renderer. Prefer an isolated preview or temporary configuration whose reset and exit semantics are clear.

## Review each batch

Inspect both rendered screenshots and the live mounted arrangement. Trace the student's workflow from catalog selection through install, zoom and rotation, disassembly and reinstall. Test a plausible wrong choice, retry or exit, occlusion and a narrow viewport. When applicable, check whether the key mates with its slot, the screw lands on the standoff, I/O is exposed at the case edge, and adjacent parts clear each other. Inspect visible seams, depth, printed labels, plastic and metal response, specular clipping and texture use. Capture only after asset decode and camera settling. An HTTP 200 or visible canvas alone does not verify the scene.

Find at least one concrete weakness in the batch and test whether it affects the task. Correct the observed issue and repeat the affected operation and render. Report which checks passed, which geometry is estimated and what is still pending. Provide an openable preview URL, a live screenshot and the editable Blender source when useful. Label offline Blender renders separately. Base acceptance on task outcomes and actual images.

For the 101 classroom project, read [the workbench reference](references/lab101.md) for the asset paths, units, established routes and regression checks. Other projects should use their own conventions.

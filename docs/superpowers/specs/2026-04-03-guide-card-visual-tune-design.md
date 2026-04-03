# Guide Card Visual Tune Design

## Goal

Polish the mini program guide cards so the QR code feels intentionally framed and less oversized, while simplifying collapsed FAQ cards by removing the pre-expand summary text.

## Scope

- Only touch the guide page presentation layer.
- Keep the guide data model unchanged.
- Keep timeline homepage and backend behavior unchanged.

## Approved Decisions

- Service QR images use a nested frame treatment inside the existing service card.
- QR visual width should be reduced to about half of the previous presentation size.
- Collapsed FAQ headers keep only badge, title, and expand icon.
- FAQ body keeps existing expanded content and preview image behavior.

## Implementation Notes

- Update `miniprogram/pages/guide/guide.wxml` to remove the collapsed FAQ summary node and add a `service-qr-frame` wrapper around the QR image.
- Update `miniprogram/pages/guide/guide.wxss` to add the framed QR treatment and constrain the QR image container width.
- Update `miniprogram/tests/guide-page.test.cjs` to lock the template and style expectations.

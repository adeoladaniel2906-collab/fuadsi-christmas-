# FUADSI Winter 🎄

A 3D Christmas tree and gift-sharing experience for the FUADSI community.

## Current deployment

- Live app: https://fuadsi-winter-2tpoa1.v2.appdeploy.ai/
- Frontend: React, Vite, Three.js, React Three Fiber
- Authentication, API and database: AppDeploy managed services

## Features

- Interactive procedural 3D Christmas tree with lights, ornaments, snow and orbit controls
- Per-student tree creation and saved personalization (tree, light, ornament and topper colours, plus snow toggle)
- Live 3D preview while personalizing and on shared tree pages
- Student sign-in
- Campus tree discovery and shareable tree links
- Gift messages with server-enforced delayed reveal
- Durable in-app gift notifications with realtime updates
- Responsive desktop and mobile interface

## Architecture

AppDeploy provides the managed authentication, API runtime and application database. The app does not need a separately hosted backend or database for this release. AppDeploy is an infrastructure provider, not the product brand; its name is not displayed in the normal app interface.

The frontend uses the AppDeploy client SDK and the backend uses its server SDK. These modules are supplied by the AppDeploy build/runtime and are not standalone npm packages.

## Before wider campus rollout

- Run real multi-account acceptance tests for tree ownership, personalization, gift delivery and realtime notifications.
- Add reporting, blocking and moderation controls.
- Review privacy and public tree-sharing defaults.
- Add opt-in push notifications for users who want alerts while the app is closed.
- Confirm the Christmas gift-opening schedule with the organizers.

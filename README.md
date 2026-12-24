# FUADSI Winter 🎄

A 3D Christmas tree and gift-sharing experience for the FUADSI community.

## Current deployment

- Live app: https://fuadsi-winter-2tpoa1.v2.appdeploy.ai/
- Deployment platform: AppDeploy
- Frontend: React, Vite, Three.js, React Three Fiber
- Backend: AppDeploy authenticated API and database SDK

## Features in the first release

- Interactive procedural 3D Christmas tree with lights, ornaments, snow and orbit controls
- Student sign-in
- One personal tree per student
- Campus tree discovery
- Gift messages and delayed reveal
- Shareable tree links
- Responsive layout for mobile and desktop

## Development

This repository contains the application source. The backend uses the AppDeploy injected SDK runtime and the frontend uses its injected client runtime; these platform modules are supplied by AppDeploy at build/runtime and are not standalone npm packages.

The app is deployed from the AppDeploy source snapshot. For local development, use the AppDeploy-supported environment so its auth and API runtime are available.

## Notes

This is an MVP. Before a wider campus rollout, complete live multi-account tests, review privacy and moderation, add reporting/blocking controls, and confirm gift opening-time policy with the organizers.

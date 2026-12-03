
# RELAY â€” Technical Guidelines

## Technology Stack
- HTML5
- CSS3
- Vanilla JavaScript
- Progressive Web App
- Service Workers
- IndexedDB for persistent local data
- Local-first application architecture

## Development Rules
- No paid APIs.
- No mandatory external backend.
- Avoid unnecessary dependencies.
- Use modular, maintainable JavaScript.
- Validate all user inputs.
- Handle errors gracefully.
- Support responsive desktop and mobile layouts.

## Offline Requirements
- Cache application assets using a service worker.
- Allow previously loaded application functionality offline.
- Store application data locally.
- Clearly indicate online and offline status.
- Never claim that offline data has synchronized.

## Quality Requirements
- Accessible labels and keyboard navigation.
- Consistent design system.
- No broken navigation.
- No fake functionality.
- Test important features before declaring them complete.

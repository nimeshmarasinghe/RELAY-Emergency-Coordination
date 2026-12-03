
# RELAY â€” Project Structure

## Directory Responsibilities

- public/: Static application assets and PWA manifest.
- src/: Application source code.
- .kiro/specs/: Feature specifications.
- .kiro/steering/: Persistent project instructions.
- .kiro/hooks/: Development automation hooks.

## Architecture Rules
- Keep interface, data storage and application logic separated.
- Use reusable JavaScript modules.
- Keep persistent data operations in dedicated storage modules.
- Keep matching logic independent of the user interface.
- Keep service worker code separate from application code.

## Development Workflow
1. Define requirements.
2. Create or update the Kiro specification.
3. Implement features incrementally.
4. Test functionality.
5. Fix issues before proceeding.
6. Update documentation.

# Privacy

Healthy LD stores user data only in the current browser through localStorage:

- Settings
- Favorites
- Planner
- Shopping checked state
- Pantry edits
- Progress overrides

There is no backend account, analytics SDK or cloud sync in the app source. Exported JSON files are user-controlled backups. Import validates a backup before writing and does not modify current data when validation fails.

Planner schema v3 may store meal bundle IDs, legacy incomplete meal state and local timeline task completion. These remain local browser data.

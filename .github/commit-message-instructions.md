# Commit message format

- Start the first line with the Projectboard ticket, then a colon and a space: `FFD-42: Add edit button to saved chat entries`.
- Find the ticket number in the staged changes. Code comments name it, like `(FFD-42)` or `FFD-42`. If several are named, use the one that most of the change is about.
- If the changes name no ticket, start with `FFD-?: `. The git hook replaces it with the ticket that is in progress on the board.
- After the ticket, write a short summary in the imperative ("Add", "Fix", "Update"), under 72 characters.
- If the change needs more explanation, add a blank line and then a few short bullet points.

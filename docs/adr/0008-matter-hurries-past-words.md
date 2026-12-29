# 8. Matter hurries past the words between two stages

Status: accepted, 2026-12-29

## Context

On a phone the stages lie above each other, with the words of the upper world in between.
Matter behind words is dimmed so that they stay readable.
When matter moved evenly from stage to stage, half of every morph happened behind the words, while the free room below them stayed empty.

## Decision

- A world is complete while its stage, not its section, is in the middle of the window. The first and the last world follow their sections, since their stages cannot get there.
- Between stages in one column, matter passes the words early in the morph and takes its new shape on the stage below. `spotBetween` holds this rule.
- The ground of the last world lies below the words of its own section, so matter arrives there more slowly and stays in the window.

## Consequences

The change of shape is seen in the free room between two worlds, in both scroll directions.
The change of place is quick, so it takes only a short scroll.
Side by side layouts keep their even diagonal way.
A button whose stage has scrolled away brings the stage back into view, since on a phone the button lies below it.

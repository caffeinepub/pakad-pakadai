# Chase Game - Pakad Pakadai (3 Worlds)

## Current State
New project, nothing exists yet.

## Requested Changes (Diff)

### Add
- 2D canvas-based chase game with 3 worlds/levels
- Two players: Runner (green) and Chaser (red)
- Runner: WASD keys | Chaser: Arrow keys
- World 1 - Jungle: Green background, trees as obstacles
- World 2 - Desert: Sandy background, rock obstacles, chaser is faster
- World 3 - Ice: Blue background, slippery movement, more obstacles
- Collision detection: if chaser catches runner -> world ends, next world starts
- Score: total seconds survived across all 3 worlds
- Win screen after surviving all 3 worlds
- Game Over if caught before finishing all worlds
- Start screen showing world preview
- On-screen touch buttons for mobile

### Modify
N/A

### Remove
N/A

## Implementation Plan
1. ChaseGame canvas component with world config array (3 worlds)
2. World config: background color, obstacle layout, chaser speed, player friction
3. Player objects with position, velocity, size
4. WASD runner + Arrow chaser input handling
5. Collision detection (player vs player, player vs obstacles)
6. World progression: survive X seconds -> next world
7. Score system across worlds
8. Game states: start, playing, world-complete, gameover, win
9. Touch controls overlay for mobile

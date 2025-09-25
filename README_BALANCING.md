# Game Balance Configuration Guide

The game balance can be easily adjusted by modifying values in `gameConfig.js`.

## Quick Balance Examples

### Make the game easier:
- Increase starting resources: `startingResources.food: 500`
- Reduce building costs: `buildings.barracks.cost.wood: 100`
- Increase unit health: `units.villager.health: 50`
- Increase tower damage: `buildings.tower.damage: 25`

### Make the game harder:
- Reduce starting resources: `startingResources.food: 100`
- Increase building costs: `buildings.house.cost.wood: 50`
- Reduce unit health: `units.soldier.health: 50`
- Increase AI aggression: `ai.attackInterval: 300` (attack more frequently)

## Key Balance Parameters

### Units
- `health/maxHealth`: Unit durability
- `speed`: Movement speed (1 = normal, 2 = double speed)
- `damage`: Attack damage per second
- `cost`: Resources required to train
- `attackRange`: How far units can attack from
- `aggroRange`: Auto-attack detection range

### Buildings
- `health/maxHealth`: Building durability
- `cost`: Resources required to build
- `constructionTime`: Frames to complete (60 = 1 second)
- Tower specific:
  - `range`: Attack range in pixels
  - `damage`: Damage per shot
  - `attackSpeed`: Milliseconds between shots

### Resources
- `gatherRate`: Resources collected per cycle
- `gatherTime`: Frames per gather cycle (60 = 1 second)
- `amount`: Initial resource amount in nodes

### AI Behavior
- `updateInterval`: How often AI makes decisions (frames)
- `attackInterval`: How often AI launches attacks (frames)
- `maxTowers`: Maximum towers AI will build
- `gatheringRadius`: How far AI villagers will go to gather

## Testing Balance Changes

1. Edit values in `gameConfig.js`
2. Refresh your browser to test changes
3. Run `npm test` to ensure core functionality still works

## Recommended Balance Tweaks

### For Mobile/Casual Play:
```javascript
startingResources: {
    food: 300,
    wood: 300,
    stone: 200,
    gold: 150
}
```

### For Competitive/Hard Mode:
```javascript
ai: {
    updateInterval: 180,  // Faster AI decisions
    attackInterval: 300,  // More frequent attacks
    maxTowers: 5         // More defensive
}
```

### For Quick Games:
```javascript
units: {
    soldier: {
        damage: 40,      // Double damage
        speed: 2         // Faster movement
    }
}
```

All changes take effect immediately upon refresh - no code changes needed!
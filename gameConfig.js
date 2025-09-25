// Game Balance Configuration
// All game constants in one place for easy tweaking

const GAME_CONFIG = {
    // Initial Resources
    startingResources: {
        food: 200,
        wood: 200,
        stone: 150,
        gold: 100,
        population: 0,
        maxPopulation: 10
    },

    // Unit Stats
    units: {
        villager: {
            health: 25,
            maxHealth: 25,
            speed: 1,
            width: 20,
            height: 20,
            gatherRate: 10,  // Resources per gathering cycle
            gatherTime: 60,  // Frames to gather (60fps = 1 second)
            cost: {
                food: 50
            },
            buildTime: 100
        },
        soldier: {
            health: 100,
            maxHealth: 100,
            speed: 1.2,
            width: 25,
            height: 25,
            damage: 20,  // Total damage
            attackSpeed: 60,  // Frames between attacks
            attackRange: 50,
            aggroRange: 100,
            cost: {
                food: 60,
                gold: 20
            },
            buildTime: 150
        }
    },

    // Building Stats
    buildings: {
        townCenter: {
            health: 500,
            maxHealth: 500,
            width: 80,
            height: 80,
            provides: {
                population: 5
            }
        },
        house: {
            health: 100,
            maxHealth: 100,
            width: 50,
            height: 50,
            cost: {
                wood: 25
            },
            provides: {
                population: 5
            },
            constructionTime: 100
        },
        barracks: {
            health: 200,
            maxHealth: 200,
            width: 60,
            height: 60,
            cost: {
                wood: 150,
                stone: 50
            },
            constructionTime: 150
        },
        farm: {
            health: 50,
            maxHealth: 50,
            width: 60,
            height: 60,
            cost: {
                wood: 60
            },
            foodAmount: 500,
            constructionTime: 80
        },
        tower: {
            health: 200,
            maxHealth: 200,
            width: 50,
            height: 50,
            range: 150,
            damage: 15,
            attackSpeed: 1000,  // Milliseconds between attacks
            cost: {
                stone: 100,
                wood: 50
            },
            constructionTime: 120
        }
    },

    // Resource Nodes
    resources: {
        tree: {
            amount: 100,
            maxAmount: 100,
            size: 20
        },
        goldMine: {
            amount: 500,
            maxAmount: 500,
            size: 30
        },
        stoneMine: {
            amount: 350,
            maxAmount: 350,
            size: 30
        },
        berryBush: {
            amount: 150,
            maxAmount: 150,
            size: 25
        }
    },

    // AI Configuration
    ai: {
        updateInterval: 300,  // Frames between AI decisions (5 seconds at 60fps)
        attackInterval: 600,  // Frames between attack waves (10 seconds)
        maxTowers: 3,
        towerPlacementRadius: 150,
        gatheringRadius: 500,
        initialVillagers: 3,
        villagerBuildThreshold: {
            food: 50
        },
        soldierBuildThreshold: {
            food: 60,
            gold: 20
        }
    },

    // Map Configuration
    map: {
        width: 2000,
        height: 2000,
        tileSize: 50,
        playerStartPosition: { x: 0.5, y: 0.5 },  // Percentage of map size
        aiStartPosition: { x: 0.25, y: 0.25 }
    },

    // Camera Configuration
    camera: {
        defaultZoom: 1,
        minZoom: 0.5,
        maxZoom: 2,
        zoomSpeed: 0.1,
        panSpeed: 5
    },

    // Game Rules
    rules: {
        populationPerHouse: 5,
        maxPopulation: 200,
        victoryConditionCheckInterval: 60,  // Check victory every second
        doubleClickDelay: 500,  // Milliseconds
        buildingPlacementGridSize: 10
    },

    // Visual Effects
    effects: {
        confetti: {
            particleCount: 200,
            initialSpeed: { min: 4, max: 8 },
            gravity: 0.05,
            airResistance: 0.99,
            lifeDecay: 0.003,
            sizeMin: 3,
            sizeMax: 6
        },
        unitOutline: {
            color: '#000000',
            width: 2
        },
        selectionIndicator: {
            color: '#ffff00',
            width: 2,
            padding: 4
        },
        healthBar: {
            color: '#4caf50',
            width: 3,
            offset: 8
        }
    },

    // Colors
    colors: {
        player: {
            primary: '#2196f3',  // Blue
            buildings: {
                townCenter: '#8d6e63',
                house: '#795548',
                barracks: '#616161',
                farm: '#689f38',
                tower: '#757575'
            }
        },
        ai: {
            primary: '#f44336',  // Red
            buildings: {
                townCenter: '#5d4037',
                house: '#4e342e',
                barracks: '#424242',
                farm: '#558b2f',
                tower: '#424242'
            }
        },
        terrain: {
            grass: '#7cb342',
            water: '#4a90e2'
        },
        resources: {
            tree: '#4caf50',
            gold: '#ffd700',
            stone: '#9e9e9e',
            berry: '#e91e63'
        }
    }
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GAME_CONFIG;
}
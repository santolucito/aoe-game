// Simple test framework
class TestRunner {
    constructor() {
        this.tests = [];
        this.passed = 0;
        this.failed = 0;
        this.resultsDiv = document.getElementById('test-results');
        this.summaryDiv = document.getElementById('summary');
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    async run() {
        this.resultsDiv.innerHTML = '';
        this.passed = 0;
        this.failed = 0;

        for (const test of this.tests) {
            const section = document.createElement('div');
            section.className = 'test-section';

            try {
                await test.fn();
                section.innerHTML = `<span class="test-pass">✓</span> ${test.name}`;
                this.passed++;
            } catch (error) {
                section.innerHTML = `<span class="test-fail">✗</span> ${test.name}<br>
                    <span class="test-fail">Error: ${error.message}</span>`;
                this.failed++;
            }

            this.resultsDiv.appendChild(section);
        }

        this.summaryDiv.innerHTML = `Tests: ${this.passed + this.failed} |
            <span class="test-pass">Passed: ${this.passed}</span> |
            <span class="test-fail">Failed: ${this.failed}</span>`;
    }
}

// Assertion helpers
function assert(condition, message) {
    if (!condition) {
        throw new Error(message || 'Assertion failed');
    }
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(message || `Expected ${expected}, got ${actual}`);
    }
}

function assertGreaterThan(actual, expected, message) {
    if (actual <= expected) {
        throw new Error(message || `Expected ${actual} > ${expected}`);
    }
}

function assertInRange(value, min, max, message) {
    if (value < min || value > max) {
        throw new Error(message || `Expected ${value} to be between ${min} and ${max}`);
    }
}

// Initialize test runner
const runner = new TestRunner();

// GAME INITIALIZATION TESTS
runner.test('Game initializes with correct dimensions', () => {
    const game = new Game();
    assert(game.canvas, 'Canvas should be initialized');
    assert(game.ctx, 'Canvas context should be initialized');
    assertEqual(game.mapSize.width, 2000, 'Map width should be 2000');
    assertEqual(game.mapSize.height, 2000, 'Map height should be 2000');
});

runner.test('Initial resources are set correctly', () => {
    const game = new Game();
    assertEqual(game.resources.food, 200, 'Starting food should be 200');
    assertEqual(game.resources.wood, 200, 'Starting wood should be 200');
    assertEqual(game.resources.stone, 150, 'Starting stone should be 150');
    assertEqual(game.resources.gold, 100, 'Starting gold should be 100');
    assertEqual(game.resources.population, 3, 'Starting population should be 3');
    assertEqual(game.resources.maxPopulation, 10, 'Max population should be 10');
});

runner.test('Initial units spawn correctly', () => {
    const game = new Game();
    const playerVillagers = game.entities.filter(e => e.type === 'villager' && e.team === 'player');
    assertEqual(playerVillagers.length, 3, 'Should spawn 3 player villagers');

    playerVillagers.forEach(villager => {
        assertEqual(villager.health, 25, 'Villager health should be 25');
        assertEqual(villager.maxHealth, 25, 'Villager max health should be 25');
        assertEqual(villager.speed, 1, 'Villager speed should be 1');
    });
});

runner.test('Town Center spawns correctly', () => {
    const game = new Game();
    const townCenters = game.buildings.filter(b => b.type === 'townCenter' && b.team === 'player');
    assertEqual(townCenters.length, 1, 'Should have 1 player Town Center');

    const tc = townCenters[0];
    assertEqual(tc.x, game.mapSize.width / 2, 'Town Center X should be at map center');
    assertEqual(tc.y, game.mapSize.height / 2, 'Town Center Y should be at map center');
    assertEqual(tc.health, 500, 'Town Center health should be 500');
});

// RESOURCE MANAGEMENT TESTS
runner.test('Resource costs are checked correctly', () => {
    const game = new Game();

    // Can afford house with starting resources
    assert(game.canAfford({ wood: 25 }), 'Should afford house with starting resources');

    // Cannot afford expensive building
    assert(!game.canAfford({ wood: 1000 }), 'Should not afford building with 1000 wood');

    // Can afford barracks with starting resources
    assert(game.canAfford({ wood: 150, stone: 50 }), 'Should afford barracks with starting resources');
});

runner.test('Resource gathering updates correctly', () => {
    const game = new Game();
    const initialWood = game.resources.wood;

    // Simulate resource deposit
    const villager = game.entities.find(e => e.type === 'villager' && e.team === 'player');
    villager.carrying = 'tree';
    villager.carryAmount = 10;

    // Move villager to town center
    const tc = game.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
    villager.x = tc.x;
    villager.y = tc.y;

    // Run update cycle
    game.update();

    assertEqual(game.resources.wood, initialWood + 10, 'Wood should increase by 10');
    assert(!villager.carrying, 'Villager should not be carrying after deposit');
});

// BUILDING TESTS
runner.test('Building placement works correctly', () => {
    const game = new Game();
    const initialBuildingCount = game.buildings.length;

    // Start building mode
    game.startBuildingMode('house');
    assert(game.buildingMode === 'house', 'Should be in house building mode');

    // Place building
    game.placeBuilding(500, 500);

    assertEqual(game.buildings.length, initialBuildingCount + 1, 'Should have one more building');
    assertEqual(game.resources.wood, 175, 'Wood should decrease by 25');

    const newBuilding = game.buildings[game.buildings.length - 1];
    assertEqual(newBuilding.type, 'house', 'New building should be a house');
    assert(newBuilding.underConstruction, 'New building should be under construction');
});

runner.test('Building construction progresses', () => {
    const game = new Game();

    // Create a building under construction
    game.buildings.push({
        x: 500,
        y: 500,
        width: 50,
        height: 50,
        type: 'house',
        health: 100,
        maxHealth: 100,
        team: 'player',
        constructionProgress: 0,
        underConstruction: true
    });

    const building = game.buildings[game.buildings.length - 1];

    // Run multiple update cycles
    for (let i = 0; i < 50; i++) {
        game.update();
    }

    assertEqual(building.constructionProgress, 50, 'Construction progress should be 50');

    // Complete construction
    for (let i = 0; i < 50; i++) {
        game.update();
    }

    assert(!building.underConstruction, 'Building should be completed');
});

// UNIT MOVEMENT TESTS
runner.test('Unit movement works correctly', () => {
    const game = new Game();
    const unit = game.entities[0];

    const startX = unit.x;
    const startY = unit.y;

    // Set target
    unit.targetX = startX + 100;
    unit.targetY = startY + 100;

    // Run update
    game.update();

    assert(unit.x > startX, 'Unit X should increase');
    assert(unit.y > startY, 'Unit Y should increase');
});

runner.test('Unit stops at target', () => {
    const game = new Game();
    const unit = game.entities[0];

    // Set nearby target
    unit.targetX = unit.x + 3;
    unit.targetY = unit.y + 3;

    // Run multiple updates
    for (let i = 0; i < 10; i++) {
        game.update();
    }

    assert(!unit.targetX, 'Target X should be cleared');
    assert(!unit.targetY, 'Target Y should be cleared');
});

// UNIT TRAINING TESTS
runner.test('Villager training works correctly', () => {
    const game = new Game();
    const initialPop = game.resources.population;
    const initialFood = game.resources.food;

    game.trainUnit('villager');

    assertEqual(game.resources.population, initialPop + 1, 'Population should increase by 1');
    assertEqual(game.resources.food, initialFood - 50, 'Food should decrease by 50');
});

runner.test('Soldier training requires barracks', () => {
    const game = new Game();
    const initialPop = game.resources.population;

    // Try to train soldier without barracks
    game.trainUnit('soldier');
    assertEqual(game.resources.population, initialPop, 'Population should not change without barracks');

    // Add barracks
    game.buildings.push({
        x: 500,
        y: 500,
        width: 50,
        height: 50,
        type: 'barracks',
        health: 100,
        maxHealth: 100,
        team: 'player',
        underConstruction: false
    });

    // Now train soldier
    game.trainUnit('soldier');
    assertEqual(game.resources.population, initialPop + 1, 'Population should increase with barracks');
});

// AI TESTS
runner.test('AI initializes correctly', () => {
    const game = new Game();

    const aiBuildings = game.buildings.filter(b => b.team === 'ai');
    assertEqual(aiBuildings.length, 1, 'AI should have 1 building');

    const aiUnits = game.entities.filter(e => e.team === 'ai');
    assertEqual(aiUnits.length, 3, 'AI should have 3 units');

    assert(game.aiResources, 'AI resources should be initialized');
    assertEqual(game.aiResources.food, 200, 'AI starting food should be 200');
});

runner.test('AI villagers gather resources', () => {
    const game = new Game();
    const aiVillager = game.entities.find(e => e.team === 'ai' && e.type === 'villager');

    // Create a resource node near AI villager
    game.resourceNodes.push({
        x: aiVillager.x + 10,
        y: aiVillager.y + 10,
        type: 'tree',
        amount: 100,
        maxAmount: 100
    });

    // Run AI update
    for (let i = 0; i < 5; i++) {
        game.updateAI();
    }

    // Check if villager is targeting resource
    assert(aiVillager.targetX || aiVillager.aiState === 'gathering',
           'AI villager should target resource or be gathering');
});

// COMBAT TESTS
runner.test('Combat damage is applied correctly', () => {
    const game = new Game();

    // Create two opposing units close to each other
    const soldier = {
        x: 100,
        y: 100,
        type: 'soldier',
        team: 'player',
        damage: 5,
        health: 40,
        maxHealth: 40
    };

    const enemy = {
        x: 110,
        y: 110,
        type: 'villager',
        team: 'ai',
        health: 25,
        maxHealth: 25
    };

    game.entities.push(soldier, enemy);

    const initialHealth = enemy.health;

    // Run update to apply combat
    game.update();

    assert(enemy.health < initialHealth, 'Enemy health should decrease from combat');
});

// COORDINATE CONVERSION TESTS
runner.test('Screen to world coordinates conversion', () => {
    const game = new Game();
    game.camera = { x: 100, y: 100, zoom: 1 };

    const world = game.screenToWorld(200, 200);
    assertEqual(world.x, 300, 'World X should be 300');
    assertEqual(world.y, 300, 'World Y should be 300');
});

runner.test('World to screen coordinates conversion', () => {
    const game = new Game();
    game.camera = { x: 100, y: 100, zoom: 1 };

    const screen = game.worldToScreen(300, 300);
    assertEqual(screen.x, 200, 'Screen X should be 200');
    assertEqual(screen.y, 200, 'Screen Y should be 200');
});

// MAP GENERATION TESTS
runner.test('Map generates terrain correctly', () => {
    const game = new Game();
    assert(game.terrain.length > 0, 'Terrain should be generated');

    game.terrain.forEach(tile => {
        assert(tile.x !== undefined, 'Tile should have X coordinate');
        assert(tile.y !== undefined, 'Tile should have Y coordinate');
        assert(tile.type === 'water' || tile.type === 'grass', 'Tile should be water or grass');
    });
});

runner.test('Resource nodes are generated', () => {
    const game = new Game();
    assert(game.resourceNodes.length > 0, 'Resource nodes should be generated');
    assertEqual(game.resourceNodes.length, 30, 'Should generate 30 resource nodes');

    game.resourceNodes.forEach(node => {
        assertInRange(node.x, 0, game.mapSize.width, 'Node X should be within map');
        assertInRange(node.y, 0, game.mapSize.height, 'Node Y should be within map');
        assert(['tree', 'stone', 'gold', 'berry'].includes(node.type), 'Node type should be valid');
    });
});

// FARM TESTS
runner.test('Farm mechanics work correctly', () => {
    const game = new Game();

    // Place a farm
    game.startBuildingMode('farm');
    game.placeBuilding(600, 600);

    const farm = game.buildings.find(b => b.type === 'farm');
    farm.underConstruction = false; // Complete it instantly for testing

    // Move villager to farm
    const villager = game.entities.find(e => e.type === 'villager' && e.team === 'player');
    villager.x = farm.x;
    villager.y = farm.y;

    // Run update
    game.update();

    // Check if villager is gathering from farm
    assertEqual(villager.carrying, 'farm', 'Villager should be carrying farm resources');
    assert(farm.foodAmount < 500, 'Farm food amount should decrease');
});

// Run all tests when page loads
window.addEventListener('load', () => {
    runner.run();
});
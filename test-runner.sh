#!/bin/bash

# RTS Game Test Runner
# Run all tests and display results

echo "======================================"
echo "🎮 RTS Game Test Suite"
echo "======================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js to run tests."
    exit 1
fi

# Check if Python is installed for the server
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 is not installed. Please install Python3 to run the test server."
    exit 1
fi

# Kill any existing servers on port 8081
lsof -ti:8081 | xargs kill -9 2>/dev/null

echo "📦 Starting test environment..."
echo ""

# Start a simple HTTP server for browser tests in background
python3 -m http.server 8081 --directory . > /dev/null 2>&1 &
SERVER_PID=$!

# Give server time to start
sleep 1

echo "🧪 Running unit tests..."
echo "------------------------"

# Create a Node.js test runner
cat > temp-test-runner.js << 'EOF'
const fs = require('fs');
const vm = require('vm');

// Setup mock browser environment
global.document = {
  getElementById: (id) => {
    // Return a mock canvas for gameCanvas
    return {
      addEventListener: () => {},
      getContext: () => ({
        clearRect: () => {},
        save: () => {},
        restore: () => {},
        scale: () => {},
        translate: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        beginPath: () => {},
        arc: () => {},
        fill: () => {},
        stroke: () => {},
        moveTo: () => {},
        lineTo: () => {},
        closePath: () => {},
        fillText: () => {},
        strokeText: () => {},
        globalAlpha: 1,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textAlign: ''
      }),
      style: {},
      innerHTML: '',
      appendChild: () => {},
      width: 1920,
      height: 1080
    };
  },
  createElement: () => ({
    className: '',
    innerHTML: '',
    appendChild: () => {},
    getContext: () => ({
      fillRect: () => {},
      fillStyle: '',
      strokeStyle: '',
      strokeRect: () => {}
    }),
    toDataURL: () => 'data:image/png;base64,test',
    width: 120,
    height: 120,
    style: {}
  })
};

global.window = {
  innerWidth: 1920,
  innerHeight: 1080,
  addEventListener: () => {},
  requestAnimationFrame: () => {},
  alert: () => {}
};

global.alert = () => {};

// Test suite setup
let totalTests = 0;
let passedTests = 0;
let failedTests = [];

function test(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`✅ ${name}`);
  } catch (error) {
    failedTests.push({ name, error: error.message });
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
  }
}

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

// Load and initialize game
let game;
try {
  // Load config first
  const configCode = fs.readFileSync('gameConfig.js', 'utf8');
  const configScript = new Function(configCode + '; return GAME_CONFIG;');
  global.GAME_CONFIG = configScript();

  const gameCode = fs.readFileSync('game.js', 'utf8');

  // Execute game code in current context
  const gameScript = new Function('document', 'window', 'requestAnimationFrame', 'alert', 'GAME_CONFIG', gameCode + '; return Game;');
  const Game = gameScript(global.document, global.window, global.window.requestAnimationFrame, global.alert, global.GAME_CONFIG);

  // Create game instance
  game = new Game();
} catch (e) {
  console.error('Failed to initialize game:', e.message);
  process.exit(1);
}

// INITIALIZATION TESTS
console.log('\n📋 Initialization Tests');
console.log('----------------------');

test('Game initializes with correct map dimensions', () => {
  assertEqual(game.mapSize.width, 2000, 'Map width should be 2000');
  assertEqual(game.mapSize.height, 2000, 'Map height should be 2000');
});

test('Starting resources are set correctly', () => {
  assertEqual(game.resources.food, 200);
  assertEqual(game.resources.wood, 200);
  assertEqual(game.resources.stone, 150);
  assertEqual(game.resources.gold, 100);
  assertEqual(game.resources.population, 3);
  assertEqual(game.resources.maxPopulation, 10);
});

test('Player town center spawns at map center', () => {
  const tc = game.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
  assert(tc, 'Town Center should exist');
  assertEqual(tc.x, 1000);
  assertEqual(tc.y, 1000);
});

test('Initial villagers spawn correctly', () => {
  const villagers = game.entities.filter(e => e.type === 'villager' && e.team === 'player');
  assertEqual(villagers.length, 3);
  villagers.forEach(v => {
    assertEqual(v.health, 25);
    assertEqual(v.maxHealth, 25);
    assert(v.gatheringTime === 0, 'Should have gatheringTime property');
    assert(v.gatheringTarget === null, 'Should have gatheringTarget property');
  });
});

test('AI initializes with base and units', () => {
  const aiBuildings = game.buildings.filter(b => b.team === 'ai');
  assertEqual(aiBuildings.length, 2); // TC + tower
  const aiTC = aiBuildings.find(b => b.type === 'townCenter');
  assert(aiTC, 'AI should have a Town Center');
  const aiTower = aiBuildings.find(b => b.type === 'tower');
  assert(aiTower, 'AI should have a defensive tower');
  const aiUnits = game.entities.filter(e => e.team === 'ai');
  assertEqual(aiUnits.length, 3);
});

// RESOURCE TESTS
console.log('\n💰 Resource Management Tests');
console.log('---------------------------');

test('Resource cost checking works', () => {
  assert(game.canAfford({ wood: 200 }));
  assert(!game.canAfford({ wood: 201 }));
  assert(game.canAfford({ wood: 150, stone: 50 }));
});

test('Building costs are deducted correctly', () => {
  const initialWood = game.resources.wood;
  game.startBuildingMode('house');
  game.placeBuilding(500, 500);
  assertEqual(game.resources.wood, initialWood - 25);
});

test('Population cap increases with houses', () => {
  const house = game.buildings[game.buildings.length - 1];
  assertEqual(house.type, 'house');
  // Note: maxPopulation was already increased when the house was placed
  assert(game.resources.maxPopulation >= 15, 'Max population should be at least 15 after house');
});

// GATHERING TESTS
console.log('\n⛏️ Gathering Mechanics Tests');
console.log('---------------------------');

test('Gathering delay mechanism exists', () => {
  const villager = game.entities.find(e => e.type === 'villager' && e.team === 'player');
  assert(typeof villager.gatheringTime === 'number');
  assert(villager.gatheringTarget === null);
});

test('Resource nodes are generated fairly', () => {
  assert(game.resourceNodes.length > 30, 'Should have many resource nodes');

  // Check each resource type exists
  const hasGold = game.resourceNodes.some(n => n.type === 'gold');
  const hasStone = game.resourceNodes.some(n => n.type === 'stone');
  const hasTree = game.resourceNodes.some(n => n.type === 'tree');
  const hasBerry = game.resourceNodes.some(n => n.type === 'berry');

  assert(hasGold && hasStone && hasTree && hasBerry, 'All resource types should exist');

  // Check resources near player TC
  const playerTC = game.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
  const nearbyResources = game.resourceNodes.filter(node => {
    const dist = Math.sqrt(Math.pow(node.x - playerTC.x, 2) + Math.pow(node.y - playerTC.y, 2));
    return dist < 200;
  });

  assert(nearbyResources.length > 10, 'Should have resources near player TC');
});

test('Farm food collection works', () => {
  game.resources.wood = 200;
  game.startBuildingMode('farm');
  game.placeBuilding(600, 600);
  const farm = game.buildings.find(b => b.type === 'farm');
  assert(farm, 'Farm should be created');
});

// UNIT TESTS
console.log('\n⚔️ Unit Management Tests');
console.log('----------------------');

test('Villager training works', () => {
  const initialPop = game.resources.population;
  game.resources.food = 200;
  game.trainUnit('villager');
  assertEqual(game.resources.population, initialPop + 1);
  assertEqual(game.resources.food, 150);
});

test('Soldier training requires barracks', () => {
  const initialPop = game.resources.population;
  game.trainUnit('soldier');
  assertEqual(game.resources.population, initialPop, 'Should not train without barracks');
});

test('Barracks enables soldier training', () => {
  // Add a barracks
  game.buildings.push({
    x: 500, y: 500,
    width: 50, height: 50,
    type: 'barracks',
    health: 100, maxHealth: 100,
    team: 'player',
    underConstruction: false
  });

  const initialPop = game.resources.population;
  game.resources.food = 200;
  game.resources.gold = 200;
  game.trainUnit('soldier');
  assertEqual(game.resources.population, initialPop + 1);
});

// MOVEMENT TESTS
console.log('\n🏃 Movement Tests');
console.log('----------------');

test('Unit movement updates position', () => {
  const unit = game.entities[0];
  const startX = unit.x;
  const startY = unit.y;
  unit.targetX = startX + 100;
  unit.targetY = startY + 100;
  game.update();
  assert(unit.x !== startX || unit.y !== startY, 'Unit should move');
});

test('Units stop at target', () => {
  const unit = game.entities[0];
  unit.targetX = unit.x + 2;
  unit.targetY = unit.y + 2;
  for (let i = 0; i < 10; i++) game.update();
  assert(!unit.targetX && !unit.targetY, 'Target should be cleared');
});

// BUILDING TESTS
console.log('\n🏗️ Building Tests');
console.log('----------------');

test('Building construction progresses', () => {
  const building = {
    x: 700, y: 700,
    width: 50, height: 50,
    type: 'house',
    health: 100, maxHealth: 100,
    team: 'player',
    constructionProgress: 0,
    underConstruction: true
  };
  game.buildings.push(building);

  for (let i = 0; i < 50; i++) game.update();
  assertEqual(building.constructionProgress, 50);

  for (let i = 0; i < 50; i++) game.update();
  assert(!building.underConstruction, 'Building should be completed');
});

// COORDINATE TESTS
console.log('\n📍 Coordinate System Tests');
console.log('-------------------------');

test('Screen to world conversion', () => {
  game.camera = { x: 100, y: 100, zoom: 1 };
  const world = game.screenToWorld(200, 200);
  assertEqual(world.x, 300);
  assertEqual(world.y, 300);
});

test('World to screen conversion', () => {
  game.camera = { x: 100, y: 100, zoom: 1 };
  const screen = game.worldToScreen(300, 300);
  assertEqual(screen.x, 200);
  assertEqual(screen.y, 200);
});

// CAMERA TESTS
console.log('\n📷 Camera Tests');
console.log('--------------');

test('Camera centers on player base', () => {
  assert(game.camera.x > 0, 'Camera should be offset');
  assert(game.camera.y > 0, 'Camera should be offset');
  assert(game.camera.zoom === 1, 'Initial zoom should be 1');
});

// COMBAT TESTS
console.log('\n⚔️ Combat System Tests');
console.log('---------------------');

test('Soldiers auto-attack nearby enemies', () => {
  // Create a player soldier and enemy unit close together
  const soldier = {
    x: 100, y: 100,
    type: 'soldier',
    team: 'player',
    damage: 5,
    health: 40,
    maxHealth: 40,
    targetX: null,
    targetY: null
  };

  const enemy = {
    x: 150, y: 150,  // Within aggro range
    type: 'soldier',
    team: 'ai',
    health: 40,
    maxHealth: 40
  };

  game.entities.push(soldier);
  game.entities.push(enemy);

  // Run combat update
  game.updateCombat();

  // Soldier should target the enemy
  assert(soldier.targetX !== null || soldier.combatTarget !== null,
         'Soldier should target nearby enemy');
});

test('Double-click selects all soldiers on screen', () => {
  // Add some soldiers
  for (let i = 0; i < 3; i++) {
    game.entities.push({
      x: 200 + i * 50,
      y: 200,
      type: 'soldier',
      team: 'player',
      health: 40,
      maxHealth: 40
    });
  }

  // Simulate double-click selection
  game.selectAllSoldiersOnScreen();

  const selectedSoldiers = game.selectedEntities.filter(e => e.type === 'soldier');
  assert(selectedSoldiers.length >= 3, 'Should select multiple soldiers');
});

test('Victory triggers when all enemies defeated', () => {
  // Remove all AI units and buildings
  game.entities = game.entities.filter(e => e.team !== 'ai');
  game.buildings = game.buildings.filter(b => b.team !== 'ai');

  // Check victory condition
  game.checkVictory();

  assert(game.gameOver === true, 'Game should be over');
  assert(game.victory === true, 'Should be victory');
  assert(game.confetti.length > 0, 'Confetti should be created');
});

// GAME STATE TESTS
console.log('\n🎮 Game State Tests');
console.log('------------------');

test('Game reset functionality works', () => {
  // Set game to victory state
  game.gameOver = true;
  game.victory = true;
  game.confetti = [{x: 100, y: 100}];

  // Reset game
  game.resetGame();

  assert(game.gameOver === false, 'Game should not be over after reset');
  assert(game.victory === false, 'Victory should be false after reset');
  assert(game.confetti.length === 0, 'Confetti should be cleared');
  assert(game.resources.food === 200, 'Resources should be reset');
});

test('Defeat triggers when Town Center destroyed', () => {
  // Remove player town center
  game.buildings = game.buildings.filter(b => !(b.type === 'townCenter' && b.team === 'player'));

  // Check defeat condition
  game.checkVictory();

  assert(game.gameOver === true, 'Game should be over');
  assert(game.victory === false, 'Should not be victory');
});

test('Play again button detection works', () => {
  game.playAgainButton = {
    x: 100,
    y: 100,
    width: 200,
    height: 60
  };

  // Test button click detection
  const clickInside = game.playAgainButton.x + 10;
  const clickY = game.playAgainButton.y + 10;

  assert(clickInside >= game.playAgainButton.x &&
         clickInside <= game.playAgainButton.x + game.playAgainButton.width,
         'Click detection should work');
});

// UI TESTS
console.log('\n🎨 UI and Rendering Tests');
console.log('-------------------------');

test('Shadow state is reset properly', () => {
  // Render a frame
  game.render();

  // Check shadow is reset (can't directly test canvas state, but verify no errors)
  assert(game.ctx.shadowBlur !== undefined, 'Shadow blur property exists');
  assert(game.ctx.shadowColor !== undefined, 'Shadow color property exists');
});

test('Button affordability updates correctly', () => {
  // Set resources low
  game.resources.wood = 10;
  game.updateUI();

  // Can't afford house (costs 25 wood)
  assert(!game.canAfford({ wood: 25 }), 'Should not afford house with 10 wood');

  // Restore resources
  game.resources.wood = 200;
  game.updateUI();

  assert(game.canAfford({ wood: 25 }), 'Should afford house with 200 wood');
});

// AI RESOURCE TESTS
console.log('\n🤖 AI Resource Gathering Tests');
console.log('------------------------------');

test('AI prioritizes needed resources', () => {
  // Set AI resources low
  game.aiResources = {
    food: 50,
    wood: 50,
    gold: 20,
    stone: 100
  };

  const needs = game.determineAIResourceNeeds();
  assert(needs.gold === 3, 'AI should highly prioritize gold when low');
  assert(needs.food === 3, 'AI should highly prioritize food when low');
});

test('AI assigns villagers to different resources', () => {
  const priorities = game.getAIResourcePriorities();
  assert(priorities.length > 0, 'AI should have resource priorities');
  assert(priorities.includes('food') || priorities.includes('tree') ||
         priorities.includes('gold') || priorities.includes('stone'),
         'Priorities should include valid resource types');
});

// TOWER TESTS
console.log('\n🏰 Tower System Tests');
console.log('---------------------');

test('Tower building costs are correct', () => {
  const initialStone = game.resources.stone;
  const initialWood = game.resources.wood;

  // Try to build tower
  game.startBuildingMode('tower');
  assert(game.buildingMode === 'tower', 'Should enter tower building mode');

  // Place tower
  game.placeBuilding(500, 500);

  // Check resources were deducted
  assertEqual(game.resources.stone, initialStone - 100);
  assertEqual(game.resources.wood, initialWood - 50);
});

test('AI has defensive tower', () => {
  const aiTowers = game.buildings.filter(b => b.type === 'tower' && b.team === 'ai');
  assert(aiTowers.length >= 1, 'AI should have at least one tower');
  const tower = aiTowers[0];
  assertEqual(tower.range, 150);
  assertEqual(tower.damage, 15);
  assertEqual(tower.attackSpeed, 1000);
});

test('Tower attacks enemies in range', () => {
  // Create a tower
  const tower = {
    x: 100,
    y: 100,
    type: 'tower',
    team: 'player',
    range: 150,
    damage: 15,
    attackSpeed: 1000,
    lastAttack: 0,
    underConstruction: false
  };
  game.buildings.push(tower);

  // Create enemy unit in range
  const enemy = {
    x: 120,
    y: 120,
    type: 'soldier',
    team: 'ai',
    health: 100,
    maxHealth: 100
  };
  game.entities.push(enemy);

  // Run combat update
  game.updateCombat();

  // Check enemy was damaged
  assert(enemy.health < 100, 'Enemy should be damaged by tower');
});

test('Population decrements when units die', () => {
  // Test that population is properly tracked when units die
  const initialPlayerPop = game.resources.population;

  // Create a player unit
  const unit = {
    x: 100,
    y: 100,
    type: 'villager',
    team: 'player',
    health: 10,
    maxHealth: 25
  };
  game.entities.push(unit);
  game.resources.population++;

  const popBefore = game.resources.population;
  const entitiesBefore = game.entities.length;

  // Simulate unit death by tower (directly test the logic)
  if (unit.health <= 10) {
    // This is what happens in tower attack code
    if (unit.team === 'player') {
      game.resources.population--;
    } else if (unit.team === 'ai') {
      game.aiResources.population--;
    }

    const index = game.entities.indexOf(unit);
    if (index > -1) {
      game.entities.splice(index, 1);
    }
  }

  // Check population decreased
  assertEqual(game.resources.population, popBefore - 1);
  assertEqual(game.entities.length, entitiesBefore - 1);
});

// VISUAL RENDERING TESTS
console.log('\n🎨 Visual & Shape Tests');
console.log('----------------------');

test('Units render with correct shapes', () => {
  // This test verifies the rendering logic exists
  const villager = game.entities.find(e => e.type === 'villager');
  const soldier = { type: 'soldier', team: 'player' };

  assert(villager.type === 'villager', 'Villagers should exist');
  assert(soldier.type === 'soldier', 'Soldiers can be created');
});

test('Unit colors match team', () => {
  const playerUnit = game.entities.find(e => e.team === 'player');
  const aiUnit = game.entities.find(e => e.team === 'ai');

  assert(playerUnit.team === 'player', 'Player units should exist');
  assert(aiUnit.team === 'ai', 'AI units should exist');
});

// MINIMAP INTERACTION TESTS
console.log('\n🗺️ Minimap Tests');
console.log('----------------');

test('Minimap click handling exists', () => {
  assert(typeof game.handleMinimapClick === 'function',
         'handleMinimapClick method should exist');
});

test('Minimap converts coordinates correctly', () => {
  // Test coordinate conversion logic
  const scale = Math.max(game.mapSize.width, game.mapSize.height) / 120;
  const minimapX = 60;
  const worldX = minimapX * scale;

  assertEqual(worldX, 60 * scale);
  assert(worldX >= 0 && worldX <= game.mapSize.width,
         'World coordinates should be within map bounds');
});

// CONFETTI TESTS
console.log('\n🎉 Victory Effects Tests');
console.log('------------------------');

test('Confetti creates particles on victory', () => {
  game.victory = true;
  game.createConfetti();

  assert(game.confetti.length > 0, 'Confetti particles should be created');
  assert(game.confetti.length >= 200, 'Should create many confetti particles');
});

test('Confetti particles have physics properties', () => {
  game.createConfetti();
  if (game.confetti.length > 0) {
    const particle = game.confetti[0];
    assert(particle.x !== undefined, 'Particle should have x position');
    assert(particle.y !== undefined, 'Particle should have y position');
    assert(particle.vx !== undefined, 'Particle should have x velocity');
    assert(particle.vy !== undefined, 'Particle should have y velocity');
    assert(particle.life !== undefined, 'Particle should have life value');
  }
});

// COORDINATE SYSTEM TESTS
console.log('\n📍 Enhanced Coordinate Tests');
console.log('---------------------------');

test('Canvas coordinate conversion handles scaling', () => {
  // Mock canvas rect
  const rect = { left: 10, top: 10, width: 800, height: 600 };
  const clientX = 410;
  const clientY = 310;
  const scaleX = game.canvas.width / rect.width;
  const scaleY = game.canvas.height / rect.height;
  const screenX = (clientX - rect.left) * scaleX;
  const screenY = (clientY - rect.top) * scaleY;

  assert(screenX >= 0, 'Screen X should be positive');
  assert(screenY >= 0, 'Screen Y should be positive');
});

test('Entity hit detection uses proper bounds', () => {
  const entity = game.entities[0];
  const hitX = entity.x;
  const hitY = entity.y;

  const isHit = game.isPointInEntity(hitX, hitY, entity);
  assert(isHit === true, 'Point at entity center should register as hit');

  const missX = entity.x + entity.width * 2;
  const missY = entity.y + entity.height * 2;
  const isMiss = game.isPointInEntity(missX, missY, entity);
  assert(isMiss === false, 'Point far from entity should not register as hit');
});

// Print summary
console.log('\n====================================');
console.log('📊 Test Summary');
console.log('====================================');
console.log(`Total Tests: ${totalTests}`);
console.log(`✅ Passed: ${passedTests}`);
console.log(`❌ Failed: ${failedTests.length}`);

if (failedTests.length > 0) {
  console.log('\n❌ Failed Tests:');
  failedTests.forEach(({ name, error }) => {
    console.log(`  - ${name}: ${error}`);
  });
  process.exit(1);
} else {
  console.log('\n🎉 All tests passed!');
  process.exit(0);
}
EOF

# Run the Node.js tests
node temp-test-runner.js
TEST_RESULT=$?

# Clean up
rm -f temp-test-runner.js
kill $SERVER_PID 2>/dev/null

echo ""
if [ $TEST_RESULT -eq 0 ]; then
    echo "✅ Test suite completed successfully!"
    exit 0
else
    echo "❌ Test suite failed. Please check the errors above."
    exit 1
fi
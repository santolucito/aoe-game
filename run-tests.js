const fs = require('fs');

// Simple test runner
const gameCode = fs.readFileSync('game.js', 'utf8');

// Mock DOM environment
global.document = {
  getElementById: (id) => {
    if (id === 'gameCanvas') return null; // Prevent auto-start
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
        fillText: () => {},
        strokeText: () => {}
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
    height: 120
  })
};

global.window = {
  innerWidth: 1920,
  innerHeight: 1080,
  addEventListener: () => {},
  requestAnimationFrame: () => {}
};

console.log('🧪 Running Game Tests\n');
console.log('====================\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('✅', name);
    passed++;
  } catch (error) {
    console.log('❌', name);
    console.log('   Error:', error.message);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

// Define Game class in global scope
let Game, game;

// Load and execute game code
const vm = require('vm');
const script = new vm.Script(gameCode);
const context = vm.createContext({
  document: global.document,
  window: global.window,
  console: console,
  requestAnimationFrame: global.window.requestAnimationFrame
});

script.runInContext(context);
Game = context.Game;

// Create test game instance
try {
  game = new Game();
} catch (e) {
  console.error('Failed to initialize game:', e.message);
  console.error(e.stack);
  process.exit(1);
}

// Core initialization tests
test('Game initializes with correct map size', () => {
  assert(game.mapSize.width === 2000, 'Map width should be 2000');
  assert(game.mapSize.height === 2000, 'Map height should be 2000');
});

test('Starting resources are correct', () => {
  assert(game.resources.food === 200, 'Food should be 200');
  assert(game.resources.wood === 200, 'Wood should be 200');
  assert(game.resources.stone === 150, 'Stone should be 150');
  assert(game.resources.gold === 100, 'Gold should be 100');
});

test('Initial units spawn correctly', () => {
  const villagers = game.entities.filter(e => e.type === 'villager' && e.team === 'player');
  assert(villagers.length === 3, 'Should have 3 villagers');
});

test('Villagers have gathering delay properties', () => {
  const villager = game.entities.find(e => e.type === 'villager' && e.team === 'player');
  assert(villager.gatheringTime === 0, 'Should have gatheringTime property');
  assert(villager.gatheringTarget === null, 'Should have gatheringTarget property');
});

test('Town Center spawns at correct location', () => {
  const tc = game.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
  assert(tc !== undefined, 'Town Center should exist');
  assert(tc.x === 1000, 'TC should be at center X');
  assert(tc.y === 1000, 'TC should be at center Y');
});

test('AI initializes correctly', () => {
  const aiBuildings = game.buildings.filter(b => b.team === 'ai');
  assert(aiBuildings.length === 1, 'AI should have 1 building');
  const aiUnits = game.entities.filter(e => e.team === 'ai');
  assert(aiUnits.length === 3, 'AI should have 3 units');
});

test('Resource cost checking works', () => {
  assert(game.canAfford({ wood: 200 }) === true, 'Should afford 200 wood');
  assert(game.canAfford({ wood: 201 }) === false, 'Should not afford 201 wood');
  assert(game.canAfford({ wood: 150, stone: 50 }) === true, 'Should afford barracks cost');
});

test('Building placement deducts resources', () => {
  const initialWood = game.resources.wood;
  game.startBuildingMode('house');
  game.placeBuilding(500, 500);
  assert(game.resources.wood === initialWood - 25, 'Wood should decrease by 25');
});

test('Farm mechanics initialize correctly', () => {
  game.resources.wood = 200; // Reset wood
  game.startBuildingMode('farm');
  game.placeBuilding(600, 600);
  const farm = game.buildings.find(b => b.type === 'farm');
  assert(farm !== undefined, 'Farm should be created');
});

test('Unit training requires correct buildings', () => {
  const initialPop = game.resources.population;

  // Train villager (should work with TC)
  game.trainUnit('villager');
  assert(game.resources.population === initialPop + 1, 'Population should increase');

  // Try soldier without barracks (should not work)
  const popBeforeSoldier = game.resources.population;
  game.trainUnit('soldier');
  assert(game.resources.population === popBeforeSoldier, 'Population should not change without barracks');
});

test('Resource nodes are generated', () => {
  assert(game.resourceNodes.length === 30, 'Should have 30 resource nodes');
  game.resourceNodes.forEach(node => {
    assert(['tree', 'stone', 'gold', 'berry'].includes(node.type), 'Node type should be valid');
  });
});

test('Camera centers on player base', () => {
  assert(game.camera.x > 0, 'Camera X should be offset from 0');
  assert(game.camera.y > 0, 'Camera Y should be offset from 0');
});

test('Gathering delay mechanism exists', () => {
  const villager = game.entities.find(e => e.type === 'villager' && e.team === 'player');
  const node = game.resourceNodes[0];

  // Move villager to resource
  villager.x = node.x;
  villager.y = node.y;

  // First update should start gathering
  game.update();
  assert(!villager.carrying, 'Should not carry resources immediately');

  // After 60 updates (1 second), should have resources
  for (let i = 0; i < 60; i++) {
    game.update();
  }

  assert(villager.carrying !== null || villager.targetX !== null, 'Should be carrying or moving after gathering');
});

console.log('\n====================');
console.log('\n📊 Test Results:');
console.log('✅ Passed:', passed);
if (failed > 0) {
  console.log('❌ Failed:', failed);
} else {
  console.log('\n🎉 All tests passed! The gathering delay feature works correctly.');
}
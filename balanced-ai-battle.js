#!/usr/bin/env node

/**
 * Balanced AI Battle Runner
 * Runs truly balanced AI vs AI games where both teams have identical AI logic
 */

const fs = require('fs');

// Mock browser environment
global.document = {
    getElementById: (id) => {
        const mockElement = {
            addEventListener: () => {},
            textContent: '',
            style: {},
            disabled: false,
            innerHTML: ''
        };

        if (id === 'gameCanvas') {
            mockElement.getContext = () => createMockContext();
            mockElement.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1920, height: 1080 });
            mockElement.width = 1920;
            mockElement.height = 1080;
        }

        return mockElement;
    },
    createElement: () => ({
        getContext: () => createMockContext(),
        toDataURL: () => 'data:image/png;base64,mock',
        width: 120,
        height: 120,
        style: {}
    }),
    addEventListener: () => {}
};

global.window = {
    innerWidth: 1920,
    innerHeight: 1080,
    addEventListener: () => {},
    requestAnimationFrame: (callback) => setImmediate(callback),
    alert: () => {}
};

global.alert = global.window.alert;
global.requestAnimationFrame = global.window.requestAnimationFrame;

function createMockContext() {
    return {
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
        setLineDash: () => {},
        globalAlpha: 1,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textAlign: '',
        shadowColor: '',
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0
    };
}

// Load game configuration
const configCode = fs.readFileSync('gameConfig.js', 'utf8');
const configScript = new Function(configCode + '; return GAME_CONFIG;');
const GAME_CONFIG = configScript();
global.GAME_CONFIG = GAME_CONFIG;

// Load game code
const gameCode = fs.readFileSync('game.js', 'utf8');
const gameScript = new Function('GAME_CONFIG', 'document', 'window', 'alert', gameCode + '; return typeof Game !== "undefined" ? Game : null;');
const Game = gameScript(GAME_CONFIG, global.document, global.window, global.alert);

if (!Game) {
    console.error('Failed to load Game class');
    process.exit(1);
}

class BalancedAIBattle {
    constructor(options = {}) {
        this.options = {
            maxTurns: options.maxTurns || 5000,
            tickSpeed: options.tickSpeed || 0,
            logInterval: options.logInterval || 500,
            verbose: options.verbose || false,
            ...options
        };

        this.turn = 0;
        this.running = false;
        this.stats = {
            startTime: Date.now(),
            team1Units: 0,
            team2Units: 0,
            team1Buildings: 0,
            team2Buildings: 0,
            team1Resources: {},
            team2Resources: {},
            battles: 0
        };

        // AI state for both teams
        this.team1AI = {
            lastBuildTime: 0,
            lastTrainTime: 0,
            lastAttackTime: 0,
            targetPriority: null
        };

        this.team2AI = {
            lastBuildTime: 0,
            lastTrainTime: 0,
            lastAttackTime: 0,
            targetPriority: null
        };
    }

    start() {
        if (this.options.verbose) {
            console.log('⚔️ Balanced AI Battle Starting');
            console.log('================================');
            console.log(`Max turns: ${this.options.maxTurns}`);
            console.log(`Both teams use identical AI logic\n`);
        }

        // Create game instance
        this.game = new Game();

        // Override the initial setup to be truly balanced
        this.setupBalancedGame();

        this.running = true;

        // Override game loop
        this.game.gameLoop = () => {
            if (!this.running || this.turn >= this.options.maxTurns) {
                this.finish();
                return;
            }

            this.turn++;

            // Run AI for both teams with identical logic
            if (this.turn % 30 === 0) {
                this.runTeamAI('player', this.team1AI, this.game.resources);
                this.runTeamAI('ai', this.team2AI, this.game.aiResources);
            }

            // Update game state (handles physics, combat, resource gathering)
            this.game.update();

            // Collect stats
            this.collectStats();

            // Log progress
            if (this.options.verbose && this.turn % this.options.logInterval === 0) {
                this.logProgress();
            }

            // Check for victory
            if (this.checkGameOver()) {
                this.finish();
                return;
            }

            // Schedule next update
            if (this.options.tickSpeed > 0) {
                setTimeout(() => this.game.gameLoop(), this.options.tickSpeed);
            } else {
                setImmediate(() => this.game.gameLoop());
            }
        };

        // Start the simulation
        this.game.gameLoop();
    }

    setupBalancedGame() {
        // Clear any existing units and buildings
        this.game.entities = [];
        this.game.buildings = [];
        this.game.resourceNodes = [];

        const mapWidth = this.game.mapSize.width;
        const mapHeight = this.game.mapSize.height;

        // Team 1 (player) - Bottom right
        const team1X = mapWidth * 0.75;
        const team1Y = mapHeight * 0.75;

        // Team 2 (ai) - Top left
        const team2X = mapWidth * 0.25;
        const team2Y = mapHeight * 0.25;

        // Create identical starting conditions for both teams
        this.createTeamStart('player', team1X, team1Y);
        this.createTeamStart('ai', team2X, team2Y);

        // Reset resources to be identical
        this.game.resources = {
            food: 200,
            wood: 200,
            stone: 100,
            gold: 100,
            population: 3,
            maxPopulation: 10
        };

        this.game.aiResources = {
            food: 200,
            wood: 200,
            stone: 100,
            gold: 100,
            population: 3,
            maxPopulation: 10
        };

        // Generate balanced resource nodes
        this.generateBalancedResources(mapWidth, mapHeight);
    }

    createTeamStart(team, x, y) {
        // Town Center
        this.game.buildings.push({
            x: x,
            y: y,
            width: 80,
            height: 80,
            type: 'townCenter',
            health: 500,
            maxHealth: 500,
            team: team
        });

        // 3 starting villagers
        for (let i = 0; i < 3; i++) {
            this.game.entities.push({
                x: x + (i - 1) * 40,
                y: y + 100,
                width: 20,
                height: 20,
                type: 'villager',
                health: 25,
                maxHealth: 25,
                speed: 1,
                targetX: null,
                targetY: null,
                team: team,
                carrying: null,
                carryAmount: 0,
                gatheringTime: 0,
                gatheringTarget: null
            });
        }
    }

    generateBalancedResources(mapWidth, mapHeight) {
        // Create symmetrical resource distribution
        const resourceTypes = ['food', 'wood', 'stone', 'gold'];
        const spotsPerQuadrant = 5;

        // Generate resources in a balanced pattern
        for (let q = 0; q < 4; q++) {
            const qx = (q % 2) * mapWidth / 2 + mapWidth / 4;
            const qy = Math.floor(q / 2) * mapHeight / 2 + mapHeight / 4;

            for (let i = 0; i < spotsPerQuadrant; i++) {
                const angle = (Math.PI * 2 * i) / spotsPerQuadrant;
                const distance = 150 + Math.random() * 100;

                this.game.resourceNodes.push({
                    x: qx + Math.cos(angle) * distance,
                    y: qy + Math.sin(angle) * distance,
                    type: resourceTypes[i % resourceTypes.length],
                    amount: 1000,
                    maxAmount: 1000
                });
            }
        }
    }

    runTeamAI(team, aiState, resources) {
        const now = Date.now();
        const buildings = this.game.buildings.filter(b => b.team === team);
        const units = this.game.entities.filter(e => e.team === team);
        const enemies = this.game.entities.filter(e => e.team !== team);
        const enemyBuildings = this.game.buildings.filter(b => b.team !== team);

        // Add some randomness to AI decisions
        const aggressiveness = Math.random() * 0.4 + 0.8; // 0.8 to 1.2

        // Count unit types
        const villagers = units.filter(u => u.type === 'villager');
        const soldiers = units.filter(u => u.type === 'soldier');
        const barracks = buildings.filter(b => b.type === 'barracks');
        const houses = buildings.filter(b => b.type === 'house');
        const towers = buildings.filter(b => b.type === 'tower');
        const tc = buildings.find(b => b.type === 'townCenter');

        if (!tc) return; // Game over for this team

        // Priority 1: Ensure we have houses for population
        if (resources.population >= resources.maxPopulation - 2 && resources.wood >= 25) {
            this.buildStructure(team, 'house', tc, resources);
            return;
        }

        // Priority 2: Train villagers (with slight randomness)
        const targetVillagers = 7 + Math.floor(Math.random() * 3); // 7-9 villagers
        if (villagers.length < targetVillagers && resources.food >= 50 &&
            resources.population < resources.maxPopulation && Math.random() < 0.8) {
            this.trainUnit(team, 'villager', tc, resources);
            return;
        }

        // Priority 3: Build barracks if we don't have one
        if (barracks.length === 0 && resources.wood >= 150 && resources.stone >= 50) {
            this.buildStructure(team, 'barracks', tc, resources);
            aiState.lastBuildTime = now;
            return;
        }

        // Priority 4: Build defensive tower
        if (towers.length < 2 && resources.stone >= 100 && resources.wood >= 50) {
            this.buildStructure(team, 'tower', tc, resources);
            return;
        }

        // Priority 5: Train soldiers (with randomness)
        const maxSoldiers = Math.floor(10 + aggressiveness * 5); // 10-15 based on aggression
        if (barracks.length > 0 && soldiers.length < maxSoldiers &&
            resources.food >= 60 && resources.gold >= 20 &&
            resources.population < resources.maxPopulation) {
            const barrack = barracks[0];
            this.trainUnit(team, 'soldier', barrack, resources);
            aiState.lastTrainTime = now;
        }

        // Priority 6: Attack with soldiers when we have enough (with randomness)
        const attackThreshold = Math.floor(3 * aggressiveness); // 2-4 soldiers needed
        const attackCooldown = Math.floor(10000 / aggressiveness); // 8-12 seconds
        if (soldiers.length >= attackThreshold && enemyBuildings.length > 0 &&
            now - aiState.lastAttackTime > attackCooldown) {
            const target = enemyBuildings[0];
            soldiers.forEach(soldier => {
                soldier.target = { x: target.x, y: target.y };
                soldier.isAttacking = false;
            });
            aiState.lastAttackTime = now;
        }

        // Assign idle villagers to gather resources
        this.assignVillagersToResources(villagers);
    }

    buildStructure(team, type, nearBuilding, resources) {
        const cost = GAME_CONFIG.buildings[type].cost;

        // Check affordability
        for (let res in cost) {
            if (resources[res] < cost[res]) return false;
        }

        // Find build position
        const angle = Math.random() * Math.PI * 2;
        const distance = 80 + Math.random() * 120;
        const x = nearBuilding.x + Math.cos(angle) * distance;
        const y = nearBuilding.y + Math.sin(angle) * distance;

        // Deduct resources
        for (let res in cost) {
            resources[res] -= cost[res];
        }

        // Create building
        this.game.buildings.push({
            x: x,
            y: y,
            width: GAME_CONFIG.buildings[type].size || 60,
            height: GAME_CONFIG.buildings[type].size || 60,
            type: type,
            health: GAME_CONFIG.buildings[type].health,
            maxHealth: GAME_CONFIG.buildings[type].health,
            team: team,
            ...(type === 'tower' ? {
                range: GAME_CONFIG.buildings.tower.range,
                damage: GAME_CONFIG.buildings.tower.damage,
                attackSpeed: GAME_CONFIG.buildings.tower.attackSpeed,
                lastAttack: 0
            } : {})
        });

        if (type === 'house') {
            resources.maxPopulation += 5;
        }

        return true;
    }

    trainUnit(team, type, building, resources) {
        const cost = GAME_CONFIG.units[type].cost;

        // Check affordability
        for (let res in cost) {
            if (resources[res] < cost[res]) return false;
        }

        if (resources.population >= resources.maxPopulation) return false;

        // Deduct resources
        for (let res in cost) {
            resources[res] -= cost[res];
        }
        resources.population++;

        // Create unit
        this.game.entities.push({
            x: building.x + (Math.random() - 0.5) * 60,
            y: building.y + (Math.random() - 0.5) * 60,
            width: GAME_CONFIG.units[type].width || 20,
            height: GAME_CONFIG.units[type].height || 20,
            type: type,
            health: GAME_CONFIG.units[type].health,
            maxHealth: GAME_CONFIG.units[type].health,
            speed: GAME_CONFIG.units[type].speed,
            damage: GAME_CONFIG.units[type].damage || 0,
            team: team,
            targetX: null,
            targetY: null,
            carrying: null,
            carryAmount: 0
        });

        return true;
    }

    assignVillagersToResources(villagers) {
        const resourceNeeds = ['food', 'wood', 'gold', 'stone'];
        let needIndex = 0;

        villagers.forEach(villager => {
            if (!villager.target && !villager.targetResource) {
                // Find nearest resource of needed type
                const neededType = resourceNeeds[needIndex % resourceNeeds.length];
                needIndex++;

                const resources = this.game.resourceNodes.filter(r => r.type === neededType && r.amount > 0);
                if (resources.length > 0) {
                    // Pick a random resource of this type
                    const resource = resources[Math.floor(Math.random() * resources.length)];
                    villager.targetResource = resource;
                    villager.target = { x: resource.x, y: resource.y };
                }
            }
        });
    }

    collectStats() {
        this.stats.team1Units = this.game.entities.filter(e => e.team === 'player').length;
        this.stats.team2Units = this.game.entities.filter(e => e.team === 'ai').length;
        this.stats.team1Buildings = this.game.buildings.filter(b => b.team === 'player').length;
        this.stats.team2Buildings = this.game.buildings.filter(b => b.team === 'ai').length;
        this.stats.team1Resources = {...this.game.resources};
        this.stats.team2Resources = {...this.game.aiResources};

        const inCombat = this.game.entities.filter(e => e.isAttacking).length;
        if (inCombat > 0) this.stats.battles++;
    }

    logProgress() {
        console.log(`Turn ${this.turn}/${this.options.maxTurns}`);
        console.log(`  Team 1: ${this.stats.team1Units} units, ${this.stats.team1Buildings} buildings`);
        console.log(`  Team 2: ${this.stats.team2Units} units, ${this.stats.team2Buildings} buildings`);
        console.log(`  Resources T1: F=${Math.floor(this.stats.team1Resources.food)}, W=${Math.floor(this.stats.team1Resources.wood)}, S=${Math.floor(this.stats.team1Resources.stone)}, G=${Math.floor(this.stats.team1Resources.gold)}`);
        console.log(`  Resources T2: F=${Math.floor(this.stats.team2Resources.food)}, W=${Math.floor(this.stats.team2Resources.wood)}, S=${Math.floor(this.stats.team2Resources.stone)}, G=${Math.floor(this.stats.team2Resources.gold)}`);
        console.log();
    }

    checkGameOver() {
        const team1HasTC = this.game.buildings.some(b => b.team === 'player' && b.type === 'townCenter');
        const team2HasTC = this.game.buildings.some(b => b.team === 'ai' && b.type === 'townCenter');

        return !team1HasTC || !team2HasTC;
    }

    finish() {
        this.running = false;
        const duration = (Date.now() - this.stats.startTime) / 1000;

        // Calculate winner based on remaining forces
        const team1Score = this.stats.team1Units * 10 + this.stats.team1Buildings * 50;
        const team2Score = this.stats.team2Units * 10 + this.stats.team2Buildings * 50;

        let winner = 'Draw';
        if (team1Score > team2Score * 1.5) {
            winner = 'Team 1';
        } else if (team2Score > team1Score * 1.5) {
            winner = 'Team 2';
        }

        // Create result object
        this.result = {
            winner: winner,
            turns: this.turn,
            team1Score: team1Score,
            team2Score: team2Score,
            duration: duration
        };

        if (this.options.verbose) {
            console.log('\n================================');
            console.log('📊 Battle Complete');
            console.log('================================');
            console.log(`Duration: ${duration.toFixed(2)}s`);
            console.log(`Total turns: ${this.turn}`);
            console.log(`Winner: ${winner}`);
            console.log(`Final scores: T1=${team1Score}, T2=${team2Score}`);
        }

        // Always output JSON result for parsing
        console.log('JSON_RESULT:' + JSON.stringify(this.result));

        // Prevent duplicate execution
        if (!global.process) return this.result;

        process.exit(0);
    }
}

// Parse command line arguments
const args = process.argv.slice(2);
const options = {};

for (let i = 0; i < args.length; i++) {
    switch(args[i]) {
        case '--turns':
        case '-t':
            options.maxTurns = parseInt(args[++i]);
            break;
        case '--verbose':
        case '-v':
            options.verbose = true;
            break;
        case '--help':
        case '-h':
            console.log('Usage: node balanced-ai-battle.js [options]');
            console.log('Options:');
            console.log('  -t, --turns <n>    Maximum number of turns (default: 5000)');
            console.log('  -v, --verbose      Show progress logs');
            console.log('  -h, --help         Show this help message');
            process.exit(0);
    }
}

// Run the simulation
const battle = new BalancedAIBattle(options);
battle.start();
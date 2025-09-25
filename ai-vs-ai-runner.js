#!/usr/bin/env node

/**
 * AI vs AI Game Runner
 * Runs games where both teams are controlled by AI for balance testing
 */

const fs = require('fs');

// Mock browser environment
global.document = {
    getElementById: (id) => {
        if (id === 'gameCanvas') {
            return {
                addEventListener: () => {},
                getContext: () => createMockContext(),
                getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
                width: 1920,
                height: 1080,
                style: {}
            };
        }
        // Return mock elements for UI
        return {
            addEventListener: () => {},
            textContent: '',
            style: {},
            disabled: false,
            innerHTML: ''
        };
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
    requestAnimationFrame: (callback) => {
        // Run immediately in headless mode
        setImmediate(callback);
    },
    alert: (msg) => console.log('Alert:', msg)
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

// Load game files
const configCode = fs.readFileSync('gameConfig.js', 'utf8');
const configScript = new Function(configCode + '; return GAME_CONFIG;');
const GAME_CONFIG = configScript();
global.GAME_CONFIG = GAME_CONFIG;

// Modify config for AI vs AI
GAME_CONFIG.ai.enabled = true;  // Ensure AI is enabled
GAME_CONFIG.ai.difficulty = 'normal';  // Set AI difficulty

const gameCode = fs.readFileSync('game.js', 'utf8');
// Extract the Game class from the code
const gameScript = new Function('GAME_CONFIG', 'document', 'window', 'alert', gameCode + '; return typeof Game !== "undefined" ? Game : null;');
const Game = gameScript(GAME_CONFIG, global.document, global.window, global.alert);

if (!Game) {
    console.error('Failed to load Game class');
    process.exit(1);
}

// AI vs AI runner class
class AIvsAIRunner {
    constructor(options = {}) {
        this.options = {
            maxTurns: options.maxTurns || 3000,  // Longer games for better analysis
            tickSpeed: options.tickSpeed || 0, // Run as fast as possible by default
            logInterval: options.logInterval || 200, // Log every N turns
            playerAIEnabled: options.playerAIEnabled !== false,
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
            battles: 0,
            team1Kills: 0,
            team2Kills: 0
        };
    }

    start() {
        console.log('🤖 Starting AI vs AI Simulation');
        console.log('================================');
        console.log(`Max turns: ${this.options.maxTurns}`);
        console.log(`Speed: ${this.options.tickSpeed === 0 ? 'Maximum' : (1000/this.options.tickSpeed) + 'x realtime'}`);
        console.log(`Teams: AI #1 vs AI #2\n`);

        // Create game instance
        this.game = new Game();
        this.running = true;

        // Initialize resource nodes if not present
        if (!this.game.resourceNodes) {
            this.game.resourceNodes = [];
            // Add some resource nodes
            for (let i = 0; i < 10; i++) {
                this.game.resourceNodes.push({
                    x: Math.random() * 1000,
                    y: Math.random() * 1000,
                    type: ['food', 'wood', 'stone', 'gold'][Math.floor(Math.random() * 4)],
                    amount: 1000
                });
            }
        }

        // Enable player AI if requested (making both teams AI-controlled)
        if (this.options.playerAIEnabled) {
            this.enablePlayerAI();
        }

        // Override game loop to run in headless mode
        this.game.gameLoop = () => {
            if (!this.running || this.turn >= this.options.maxTurns) {
                this.finish();
                return;
            }

            this.turn++;

            // Update game state
            this.game.update();

            // Run player AI logic if enabled
            if (this.options.playerAIEnabled && this.turn % 30 === 0) {
                this.runPlayerAI();
            }

            // Collect stats
            this.collectStats();

            // Log progress
            if (this.turn % this.options.logInterval === 0) {
                this.logProgress();
            }

            // Check for game over (one team eliminated)
            if (this.checkGameOver()) {
                this.finish();
                return;
            }

            // Schedule next update
            if (this.options.tickSpeed > 0) {
                setTimeout(() => this.game.gameLoop(), this.options.tickSpeed);
            } else {
                // Run as fast as possible
                setImmediate(() => this.game.gameLoop());
            }
        };

        // Start the simulation
        this.game.gameLoop();
    }

    enablePlayerAI() {
        // Convert player team to AI-controlled
        this.playerAI = {
            lastBuildTime: 0,
            lastTrainTime: 0,
            lastScoutTime: 0
        };
    }

    runPlayerAI() {
        // Simple AI logic for player team
        const now = Date.now();

        // Build houses if needed
        if (this.game.resources.population >= this.game.resources.maxPopulation - 2) {
            this.tryBuildForPlayer('house');
        }

        // Train villagers if we have less than 10
        const villagers = this.game.entities.filter(e => e.team === 'player' && e.type === 'villager');
        if (villagers.length < 10 && this.game.resources.food >= GAME_CONFIG.units.villager.cost.food) {
            this.tryTrainUnit('villager');
        }

        // Build barracks if we don't have one
        const barracks = this.game.buildings.filter(b => b.team === 'player' && b.type === 'barracks');
        if (barracks.length === 0 && now - this.playerAI.lastBuildTime > 5000) {
            this.tryBuildForPlayer('barracks');
            this.playerAI.lastBuildTime = now;
        }

        // Train soldiers if we have barracks
        if (barracks.length > 0 && now - this.playerAI.lastTrainTime > 3000) {
            const soldiers = this.game.entities.filter(e => e.team === 'player' && e.type === 'soldier');
            if (soldiers.length < 10) {
                this.tryTrainUnit('soldier');
                this.playerAI.lastTrainTime = now;
            }
        }

        // Build a tower for defense
        const towers = this.game.buildings.filter(b => b.team === 'player' && b.type === 'tower');
        if (towers.length === 0 && this.game.resources.stone >= GAME_CONFIG.buildings.tower.cost.stone) {
            this.tryBuildForPlayer('tower');
        }

        // Send soldiers to attack
        const soldiers = this.game.entities.filter(e => e.team === 'player' && e.type === 'soldier');
        const enemyBuildings = this.game.buildings.filter(b => b.team === 'ai');
        if (soldiers.length > 5 && enemyBuildings.length > 0 && now - this.playerAI.lastScoutTime > 10000) {
            const target = enemyBuildings[0];
            soldiers.forEach(soldier => {
                soldier.target = { x: target.x, y: target.y };
                soldier.isAttacking = false;
            });
            this.playerAI.lastScoutTime = now;
        }

        // Assign idle villagers to resources
        villagers.forEach(villager => {
            if (!villager.target && !villager.targetResource) {
                // Find nearest resource
                const resources = this.game.resourceNodes || [];
                if (resources.length > 0) {
                    const nearest = resources[Math.floor(Math.random() * resources.length)];
                    villager.targetResource = nearest;
                    villager.target = { x: nearest.x, y: nearest.y };
                }
            }
        });
    }

    tryBuildForPlayer(buildingType) {
        const tc = this.game.buildings.find(b => b.team === 'player' && b.type === 'townCenter');
        if (!tc) return;

        const cost = GAME_CONFIG.buildings[buildingType].cost;
        let canAfford = true;
        for (let resource in cost) {
            if (this.game.resources[resource] < cost[resource]) {
                canAfford = false;
                break;
            }
        }

        if (canAfford) {
            // Find a random position near TC
            const angle = Math.random() * Math.PI * 2;
            const distance = 100 + Math.random() * 100;
            const x = tc.x + Math.cos(angle) * distance;
            const y = tc.y + Math.sin(angle) * distance;

            // Deduct resources
            for (let resource in cost) {
                this.game.resources[resource] -= cost[resource];
            }

            // Create building
            this.game.buildings.push({
                x: x,
                y: y,
                type: buildingType,
                team: 'player',
                health: GAME_CONFIG.buildings[buildingType].health,
                maxHealth: GAME_CONFIG.buildings[buildingType].health,
                size: GAME_CONFIG.buildings[buildingType].size || 60
            });

            if (buildingType === 'house') {
                this.game.resources.maxPopulation += 5;
            }
        }
    }

    tryTrainUnit(unitType) {
        const cost = GAME_CONFIG.units[unitType].cost;
        let canAfford = true;
        for (let resource in cost) {
            if (this.game.resources[resource] < cost[resource]) {
                canAfford = false;
                break;
            }
        }

        if (canAfford && this.game.resources.population < this.game.resources.maxPopulation) {
            // Find appropriate building
            let spawnBuilding;
            if (unitType === 'villager') {
                spawnBuilding = this.game.buildings.find(b => b.team === 'player' && b.type === 'townCenter');
            } else if (unitType === 'soldier') {
                spawnBuilding = this.game.buildings.find(b => b.team === 'player' && b.type === 'barracks');
            }

            if (spawnBuilding) {
                // Deduct resources
                for (let resource in cost) {
                    this.game.resources[resource] -= cost[resource];
                }
                this.game.resources.population++;

                // Create unit
                this.game.entities.push({
                    x: spawnBuilding.x + (Math.random() - 0.5) * 50,
                    y: spawnBuilding.y + (Math.random() - 0.5) * 50,
                    type: unitType,
                    team: 'player',
                    health: GAME_CONFIG.units[unitType].health,
                    maxHealth: GAME_CONFIG.units[unitType].health,
                    speed: GAME_CONFIG.units[unitType].speed,
                    damage: GAME_CONFIG.units[unitType].damage || 0
                });
            }
        }
    }

    collectStats() {
        // Count units and buildings for both teams
        this.stats.team1Units = this.game.entities.filter(e => e.team === 'player').length;
        this.stats.team2Units = this.game.entities.filter(e => e.team === 'ai').length;

        this.stats.team1Buildings = this.game.buildings.filter(b => b.team === 'player').length;
        this.stats.team2Buildings = this.game.buildings.filter(b => b.team === 'ai').length;

        // Track resources
        this.stats.team1Resources = {...this.game.resources};
        this.stats.team2Resources = {...this.game.aiResources};

        // Count battles (units in combat)
        const inCombat = this.game.entities.filter(e => e.isAttacking).length;
        if (inCombat > 0) this.stats.battles++;
    }

    logProgress() {
        console.log(`Turn ${this.turn}/${this.options.maxTurns}`);
        console.log(`  Team 1 (Blue): ${this.stats.team1Units} units, ${this.stats.team1Buildings} buildings`);
        console.log(`  Team 2 (Red): ${this.stats.team2Units} units, ${this.stats.team2Buildings} buildings`);
        console.log(`  T1 Resources: F=${Math.floor(this.stats.team1Resources.food)}, W=${Math.floor(this.stats.team1Resources.wood)}, S=${Math.floor(this.stats.team1Resources.stone)}, G=${Math.floor(this.stats.team1Resources.gold)}`);
        console.log(`  T2 Resources: F=${Math.floor(this.stats.team2Resources.food)}, W=${Math.floor(this.stats.team2Resources.wood)}, S=${Math.floor(this.stats.team2Resources.stone)}, G=${Math.floor(this.stats.team2Resources.gold)}`);
        console.log();
    }

    checkGameOver() {
        // Check if either team has no buildings left
        const team1Buildings = this.game.buildings.filter(b => b.team === 'player').length;
        const team2Buildings = this.game.buildings.filter(b => b.team === 'ai').length;

        return team1Buildings === 0 || team2Buildings === 0;
    }

    finish() {
        this.running = false;
        const duration = (Date.now() - this.stats.startTime) / 1000;

        console.log('\n================================');
        console.log('📊 AI vs AI Simulation Complete');
        console.log('================================');
        console.log(`Duration: ${duration.toFixed(2)} seconds`);
        console.log(`Total turns: ${this.turn}`);
        console.log(`Battles fought: ${this.stats.battles}`);

        // Determine winner
        let winner = 'Draw';
        const team1Score = this.stats.team1Units * 10 + this.stats.team1Buildings * 50;
        const team2Score = this.stats.team2Units * 10 + this.stats.team2Buildings * 50;

        if (team1Score > team2Score * 1.2) {
            winner = 'Team 1 (Blue)';
        } else if (team2Score > team1Score * 1.2) {
            winner = 'Team 2 (Red)';
        }

        console.log(`\n🏆 Winner: ${winner}`);
        console.log('\nFinal State:');
        console.log(`  Team 1: ${this.stats.team1Units} units, ${this.stats.team1Buildings} buildings (Score: ${team1Score})`);
        console.log(`  Team 2: ${this.stats.team2Units} units, ${this.stats.team2Buildings} buildings (Score: ${team2Score})`);

        // Return result for batch processing
        return {
            winner: winner,
            turns: this.turn,
            team1Score: team1Score,
            team2Score: team2Score,
            finalState: {
                team1Units: this.stats.team1Units,
                team2Units: this.stats.team2Units,
                team1Buildings: this.stats.team1Buildings,
                team2Buildings: this.stats.team2Buildings
            }
        };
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
        case '--speed':
        case '-s':
            options.tickSpeed = parseInt(args[++i]);
            break;
        case '--log':
        case '-l':
            options.logInterval = parseInt(args[++i]);
            break;
        case '--fast':
            options.tickSpeed = 0; // Run as fast as possible
            break;
        case '--player-ai':
        case '-p':
            options.playerAIEnabled = true;
            break;
        case '--help':
        case '-h':
            console.log('Usage: node ai-vs-ai-runner.js [options]');
            console.log('Options:');
            console.log('  -t, --turns <n>    Maximum number of turns (default: 3000)');
            console.log('  -s, --speed <ms>   Milliseconds between updates (default: 0)');
            console.log('  -l, --log <n>      Log every N turns (default: 200)');
            console.log('  -p, --player-ai    Enable AI for player team (both teams AI)');
            console.log('  --fast             Run as fast as possible');
            console.log('  -h, --help         Show this help message');
            console.log('\nExamples:');
            console.log('  node ai-vs-ai-runner.js -p         # Both teams AI controlled');
            console.log('  node ai-vs-ai-runner.js -t 5000 -p # 5000 turns with both AI');
            process.exit(0);
        default:
            console.warn(`Unknown option: ${args[i]}`);
    }
}

// Default to AI vs AI
if (options.playerAIEnabled === undefined) {
    options.playerAIEnabled = true;
}

// Start the simulation
const runner = new AIvsAIRunner(options);
runner.start();
#!/usr/bin/env node

/**
 * Headless Game Runner
 * Run the game without a browser for testing, simulations, and AI battles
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

const gameCode = fs.readFileSync('game.js', 'utf8');
// Extract the Game class from the code
const gameScript = new Function('GAME_CONFIG', 'document', 'window', 'alert', gameCode + '; return typeof Game !== "undefined" ? Game : null;');
const Game = gameScript(GAME_CONFIG, global.document, global.window, global.alert);

if (!Game) {
    console.error('Failed to load Game class');
    process.exit(1);
}

// Headless game runner class
class HeadlessRunner {
    constructor(options = {}) {
        this.options = {
            maxTurns: options.maxTurns || 1000,
            tickSpeed: options.tickSpeed || 16, // ms between updates (60fps)
            logInterval: options.logInterval || 100, // Log every N turns
            autoPlay: options.autoPlay !== false,
            ...options
        };

        this.turn = 0;
        this.running = false;
        this.stats = {
            startTime: Date.now(),
            playerUnits: 0,
            aiUnits: 0,
            playerBuildings: 0,
            aiBuildings: 0,
            playerResources: {},
            aiResources: {},
            battles: 0
        };
    }

    start() {
        console.log('🎮 Starting Headless Game Simulation');
        console.log('================================');
        console.log(`Max turns: ${this.options.maxTurns}`);
        console.log(`Speed: ${1000/this.options.tickSpeed}x realtime\n`);

        // Create game instance
        this.game = new Game();
        this.running = true;

        // Override game loop to run in headless mode
        this.game.gameLoop = () => {
            if (!this.running || this.turn >= this.options.maxTurns) {
                this.finish();
                return;
            }

            this.turn++;

            // Update game state
            this.game.update();

            // Collect stats
            this.collectStats();

            // Log progress
            if (this.turn % this.options.logInterval === 0) {
                this.logProgress();
            }

            // Check victory/defeat
            if (this.game.gameOver) {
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

    collectStats() {
        // Count units
        this.stats.playerUnits = this.game.entities.filter(e => e.team === 'player').length;
        this.stats.aiUnits = this.game.entities.filter(e => e.team === 'ai').length;

        // Count buildings
        this.stats.playerBuildings = this.game.buildings.filter(b => b.team === 'player').length;
        this.stats.aiBuildings = this.game.buildings.filter(b => b.team === 'ai').length;

        // Track resources
        this.stats.playerResources = {...this.game.resources};
        this.stats.aiResources = {...this.game.aiResources};

        // Count battles (units in combat)
        const inCombat = this.game.entities.filter(e => e.isAttacking).length;
        if (inCombat > 0) this.stats.battles++;
    }

    logProgress() {
        console.log(`Turn ${this.turn}/${this.options.maxTurns}`);
        console.log(`  Player: ${this.stats.playerUnits} units, ${this.stats.playerBuildings} buildings`);
        console.log(`  AI: ${this.stats.aiUnits} units, ${this.stats.aiBuildings} buildings`);
        console.log(`  Player Resources: Food=${Math.floor(this.stats.playerResources.food)}, Wood=${Math.floor(this.stats.playerResources.wood)}, Stone=${Math.floor(this.stats.playerResources.stone)}, Gold=${Math.floor(this.stats.playerResources.gold)}`);
        console.log(`  AI Resources: Food=${Math.floor(this.stats.aiResources.food)}, Wood=${Math.floor(this.stats.aiResources.wood)}, Stone=${Math.floor(this.stats.aiResources.stone)}, Gold=${Math.floor(this.stats.aiResources.gold)}`);
        console.log();
    }

    finish() {
        this.running = false;
        const duration = (Date.now() - this.stats.startTime) / 1000;

        console.log('\n================================');
        console.log('📊 Simulation Complete');
        console.log('================================');
        console.log(`Duration: ${duration.toFixed(2)} seconds`);
        console.log(`Total turns: ${this.turn}`);
        console.log(`Battles fought: ${this.stats.battles}`);

        if (this.game.gameOver) {
            if (this.game.victory) {
                console.log('🏆 Result: PLAYER VICTORY!');
            } else {
                console.log('💀 Result: PLAYER DEFEAT');
            }
        } else {
            console.log('⏸️  Result: Simulation ended (no winner)');
        }

        console.log('\nFinal State:');
        console.log(`  Player: ${this.stats.playerUnits} units, ${this.stats.playerBuildings} buildings`);
        console.log(`  AI: ${this.stats.aiUnits} units, ${this.stats.aiBuildings} buildings`);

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
        case '--help':
        case '-h':
            console.log('Usage: node headless-runner.js [options]');
            console.log('Options:');
            console.log('  -t, --turns <n>    Maximum number of turns (default: 1000)');
            console.log('  -s, --speed <ms>   Milliseconds between updates (default: 16)');
            console.log('  -l, --log <n>      Log every N turns (default: 100)');
            console.log('  --fast             Run as fast as possible');
            console.log('  -h, --help         Show this help message');
            console.log('\nExamples:');
            console.log('  node headless-runner.js                # Run with defaults');
            console.log('  node headless-runner.js --fast         # Run at maximum speed');
            console.log('  node headless-runner.js -t 5000 -s 8   # 5000 turns at 2x speed');
            process.exit(0);
        default:
            console.warn(`Unknown option: ${args[i]}`);
    }
}

// Start the simulation
const runner = new HeadlessRunner(options);
runner.start();